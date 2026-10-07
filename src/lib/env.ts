import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// Validated at startup, so a missing secret fails loudly instead of at the first request.
// Server-only: nothing here is exposed to the browser.
export const env = createEnv({
  server: {
    API_URL: z.url().default("http://127.0.0.1:8001"),
    API_SERVICE_KEY: z.string().min(24, "API_SERVICE_KEY must be the same long secret the API uses"),
    // Signs the login cookie. Any long random string; changing it logs everyone out.
    SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters (try: openssl rand -base64 32)"),
  },
  client: {},
  runtimeEnv: {
    API_URL: process.env.API_URL,
    API_SERVICE_KEY: process.env.API_SERVICE_KEY,
    SESSION_SECRET: process.env.SESSION_SECRET,
  },
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
});
