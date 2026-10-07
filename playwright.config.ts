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
  use: { baseURL: "http://localhost:3100", channel: "chrome" }, // uses the installed Chrome, no browser download
  projects: Object.entries(viewports).map(([name, viewport]) => ({
    name,
    use: { viewport, isMobile: name === "phone", hasTouch: name !== "desktop" },
  })),
  // Port 3100, not 3000, so the tests never attach to some other app already running.
  webServer: { command: "pnpm dev --port 3100", url: "http://localhost:3100", reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
