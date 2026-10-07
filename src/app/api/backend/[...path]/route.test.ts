import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const deleteCookie = vi.fn();
const getSession = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ delete: deleteCookie }) }));
vi.mock("@/lib/session", () => ({
  getSession: () => getSession(),
  apiHeaders: (s: { tenant: string; uid: string }) => ({ "X-Tenant": s.tenant, "X-User-Id": s.uid }),
}));

import { DELETE, GET, PATCH, POST } from "./route";

const session = { uid: "user-1", tenant: "acme", role: "recruiter", mustChange: false };
const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) });
const url = (p: string) => `http://localhost:3100/api/backend/${p}`;
const same = { origin: "http://localhost:3100" };

describe("backend proxy", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response('{"ok":true}', { headers: { "content-type": "application/json" } }));
    getSession.mockResolvedValue(session);
  });
  afterEach(() => {
    fetchMock.mockReset();
    getSession.mockReset();
    deleteCookie.mockReset();
    vi.unstubAllGlobals();
  });

  const sentHeaders = () => fetchMock.mock.calls[0][1].headers as Record<string, string>;

  it("serves /health without a session", async () => {
    getSession.mockResolvedValue(null);
    const res = await GET(new Request(url("health")), ctx("health"));
    expect(res.status).toBe(200);
    expect(sentHeaders()["X-Service-Key"]).toBe("test-service-key-0123456789abcdef");
    expect(sentHeaders()["X-Tenant"]).toBeUndefined();
  });

  it("refuses everything else without a session and never calls the API", async () => {
    getSession.mockResolvedValue(null);
    for (const p of ["candidates", "me", "export"]) {
      expect((await GET(new Request(url(p)), ctx(p))).status).toBe(401);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("adds the key and the session's user and company, with the query string", async () => {
    await GET(new Request(url("candidates?role=r&limit=5")), ctx("candidates"));
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/candidates?role=r&limit=5");
    expect(sentHeaders()).toMatchObject({ "X-Service-Key": "test-service-key-0123456789abcdef", "X-Tenant": "acme", "X-User-Id": "user-1" });
  });

  it("ignores identity headers sent by the browser", async () => {
    const req = new Request(url("candidates"), { headers: { "X-Tenant": "globex", "X-User-Id": "someone-else", "X-Service-Key": "mine" } });
    await GET(req, ctx("candidates"));
    expect(sentHeaders()).toMatchObject({ "X-Tenant": "acme", "X-User-Id": "user-1", "X-Service-Key": "test-service-key-0123456789abcdef" });
  });

  it("does not expose login, even to a signed-in user", async () => {
    const res = await POST(new Request(url("auth/login"), { method: "POST", headers: same, body: "{}" }), ctx("auth", "login"));
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["no Origin header", {}],
    ["another site", { origin: "https://evil.example" }],
  ])("refuses writes with %s", async (_, headers) => {
    for (const handler of [POST, PATCH, DELETE]) {
      const res = await handler(new Request(url("templates"), { method: "POST", headers, body: "{}" }), ctx("templates"));
      expect(res.status).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards same-site writes with their body and content type", async () => {
    const req = new Request(url("templates"), { method: "POST", headers: { ...same, "content-type": "application/json" }, body: '{"name":"x"}' });
    await POST(req, ctx("templates"));
    expect(fetchMock.mock.calls[0][1].body).toBe('{"name":"x"}');
    expect(sentHeaders()["Content-Type"]).toBe("application/json");
  });

  it("allows reads without an Origin header", async () => {
    expect((await GET(new Request(url("candidates")), ctx("candidates"))).status).toBe(200);
  });

  it("passes the download filename through", async () => {
    fetchMock.mockResolvedValue(new Response("a,b", { headers: { "content-type": "text/csv", "content-disposition": 'attachment; filename="r.csv"' } }));
    const res = await GET(new Request(url("export?role=r")), ctx("export"));
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="r.csv"');
    expect(res.headers.get("content-type")).toBe("text/csv");
  });

  it("ends the session when the API says the user is no longer accepted", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 401, headers: { "x-session": "ended" } }));
    const res = await GET(new Request(url("candidates")), ctx("candidates"));
    expect(res.status).toBe(401);
    expect(deleteCookie).toHaveBeenCalledWith("session");
  });

  it("keeps the session when an action is simply not allowed", async () => {
    fetchMock.mockResolvedValue(new Response('{"detail":"Only an administrator can do this"}', { status: 403, headers: { "content-type": "application/json" } }));
    const res = await DELETE(new Request(url("candidates/r/x"), { method: "DELETE", headers: same }), ctx("candidates", "r", "x"));
    expect(res.status).toBe(403);
    expect(deleteCookie).not.toHaveBeenCalled();
  });

  it("keeps the session on an ordinary 401 without the marker (for example a bad service key)", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    await GET(new Request(url("candidates")), ctx("candidates"));
    expect(deleteCookie).not.toHaveBeenCalled();
  });

  it.each([["candidates", ".."], ["..", "x"], ["candidates", ""], ["a\\b"]])("rejects odd path %j", async (...segments) => {
    expect((await GET(new Request(url("x")), ctx(...segments))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers 502 when the API is down", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));
    expect((await GET(new Request(url("candidates")), ctx("candidates"))).status).toBe(502);
  });
});
