import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET, POST } from "./route";

const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) });
const req = (path: string, init?: RequestInit) => new Request(`http://localhost/api/backend/${path}`, init);

describe("backend proxy", () => {
  const fetchMock = vi.fn();
  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("forwards /health with the service key", async () => {
    fetchMock.mockResolvedValue(new Response('{"status":"ok"}', { headers: { "content-type": "application/json" } }));
    const res = await GET(req("health"), ctx("health"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/health");
    expect(init.headers["X-Service-Key"]).toBe("test-service-key-0123456789abcdef");
  });

  it.each(["candidates", "me", "auth/login"])("refuses %s without a session and never calls the API", async (p) => {
    const res = await GET(req(p), ctx(...p.split("/")));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses to forward writes before sign-in exists", async () => {
    const res = await POST(req("auth/login", { method: "POST", body: "{}" }), ctx("auth", "login"));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([["health", ".."], ["..", "secret"], ["health", ""], ["a\\b"]])("rejects odd path %j", async (...segments) => {
    const res = await GET(req("x"), ctx(...segments));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers 502 when the API is down", async () => {
    fetchMock.mockRejectedValue(new Error("connect ECONNREFUSED"));
    const res = await GET(req("health"), ctx("health"));
    expect(res.status).toBe(502);
  });
});
