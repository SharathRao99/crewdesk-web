import { NextResponse } from "next/server";

import { SESSION_COOKIE } from "@/lib/session-core";

// Used when the API says the account no longer works (disabled, signed out everywhere): clear the
// cookie, then go to the login page. A normal sign-out is the logout() server action (a POST).
// Only our own pages may send people here: a link on another site must not be able to sign someone out.
export function GET(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return new NextResponse(null, { status: 403 });
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.delete(SESSION_COOKIE);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
