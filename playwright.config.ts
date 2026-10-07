import { defineConfig } from "@playwright/test";

const viewports = {
  phone: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://localhost:3110", channel: "chrome" }, // uses the installed Chrome, no browser download
  projects: Object.entries(viewports).map(([name, viewport]) => ({
    name,
    use: { viewport, isMobile: name === "phone", hasTouch: name !== "desktop" },
  })),
  // Own port (3110), separate from the dev server on 3100 and any other app, so the tests never attach to some other app already running.
  webServer: { command: "pnpm exec next dev --port 3110", url: "http://localhost:3110", reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
