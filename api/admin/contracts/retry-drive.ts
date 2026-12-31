import type { IncomingMessage, ServerResponse } from "node:http";
import {
  getSupabaseAdmin,
  handleApiError,
  json,
  PortalHttpError,
  readJsonBody,
  requestContext,
  requirePortalUser,
} from "../../_lib/server.js";
import { googleDriveArchiveConfigured } from "../../_lib/googleDrive.js";
import { runDriveArchive } from "../../_lib/driveArchive.js";

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return json(response, 405, { error: "Method not allowed." });
  }
  try {
    const actor = await requirePortalUser(request, response, "admin");
    const body = await readJsonBody(request);
    const versionId =
      typeof body.versionId === "string" ? body.versionId : "";
    if (!/^[0-9a-f-]{36}$/i.test(versionId))
      throw new PortalHttpError(400, "A valid contract version is required.");
    if (!googleDriveArchiveConfigured())
      throw new PortalHttpError(
        503,
        "Google Drive archiving is not configured yet.",
      );
    const admin = getSupabaseAdmin();
    // Manual retries and scheduled jobs use the same lease and reserved file ID.
    const { copiedFiles } = await runDriveArchive(admin, versionId);
    const { data: version, error } = await admin.from("contract_versions")
      .select("contract_id,drive_sync_status").eq("id", versionId).maybeSingle();
    if (error) throw error;
    if (!version) throw new PortalHttpError(404, "Contract version not found.");
    const complete = version.drive_sync_status === "synced";
    await admin.from("audit_events").insert({
      actor_id: actor.user.id,
      actor_label: actor.profile.full_name,
      action: "contract_drive_archive_retried",
      object_type: "contract_version",
      object_id: versionId,
      ...requestContext(request),
      metadata: { contract_id: version.contract_id, complete },
    });
    return json(response, 200, {
      synced: complete,
      copiedFiles,
    });
  } catch (error) {
    return handleApiError(response, error);
  }
}
