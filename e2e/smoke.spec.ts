import { expect, test } from "@playwright/test";

test("home renders, reports API state, and never scrolls sideways", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Talent Sourcer").first()).toBeVisible();
  await expect(page.getByText(/API (online|offline)/)).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the proxy refuses anything but /health without sign-in", async ({ request }) => {
  expect((await request.get("/api/backend/candidates")).status()).toBe(401);
  expect((await request.get("/api/backend/me")).status()).toBe(401);
  expect((await request.get("/api/backend/health")).status()).not.toBe(401);
});
