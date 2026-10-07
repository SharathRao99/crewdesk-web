import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { serverApi } from "./server";

describe("serverApi", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response('{"detail":"Invalid email or password"}', { status: 401, headers: { "content-type": "application/json" } }));
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("sends the body as a plain string, never a stream, so a 401 reply is returned instead of throwing", async () => {
    const { response, error } = await serverApi().POST("/auth/login", { body: { email: "a@b.c", password: "x" } });
    expect(response.status).toBe(401);
    expect(error).toEqual({ detail: "Invalid email or password" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/auth/login");
    expect(typeof init.body).toBe("string");
    expect(JSON.parse(init.body)).toEqual({ email: "a@b.c", password: "x" });
    expect(init.cache).toBe("no-store");
  });

  it("adds the service key and any extra headers, and does not cache reads", async () => {
    fetchMock.mockResolvedValue(new Response('{"status":"ok"}', { headers: { "content-type": "application/json" } }));
    await serverApi({ "X-Tenant": "acme" }).GET("/health");
    const [, init] = fetchMock.mock.calls[0];
    const headers = new Headers(init.headers);
    expect(headers.get("x-service-key")).toBe("test-service-key-0123456789abcdef");
    expect(headers.get("x-tenant")).toBe("acme");
    expect(init.body).toBeUndefined();
    expect(init.cache).toBe("no-store");
  });
});
