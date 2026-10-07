import createClient from "openapi-fetch";

import type { paths } from "./schema";

/** Typed client for use in the browser. It only ever talks to our own /api/backend proxy. */
export const api = createClient<paths>({ baseUrl: "/api/backend" });

api.use({
  onResponse({ response }) {
    // The session ended (signed out elsewhere, expired, or the account was disabled).
    // A full page load on purpose: it drops every cached query from the ended session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (response.status === 401 && typeof window !== "undefined") window.location.assign("/login");
    return undefined;
  },
});

/** Turn a failed response into a readable message for a toast. */
export async function errorMessage(error: unknown, response: Response): Promise<string> {
  const detail = (error as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  return response.status >= 500 ? "The server had a problem. Please try again." : "That did not work.";
}
