import { describe, expect, it } from "vitest";
import type { AdminSigningItem } from "./portalApi";
import { signingOverview } from "./signingOverview";

const pending: AdminSigningItem = {
  id: "document",
  consultantId: "person",
  consultantName: "QA Manager",
  consultantEmail: "quality@example.invalid",
  assignmentId: "project",
  documentSlug: "sow",
  title: "Statement of Work",
  versionLabel: "1.0",
  status: "awaiting_deepbridge",
  providerStatus: "consultant_signed",
  publicationReady: true,
};

describe("signing counts and the administrator review queue", () => {
  it("uses the current assignments and their actual consultants", () => {
    const other = { ...pending, id: "other", consultantName: "Other", title: "Charter" };
    const overview = signingOverview([
      { ...pending, id: "old", status: "superseded", providerStatus: "completed" },
      { ...pending, id: "complete", status: "completed", providerStatus: "completed" },
      { ...pending, id: "sent", status: "ready_to_sign", providerStatus: "sent" },
      pending,
      other,
    ]);
    expect(overview).toEqual({ total: 4, signed: 1, awaiting: [pending, other] });
  });

  it("does not invent a Statement of Work or a fixed total", () => {
    expect(signingOverview([])).toEqual({ total: 0, signed: 0, awaiting: [] });
    expect(signingOverview([{ ...pending, status: "completed" }]))
      .toEqual({ total: 1, signed: 1, awaiting: [] });
  });

  it.each([
    "completed", "consultant_upload_security_review", "security_review",
    "countersign_source_security_review_failed", "security_review_retry_needed",
  ])("prevents a false countersignature during %s", (providerStatus) => {
    expect(signingOverview([{ ...pending, providerStatus }]).awaiting).toEqual([]);
  });

  it("does not offer review until the certificate clears scanning", () => {
    expect(signingOverview([{ ...pending, certificateScanStatus: "pending" }]).awaiting).toEqual([]);
  });
});
