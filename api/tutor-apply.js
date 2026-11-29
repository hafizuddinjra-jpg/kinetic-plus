// POST /api/tutor-apply -> save a tutor application and its qualification file.
// Details go to Upstash Redis; the file goes to the PRIVATE Vercel Blob store (admin-only download).
const crypto = require("crypto");
const { put } = require("@vercel/blob");
const { configured, redis, pipeline, readJsonBody } = require("./_redis");
const { ipHash } = require("./_auth");

const MAX_FILE_BYTES = 3 * 1024 * 1024; // keeps the base64 request under Vercel's 4.5 MB body limit
const APPLICATIONS_PER_HOUR = 5;
const POSITIONS = ["Lecturer", "Student", "Alumni"];
const STYLES = ["Camera on", "Voice and screen only", "In person"];
const FIELDS = { name: 100, email: 120, phone: 30, qualification: 200, courses: 300, free_times: 800 };

// Check the file's first bytes, not just its name, so only real PDF/JPG/PNG files are stored
const FILE_TYPES = {
  "application/pdf": { ext: "pdf", magic: (b) => b.slice(0, 4).toString("latin1") === "%PDF" },
  "image/jpeg": { ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", magic: (b) => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
};

const clean = (value, max) => String(value ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim().slice(0, max);

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!configured() || !process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({ error: "not_configured" });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const body = readJsonBody(req);
    if (body._gotcha) return res.status(201).json({ ok: true }); // honeypot: pretend success for bots

    const app = {};
    for (const [field, max] of Object.entries(FIELDS)) app[field] = clean(body[field], max);
    app.position = POSITIONS.includes(body.position) ? body.position : "";
    app.teaching_style = STYLES.includes(body.teaching_style) ? body.teaching_style : "";
    const missing = ["name", "email", "phone", "qualification", "courses", "free_times", "position", "teaching_style"].filter((f) => !app[f]);
    if (missing.length) return res.status(400).json({ error: "missing", fields: missing });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.email)) return res.status(400).json({ error: "email" });
    if (body.consent !== true) return res.status(400).json({ error: "consent" });

    const file = body.file || {};
    const kind = FILE_TYPES[file.type];
    if (!kind || typeof file.data !== "string") return res.status(400).json({ error: "file_type" });
    const bytes = Buffer.from(file.data, "base64");
    if (!bytes.length) return res.status(400).json({ error: "file_type" });
    if (bytes.length > MAX_FILE_BYTES) return res.status(413).json({ error: "file_too_large" });
    if (!kind.magic(bytes)) return res.status(400).json({ error: "file_type" });

    const rateKey = `rl:tutor:${ipHash(req)}`;
    const count = await redis("INCR", rateKey);
    if (count === 1) await redis("EXPIRE", rateKey, 3600);
    if (count > APPLICATIONS_PER_HOUR) return res.status(429).json({ error: "rate_limited" });

    app.id = crypto.randomUUID();
    const blob = await put(`tutor-docs/${app.id}.${kind.ext}`, bytes, {
      access: "private",
      contentType: file.type,
      addRandomSuffix: true,
    });
    app.file = {
      pathname: blob.pathname,
      url: blob.url,
      name: clean(file.name, 120) || `qualification.${kind.ext}`,
      type: file.type,
      size: bytes.length,
    };
    app.createdAt = new Date().toISOString();

    await pipeline([
      ["SET", `tutorapp:${app.id}`, JSON.stringify(app)],
      ["ZADD", "tutorapps", Date.now(), app.id],
    ]);
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error("tutor-apply:", err.message);
    return res.status(500).json({ error: "server_error" });
  }
};
