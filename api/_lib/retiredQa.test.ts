import { createClient } from "@supabase/supabase-js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import projects from "../admin/assignments/list";
import consultants from "../admin/consultants/list";
import documents from "../admin/documents/catalogue";
import organisations from "../admin/organisations/list";
import signing from "../admin/signing/catalogue";
import snapshot from "../portal/snapshot";
import services from "../service-records/list";
import * as server from "./server";
import { retiredQa } from "./retiredQa";

// Exercise the real PostgREST query builder with an isolated HTTP transport.
const calls: URL[] = [];
const client = createClient("https://portal.example.invalid", "local-test", {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      calls.push(url);
      expect(init?.method).toBe("GET");
      return Response.json(url.searchParams.get("id") === "eq.actor" ? { id: "actor" } : []);
    },
  },
});

function actor(role: "admin" | "consultant") {
  return { profile: { role }, user: { id: "actor" }, accessToken: "local" } as server.PortalServerUser;
}

async function load(handler: typeof snapshot) {
  const res = { setHeader: vi.fn(), end: vi.fn() } as unknown as ServerResponse;
  await handler({ method: "GET" } as IncomingMessage, res);
  expect(res.statusCode).toBe(200);
}

function query(table: string) {
  const call = calls.find((url) => url.pathname.endsWith("/" + table));
  expect(call, table).toBeDefined();
  return call!.searchParams;
}

describe("retired portal rehearsals", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.spyOn(server, "getSupabaseForUser").mockReturnValue(client);
    vi.spyOn(server, "getSupabaseAdmin").mockReturnValue(client);
    vi.spyOn(server, "requirePortalUser").mockResolvedValue(actor("admin"));
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [projects, "assignments", "id", retiredQa.projects],
    [consultants, "portal_profiles", "id", retiredQa.consultants],
    [documents, "documents", "id", retiredQa.documents],
    [organisations, "organisations", "id", retiredQa.organisations],
    [signing, "assigned_documents", "consultant_id", retiredQa.consultants],
  ] as const)("filters only the designated IDs in %s (%s)", async (handler, table, column, list) => {
    await load(handler);
    const params = query(table);
    expect(params.get(column)).toBe("not.in." + list);
    for (const key of ["full_name", "email", "legal_name", "title", "access_status", "status", "active"]) {
      expect(params.has(key)).toBe(false);
    }
  });

  it("excludes the retired upload and keeps the consultant's own service records scoped", async () => {
    vi.mocked(server.requirePortalUser).mockResolvedValue(actor("consultant"));
    await load(services);
    const params = query("supplier_service_records");
    expect(params.get("id")).toBe("neq." + retiredQa.supplierUpload);
    expect(params.get("status")).toBe("eq.submitted");
    expect(params.get("consultant_id")).toBe("eq.actor");
  });

  it("filters the admin snapshot before pagination without filtering the audit feed", async () => {
    await load(snapshot);
    expect(query("portal_assignment_summary").get("id")).toBe("not.in." + retiredQa.projects);
    for (const table of ["portal_compliance_summary", "onboarding_tasks"]) {
      expect(query(table).get("consultant_id")).toBe("not.in." + retiredQa.consultants);
    }
    expect([...query("audit_events").keys()].sort()).toEqual(["limit", "order", "select"]);
    expect(server.getSupabaseAdmin).not.toHaveBeenCalled();
  });

  it("keeps consultant onboarding on its existing user-scoped view", async () => {
    vi.mocked(server.requirePortalUser).mockResolvedValue(actor("consultant"));
    await load(snapshot);
    expect(query("portal_onboarding_summary").get("select")).toBe("*");
    expect(calls.some((url) => url.pathname.endsWith("/onboarding_tasks"))).toBe(false);
    expect(server.getSupabaseAdmin).not.toHaveBeenCalled();
  });
});
