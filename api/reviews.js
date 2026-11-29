// GET  /api/reviews  -> approved reviews (newest first, up to 50) with count and average rating
// POST /api/reviews  -> submit a review; it waits in "pending" until approved on /admin
const crypto = require("crypto");
const { configured, redis, pipeline, readJsonBody } = require("./_redis");

const LIMITS = { name: 60, year: 20, course: 60, text: 600 };
const REVIEWS_PER_HOUR = 5;

// Trim, drop control characters, cap length. Output is shown with textContent, never as HTML.
const clean = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!configured()) return res.status(503).json({ error: "not_configured" });
  try {
    if (req.method === "GET") return await listApproved(res);
    if (req.method === "POST") return await submit(req, res);
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (err) {
    console.error("reviews:", err.message);
    return res.status(500).json({ error: "server_error" });
  }
};

async function listApproved(res) {
  const ids = await redis("ZREVRANGE", "reviews:approved", 0, 49);
  if (!ids.length) return res.status(200).json({ reviews: [], count: 0, average: null });
  const raw = await redis("MGET", ...ids.map((id) => `review:${id}`));
  const reviews = raw
    .filter(Boolean)
    .map((s) => JSON.parse(s))
    .map(({ id, name, year, course, rating, text, createdAt }) => ({ id, name, year, course, rating, text, createdAt }));
  const average = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : null;
  return res.status(200).json({ reviews, count: reviews.length, average });
}

async function submit(req, res) {
  const body = readJsonBody(req);
  if (body.website) return res.status(201).json({ ok: true }); // honeypot: pretend success for bots

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "rating" });
  const text = clean(body.text, LIMITS.text);
  if (text.length < 10) return res.status(400).json({ error: "text" });
  if (body.consent !== true) return res.status(400).json({ error: "consent" });

  // Rate limit by a hash of the IP address, so raw IPs are never stored
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  const ipKey = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
  const rateKey = `rl:review:${ipKey}`;
  const count = await redis("INCR", rateKey);
  if (count === 1) await redis("EXPIRE", rateKey, 3600);
  if (count > REVIEWS_PER_HOUR) return res.status(429).json({ error: "rate_limited" });

  const review = {
    id: crypto.randomUUID(),
    name: clean(body.name, LIMITS.name) || "FKK student",
    year: clean(body.year, LIMITS.year),
    course: clean(body.course, LIMITS.course),
    rating,
    text,
    createdAt: new Date().toISOString(),
  };
  await pipeline([
    ["SET", `review:${review.id}`, JSON.stringify(review)],
    ["ZADD", "reviews:pending", Date.now(), review.id],
  ]);
  return res.status(201).json({ ok: true });
}
