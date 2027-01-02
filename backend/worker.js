// Cloudflare backend bootstrap. No customer data or credentials are exposed.
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex"
    }
  });

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/health") {
      if (request.method !== "GET") return reply({ error: "Method not allowed" }, 405);
      const [db, media] = await Promise.allSettled([
        Promise.resolve().then(() => env.DB.prepare("SELECT 1 AS ok").first()),
        Promise.resolve().then(() => env.MEDIA.head("__arthouse_healthcheck__"))
      ]);
      const database = db.status === "fulfilled" && db.value?.ok === 1;
      const storage = media.status === "fulfilled";
      const ok = database && storage;
      return reply({ ok, database, storage }, ok ? 200 : 503);
    }
    if (path === "/api" || path.startsWith("/api/"))
      return reply({ error: "Not found" }, 404);
    return env.ASSETS.fetch(request);
  }
};
