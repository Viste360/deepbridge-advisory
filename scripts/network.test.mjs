import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { networkHandler } from "../api/_lib/network";
import { PortalHttpError } from "../api/_lib/server";
import { consentVersion, parseRegistration } from "../shared/network";
import { findRoles, networkRoles, rolesById } from "../shared/networkRoles";
import { opportunities } from "../shared/opportunities";
import { createPreviewDatabase } from "./network-preview.mjs";

const references = opportunities.map(item => item.reference).sort();
const invalidSelections = [null, references[0], {}, [1], [null], [references[0], "DB-AUTO-99"], [...references, references[0]]];
const registration = {
  businessType: "independent", businessName: "Example Advisory", registrationCountry: "DE", cover: "held", invoice: "yes",
  name: "Test Specialist", email: "Example@talent.example", currentLocation: "München, DE",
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
    expect(profile.email).toBe("example@talent.example");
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
  it("rejects malformed or unknown interests and filters before any RPC", async () => {
    const service = { authorize: vi.fn(), run: vi.fn() };
    for (const selection of invalidSelections) {
      expect((await call(networkHandler(false, service), { ...registration, opportunities: selection })).status).toBe(422);
    }
    for (const opportunity of [null, [], 1, "DB-AUTO-99"]) {
      expect((await call(networkHandler(true, service), { ...filter, opportunity })).status).toBe(400);
    }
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
  let db, register, manage, run;
  beforeAll(async () => {
    const database = await createPreviewDatabase();
    db = database.db;
    run = database.run;
    const service = { authorize: async () => {}, run };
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
    const tables = await db.query(`select relrowsecurity as rls,
      has_table_privilege($1, oid, 'select, insert, update, delete, truncate, references, trigger') as allowed
      from pg_class where oid in ('public.network_opportunities'::regclass, 'public.network_profile_opportunities'::regclass)`, [role]);
    expect(tables.rows).toEqual([{ rls: true, allowed: false }, { rls: true, allowed: false }]);
  });

  it("seeds the six trilingual references with the same specialisms as the form", async () => {
    const { rows } = await db.query(`select reference, role_id as role, title_en as en, title_de as de, title_es as es
      from public.network_opportunities order by reference`);
    expect(references).toEqual(["DB-AUTO-01", "DB-AUTO-02", "DB-AUTO-03", "DB-AUTO-04", "DB-AUTO-05", "DB-AUTO-06"]);
    expect(rows).toEqual(references.map(reference => {
      const { role, en, de, es } = opportunities.find(item => item.reference === reference);
      expect(rolesById.has(role)).toBe(true);
      return { reference, role, en, de, es };
    }));
  });

  it("keeps the catalogue read-only for the service and both RPCs security invoker", async () => {
    const { rows } = await db.query(`select
      has_table_privilege('service_role', 'public.network_opportunities', 'insert, update, delete, truncate') as edit_catalogue,
      has_table_privilege('service_role', 'public.network_profile_opportunities', 'update, delete, truncate') as change_links,
      exists (select 1 from pg_proc where prosecdef and oid in (
        'public.register_network_profile(jsonb)'::regprocedure,
        'public.manage_network_profiles(jsonb)'::regprocedure
      )) as definer`);
    expect(rows[0]).toEqual({ edit_catalogue: false, change_links: false, definer: false });
  });

  it("validates the complete selection and consent in PostgreSQL before creating any rows", async () => {
    for (const selection of invalidSelections) {
      await expect(run("register_network_profile", { ...registration, opportunities: selection }))
        .rejects.toThrow("Invalid opportunity selection");
    }
    await expect(run("register_network_profile", { ...registration, consent: false, opportunities: references }))
      .rejects.toThrow("Profile consent required");
    expect((await call(manage, filter)).data.total).toBe(0);
    expect((await db.query("select * from public.network_profile_opportunities")).rows).toEqual([]);
  });

  it("stores CVs atomically, enforces clearance and keeps bytes out of search until deletion", async () => {
    const cv = Buffer.from("%PDF-1.6\nPrivate partner CV\n%%EOF").toString("base64");
    const pdf = { ...registration, cv };
    for (const patch of [{ cover: "" }, { businessName: "" }, { invoice: "maybe" }, { businessType: "employee" },
      { registrationCountry: "" }, { cv: 42 }, { cv: "invalid" }, { cv: cv+"!" }, { cv: cv.repeat(90000) }, { consent: false }])
      expect((await call(register, { ...pdf, ...patch })).status).toBe(422);
    expect((await db.query("select * from public.network_cvs")).rows).toHaveLength(0);
    for (const role of ["anon", "authenticated"]) {
      const row = (await db.query(`select has_table_privilege($1,'public.network_cvs','select,update,insert,delete') as access,
        has_function_privilege($1,'public.read_network_cv(uuid)','execute') as download,
        has_function_privilege($1,'public.claim_network_cv()','execute') as scan`, [role])).rows[0];
      expect(row).toEqual({ access: false, download: false, scan: false });
    }
    await expect(run("register_network_profile", { ...pdf, consentVersion: "network-1.1" })).rejects.toThrow("CV consent required");
    expect(await call(register, pdf)).toEqual({ status: 202, data: { accepted: true } });
    const data = (await call(manage, { ...filter, query: "example advisory" })).data;
    expect(data.profiles).toHaveLength(1);
    expect(data.profiles[0]).toMatchObject({ cvStatus: "pending", invoice: "yes", cover: "held", businessType: "independent" });
    expect(JSON.stringify(data)).not.toContain(cv);
    const id = data.profiles[0].id;
    const download = async () => (await db.query("select public.read_network_cv($1) as cv", [id])).rows[0].cv;
    expect(await download()).toBeNull();
    const [lease] = (await db.query("select * from public.claim_network_cv()")).rows;
    expect(lease.pdf).toBe(cv);
    expect((await db.query("select * from public.claim_network_cv()")).rows).toHaveLength(0);
    await db.query("update public.network_cvs set state='clean', scanned_at=now() where scan_id=$1", [lease.scan_id]);
    expect(await download()).toBe(cv);
    await call(register, { ...pdf, cv: Buffer.from("%PDF-1.4\nReplacement\n%%EOF").toString("base64") });
    expect(await download()).toBe(cv);
    await call(manage, { action: "remove", id });
    expect((await db.query("select * from public.network_cvs")).rows).toHaveLength(0);
    expect(await download()).toBeNull();
    await call(register, { ...pdf, businessName: "DB-QA-Hidden" });
    expect((await call(manage, filter)).data.total).toBe(0);
    await db.exec("update public.network_cvs set state='clean',scanned_at=now()");
    expect((await db.query("select public.read_network_cv(profile_id) as cv from public.network_cvs")).rows[0].cv).toBeNull();
    await db.exec("delete from public.network_profiles where business_name='DB-QA-Hidden'");
    await call(register, pdf);
    await db.exec("reset role; update public.network_cvs set state='clean',scanned_at=now(); update public.network_profiles set expires_at=now()-interval '1 second'; set role service_role;");
    expect((await db.query("select public.read_network_cv(profile_id) as cv from public.network_cvs")).rows[0].cv).toBeNull();
    await db.exec("delete from public.network_profiles where expires_at<=now()");
    expect((await db.query("select * from public.network_cvs")).rows).toHaveLength(0);
  });

  it("allows the previous form only for general registrations without project interests", async () => {
    const legacy = { ...registration, consentVersion: "network-1.0" };
    await expect(run("register_network_profile", { ...legacy, opportunities: [references[0]] }))
      .rejects.toThrow("Profile consent required");
    expect((await call(manage, filter)).data.total).toBe(0);
    for (const profile of [legacy, { ...legacy, opportunities: [] }]) {
      await run("register_network_profile", profile);
      const { data } = await call(manage, filter);
      expect(data.profiles).toEqual([expect.objectContaining({ consentVersion: "network-1.0", opportunities: [] })]);
      await call(manage, { action: "remove", id: data.profiles[0].id });
    }
  });

  it.each([[], [references[0]], [references[1], references[4]], references].map(selection => ({ selection })))(
    "keeps the original interests private on repeat signup, selection %#", async ({ selection }) => {
      const receipt = await call(register, { ...registration, opportunities: [...selection].reverse() });
      expect(receipt).toEqual({ status: 202, data: { accepted: true } });
      const [saved] = (await call(manage, { ...filter, opportunity: "" })).data.profiles;
      expect(saved.opportunities).toEqual(selection);
      expect(saved.roles).toEqual(registration.roles);
      expect(await call(register, {
        ...registration, email: registration.email.toLowerCase(), opportunities: selection.length ? [] : references,
      })).toEqual(receipt);
      expect((await call(manage, filter)).data).toEqual({ total: 1, profiles: [saved] });
      await call(manage, { action: "remove", id: saved.id });
      expect((await db.query("select * from public.network_profile_opportunities")).rows).toEqual([]);
    },
  );

  it("deduplicates links and combines exact, case-insensitive text and specialism filters without duplicate people", async () => {
    const [first, second, third] = references;
    await run("register_network_profile", { ...registration, opportunities: [second, first, second] });
    await call(register, { ...registration, email: "other@talent.example", roles: ["planning"], opportunities: [second, third] });
    const results = (await call(manage, { ...filter, opportunity: second })).data;
    expect(results.total).toBe(2);
    expect(results.profiles).toHaveLength(2);
    expect((await call(manage, { ...filter, query: "db-auto-" })).data.total).toBe(2);
    const matched = (await call(manage, { ...filter, opportunity: second, query: first.toLowerCase(), role: "cfo" })).data;
    expect(matched.total).toBe(1);
    expect(matched.profiles[0].opportunities).toEqual([first, second]);
    expect((await call(manage, { ...filter, opportunity: first, role: "planning" })).data.total).toBe(0);
    for (const { id } of results.profiles) await call(manage, { action: "remove", id });
  });

  it("stores, filters, shortlists and removes one profile without disclosing or overwriting duplicates", async () => {
    const receipt = await call(register, registration);
    expect(receipt).toEqual({ status: 202, data: { accepted: true } });
    expect(await call(register, { ...registration, name: "Replacement", email: registration.email.toLowerCase() })).toEqual(receipt);
    const { data } = await call(manage, { ...filter, role: "ewm-tm", language: "de", query: "Finanzleitung", availability: "month" });
    expect(data.total).toBe(1);
    const profile = data.profiles[0];
    expect(profile.opportunities).toEqual([]);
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
    await call(register, { ...registration, opportunities: references });
    await db.exec("reset role; update public.network_profiles set expires_at = now() - interval '1 second'; set role service_role;");
    expect((await call(manage, filter)).data.total).toBe(0);
    expect((await call(manage, { ...filter, opportunity: references[0] })).data.total).toBe(0);
    await call(register, { ...registration, name: "Fresh consent" });
    expect((await call(manage, filter)).data.profiles[0]).toMatchObject({ name: "Fresh consent", opportunities: [] });
    expect((await db.query("select * from public.network_profile_opportunities")).rows).toEqual([]);
  });

  it("excludes future test registrations before search, counts, shortlist and pagination", async () => {
    const live = { ...registration, name: "QA Manager", roles: ["test"], message: "I lead test automation and QA" };
    for (let i = 0; i < 21; i++) {
      expect((await call(register, { ...live, email: `visible${i}@talent.example` })).status).toBe(202);
    }
    const hidden = [
      { email: "future@example.invalid" },
      { email: "future@demo.test" },
      { email: "hello+qaportalABC078@deepbridgeadvisory.co.uk" },
      { email: "person+db-qa-482@talent.example" },
      { email: "tag@talent.example", name: " db-QA-new-run" },
      { email: "mobile@talent.example", name: "QA Mobile Talent M443E73" },
      { email: "another@talent.example", message: "[TEST] new registration" },
    ];
    for (const item of hidden) {
      const result = await call(register, { ...live, ...item, opportunities: [references[0]] });
      expect(result).toEqual({ status: 202, data: { accepted: true } });
    }
    const { rows } = await db.query("select id from network_profiles where email = 'future@example.invalid'");
    expect(rows).toHaveLength(1);
    expect(await run("manage_network_profiles", { action: "shortlist", id: rows[0].id, selected: true })).toEqual({ ok: false });
    await db.exec("reset role; update network_profiles set shortlisted=true where email='future@example.invalid'; set role service_role;");
    for (const patch of [{ opportunity: references[0] }, { query: "future" }, { shortlisted: true }]) {
      expect((await call(manage, { ...filter, ...patch })).data).toEqual({ total: 0, profiles: [] });
    }
    const page = async page => (await call(manage, { ...filter, page, role: "test" })).data;
    const [first, second] = await Promise.all([page(0), page(1)]);
    expect(first.total).toBe(21);
    expect(first.profiles).toHaveLength(20);
    expect(second.profiles).toHaveLength(1);
    expect([...first.profiles, ...second.profiles].every(p => p.email.startsWith("visible"))).toBe(true);
    const stored = await db.query("select count(*)::int as n from network_profiles where roles @> array['test']");
    expect(stored.rows[0].n).toBe(21 + hidden.length);
  });
});
