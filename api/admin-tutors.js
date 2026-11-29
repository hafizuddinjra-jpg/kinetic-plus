// Admin-only tutor applications for /admin. Send the key in the "x-admin-key" header.
// GET  /api/admin-tutors              -> newest 200 applications
// GET  /api/admin-tutors?file=<id>    -> download that application's qualification file
// POST /api/admin-tutors {action:"delete", id}  -> delete the application and its file
const { get, del } = require("@vercel/blob");
const { configured, redis, pipeline, readJsonBody } = require("./_redis");
const { checkAdmin } = require("./_auth");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function loadApp(id) {
  const raw = await redis("GET", `tutorapp:${id}`);
  return raw ? JSON.parse(raw) : null;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!configured() || !process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({ error: "not_configured" });
  try {
    const denied = await checkAdmin(req);
    if (denied) return res.status(denied[0]).json(denied[1]);

    if (req.method === "GET" && req.query && req.query.file) {
      const id = String(req.query.file);
      if (!UUID.test(id)) return res.status(400).json({ error: "id" });
      const app = await loadApp(id);
      if (!app || !app.file) return res.status(404).json({ error: "not_found" });
      const result = await get(app.file.url, { access: "private" });
      if (!result) return res.status(404).json({ error: "file_not_found" });
      const bytes = Buffer.from(await new Response(result.stream).arrayBuffer());
      const safeName = app.file.name.replace(/[^\w.\- ]+/g, "_");
      res.setHeader("Content-Type", app.file.type);
      res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.status(200).send(bytes);
    }

    if (req.method === "GET") {
      const ids = await redis("ZREVRANGE", "tutorapps", 0, 199);
      if (!ids.length) return res.status(200).json({ applications: [] });
      const raw = await redis("MGET", ...ids.map((id) => `tutorapp:${id}`));
      const applications = raw.filter(Boolean).map((s) => JSON.parse(s)).map((a) => {
        // Never send the private blob URL to the browser; downloads go through ?file=<id>
        const { url, ...file } = a.file || {};
        return { ...a, file };
      });
      return res.status(200).json({ applications });
    }

    if (req.method === "POST") {
      const body = readJsonBody(req);
      const id = String(body.id || "");
      if (!UUID.test(id)) return res.status(400).json({ error: "id" });
      if (body.action !== "delete") return res.status(400).json({ error: "action" });
      const app = await loadApp(id);
      if (app && app.file && app.file.url) await del(app.file.url);
      await pipeline([["ZREM", "tutorapps", id], ["DEL", `tutorapp:${id}`]]);
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (err) {
    console.error("admin-tutors:", err.message);
    return res.status(500).json({ error: "server_error" });
  }
};
