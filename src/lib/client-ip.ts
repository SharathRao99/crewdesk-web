import "server-only";

import { env } from "@/lib/env";

/**
 * The visitor's address, for rate limiting. Only believed when TRUST_PROXY=1 (a real proxy sets the header);
 * otherwise everyone shares one bucket, which fails safe.
 */
export function clientAddress(headers: Headers): string {
  if (env.TRUST_PROXY !== "1") return "unknown";
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || headers.get("x-real-ip") || "unknown").slice(0, 64);
}
