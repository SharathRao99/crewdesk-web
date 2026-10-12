// Signing and verifying the session token. No Next.js imports, so the proxy, route handlers
// and server actions can all share it (and tests can call it directly).
import { SignJWT, jwtVerify } from "jose";

import { env } from "@/lib/env";

export const SESSION_COOKIE = "session";
export const SESSION_HOURS = 8;

/**
 * What the cookie holds: the minimum needed to talk to the API. No email address and nothing
 * else personal; the API re-checks the user on every request, so a disabled account loses
 * access immediately even though this token is still valid.
 */
export type SessionPayload = {
  uid: string;
  tenant: string;
  role: "admin" | "recruiter" | "employee";
  mustChange: boolean;
  /** The user's session version when this cookie was issued. The API refuses a cookie whose version is old. */
  sv: number;
};

const key = () => new TextEncoder().encode(env.SESSION_SECRET);

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key());
}

export async function readSession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const { uid, tenant, role, mustChange, sv } = payload as Partial<SessionPayload>;
    if (typeof uid !== "string" || typeof tenant !== "string") return null;
    if (role !== "admin" && role !== "recruiter" && role !== "employee") return null;
    return { uid, tenant, role, mustChange: Boolean(mustChange), sv: Number.isInteger(sv) ? (sv as number) : 0 };
  } catch {
    return null; // bad signature, expired, or not a token at all
  }
}
