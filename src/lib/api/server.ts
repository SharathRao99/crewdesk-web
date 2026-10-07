import "server-only";
import createClient from "openapi-fetch";

import { env } from "@/lib/env";

import type { paths } from "./schema";

/**
 * openapi-fetch hands `fetch` a Request whose body is a stream. Node's fetch cannot resend such a body,
 * so when the API answers 401 (for example a wrong password) it throws "expected non-null body source"
 * instead of returning the response. Sending the body as a plain string avoids that. It also keeps
 * every call out of Next's fetch cache, which must never hold personal data.
 */
export const plainFetch: typeof fetch = async (input, init) => {
  if (input instanceof Request) {
    const hasBody = input.method !== "GET" && input.method !== "HEAD";
    return fetch(input.url, {
      method: input.method,
      headers: input.headers,
      body: hasBody ? await input.text() : undefined,
      signal: input.signal,
      cache: "no-store",
    });
  }
  return fetch(input, { ...init, cache: "no-store" });
};

/** Typed client for the Python API. Server-side only: it carries the service key. */
export function serverApi(extraHeaders: Record<string, string> = {}) {
  return createClient<paths>({
    baseUrl: env.API_URL,
    headers: { "X-Service-Key": env.API_SERVICE_KEY, ...extraHeaders },
    fetch: plainFetch,
  });
}
