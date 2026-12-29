import { createApi } from "./api.mjs";
import { betaApi } from "./beta.mjs";
// Free beta only. Never use an isolate's memory for paid-provider metering.
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    const db = {
      query: async (sql, ...args) =>
        (
          await env.DB.prepare(sql)
            .bind(...args)
            .all()
        ).results,
    };
    try {
      const limit = await env.RATE.limit({
        key: req.headers.get("CF-Connecting-IP") || "unknown",
      });
      if (!limit.success) return new Response(null, { status: 429 });
      if (!["GET", "HEAD"].includes(req.method)) {
        const size = Number(req.headers.get("Content-Length"));
        if (!size || size > 4096) return new Response(null, { status: 413 });
      }
      const config = {
        FIREBASE_PROJECT_ID: env.FIREBASE_PROJECT_ID,
        FIREBASE_APP_ID: env.FIREBASE_APP_ID,
        FIREBASE_API_KEY: env.FIREBASE_API_KEY,
        FIREBASE_AUTH_DOMAIN: env.FIREBASE_AUTH_DOMAIN,
        ADMIN_UIDS: env.ADMIN_UIDS,
        NODE_ENV: "production",
      };
      const reply = await betaApi({ db, env: config, rail: createApi(config) })(
        req,
      );
      reply.headers.set("Cache-Control", "private, no-store");
      return reply;
    } catch {
      return Response.json({ error: "unavailable" }, { status: 503 });
    }
  },
  async scheduled(_, env) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE expires <= ?").bind(
        Date.now(),
      ),
      env.DB.prepare("DELETE FROM unlocks WHERE day < ?").bind(
        new Date(Date.now() - 86400000).toISOString().slice(0, 10),
      ),
    ]);
  },
};
