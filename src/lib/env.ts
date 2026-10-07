import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// Validated at startup, so a missing secret fails loudly instead of at the first request.
// Server-only: nothing here is exposed to the browser.
export const env = createEnv({
  server: {
    API_URL: z.url().default("http://127.0.0.1:8001"),
    API_SERVICE_KEY: z.string().min(24, "API_SERVICE_KEY must be the same long secret the API uses"),
  },
  client: {},
  runtimeEnv: {
    API_URL: process.env.API_URL,
    API_SERVICE_KEY: process.env.API_SERVICE_KEY,
  },
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
});
