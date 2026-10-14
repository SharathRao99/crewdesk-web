import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, type Browser, type Locator, type Page } from "@playwright/test";

export const INITIAL = "Initial-Pass-123";
export const NEW_PASSWORD = "A-brand-new-password-1";

export const emailFor = (project: string, company: "a" | "b") => `hr-${project}@e2e-${company}.test`;
export const roleFor = (project: string) => `php-dev-${project}`;

/** Accounts already past the forced password change, so tests can sign in directly. */
export const readyEmail = (project: string, company: "a" | "b") => `ready-${project}@e2e-${company}.test`;

export async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname !== "/login"); // the Apps screen (two modules), or straight into the only one
}

export async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** On a phone the filters sit behind a button; elsewhere they are always shown. */
export async function openFilters(page: Page) {
  const toggle = page.getByRole("button", { name: /^Filters/ });
  if (await toggle.isVisible()) await toggle.click();
}

export const BASE = "http://localhost:3110";

/** Ready-made form links the seed created for this project: one already answered, one expired. */
export function seededLinks(project: string): { answered: string; expired: string } {
  return JSON.parse(readFileSync(resolve(__dirname, ".seed.json"), "utf8"))[project];
}

/** Finish whatever run is open for a role, as the background worker would. (No worker runs during browser tests.) */
export function finishRun(role: string, kept = 7) {
  const api = resolve(__dirname, "../../crewdesk-api");
  const code = [
    "from datetime import datetime, timezone",
    "from sourcer.tenancy.db import tenant_db",
    "db = tenant_db('e2e-a')",
    `r = db['jobs'].update_one({'role': ${JSON.stringify(role)}, 'status': {'$in': ['queued', 'running', 'paused']}}, {'$set': {'status': 'done', 'phase': 'finished', 'kept': ${kept}, 'finished_at': datetime.now(timezone.utc)}})`,
    "assert r.matched_count == 1, 'no open run to finish'",
  ].join("\n");
  execFileSync(`${api}/.venv/bin/python`, ["-c", code], {
    cwd: api,
    env: { ...process.env, MONGODB_URI: process.env.MONGODB_URI ?? "mongodb://localhost:27017", PLATFORM_DB: "e2e_platform", TENANT_DB_PREFIX: "e2e_t_", SECRETS_KEY: "ZmFrZS1rZXktZm9yLXRlc3RzLW9ubHktMDEyMzQ1Njc=" },
  });
}

/** Make a role through the API, so a test does not have to fill the whole form. */
export async function makeRole(page: Page, name: string) {
  const res = await page.request.post("/api/backend/roles", {
    headers: { Origin: BASE },
    data: { name, languages: ["PHP"], keywords: ["laravel"], locations: ["Pune"], exclude_locations: [], min_years: 2, max_years: 6, min_public_repos: 3,
            active_within_months: 12, min_language_share: 0.3, min_keyword_repos: 1, role_title: "PHP Developer", manifest_contains: [] },
  });
  expect(res.status(), await res.text()).toBe(201);
}

/** The company made just for People tests in this browser project, and its accounts (see scripts/seed_e2e.py). */
// Company "p" is read by the list tests and never changed; "q" is where tests add people and record leave (default rules,
// never changed); "r" is where tests change the company's rules and holidays; "s" is where the manager-approval switch is flipped; "t" is where the work-from-home limit and switch are changed.
export type PeopleCompany = "p" | "q" | "r" | "s" | "t";
export const peopleEmail = (project: string, who: "ready" | "recruiter" | "employee" = "ready", company: PeopleCompany = "p") =>
  `${who}-${project}@e2e-${company}-${project}.test`;

export async function loginToPeople(page: Page, project: string, who: "ready" | "recruiter" | "employee" = "ready", company: PeopleCompany = "p") {
  await page.goto("/login");
  await page.getByLabel("Email").fill(peopleEmail(project, who, company));
  await page.getByLabel("Password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

/** Create an employee through the signed-in session (the way the page does), for tests that need a fresh one. */
export async function createEmployee(page: Page, data: Record<string, unknown>) {
  const res = await page.request.post("/api/backend/people/employees", { data, headers: { Origin: new URL(page.url()).origin } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as { id: string; name: string; employee_no: string };
}

/** The Monday of the nth week of March next year, as YYYY-MM-DD: far enough ahead that nothing collides, and a known weekday. */
export function mondayOfWeek(week: number) {
  const d = new Date(Date.UTC(new Date().getFullYear() + 1, 2, 1));
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCDate(d.getUTCDate() + 7 * week);
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Record leave through the signed-in session, for tests that need some to exist. */
export async function recordLeave(page: Page, data: Record<string, unknown>) {
  const res = await page.request.post("/api/backend/people/leave", { data, headers: { Origin: new URL(page.url()).origin } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as { id: string; days: number };
}

export async function leaveTypeId(page: Page, code: string) {
  const types = (await (await page.request.get("/api/backend/people/leave-types")).json()) as { id: string; code: string }[];
  return types.find((t) => t.code === code)!.id;
}

/** The Monday of the nth week of March THIS year (so it counts in the balance a page opens on). */
export function mondayThisYear(week: number) {
  const d = new Date(Date.UTC(new Date().getFullYear(), 2, 1));
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCDate(d.getUTCDate() + 7 * week);
  return d.toISOString().slice(0, 10);
}

/** HR makes a login link for an employee and the employee opens it and sets a password: returns their signed-in page. */
export async function employeeSession(browser: Browser, hr: Page, employeeId: string, password = "an-employee-password-1") {
  const origin = new URL(hr.url()).origin;
  const res = await hr.request.post(`/api/backend/people/employees/${employeeId}/login-link`, { headers: { Origin: origin } });
  expect(res.status(), await res.text()).toBe(201);
  const { token } = (await res.json()) as { token: string };
  const ctx = await browser.newContext({ baseURL: origin });
  const page = await ctx.newPage();
  await page.goto(`/join/${token}`);
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Repeat new password").fill(password);
  await page.getByRole("button", { name: "Set password and continue" }).click();
  await page.waitForURL(/\/people\//);
  return { ctx, page };
}

/** On a phone (under 768px) the menu is a drawer behind a button; from tablet up it is always showing, and the button would close it. */
export async function openMenu(page: Page) {
  const width = page.viewportSize()?.width ?? 1280;
  if (width < 768) await page.getByRole("button", { name: /toggle sidebar/i }).click();
}

/** The month (2027-03) a YYYY-MM-DD date falls in. */
export const monthOf = (iso: string) => iso.slice(0, 7);

/**
 * Type into a field and make sure it stuck. A page that has only just loaded can still be starting up, and starting up
 * resets a form field: so check the value, and type again if it was wiped.
 */
export async function fillStable(field: Locator, value: string) {
  // A field inside a streamed section can be on screen before React has hold of it: text typed then is lost on the next render.
  await expect.poll(() => field.evaluate((n) => Object.keys(n).some((k) => k.startsWith("__reactProps"))), { timeout: 15_000 }).toBe(true);
  await expect(async () => {
    await field.fill(value);
    expect(await field.inputValue()).toBe(value);
  }).toPass({ timeout: 15_000 });
}

/** Click a switch and make sure it flipped, trying again if the page was not ready to take the click yet. */
export async function flipSwitch(toggle: Locator) {
  const before = await toggle.getAttribute("aria-checked");
  await expect(async () => {
    await toggle.click();
    await expect(toggle).not.toHaveAttribute("aria-checked", before ?? "", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
}

/** Go to a page and wait until it has finished starting up, so typing and clicking are safe (see Providers). */
export async function gotoReady(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
}
