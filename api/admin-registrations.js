// Admin-only list of registrations for /admin.
// GET  /api/admin-registrations              -> newest 200 registrations
// POST /api/admin-registrations {action:"delete", id}
const { configured, redis, pipeline, readJsonBody } = require("./_redis");
const { checkAdmin } = require("./_auth");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!configured()) return res.status(503).json({ error: "not_configured" });
  try {
    const denied = await checkAdmin(req);
    if (denied) return res.status(denied[0]).json(denied[1]);

    if (req.method === "GET") {
      const ids = await redis("ZREVRANGE", "registrations", 0, 199);
      if (!ids.length) return res.status(200).json({ registrations: [] });
      const raw = await redis("MGET", ...ids.map((id) => `registration:${id}`));
      return res.status(200).json({ registrations: raw.filter(Boolean).map((s) => JSON.parse(s)) });
    }

    if (req.method === "POST") {
      const body = readJsonBody(req);
      const id = String(body.id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return res.status(400).json({ error: "id" });
      if (body.action !== "delete") return res.status(400).json({ error: "action" });
      await pipeline([["ZREM", "registrations", id], ["DEL", `registration:${id}`]]);
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (err) {
    console.error("admin-registrations:", err.message);
    return res.status(500).json({ error: "server_error" });
  }
};
