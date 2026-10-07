import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, readSession } from "@/lib/session-core";

/**
 * Optimistic redirects only (per the Next.js guidance): send signed-out visitors to the login
 * page and signed-in ones away from it. The real checks happen in requireSession() and in the
 * API proxy route, never here.
 */
export async function proxy(request: NextRequest) {
  const signedIn = Boolean(await readSession(request.cookies.get(SESSION_COOKIE)?.value));
  const { pathname } = request.nextUrl;
  const onAuthPage = pathname === "/login";
  const publicPage = pathname.startsWith("/s/"); // the candidate form: no sign-in, and never redirected

  if (publicPage) return NextResponse.next();
  if (!signedIn && !onAuthPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (signedIn && onAuthPage) {
    return NextResponse.redirect(new URL("/candidates", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pages only: skip the API routes (they check the session themselves), assets and files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
