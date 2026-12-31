import { setTimeout as delay } from "node:timers/promises";
import { PortalHttpError, type getSupabaseAdmin } from "./server.js";
import { requestMalwareScan } from "./scanner.js";
import { googleDriveArchiveConfigured } from "./googleDrive.js";

type Admin = ReturnType<typeof getSupabaseAdmin>;
type Review = {
  pending_final_storage_path: string | null;
  pending_certificate_storage_path: string | null;
  final_storage_path: string | null;
  certificate_storage_path: string | null;
  final_scan_status: string;
  certificate_scan_status: string;
  updated_at: string;
};

// The live scanner calls the portal back synchronously before replying.
// A disconnected invocation can be reclaimed after its 300 s function limit.
export function signedPackState(version: Review, now = Date.now()) {
  if (
    !version.pending_final_storage_path ||
    !version.pending_certificate_storage_path ||
    version.final_storage_path ||
    version.certificate_storage_path
  )
    return null;
  const results = [version.final_scan_status, version.certificate_scan_status];
  if (results.includes("infected")) return "blocked";
  if (
    results.includes("failed") ||
    now - Date.parse(version.updated_at) >= 300_000
  )
    return "retry";
  return "scanning";
}

// Publish only the current, fully cleared pair. This also reconciles an
// interrupted callback on a retry without repeating an upload to Drive.
export async function publishContractPack(admin: Admin, id: string) {
  const { data: row, error } = await admin
    .from("contract_versions")
    .select(
      "contract_id, pending_final_storage_path, pending_certificate_storage_path, drive_source_file_id, drive_final_file_id, drive_certificate_file_id",
    )
    .eq("id", id)
    .eq("malware_scan_status", "clean")
    .not("locked_at", "is", null)
    .eq("final_scan_status", "clean")
    .eq("certificate_scan_status", "clean")
    .is("superseded_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!row?.pending_final_storage_path || !row.pending_certificate_storage_path)
    return false;
  const { data: latest, error: latestError } = await admin
    .from("contract_versions")
    .select("id")
    .eq("contract_id", row.contract_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  if (latestError) throw latestError;
  if (latest.id !== id) return false;
  const now = new Date().toISOString();
  const synced = Boolean(
    row.drive_source_file_id &&
      row.drive_final_file_id &&
      row.drive_certificate_file_id,
  );
  const { error: saveError } = await admin
    .from("contract_versions")
    .update({
      final_storage_path: row.pending_final_storage_path,
      certificate_storage_path: row.pending_certificate_storage_path,
      signed_at: now,
      drive_sync_status: !googleDriveArchiveConfigured()
        ? "not_configured"
        : synced
          ? "synced"
          : "pending",
      drive_synced_at: synced ? now : null,
      updated_at: now,
    })
    .eq("id", id)
    .eq("final_scan_status", "clean")
    .eq("certificate_scan_status", "clean")
    .eq("pending_final_storage_path", row.pending_final_storage_path)
    .eq(
      "pending_certificate_storage_path",
      row.pending_certificate_storage_path,
    )
    .is("superseded_at", null)
    .select("id")
    .single();
  if (saveError) throw saveError;
  const { error: contractError } = await admin
    .from("contracts")
    .update({ status: "completed", updated_at: now })
    .eq("id", row.contract_id)
    .in("status", ["security_review", "partially_signed"]);
  if (contractError) throw contractError;
  return true;
}

export async function scanContractPack(
  admin: Admin,
  versionId: string,
  paths: { final: string; certificate: string },
) {
  // Budget both scans and a possible transient retry inside one invocation.
  const deadline = Date.now() + 260_000;
  async function current() {
    const { data, error } = await admin
      .from("contract_versions")
      .select(
        "final_scan_status, certificate_scan_status, final_storage_path, certificate_storage_path",
      )
      .eq("id", versionId)
      .eq("pending_final_storage_path", paths.final)
      .eq("pending_certificate_storage_path", paths.certificate)
      .is("superseded_at", null)
      .single();
    if (error || !data)
      throw new PortalHttpError(
        409,
        "The signed pack changed. Refresh the register.",
      );
    return data;
  }

  let version = await current();
  // One ClamAV process per pack at a time. Never assume a successful HTTP
  // request is a clearance, or that a lost response means the scan failed.
  for (const kind of ["final", "certificate"] as const) {
    const column =
      kind === "final" ? "final_scan_status" : "certificate_scan_status";
    if (version[column] === "clean") continue;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (version[column] !== "pending" || Date.now() >= deadline) break;
      try {
        await requestMalwareScan(
          {
            objectType: "contract_artifact",
            objectId: versionId,
            bucket: "contract-documents",
            storagePath: paths[kind],
            artifactKind: kind,
          },
          deadline - Date.now(),
        );
      } catch (error) {
        if (!(error instanceof PortalHttpError)) throw error;
        if (error.status !== 502) break;
      }
      version = await current();
      if (
        version[column] !== "pending" ||
        attempt !== 0 ||
        Date.now() + 5000 >= deadline
      )
        break;
      await delay(1500);
      version = await current();
    }
    if (version[column] === "pending") {
      const { error } = await admin
        .from("contract_versions")
        .update({ [column]: "failed", updated_at: new Date().toISOString() })
        .eq("id", versionId)
        .eq(column, "pending")
        .eq("pending_final_storage_path", paths.final)
        .eq("pending_certificate_storage_path", paths.certificate)
        .is("final_storage_path", null);
      if (error) throw error;
      version = await current();
    }
    if (version[column] === "infected") return "blocked";
    if (version[column] !== "clean") return "scan_retry_needed";
  }
  if (version.final_storage_path && version.certificate_storage_path)
    return "completed";
  return (await publishContractPack(admin, versionId))
    ? "completed"
    : "security_review";
}
