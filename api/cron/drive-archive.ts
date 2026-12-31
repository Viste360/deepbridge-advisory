import { validCronRequest } from "../_lib/cronAuth.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { runDriveArchive } from "../_lib/driveArchive.js";
import { getSupabaseAdmin, json } from "../_lib/server.js";

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  if (request.method !== "GET") return json(response, 405, { error: "Method not allowed." });
  if (!validCronRequest(request)) return json(response, 401, { error: "Unauthorised." });
  try {
    const result = await runDriveArchive(getSupabaseAdmin());
    if (result.failed) console.warn("Drive archive jobs scheduled for retry", result.failed);
    return json(response, 200, result);
  } catch {
    return json(response, 503, { error: "Archive worker unavailable." });
  }
}
