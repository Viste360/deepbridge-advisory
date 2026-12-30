import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { networkHandler } from "../api/_lib/network";
import { PortalHttpError } from "../api/_lib/server";
import { consentVersion, parseRegistration } from "../shared/network";
import { findRoles, networkRoles, rolesById } from "../shared/networkRoles";
import { createPreviewDatabase } from "./network-preview.mjs";

const registration = {
  name: "Test Specialist", email: "Example@example.invalid", currentLocation: "München, DE",
  roles: ["cfo", "ewm-tm", "pp-qm"], languages: ["de", "en", "es"], otherLanguages: "",
  otherRole: "", language: "de", availability: "month", mode: "hybrid", consent: true,
  consentVersion, linkedin: "https://www.linkedin.com/in/example/?tracking=remove", message: "Production planning",
};
const filter = { action: "search", role: "", language: "", availability: "", query: "", page: 0, shortlisted: false };
const headers = { host: "localhost", origin: "http://localhost", "content-type": "application/json" };

function call(handler, body, overrides = {}) {
  const request = { method: "POST", headers, body, ...overrides };
  const response = { setHeader: vi.fn(), end: vi.fn() };
  return handler(request, response).then(() => ({
    status: response.statusCode, data: JSON.parse(response.end.mock.calls[0][0]),
  }));
}

describe("network signup", () => {
  it("uses unique shared identifiers and translates every specialism", () => {
    expect(rolesById.size).toBe(networkRoles.length);
    for (const role of networkRoles) {
      expect(role.id).toMatch(/^[a-z0-9-]+$/);
      for (const locale of ["en", "de", "es"]) expect(role[locale]).toBeTruthy();
    }
  });
  it.each([["EWM TM", "ewm-tm"], ["CFO", "cfo"], ["logistica", "logistics"], ["Planungscluster", "planning"],
    ["supply chain planning", "planning-ba"], ["PP/QM", "pp-qm"], ["Power BI", "bi"]])("searches all languages for %s", (term, role) => {
    expect(findRoles(term).flatMap(group => group.roles.map(item => item.id))).toContain(role);
  });
  it("accepts only expected fields and removes tracking parameters", () => {
    const { profile, errors } = parseRegistration({ ...registration, shortlisted: true });
    expect(errors).toEqual({});
    expect(profile.email).toBe("example@example.invalid");
    expect(profile.linkedin).toBe("https://www.linkedin.com/in/example/");
    expect(profile).not.toHaveProperty("shortlisted");
  });
  it.each([
    { email: "invalid" }, { consent: "true" }, { consentVersion: "old" }, { language: "unknown" },
    { languages: [] }, { languages: ["other"] }, { roles: ["other"] }, { roles: ["unknown"] },
    { roles: ["cfo", "cio", "pp", "co"] }, { availability: "later?" }, { mode: "" },
    { linkedin: "https://example.invalid/in/test" }, { name: "" }, { message: "x".repeat(1801) },
  ])("rejects invalid profile %#", update => {
    expect(Object.keys(parseRegistration({ ...registration, ...update }).errors).length).toBeGreaterThan(0);
  });
  it("requires validated opt-in before writing and cannot select a management operation", async () => {
    const service = { authorize: vi.fn(), run: vi.fn() };
    const register = networkHandler(false, service);
    for (const partial of [{ consent: false }, { _gotcha: "filled" }]) {
      expect((await call(register, { ...registration, ...partial })).status).toBe(422);
    }
    expect((await call(register, registration, { method: "GET" })).status).toBe(405);
    expect((await call(register, registration, { headers: { ...headers, origin: "https://example.invalid" } })).status).toBe(403);
    expect(service.run).not.toHaveBeenCalled();
    await call(register, { ...registration, action: "search" });
    expect(service.run).toHaveBeenCalledWith("register_network_profile", parseRegistration(registration).profile);
  });
  it("requests administrator verification before search or changes", async () => {
    const service = { authorize: vi.fn().mockRejectedValue(new PortalHttpError(403, "Restricted")), run: vi.fn() };
    for (const action of ["search", "remove", "shortlist"]) {
      expect((await call(networkHandler(true, service), { ...filter, action })).status).toBe(403);
    }
    expect(service.authorize).toHaveBeenCalledWith(expect.anything(), expect.anything(), true);
    expect(service.run).not.toHaveBeenCalled();
  });
  it("preserves throttling and suppresses raw service errors", async () => {
    const service = { authorize: vi.fn().mockRejectedValueOnce(new PortalHttpError(429, "Slow down")), run: vi.fn().mockRejectedValue(new Error(registration.email)) };
    const handler = networkHandler(false, service);
    expect((await call(handler, registration)).status).toBe(429);
    const failed = await call(handler, registration);
    expect(failed.status).toBe(503);
    expect(JSON.stringify(failed)).not.toContain(registration.email);
  });
});

describe("private PostgreSQL talent pool", () => {
  let db, register, manage;
  beforeAll(async () => {
    const database = await createPreviewDatabase();
    db = database.db;
    const service = { authorize: async () => {}, run: database.run };
    register = networkHandler(false, service);
    manage = networkHandler(true, service);
  }, 30000);
  afterAll(async () => { await db?.close(); });

  it.each(["anon", "authenticated"])("denies direct reads, writes and both RPCs for %s", async role => {
    const { rows } = await db.query(`select
      has_table_privilege($1, 'public.network_profiles', 'select, insert, update, delete') as allowed,
      has_function_privilege($1, 'public.register_network_profile(jsonb)', 'execute') as signup,
      has_function_privilege($1, 'public.manage_network_profiles(jsonb)', 'execute') as management,
      relrowsecurity as rls from pg_class where oid = 'public.network_profiles'::regclass`, [role]);
    expect(rows[0]).toEqual({ allowed: false, signup: false, management: false, rls: true });
  });

  it("stores, filters, shortlists and removes one profile without disclosing or overwriting duplicates", async () => {
    const receipt = await call(register, registration);
    expect(receipt).toEqual({ status: 202, data: { accepted: true } });
    expect(await call(register, { ...registration, name: "Replacement", email: registration.email.toLowerCase() })).toEqual(receipt);
    const { data } = await call(manage, { ...filter, role: "ewm-tm", language: "de", query: "Finanzleitung", availability: "month" });
    expect(data.total).toBe(1);
    const profile = data.profiles[0];
    expect(profile.name).toBe(registration.name);
    expect(profile.consentVersion).toBe(consentVersion);
    expect(Date.parse(profile.expiresAt) - Date.parse(profile.registeredAt)).toBeGreaterThanOrEqual(365 * 86400000);
    expect((await call(manage, { ...filter, language: "fr" })).data.total).toBe(0);
    expect((await call(manage, { ...filter, shortlisted: true })).data.total).toBe(0);
    expect((await call(manage, { action: "shortlist", id: profile.id, selected: true })).data.ok).toBe(true);
    expect((await call(manage, { ...filter, shortlisted: true })).data.total).toBe(1);
    expect((await call(manage, { action: "remove", id: profile.id })).data.ok).toBe(true);
    expect((await call(manage, filter)).data.total).toBe(0);
  });
  it("excludes expired profiles and permits registration again after expiry", async () => {
    await call(register, registration);
    await db.exec("reset role; update public.network_profiles set expires_at = now() - interval '1 second'; set role service_role;");
    expect((await call(manage, filter)).data.total).toBe(0);
    await call(register, { ...registration, name: "Fresh consent" });
    expect((await call(manage, filter)).data.profiles[0].name).toBe("Fresh consent");
  });
});
