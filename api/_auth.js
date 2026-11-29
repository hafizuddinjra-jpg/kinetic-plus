// Shared admin check for /api/admin-* endpoints.
// The key comes from the ADMIN_KEY environment variable and is sent in the "x-admin-key" header.
const crypto = require("crypto");
const { redis } = require("./_redis");

const FAILED_LOGINS_PER_HOUR = 10;

function keyMatches(given) {
  const expected = process.env.ADMIN_KEY;
  if (!expected || typeof given !== "string" || !given) return false;
  // Compare hashes so both sides have the same length, in constant time
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function ipHash(req) {
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  return crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
}

// Returns null when the request may continue, or [status, body] to send back.
async function checkAdmin(req) {
  if (!process.env.ADMIN_KEY) return [503, { error: "no_admin_key" }];
  const failKey = `rl:admin:${ipHash(req)}`;
  const fails = Number(await redis("GET", failKey)) || 0;
  if (fails >= FAILED_LOGINS_PER_HOUR) return [429, { error: "too_many_attempts" }];
  if (!keyMatches(req.headers["x-admin-key"])) {
    const n = await redis("INCR", failKey);
    if (n === 1) await redis("EXPIRE", failKey, 3600);
    return [401, { error: "unauthorized" }];
  }
  return null;
}

module.exports = { checkAdmin, ipHash };
