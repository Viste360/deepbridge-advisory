import { validCronRequest } from "../_lib/cronAuth.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { scanQueuedEvidence } from "../_lib/scanner.js";
import { getSupabaseAdmin, json } from "../_lib/server.js";

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== "GET") return json(response, 405, { error: "Method not allowed." });
  if (!validCronRequest(request)) return json(response, 401, { error: "Unauthorised." });
  try {
    const result = await scanQueuedEvidence(getSupabaseAdmin());
    if (result.retried) console.warn("Evidence scans scheduled for retry", result.retried);
    return json(response, 200, result);
  } catch {
    return json(response, 503, { error: "Scan worker unavailable." });
  }
}
