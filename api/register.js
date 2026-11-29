// POST /api/register -> save a student registration. Only admins can read them (/api/admin-registrations).
const crypto = require("crypto");
const { configured, redis, pipeline, readJsonBody } = require("./_redis");
const { ipHash } = require("./_auth");

const REGISTRATIONS_PER_HOUR = 10;
const FIELDS = {
  name: 100, email: 120, phone: 30, status: 40, year: 20, plan: 60,
  course: 80, free_times: 800, message: 1000, pricing: 30, student_number: 10,
};
const REQUIRED = ["name", "email", "phone", "status", "year", "plan", "course", "free_times"];

const clean = (value, max) => String(value ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim().slice(0, max);

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!configured()) return res.status(503).json({ error: "not_configured" });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const body = readJsonBody(req);
    if (body._gotcha) return res.status(201).json({ ok: true }); // honeypot: pretend success for bots

    const entry = {};
    for (const [field, max] of Object.entries(FIELDS)) entry[field] = clean(body[field], max);
    const missing = REQUIRED.filter((f) => !entry[f]);
    if (missing.length) return res.status(400).json({ error: "missing", fields: missing });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email)) return res.status(400).json({ error: "email" });
    if (entry.student_number && !/^20\d{8}$/.test(entry.student_number)) entry.student_number = "";

    const rateKey = `rl:register:${ipHash(req)}`;
    const count = await redis("INCR", rateKey);
    if (count === 1) await redis("EXPIRE", rateKey, 3600);
    if (count > REGISTRATIONS_PER_HOUR) return res.status(429).json({ error: "rate_limited" });

    entry.id = crypto.randomUUID();
    entry.createdAt = new Date().toISOString();
    await pipeline([
      ["SET", `registration:${entry.id}`, JSON.stringify(entry)],
      ["ZADD", "registrations", Date.now(), entry.id],
    ]);
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error("register:", err.message);
    return res.status(500).json({ error: "server_error" });
  }
};
