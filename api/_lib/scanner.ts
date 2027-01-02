import { setTimeout as delay } from "node:timers/promises";
import { getSupabaseAdmin, PortalHttpError } from "./server.js";

export type ScanObjectType =
  | "document_version"
  | "compliance_submission"
  | "signature_artifact"
  | "contract_version"
  | "supplier_service_record"
  | "contract_artifact";

export interface ScanRequest {
  objectType: ScanObjectType;
  objectId: string;
  bucket: string;
  storagePath: string;
  artifactKind?: "final" | "certificate" | "network_cv";
}

export function scannerConfigured() {
  return Boolean(
    process.env.MALWARE_SCAN_PROVIDER?.trim() &&
      process.env.MALWARE_SCAN_SERVICE_URL?.trim() &&
      process.env.MALWARE_SCAN_TRIGGER_SECRET?.trim() &&
      process.env.MALWARE_SCAN_CALLBACK_SECRET?.trim(),
  );
}

type Admin = ReturnType<typeof getSupabaseAdmin>;
type Lease = { lease_id: string; submission_id: string | null; storage_path: string | null };

async function claim(admin: Admin, evidence: boolean): Promise<Lease | undefined> {
  const result = await admin.rpc("claim_portal_scan", { pick_evidence: evidence });
  if (result.error) throw result.error;
  return result.data?.[0];
}

function configuration() {
  const serviceUrl = process.env.MALWARE_SCAN_SERVICE_URL?.trim();
  const triggerSecret = process.env.MALWARE_SCAN_TRIGGER_SECRET?.trim();
  if (!scannerConfigured() || !serviceUrl || !triggerSecret) {
    throw new PortalHttpError(
      503,
      "The security scanner is not available. The file remains safely quarantined.",
    );
  }
  return { url: serviceUrl.replace(/\/+$/, "") + "/scan", triggerSecret };
}

const incomplete = () => new PortalHttpError(
  502, "The security scanner could not complete. The file remains safely quarantined.",
);

async function send(
  admin: Admin, lease: Lease, scan: ScanRequest, deadline: number,
  config: ReturnType<typeof configuration>,
) {
  let response: Response;
  try {
    response = await fetch(config.url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.triggerSecret}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(scan),
      signal: AbortSignal.timeout(Math.max(1, deadline - Date.now())),
    });
  } catch {
    // A disconnected request can still be running in Cloud Run. Keep its slot
    // reserved until expiry instead of starting another ClamAV process.
    throw incomplete();
  }
  const release = await admin.rpc("release_portal_scan", { lease: lease.lease_id });
  if (release.error || release.data === "stale") throw incomplete();
  return { ok: response.ok, state: release.data };
}

// Interactive signing and service records share the same scanner as evidence.
// Include time spent waiting for the lease in the caller's function budget.
export async function requestMalwareScan(scan: ScanRequest, timeoutMs = 285_000) {
  const config = configuration();
  const admin = getSupabaseAdmin();
  const deadline = Date.now() + Math.min(timeoutMs, 285_000);
  while (Date.now() < deadline) {
    const lease = await claim(admin, false);
    if (lease) {
      const result = await send(admin, lease, scan, deadline, config);
      if (!result.ok || result.state !== "released") throw incomplete();
      return;
    }
    await delay(Math.min(1800, Math.max(0, deadline - Date.now())));
  }
  throw incomplete();
}

// A durable job is created with each compliance submission, even if the user's
// request disconnects. The callback's database verdict is authoritative.
export async function scanQueuedEvidence(admin: Admin) {
  const config = configuration();
  const deadline = Date.now() + 275_000;
  let finished = 0, retried = 0;
  while (Date.now() + 65_000 < deadline && finished + retried < 20) {
    const lease = await claim(admin, true);
    if (!lease) break;
    if (!lease.submission_id || !lease.storage_path) throw incomplete();
    const result = await send(admin, lease, {
      objectType: "compliance_submission",
      objectId: lease.submission_id,
      bucket: "consultant-compliance",
      storagePath: lease.storage_path,
    }, deadline, config);
    if (result.state === "finished") finished++;
    else if (result.state === "retry") retried++;
    else throw incomplete();
    // Give interactive requests a chance to acquire the slot between jobs.
    await delay(2000);
  }
  return { finished, retried };
}
