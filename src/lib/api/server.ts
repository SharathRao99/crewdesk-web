import "server-only";
import createClient from "openapi-fetch";

import { env } from "@/lib/env";

import type { paths } from "./schema";

/** Typed client for the Python API. Server-side only: it carries the service key. */
export function serverApi(extraHeaders: Record<string, string> = {}) {
  return createClient<paths>({
    baseUrl: env.API_URL,
    headers: { "X-Service-Key": env.API_SERVICE_KEY, ...extraHeaders },
  });
}
