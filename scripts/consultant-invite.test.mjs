import { beforeEach, it, expect, vi } from "vitest";
import handler from "../api/auth/exchange";
import { getSupabaseAdmin } from "../api/_lib/server";
import { createPortalAuthClient } from "../api/_lib/authCookies";

vi.mock("../api/_lib/authCookies",()=>({createPortalAuthClient:vi.fn()}));
vi.mock("../api/_lib/server",async importOriginal => ({
  ...await importOriginal(),getSupabaseAdmin:vi.fn(),enforceRateLimit:vi.fn(),
}));

const user = {id:"qa",email:"qa@example.invalid",email_confirmed_at:"2026-01-02"};
const invite = {accessToken:"example",refreshToken:"fixture"};
let auth, admin, response, call;

beforeEach(() => {
  const session = {data:{user,session:{user}}};
  auth = {refreshSession:vi.fn().mockResolvedValue(session),exchangeCodeForSession:vi.fn().mockResolvedValue(session)};
  createPortalAuthClient.mockReturnValue({auth});
  admin = {auth:{getUser:vi.fn().mockResolvedValue({data:{user}})},
    from:()=>admin,select:()=>admin,eq:()=>admin,gt:()=>admin,is:()=>admin,update:vi.fn(()=>admin),
    maybeSingle:vi.fn().mockResolvedValue({data:{id:"pending"}})};
  getSupabaseAdmin.mockReturnValue(admin);
  response = {setHeader:vi.fn(),getHeader:vi.fn(),removeHeader:vi.fn(),end:vi.fn()};
  call = (body={invite}, origin="https://portal.example.invalid") => handler({
    method:"POST",body,headers:{origin,host:"portal.example.invalid","content-type":"application/json"},
  },response);
});

it("rotates the verified invite and records acceptance only after the session is established", async () => {
  await call();
  expect(response.statusCode).toBe(200);
  expect(auth.refreshSession).toHaveBeenCalledWith({refresh_token:invite.refreshToken});
  expect(admin.update).toHaveBeenCalledWith({accepted_at:expect.any(String)});
  expect(admin.update.mock.invocationCallOrder[0]).toBeGreaterThan(auth.refreshSession.mock.invocationCallOrder[0]);
  expect(response.end.mock.calls[0][0]).not.toContain(invite.refreshToken);
});
it("keeps PKCE sign-ins working without an open invitation",async()=>{
  admin.maybeSingle.mockResolvedValue({data:null});
  await call({code:"sample"});
  expect(response.statusCode).toBe(200);
  expect(auth.refreshSession).not.toHaveBeenCalled();
});
it("requires a same-origin request and a single exchange mechanism",async()=>{
  await call({invite},"https://other.example.invalid");
  expect(response.statusCode).toBe(403);
  await call({invite,code:"another"});
  expect(response.statusCode).toBe(401);
  expect(auth.refreshSession).not.toHaveBeenCalled();
});
it("refuses a consumed or withdrawn invitation",async()=>{
  admin.maybeSingle.mockResolvedValueOnce({data:user}).mockResolvedValueOnce({data:null});
  await call();
  expect(response.statusCode).toBe(401);
  expect(auth.refreshSession).not.toHaveBeenCalled();
});
it("discards cookies on a mismatched account or failed acceptance",async()=>{
  auth.refreshSession.mockResolvedValueOnce({data:{user,session:{user:{...user,id:"another"}}}});
  await call();
  expect(response.statusCode).toBe(401);
  expect(admin.update).not.toHaveBeenCalled();
  admin.maybeSingle.mockResolvedValueOnce({data:user}).mockResolvedValueOnce({data:{id:"pending"}}).mockResolvedValueOnce({data:null});
  await call();
  expect(response.statusCode).toBe(401);
  expect(response.removeHeader).toHaveBeenCalledWith("Set-Cookie");
});
