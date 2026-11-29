// Moderation API for /admin. Needs the ADMIN_KEY environment variable in Vercel.
// GET  /api/admin-reviews                       -> pending and approved reviews
// POST /api/admin-reviews {action, id}          -> action "approve" or "delete"
// Send the key in the "x-admin-key" header.
const { configured, redis, pipeline, readJsonBody } = require("./_redis");
const { checkAdmin } = require("./_auth");

async function loadReviews(ids) {
  if (!ids.length) return [];
  const raw = await redis("MGET", ...ids.map((id) => `review:${id}`));
  return raw.filter(Boolean).map((s) => JSON.parse(s));
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!configured()) return res.status(503).json({ error: "not_configured" });

  try {
    const denied = await checkAdmin(req);
    if (denied) return res.status(denied[0]).json(denied[1]);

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
