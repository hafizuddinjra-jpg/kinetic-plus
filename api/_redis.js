// Tiny Upstash Redis REST client (no npm packages needed).
// Vercel's Upstash / KV integration sets these environment variables automatically.
// Files starting with "_" in /api are helpers, not public endpoints.
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

function configured() {
  return Boolean(REDIS_URL && REDIS_TOKEN);
}

async function call(path, body) {
  const res = await fetch(`${REDIS_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(`Redis request failed with HTTP ${res.status}`);
  return data;
}

// One command, for example redis("GET", "key")
async function redis(...command) {
  const data = await call("", command);
  if (data.error) throw new Error(`Redis error: ${data.error}`);
  return data.result;
}

// Several commands in one round trip, for example pipeline([["SET", "a", "1"], ["GET", "a"]])
async function pipeline(commands) {
  const data = await call("/pipeline", commands);
  return data.map((item) => {
    if (item.error) throw new Error(`Redis error: ${item.error}`);
    return item.result;
  });
}

function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (err) { return {}; }
}

module.exports = { configured, redis, pipeline, readJsonBody };
