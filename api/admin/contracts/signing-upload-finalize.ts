import type { IncomingMessage, ServerResponse } from "node:http";
import {
  enforceRateLimit,
  getSupabaseAdmin,
  handleApiError,
  json,
  PortalHttpError,
  readJsonBody,
  requestContext,
  requirePortalUser,
} from "../../_lib/server.js";
import { scanContractPack, signedPackState } from "../../_lib/contractPack.js";
import { googleDriveArchiveConfigured } from "../../_lib/googleDrive.js";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

function clean(value: unknown, maximum: number) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

async function storedObjectExists(
  admin: ReturnType<typeof getSupabaseAdmin>,
  storagePath: string,
) {
  const parts = storagePath.split("/");
  const filename = parts.pop() ?? "";
  const { data, error } = await admin.storage
    .from("contract-documents")
    .list(parts.join("/"), { search: filename, limit: 1 });
  if (error) throw error;
  return Boolean(data?.some((item) => item.name === filename));
}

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
    const contractId = clean(body.contractId, 36);
    const versionId = clean(body.versionId, 36);
    const retry = body.retry === true;
    if (!uuidPattern.test(contractId) || !uuidPattern.test(versionId))
      throw new PortalHttpError(400, "Invalid contract version.");
    await enforceRateLimit(
      request,
      actor.user.id,
      "contract_pack_review",
      20,
      3_600,
    );
    const admin = getSupabaseAdmin();
    const { data: version, error: lookupError } = await admin
      .from("contract_versions")
      .select(
        "id, updated_at, locked_at, malware_scan_status, final_storage_path, certificate_storage_path, pending_final_storage_path, pending_certificate_storage_path, final_scan_status, certificate_scan_status, contracts!inner(status, requires_signature)",
      )
      .eq("contract_id", contractId)
      .eq("id", versionId)
      .is("superseded_at", null)
      .single();
    if (lookupError || !version)
      throw new PortalHttpError(404, "Contract version not found.");
    const contract = Array.isArray(version.contracts)
      ? version.contracts[0]
      : version.contracts;
    const state = signedPackState(version);
    if (
      !contract?.requires_signature ||
      !version.locked_at ||
      version.malware_scan_status !== "clean" ||
      version.final_storage_path ||
      version.certificate_storage_path ||
      (retry
        ? state !== "retry" ||
          !["security_review", "partially_signed", "blocked"].includes(
            contract.status,
          )
        : version.pending_final_storage_path ||
          version.pending_certificate_storage_path ||
          !["ready_to_sign", "out_for_signature", "partially_signed"].includes(
            contract.status,
          ))
    )
      throw new PortalHttpError(
        409,
        "This version cannot start a signed pack scan. Refresh the register.",
      );

    // A retry only ever uses the immutable pair already held in quarantine.
    const finalPath = clean(
      retry ? version.pending_final_storage_path : body.finalPath,
      500,
    );
    const certificatePath = clean(
      retry ? version.pending_certificate_storage_path : body.certificatePath,
      500,
    );
    const base = `signed/${contractId}/${versionId}/`;
    const validPath = (path: string, kind: string) =>
      path.startsWith(base + kind + "-") &&
      path.endsWith(".pdf") &&
      uuidPattern.test(path.slice(base.length + kind.length + 1, -4));
    if (
      !validPath(finalPath, "final") ||
      !validPath(certificatePath, "certificate")
    )
      throw new PortalHttpError(400, "Invalid signed contract paths.");
    const [finalExists, certificateExists] = await Promise.all([
      storedObjectExists(admin, finalPath),
      storedObjectExists(admin, certificatePath),
    ]);
    if (!finalExists || !certificateExists)
      throw new PortalHttpError(
        409,
        "The signed contract pack could not be verified.",
      );
    const now = new Date().toISOString();
    const { data: claimed, error } = await admin
      .from("contract_versions")
      .update({
        pending_final_storage_path: finalPath,
        pending_certificate_storage_path: certificatePath,
        final_scan_status:
          retry && version.final_scan_status === "clean" ? "clean" : "pending",
        certificate_scan_status:
          retry && version.certificate_scan_status === "clean"
            ? "clean"
            : "pending",
        drive_sync_status: googleDriveArchiveConfigured()
          ? "pending"
          : "not_configured",
        drive_synced_at: null,
        updated_at: now,
      })
      .eq("id", versionId)
      .eq("contract_id", contractId)
      .eq("updated_at", version.updated_at)
      .is("superseded_at", null)
      .is("final_storage_path", null)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!claimed)
      throw new PortalHttpError(
        409,
        "Another review has started. Refresh the register.",
      );
    const { data: changed, error: changeError } = await admin
      .from("contracts")
      .update({ status: "security_review", updated_at: now })
      .eq("id", contractId)
      .eq("status", contract.status)
      .select("id")
      .maybeSingle();
    if (changeError) throw changeError;
    if (!changed)
      throw new PortalHttpError(
        409,
        "The contract status changed during upload.",
      );
    await admin.from("audit_events").insert({
      actor_id: actor.user.id,
      actor_label: actor.profile.full_name,
      action: retry
        ? "contract_signed_pack_scan_retried"
        : "contract_signed_pack_uploaded",
      object_type: "contract_version",
      object_id: versionId,
      ...requestContext(request),
      metadata: { contract_id: contractId },
    });
    const status = await scanContractPack(admin, versionId, {
      final: finalPath,
      certificate: certificatePath,
    });
    if (status === "scan_retry_needed") {
      await admin.from("audit_events").insert({
        actor_id: actor.user.id,
        actor_label: actor.profile.full_name,
        action: "contract_signed_pack_scan_interrupted",
        object_type: "contract_version",
        object_id: versionId,
        ...requestContext(request),
        metadata: { contract_id: contractId },
      });
    }
    return json(response, status === "completed" ? 200 : 202, { status });
  } catch (error) {
    return handleApiError(response, error);
  }
}
