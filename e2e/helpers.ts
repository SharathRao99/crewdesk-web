import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, type Page } from "@playwright/test";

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
// Company "p" is read by the list tests and never changed; company "q" is where tests add and edit people.
export const peopleEmail = (project: string, who: "ready" | "recruiter" | "employee" = "ready", company: "p" | "q" = "p") =>
  `${who}-${project}@e2e-${company}-${project}.test`;

export async function loginToPeople(page: Page, project: string, who: "ready" | "recruiter" | "employee" = "ready", company: "p" | "q" = "p") {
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
