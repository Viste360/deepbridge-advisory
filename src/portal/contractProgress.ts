import type { AdminContract } from "./portalApi";

const contractStatusLabels: Record<string, string> = {
  draft: "Draft",
  security_review: "Security scan",
  ready_to_sign: "Ready to sign",
  out_for_signature: "Out for signature",
  partially_signed: "Signing in progress",
  completed: "Completed",
  blocked: "Blocked",
  superseded: "Superseded",
  archived: "Archived",
};

export function contractProgress(contract: AdminContract) {
  const version = contract.versions[0];
  const pack = version?.signedPackState;
  const firstSignature =
    contract.contractType === "intercompany" &&
    contract.status === "partially_signed" &&
    version?.intermediateAvailable &&
    version.signatureEvents.length === 1 &&
    version.signatureEvents[0].signingOrder === 1 &&
    version.signatureEvents[0].eventRole === "signature";
  const label =
    pack === "blocked"
      ? "Unsafe signed pack blocked"
      : pack === "retry"
        ? "Signed pack scan interrupted"
        : pack === "scanning"
          ? "Signed pack scanning"
          : firstSignature
            ? "First signature complete"
            : contractStatusLabels[contract.status] ||
              contract.status.replaceAll("_", " ");
  const canSign =
    !pack &&
    version?.locked &&
    version.scanStatus === "clean" &&
    contract.requiresSignature &&
    !version.finalAvailable &&
    (firstSignature ||
      ["ready_to_sign", "out_for_signature"].includes(contract.status));
  const detail =
    pack === "blocked"
      ? "Replace the unsafe files with a new version."
      : pack === "retry"
        ? "Both PDFs are held securely. Retry the scan without uploading again."
        : pack === "scanning"
          ? "The signed PDF and audit trail are under review."
          : contract.status === "completed"
            ? "Signing complete"
            : canSign && contract.contractType === "intercompany"
              ? firstSignature
                ? `${contract.counterparty.name} countersignature required`
                : `${contract.owner.name} signature required`
              : canSign
                ? "DeepBridge signature required"
                : "";
  return { pack, firstSignature, label, detail, canSign };
}

export function contractNeedsRefresh(contract: AdminContract) {
  const version = contract.versions[0];
  if (version?.signedPackState) return version.signedPackState === "scanning";
  return (
    contract.status === "security_review" ||
    version?.driveSyncStatus === "pending"
  );
}

export function packResultMessage(reference: string, status: string) {
  if (status === "completed")
    return `${reference} passed both scans. The signed PDF and audit trail are available.`;
  if (status === "blocked")
    return `${reference} has an unsafe file. The signed pack remains blocked.`;
  if (status === "scan_retry_needed")
    return `${reference} is in quarantine. Retry the signed pack scan without uploading again.`;
  return `${reference} is awaiting both signed pack checks.`;
}
