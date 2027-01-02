import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// A throwaway PostgreSQL instance for local demos and integration tests. No disk
// storage, client keys or connections to the hosted project. Never bundled in the site.
export async function createPreviewDatabase() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  const migration = await readFile(resolve("supabase/migrations/20261230084026_professional_network.sql"), "utf8");
  const opportunities = await readFile(resolve("supabase/migrations/20261231194333_network_opportunities.sql"), "utf8");
  const visibility = await readFile(resolve("supabase/migrations/20270101073420_portal_test_visibility.sql"), "utf8");
  const partners = await readFile(resolve("supabase/migrations/20270102095828_consulting_partner_profiles.sql"), "utf8");
  // The hosted Supabase scheduler runs separately from this disposable process.
  const [schema, cron] = migration.split("create extension if not exists pg_cron;");
  if (!cron?.includes("deepbridge-expire-network-profiles")) throw new Error("Missing network retention job.");
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    ${schema}
    ${opportunities}
    ${visibility}
    ${partners.split("-- Storage for a temporary")[0]}
    set role service_role;
  `);
  async function run(operation, payload) {
    const sql = operation === "register_network_profile"
      ? "select public.register_network_profile($1::jsonb) as result"
      : "select public.manage_network_profiles($1::jsonb) as result";
    const { rows } = await db.query(sql, [JSON.stringify(payload)]);
    return rows[0].result;
  }
  return { db, run };
}

export function previewNetwork() {
  return {
    name: "local-network-preview",
    apply: "serve",
    configureServer(server) {
      let database;
      server.httpServer?.once("close", () => { void database?.then(({ db }) => db.close()); });
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== "/api/network" && req.url !== "/api/admin/network") return next();
        const host = req.headers.host;
        if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(host)
            || !["::1", "127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
            || req.headers.origin !== "http://" + host || req.headers["sec-fetch-site"] !== "same-origin") {
          res.writeHead(403).end();
          return;
        }
        try {
          const { networkHandler } = await server.ssrLoadModule("/api/_lib/network.ts");
          database ??= createPreviewDatabase();
          const { run } = await database;
          const handler = networkHandler(req.url === "/api/admin/network", { run, authorize: async () => {} });
          await handler(req, res);
        } catch {
          res.writeHead(503).end();
        }
      });
    },
  };
}
