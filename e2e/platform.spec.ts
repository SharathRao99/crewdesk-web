import { expect, test } from "@playwright/test";

import { loginAs, noSidewaysScroll, readyEmail } from "./helpers";

// The shell around the modules: the Apps screen, getting back to it, old links, and the security headers.

test("the Apps screen is home, each module opens from it, and All apps leads back", async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
  // An administrator has Hiring and People, so sign-in lands on the Apps screen.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Your apps" })).toBeVisible();
  await noSidewaysScroll(page);

  await page.getByRole("link", { name: /Hiring/ }).click();
  await expect(page).toHaveURL(/\/hiring\/candidates/);
  await page.getByRole("link", { name: "All apps" }).first().click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole("link", { name: /People/ }).click();
  await expect(page).toHaveURL(/\/people\/employees/);
  await expect(page.getByRole("heading", { name: "Employees" })).toBeVisible();
  await page.getByRole("link", { name: "All apps" }).first().click();
  await expect(page).toHaveURL(/\/$/);
});

test("old links keep working", async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
  await page.goto("/roles");
  await expect(page).toHaveURL(/\/hiring\/roles$/);
  await page.goto("/jobs/abc");
  await expect(page).toHaveURL(/\/hiring\/jobs\/abc$/);
});

test("pages carry a nonce-based CSP and the other security headers", async ({ page }) => {
  const res = await page.goto("/login");
  const h = res!.headers();
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["permissions-policy"]).toContain("camera=()");
});

test("the page runs under the CSP with no violations", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (/content security policy|refused to/i.test(m.text())) problems.push(m.text()); });
  await page.goto("/login");
  await page.getByLabel("Email").fill("someone@example.com"); // the form is interactive, so scripts did run
  await expect(page.getByLabel("Email")).toHaveValue("someone@example.com");
  expect(problems).toEqual([]);
});

test("another site cannot trigger a sign-out", async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
  const cross = await page.request.get("/signout", { headers: { "Sec-Fetch-Site": "cross-site" }, maxRedirects: 0 });
  expect(cross.status()).toBe(403);
  await page.goto("/hiring/candidates"); // still signed in
  await expect(page).toHaveURL(/\/hiring\/candidates/);
});
