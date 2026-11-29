// Moderation API for /admin. Needs the ADMIN_KEY environment variable in Vercel.
// GET  /api/admin-reviews                       -> pending and approved reviews
// POST /api/admin-reviews {action, id}          -> action "approve" or "delete"
// Send the key in the "x-admin-key" header.
const crypto = require("crypto");
const { configured, redis, pipeline, readJsonBody } = require("./_redis");

const FAILED_LOGINS_PER_HOUR = 10;

function keyMatches(given) {
  const expected = process.env.ADMIN_KEY;
  if (!expected || typeof given !== "string" || !given) return false;
  // Compare hashes so both sides have the same length, in constant time
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

async function loadReviews(ids) {
  if (!ids.length) return [];
  const raw = await redis("MGET", ...ids.map((id) => `review:${id}`));
  return raw.filter(Boolean).map((s) => JSON.parse(s));
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!configured()) return res.status(503).json({ error: "not_configured" });
  if (!process.env.ADMIN_KEY) return res.status(503).json({ error: "no_admin_key" });

  try {
    // Slow down key guessing: block an address after too many wrong keys in an hour
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
    const failKey = `rl:admin:${crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16)}`;
    const fails = Number(await redis("GET", failKey)) || 0;
    if (fails >= FAILED_LOGINS_PER_HOUR) return res.status(429).json({ error: "too_many_attempts" });

    if (!keyMatches(req.headers["x-admin-key"])) {
      const n = await redis("INCR", failKey);
      if (n === 1) await redis("EXPIRE", failKey, 3600);
      return res.status(401).json({ error: "unauthorized" });
    }

    if (req.method === "GET") {
      const [pendingIds, approvedIds] = await pipeline([
        ["ZREVRANGE", "reviews:pending", 0, 99],
        ["ZREVRANGE", "reviews:approved", 0, 99],
      ]);
      return res.status(200).json({ pending: await loadReviews(pendingIds), approved: await loadReviews(approvedIds) });
    }

    if (req.method === "POST") {
      const body = readJsonBody(req);
      const id = String(body.id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return res.status(400).json({ error: "id" });

      if (body.action === "approve") {
        const pendingScore = await redis("ZSCORE", "reviews:pending", id);
        if (pendingScore === null) return res.status(404).json({ error: "not_found" });
        await pipeline([
          ["ZREM", "reviews:pending", id],
          ["ZADD", "reviews:approved", Date.now(), id],
        ]);
        return res.status(200).json({ ok: true });
      }
      if (body.action === "delete") {
        await pipeline([
          ["ZREM", "reviews:pending", id],
          ["ZREM", "reviews:approved", id],
          ["DEL", `review:${id}`],
        ]);
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "action" });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (err) {
    console.error("admin-reviews:", err.message);
    return res.status(500).json({ error: "server_error" });
  }
};
