import { beforeEach, describe, expect, it, vi } from "vitest";
import { scanContractPack, signedPackState } from "./contractPack.js";
import { requestMalwareScan } from "./scanner.js";
import { PortalHttpError } from "./server.js";

vi.mock("./scanner.js", () => ({ requestMalwareScan: vi.fn() }));
vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn() }));
const scan = vi.mocked(requestMalwareScan);
const paths = {
  final: "signed/final.pdf",
  certificate: "signed/certificate.pdf",
};
const pair = {
  pending_final_storage_path: paths.final,
  pending_certificate_storage_path: paths.certificate,
  final_storage_path: null,
  certificate_storage_path: null,
  final_scan_status: "pending",
  certificate_scan_status: "pending",
  updated_at: new Date(0).toISOString(),
};

function fixture() {
  const version = { ...pair } as Record<string, unknown>;
  const admin = {
    from() {
      let update: Record<string, unknown> | undefined;
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        is() {
          if (update) Object.assign(version, update);
          return this;
        },
        update(fields: Record<string, unknown>) {
          update = fields;
          return this;
        },
        single() {
          return { data: { ...version } };
        },
      };
    },
  } as unknown as Parameters<typeof scanContractPack>[0];
  const finish = (kind: string) => {
    version[kind + "_scan_status"] = "clean";
    if (
      version.final_scan_status === "clean" &&
      version.certificate_scan_status === "clean"
    ) {
      version.final_storage_path = paths.final;
      version.certificate_storage_path = paths.certificate;
    }
  };
  return {
    version,
    finish,
    run: () => scanContractPack(admin, "version", paths),
  };
}
describe("signed PDF quarantine", () => {
  beforeEach(() => {
    scan.mockReset();
  });
  it("offers recovery for an abandoned review, never for a cleared or infected pair", () => {
    expect(signedPackState(pair, 299999)).toBe("scanning");
    expect(signedPackState(pair, 300000)).toBe("retry");
    expect(
      signedPackState({ ...pair, certificate_scan_status: "failed" }, 10),
    ).toBe("retry");
    expect(
      signedPackState({
        ...pair,
        final_scan_status: "infected",
        certificate_scan_status: "failed",
      }),
    ).toBe("blocked");
    expect(
      signedPackState({ ...pair, pending_final_storage_path: null }),
    ).toBeNull();
    expect(
      signedPackState({
        ...pair,
        final_storage_path: paths.final,
        certificate_storage_path: paths.certificate,
      }),
    ).toBeNull();
  });
  it("serialises both scans and retries a transient 502 on the same path", async () => {
    const { finish, run } = fixture();
    const calls: string[] = [];
    scan.mockRejectedValueOnce(new PortalHttpError(502, "scanner interrupted"));
    scan.mockImplementation(async ({ artifactKind: kind }) => {
      calls.push("start " + kind);
      await Promise.resolve();
      finish(kind!);
      calls.push("end " + kind);
    });
    expect(await run()).toBe("completed");
    expect(scan.mock.calls.map(([r]) => r.storagePath)).toEqual([
      paths.final,
      paths.final,
      paths.certificate,
    ]);
    expect(calls).toEqual([
      "start final",
      "end final",
      "start certificate",
      "end certificate",
    ]);
  });
  it("trusts a recorded clean callback even when its HTTP response is lost", async () => {
    const { finish, run } = fixture();
    scan.mockImplementation(async (req) => {
      finish(req.artifactKind!);
      throw new PortalHttpError(502, "lost response");
    });
    expect(await run()).toBe("completed");
    expect(scan).toHaveBeenCalledTimes(2);
  });
  it("requires a real result, keeps both files quarantined and resumes only the missing scan", async () => {
    const { version, finish, run } = fixture();
    scan.mockImplementation(async (req) => {
      if (req.artifactKind === "final") finish("final");
    });
    expect(await run()).toBe("scan_retry_needed");
    expect(version).toMatchObject({
      final_scan_status: "clean",
      certificate_scan_status: "failed",
      final_storage_path: null,
      certificate_storage_path: null,
    });
    version.certificate_scan_status = "pending";
    scan
      .mockClear()
      .mockImplementation(async (req) => finish(req.artifactKind!));
    expect(await run()).toBe("completed");
    expect(scan.mock.calls.map(([r]) => r.storagePath)).toEqual([
      paths.certificate,
    ]);
  });
  it("stops immediately on a blocked file", async () => {
    const { version, run } = fixture();
    scan.mockImplementation(async () => {
      version.final_scan_status = "infected";
    });
    expect(await run()).toBe("blocked");
    expect(scan).toHaveBeenCalledTimes(1);
    expect(version.final_storage_path).toBeNull();
  });
});
