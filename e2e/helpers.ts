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
  await page.waitForURL(/\/candidates/);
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
