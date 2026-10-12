import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";

import { readSession, signSession, type SessionPayload } from "./session-core";

const payload: SessionPayload = { uid: "u1", tenant: "acme", role: "recruiter", mustChange: false, sv: 3 };
const secret = (s: string) => new TextEncoder().encode(s);

describe("session token", () => {
  it("round-trips the payload", async () => {
    expect(await readSession(await signSession(payload))).toEqual(payload);
  });

  it("holds no personal data", async () => {
    const [, body] = (await signSession(payload)).split(".");
    const claims = JSON.parse(Buffer.from(body, "base64url").toString());
    expect(Object.keys(claims).sort()).toEqual(["exp", "iat", "mustChange", "role", "sv", "tenant", "uid"]);
  });

  it.each([undefined, "", "garbage", "a.b.c"])("rejects %j", async (token) => {
    expect(await readSession(token)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const [h, , s] = (await signSession(payload)).split(".");
    const forged = Buffer.from(JSON.stringify({ ...payload, tenant: "globex", exp: 9999999999 })).toString("base64url");
    expect(await readSession(`${h}.${forged}.${s}`)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    const other = await new SignJWT({ ...payload }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(secret("x".repeat(40)));
    expect(await readSession(other)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const key = secret("test-session-secret-0123456789abcdef-xyz");
    const old = await new SignJWT({ ...payload }).setProtectedHeader({ alg: "HS256" }).setExpirationTime(Math.floor(Date.now() / 1000) - 60).sign(key);
    expect(await readSession(old)).toBeNull();
  });

  it("rejects an unsigned token (alg none)", async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const none = `${b64({ alg: "none", typ: "JWT" })}.${b64({ ...payload, exp: 9999999999 })}.`;
    expect(await readSession(none)).toBeNull();
  });

  it("treats a cookie from before session versions as version 0, and accepts the employee role", async () => {
    const key = secret("test-session-secret-0123456789abcdef-xyz");
    const legacy: Partial<SessionPayload> = { ...payload };
    delete legacy.sv;
    const token = await new SignJWT({ ...legacy, role: "employee" }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(key);
    expect(await readSession(token)).toEqual({ ...legacy, role: "employee", sv: 0 });
  });

  it("rejects a valid token with an unknown role", async () => {
    const key = secret("test-session-secret-0123456789abcdef-xyz");
    const bad = await new SignJWT({ ...payload, role: "root" }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(key);
    expect(await readSession(bad)).toBeNull();
  });
});
