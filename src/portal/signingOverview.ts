import type { AdminSigningItem } from "./portalApi";

// The signing catalogue contains past versions as well as current assignments.
// Only show a countersignature when the signing page can offer it for review.
export function signingOverview(items: AdminSigningItem[]) {
  const current = items.filter((item) => item.status !== "superseded");
  return {
    total: current.length,
    signed: current.filter((item) => item.status === "completed").length,
    awaiting: current.filter((item) =>
      item.status === "awaiting_deepbridge" &&
      item.providerStatus !== "completed" &&
      !item.providerStatus?.includes("security_review") &&
      !isFinalSecurityCheck(item),
    ),
  };
}

export function isFinalSecurityCheck(item: AdminSigningItem) {
  if (item.status === "completed" || item.providerStatus === "completed")
    return false;
  if (
    item.providerStatus?.includes("source_security_review") ||
    item.providerStatus === "consultant_upload_security_review"
  )
    return false;
  return (
    item.providerStatus === "security_review" ||
    item.providerStatus === "security_review_retry_needed" ||
    item.providerStatus === "security_review_failed" ||
    item.certificateScanStatus === "pending" ||
    item.certificateScanStatus === "failed" ||
    item.certificateScanStatus === "infected"
  );
}
