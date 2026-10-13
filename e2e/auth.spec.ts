import { expect, test, type Page } from "@playwright/test";

import { loginAs, readyEmail } from "./helpers";

const INITIAL = "Initial-Pass-123";
const NEW_PASSWORD = "A-brand-new-password-1";

const emailFor = (project: string, company: "a" | "b") => `hr-${project}@e2e-${company}.test`;

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/hiring/candidates");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await noSidewaysScroll(page);
});

test("a wrong password shows one generic error and does not sign in", async ({ page }, info) => {
  await signIn(page, emailFor(info.project.name, "a"), "not-the-password");
  await expect(page.locator("form").getByRole("alert")).toHaveText("Invalid email or password");
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, "nobody@e2e-a.test", "whatever");
  await expect(page.locator("form").getByRole("alert")).toHaveText("Invalid email or password"); // same words for an unknown email
});

test("first login forces a new password, then lands on the Apps screen; sign-out ends the session", async ({ page }, info) => {
  await signIn(page, emailFor(info.project.name, "a"), INITIAL);
  await expect(page).toHaveURL(/\/change-password$/);
  await page.goto("/hiring/candidates"); // cannot skip past it
  await expect(page).toHaveURL(/\/change-password$/);

  await page.getByLabel("Current password").fill(INITIAL);
  await page.getByLabel("New password", { exact: true }).fill("short");
  await page.getByLabel("Repeat new password").fill("short");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("at least 10");

  await page.getByLabel("Current password").fill(INITIAL);
  await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Repeat new password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/\/$/); // the Apps screen: an administrator has Hiring and People
  await expect(page.getByText("Alpha Co").first()).toBeVisible();
  await noSidewaysScroll(page);

  // Sign out lives in the account menu at the top right, on every screen size.
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/hiring/candidates");
  await expect(page).toHaveURL(/\/login$/);
});

test("each company only ever sees its own candidates, whatever the browser sends", async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "b"));
  const spoofed = { "X-Tenant": "e2e-a", "X-User-Id": "000000000000000000000000" };
  const role = `php-dev-${info.project.name}`;
  const res = await page.request.get(`/api/backend/candidates?role=${role}`, { headers: spoofed });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.total).toBe(1); // company B has exactly one candidate...
  expect(body.items.map((i: { login: string }) => i.login)).toEqual(["zed"]); // ...and the spoofed headers changed nothing
});

test("until the one-time password is changed the API gives out no data", async ({ page }, info) => {
  await signIn(page, emailFor(info.project.name, "b"), INITIAL);
  await expect(page).toHaveURL(/\/change-password$/); // sign-in finished, so the session cookie is set
  const role = `php-dev-${info.project.name}`;
  const res = await page.request.get(`/api/backend/candidates?role=${role}`);
  expect(res.status()).toBe(403); // refused by the API itself, not only by the page redirect
});

test("the API proxy refuses cross-site writes, the login route and signed-out access", async ({ page, request }, info) => {
  expect((await request.get("/api/backend/candidates")).status()).toBe(401);
  expect((await request.get("/api/backend/health")).status()).toBe(200);

  await loginAs(page, readyEmail(info.project.name, "b"));
  const role = `php-dev-${info.project.name}`;
  const evil = await page.request.patch(`/api/backend/candidates/${role}/zed`, {
    data: { status: "hired" }, headers: { Origin: "https://evil.example" },
  });
  expect(evil.status()).toBe(403);
  expect((await page.request.post("/api/backend/auth/login", { data: {}, headers: { Origin: "http://localhost:3110" } })).status()).toBe(403);
  const body = await (await page.request.get(`/api/backend/candidates/${role}/zed`)).json();
  expect(body.status).toBe("new"); // the refused write changed nothing
});
