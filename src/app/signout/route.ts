import { NextResponse } from "next/server";

import { SESSION_COOKIE } from "@/lib/session-core";

// Used when the API says the account no longer works (disabled user): clear the cookie, then
// go to the login page. A normal sign-out is the logout() server action.
export function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
