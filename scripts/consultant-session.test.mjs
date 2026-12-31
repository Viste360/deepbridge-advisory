import { beforeEach, it, expect, vi } from "vitest";
import session from "../api/auth/session";
import { getSupabaseAdmin, requirePortalUser } from "../api/_lib/server";

vi.mock("../api/_lib/server", async importOriginal => ({
  ...await importOriginal(), getSupabaseAdmin:vi.fn(), requirePortalUser:vi.fn(),
}));

const signedIn = "2026-12-30T06:10:00.000Z";
let profile, response, db;
const getSession = () => session({method:"GET"},response);

beforeEach(() => {
  vi.clearAllMocks();
  profile = {role:"consultant",last_login_at:null};
  requirePortalUser.mockResolvedValue({profile,user:{id:"qa",last_sign_in_at:signedIn}});
  db = {from:vi.fn(()=>db),update:vi.fn(()=>db),eq:vi.fn(()=>db),is:vi.fn(()=>db)};
  getSupabaseAdmin.mockReturnValue(db);
  response = {setHeader:vi.fn(),end:vi.fn()};
});

it("uses the verified consultant's Auth timestamp on first login",async()=>{
  await getSession();
  expect(response.statusCode).toBe(200);
  expect(db.update).toHaveBeenCalledWith({last_login_at:signedIn});
  expect(db.eq).toHaveBeenCalledWith("id","qa");
  expect(db.is).toHaveBeenCalledWith("last_login_at",null);
});
it("compares the old timestamp before advancing to a later sign-in",async()=>{
  profile.last_login_at = "2026-12-29T10:00:00Z";
  await getSession();
  expect(db.eq).toHaveBeenCalledWith("last_login_at",profile.last_login_at);
});
it.each(["2026-12-30T06:10:00+00:00","2026-12-31T12:00:00Z"])("does not rewrite an equal or newer login on refresh (%s)",async previous=>{
  profile.last_login_at = previous;
  await getSession();
  expect(getSupabaseAdmin).not.toHaveBeenCalled();
});
it("leaves administrator profiles unchanged",async()=>{
  profile.role="admin";
  await getSession();
  expect(getSupabaseAdmin).not.toHaveBeenCalled();
});
it("does not break portal access if the timestamp write is unavailable",async()=>{
  const log = vi.spyOn(console,"warn").mockImplementation(()=>{});
  try {
    db.is.mockRejectedValueOnce(new Error("temporarily unavailable"));
    await getSession();
    expect(log).toHaveBeenCalledOnce();
    expect(response.statusCode).toBe(200);
  } finally { log.mockRestore(); }
});
