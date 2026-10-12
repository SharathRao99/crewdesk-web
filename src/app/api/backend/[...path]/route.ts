import { cookies } from "next/headers";

import { clientAddress } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { apiHeaders, getSession } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/session-core";

/**
 * The only door from the browser to the Python API.
 *
 * - The service key is added here and never reaches the browser.
 * - Who is asking (user and company) comes from the signed session cookie. Anything the
 *   browser sends in those headers is ignored, so a user cannot pose as another company.
 * - Login is not reachable through here (it is a server action), and anything that changes
 *   data must come from this site (Origin check), on top of the SameSite cookie.
 */
const PUBLIC_PATHS = new Set(["health"]);
// The candidate form: one path shape, and only reading it or sending answers. The signed link in
// the path is the credential, so these carry no user or company headers.
const SCREENING_PATH = /^public\/screening\/[A-Za-z0-9._-]{10,200}$/;
const SCREENING_METHODS = new Set(["GET", "POST"]);
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const PASS_THROUGH = ["content-type", "content-disposition"];
const MAX_BODY_BYTES = 1_000_000; // forms and role definitions are small; refuse anything bigger before reading it

type Ctx = { params: Promise<{ path: string[] }> };

const json = (status: number, detail: string) => Response.json({ detail }, { status });

/** The body as text, stopping at the limit even when Content-Length was missing or false. */
async function readBody(request: Request): Promise<string> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new TooLarge();
  return text;
}
class TooLarge extends Error {}

async function handle(request: Request, { params }: Ctx): Promise<Response> {
  const { path } = await params;

  // Refuse anything that could climb out of the API's own routes.
  if (path.some((s) => s === "" || s === "." || s === ".." || /[\\/]/.test(s))) {
    return json(400, "Invalid path");
  }
  const target = path.join("/");
  const screening = SCREENING_PATH.test(target);
  if (target.startsWith("public/") && !(screening && SCREENING_METHODS.has(request.method))) {
    return json(screening ? 405 : 404, "Not available here");
  }
  const isPublic = PUBLIC_PATHS.has(target) || screening;

  const session = isPublic ? null : await getSession();
  if (!isPublic && !session) return json(401, "Sign in required");
  if (target === "auth" || target.startsWith("auth/")) return json(403, "Not available here");

  const write = WRITE_METHODS.has(request.method);
  if (write && request.headers.get("origin") !== new URL(request.url).origin) {
    return json(403, "Cross-site request refused");
  }

  if (write) {
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_BODY_BYTES) return json(413, "Request too large");
  }

  const incoming = request.headers.get("content-type");
  try {
    const upstream = await fetch(`${env.API_URL}/${target}${new URL(request.url).search}`, {
      method: request.method,
      headers: {
        "X-Service-Key": env.API_SERVICE_KEY,
        ...(session ? apiHeaders(session) : {}),
        ...(screening ? { "X-Client-IP": clientAddress(request.headers) } : {}),
        ...(write && incoming ? { "Content-Type": incoming } : {}),
      },
      body: write ? await readBody(request) : undefined,
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });

    if (upstream.status === 401 && upstream.headers.get("x-session") === "ended") {
      // The API no longer accepts this user (disabled, or their company was switched off): end the
      // session instead of looping. A plain 403 means "not allowed" and passes through untouched.
      (await cookies()).delete(SESSION_COOKIE);
      return json(401, "Session ended");
    }
    const headers = new Headers();
    for (const name of PASS_THROUGH) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (error) {
    if (error instanceof TooLarge) return json(413, "Request too large");
    return json(502, "API unreachable");
  }
}

export { handle as GET, handle as POST, handle as PATCH, handle as PUT, handle as DELETE };
