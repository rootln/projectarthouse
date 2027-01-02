import { handleAuth } from './auth.js';
import { handleEditor } from './editor.js';
import { handleDashboard } from './dashboard.js';
import { handleCheckout, hostingAddons, checkoutAvailability } from './checkout.js';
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
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Scope origin checks and generated URLs to an explicitly configured hostname.
    // Never trust the Origin or Host header to select an application origin.
    if (url.origin === env.APP_SECONDARY_ORIGIN && url.origin !== env.APP_ORIGIN) {
      env = { ...env, APP_ORIGIN: url.origin };
    }
    const path = url.pathname;
    if (path.startsWith("/api/editor/") || (path.startsWith("/invites/test/") || path.startsWith("/invites/live/"))) return handleEditor(request, env);
    if (path === "/api/dashboard") return handleDashboard(request, env);
    if (path.startsWith("/api/auth/")) return handleAuth(request, env, ctx);
    if (path.startsWith("/api/checkout/") || (path === "/api/payments/webhook" || path === "/api/payments/live-webhook")) return handleCheckout(request, env);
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
    if (path === "/api/templates") {
      if (request.method !== "GET") return reply({ error: "Method not allowed" }, 405);
      try {
        const { results } = await env.DB.prepare(`
SELECT t.id, t.slug, CASE WHEN t.id='wedding-01' THEN 'Sikh + Hindu Wedding' ELSE t.title END AS title, t.summary, t.category, t.price_paise,
       t.currency, t.thumbnail_path, t.preview_path, t.current_version AS version,
       CAST(json_extract(v.manifest_json, '$.hosting_days') AS INTEGER) AS hosting_days
FROM templates AS t
JOIN template_versions AS v ON v.template_id = t.id AND v.version = t.current_version
WHERE t.status = 'active' AND t.current_version=1 AND t.id IN ('wedding-01','birthday-01')
ORDER BY t.category, t.title, t.id
LIMIT 100
        `).all();
        return reply({ ...checkoutAvailability(env), templates: results ?? [], hosting_addon: { days: 15, price_paise: 9900, currency: 'INR' }, hosting_addons: hostingAddons });
      } catch {
        return reply({ error: "Catalogue temporarily unavailable" }, 503);
      }
    }
    if (path === "/api" || path.startsWith("/api/"))
      return reply({ error: "Not found" }, 404);
    return env.ASSETS.fetch(request);
  }
};

