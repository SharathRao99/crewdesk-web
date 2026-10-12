import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { SESSION_COOKIE, SESSION_HOURS, readSession, signSession, type SessionPayload } from "@/lib/session-core";

export type { SessionPayload };

export async function createSession(payload: SessionPayload) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(payload), {
    httpOnly: true, // not readable by page scripts
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed-in user's session, or null. Cached per request. */
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  return readSession((await cookies()).get(SESSION_COOKIE)?.value);
});

/**
 * Data access layer entry point: call this in every page, layout and action that touches data.
 * The proxy only does optimistic redirects, so this is the real check.
 */
export async function requireSession(options: { allowPasswordChange?: boolean } = {}): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChange && !options.allowPasswordChange) redirect("/change-password");
  return session;
}

/** Headers that tell the API who is asking. */
export function apiHeaders(session: SessionPayload): Record<string, string> {
  return { "X-Tenant": session.tenant, "X-User-Id": session.uid, "X-Session-Version": String(session.sv) };
}
