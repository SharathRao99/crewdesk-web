import path from "node:path";

import { defineConfig } from "@playwright/test";

const viewports = {
  phone: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
  narrow: { width: 320, height: 640 }, // the smallest phones still in use: only narrow.spec.ts and people-narrow.spec.ts run here
};

// The tests run against their own API and their own databases (names start with e2e_), on their
// own ports, so they never touch your real data or any other app already running.
const api = path.resolve(__dirname, "../crewdesk-api");
const API_PORT = 8101;
const WEB_PORT = 3110;
const serviceKey = "e2e-service-key-0123456789abcdefghijklmnop";
const apiEnv = {
  MONGODB_URI: process.env.MONGODB_URI ?? "mongodb://localhost:27017",
  PLATFORM_DB: "e2e_platform",
  TENANT_DB_PREFIX: "e2e_t_",
  API_SERVICE_KEY: serviceKey,
  SECRETS_KEY: "ZmFrZS1rZXktZm9yLXRlc3RzLW9ubHktMDEyMzQ1Njc=",
  PUBLIC_WEB_URL: `http://localhost:${WEB_PORT}`, // form links in emails point at the test web server
  E2E_SEED_OUT: path.resolve(__dirname, "e2e/.seed.json"), // the seed writes ready-made form links here
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  // The dev server compiles each page the first time it is visited, which can take a few seconds.
  expect: { timeout: 10_000 },
  use: { baseURL: `http://localhost:${WEB_PORT}`, channel: "chrome", screenshot: "only-on-failure" }, // the installed Chrome, no browser download
  projects: Object.entries(viewports).map(([name, viewport]) => ({
    name,
    use: { viewport, isMobile: name === "phone" || name === "narrow", hasTouch: name !== "desktop" },
    ...(name === "narrow" ? { testMatch: /(people-)?narrow\.spec\.ts/ } : { testIgnore: /(people-)?narrow\.spec\.ts/ }),
  })),
  webServer: [
    {
      command: `${api}/.venv/bin/python scripts/seed_e2e.py && ${api}/.venv/bin/python -m uvicorn sourcer.api.app:app --port ${API_PORT}`,
      cwd: api,
      env: apiEnv,
      url: `http://127.0.0.1:${API_PORT}/health`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
    {
      // A production build: no page compiles while the tests run (so no slow first visits), it uses less disk
      // than the dev server, and it sends the real production headers.
      command: `pnpm exec next build && pnpm exec next start --port ${WEB_PORT}`,
      env: {
        API_URL: `http://127.0.0.1:${API_PORT}`,
        API_SERVICE_KEY: serviceKey,
        SESSION_SECRET: "e2e-session-secret-0123456789abcdefghijklmnop",
        NEXT_DIST_DIR: ".next-e2e",
      },
      url: `http://localhost:${WEB_PORT}/login`,
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
