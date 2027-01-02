import type { IncomingMessage, ServerResponse } from "node:http";
import { getSupabaseAdmin, json, requirePortalUser, PortalHttpError, readJsonBody, enforceRateLimit } from "../_lib/server.js";
import { validCv } from "../_lib/network.js";

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed." });
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    return json(res, 415, { error: "JSON required." });
  try {
    const actor = await requirePortalUser(req, res, "admin");
    await enforceRateLimit(req, actor.user.id, "network_cv_download", 60, 600);
    const { id } = await readJsonBody(req);
    if (typeof id !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
      return json(res, 400, { error: "Invalid profile." });
    const { data, error } = await getSupabaseAdmin().rpc("read_network_cv", { requested_profile: id });
    if (error) throw error;
    if (!validCv(data)) return json(res, 404, { error: "CV unavailable." });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="Consultant-CV.pdf"');
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
    res.statusCode = 200;
    res.end(Buffer.from(data, "base64"));
  } catch (e) {
    return json(res, e instanceof PortalHttpError ? e.status : 503, { error: "CV unavailable." });
  }
}
