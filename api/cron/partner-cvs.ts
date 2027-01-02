import type { IncomingMessage, ServerResponse } from "node:http";
import { validCronRequest } from "../_lib/cronAuth.js";
import { getSupabaseAdmin, json } from "../_lib/server.js";
import { requestMalwareScan } from "../_lib/scanner.js";
import { validCv } from "../_lib/network.js";

const bucket = "partner-cv-scans";
export async function scanPartnerCVs(admin: ReturnType<typeof getSupabaseAdmin>) {
  const storage = admin.storage.from(bucket);
  // A killed function may have left temporary bytes behind, even after a withdrawal.
  const list = await storage.list("", { limit: 100, sortBy: { column: "created_at", order: "asc" } });
  if (list.error) throw list.error;
  const stale = list.data.filter(f => /^[0-9a-f-]{36}\.pdf$/.test(f.name)
    && Date.parse(f.created_at ?? "") < Date.now() - 10 * 60000).map(f => f.name);
  if (stale.length && (await storage.remove(stale)).error) throw new Error("Temporary file cleanup failed");
  const deadline = Date.now() + 240000;
  let processed = 0;
  while (processed < 5 && Date.now() + 70000 < deadline) {
    const next = await admin.rpc("claim_network_cv");
    if (next.error) throw next.error;
    const job = next.data?.[0];
    if (!job) break;
    if (!validCv(job.pdf)) throw new Error("Invalid CV");
    const path = job.scan_id + ".pdf";
    const upload = await storage.upload(path, Buffer.from(job.pdf, "base64"), {
      contentType: "application/pdf", upsert: false, cacheControl: "0",
    });
    if (upload.error) throw upload.error;
    try {
      await requestMalwareScan({
        objectType: "compliance_submission", objectId: job.scan_id,
        artifactKind: "network_cv", bucket, storagePath: path,
      }, Math.max(1000, deadline - Date.now()));
      processed++;
    } finally {
      if ((await storage.remove([path])).error) console.warn("Temporary CV removal scheduled for retry");
    }
  }
  return processed;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  if (!validCronRequest(req)) return json(res, 401, { error: "Unauthorised." });
  try {
    return json(res, 200, { processed: await scanPartnerCVs(getSupabaseAdmin()) });
  } catch {
    return json(res, 503, { error: "CV scan will be retried." });
  }
}
