import { describe, expect, it } from "vitest";
import { contractNeedsRefresh, contractProgress } from "./contractProgress";
import type { AdminContract } from "./portalApi";

type Version = AdminContract["versions"][number];
function contract(
  overrides: Partial<Version> = {},
  status = "partially_signed",
) {
  return {
    contractType: "intercompany",
    status,
    requiresSignature: true,
    owner: { name: "Alpha" },
    counterparty: { name: "Beta" },
    versions: [
      {
        locked: true,
        scanStatus: "clean",
        finalScanStatus: "pending",
        certificateScanStatus: "pending",
        signatureEvents: [],
        ...overrides,
      },
    ],
  } as AdminContract;
}
const signature = {
  signingOrder: 1,
  eventRole: "signature",
} as Version["signatureEvents"][number];
describe("contract and signing registers", () => {
  it("only calls the first signature complete with the event and its intermediate PDF", () => {
    expect(contractProgress(contract()).label).not.toContain("First signature");
    expect(
      contractProgress(contract({ signatureEvents: [signature] })).canSign,
    ).toBe(false);
    const signed = contract({
      intermediateAvailable: true,
      signatureEvents: [signature],
    });
    expect(contractProgress(signed)).toMatchObject({
      label: "First signature complete",
      canSign: true,
      detail: "Beta countersignature required",
    });
    expect(contractNeedsRefresh(signed)).toBe(false);
  });
  it.each(["partially_signed", "security_review"])(
    "shows external scanning for %s",
    (status) => {
      const pack = contract({ signedPackState: "scanning" }, status);
      expect(contractProgress(pack)).toMatchObject({
        label: "Signed pack scanning",
        canSign: false,
      });
      expect(contractNeedsRefresh(pack)).toBe(true);
    },
  );
  it("does not mistake the default scan flags for a pending pair", () => {
    const ready = contract({}, "ready_to_sign");
    expect(contractProgress(ready)).toMatchObject({
      canSign: true,
      label: "Ready to sign",
    });
    expect(contractNeedsRefresh(ready)).toBe(false);
  });
  it("distinguishes recovery, an unsafe file and completed evidence", () => {
    expect(
      contractProgress(contract({ signedPackState: "retry" }, "blocked")),
    ).toMatchObject({ canSign: false, label: "Signed pack scan interrupted" });
    expect(
      contractProgress(contract({ signedPackState: "blocked" }, "blocked")),
    ).toMatchObject({ canSign: false, label: "Unsafe signed pack blocked" });
    expect(
      contractProgress(
        contract(
          { finalAvailable: true, certificateAvailable: true },
          "completed",
        ),
      ),
    ).toMatchObject({
      label: "Completed",
      detail: "Signing complete",
      canSign: false,
    });
  });
});
