import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, readSession } from "@/lib/session-core";

/**
 * Optimistic redirects only (per the Next.js guidance): send signed-out visitors to the login
 * page and signed-in ones away from it. The real checks happen in requireSession() and in the
 * API proxy route, never here.
 *
 * It also sets the Content-Security-Policy (with a fresh nonce per request) and the other security
 * headers on every page response.
 */

function securityHeaders(nonce: string): Record<string, string> {
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    // Scripts: ours (marked with the nonce) and what they load. Nothing inline can run without the nonce.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Styles stay 'unsafe-inline': the UI libraries set style attributes, which a nonce cannot cover.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:", // data: is for generated avatars
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'", // nobody may put this app in a frame (clickjacking)
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
  return {
    "Content-Security-Policy": csp,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    ...(dev ? {} : { "Strict-Transport-Security": "max-age=63072000; includeSubDomains" }),
  };
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const headers = securityHeaders(nonce);

  // Pages whose address is itself the credential (the candidate form, the employee setup link): nothing may leak the
  // address through a referrer, a cache or a search engine.
  const secretAddress = request.nextUrl.pathname.startsWith("/s/") || request.nextUrl.pathname.startsWith("/join/");
  const finish = (response: NextResponse) => {
    for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
    if (secretAddress) {
      response.headers.set("Referrer-Policy", "no-referrer");
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
      response.headers.set("Cache-Control", "no-store");
    }
    return response;
  };
  const redirect = (path: string) => finish(NextResponse.redirect(new URL(path, request.url)));
  const next = () => {
    const forwarded = new Headers(request.headers);
    forwarded.set("x-nonce", nonce);
    forwarded.set("Content-Security-Policy", headers["Content-Security-Policy"]); // Next reads the nonce from here
    return finish(NextResponse.next({ request: { headers: forwarded } }));
  };

  const signedIn = Boolean(await readSession(request.cookies.get(SESSION_COOKIE)?.value));
  const { pathname } = request.nextUrl;
  const onAuthPage = pathname === "/login";
  const publicPage = pathname.startsWith("/s/") || pathname.startsWith("/join/"); // the candidate form and the employee setup link: no sign-in, and never redirected

  if (publicPage) return next();
  if (!signedIn && !onAuthPage) return redirect("/login");
  if (signedIn && onAuthPage) return redirect("/");
  return next();
}

export const config = {
  // Pages only: skip the API routes (they check the session themselves), assets and files.
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
