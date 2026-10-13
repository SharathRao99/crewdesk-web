import { expect, test, type Page } from "@playwright/test";

import { createEmployee, loginToPeople, noSidewaysScroll } from "./helpers";

// The People screens at 320px, the smallest phones still in use (this file runs only in the "narrow" project).
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const fresh = (page: Page) => {
  const id = unique();
  return createEmployee(page, { name: `Leave ${id}`, work_email: `leave.${id}@example.test`, joining_date: "2024-01-15" });
};

test("the leave form and the employee panels fit and are easy to tap at 320px", async ({ page }) => {
  await loginToPeople(page, "narrow", "ready", "q");
  const e = await fresh(page);
  await page.goto("/people/leave/new");
  await noSidewaysScroll(page);
  for (const name of ["Employee", "Leave type", "First day", "Reason (optional)"]) {
    const box = (await page.getByRole(name === "Employee" || name === "Leave type" ? "combobox" : "textbox", { name }).first().boundingBox().catch(() => null)) ?? (await page.getByLabel(name).first().boundingBox());
    expect(box!.height, name).toBeGreaterThanOrEqual(40);
    expect(box!.x + box!.width, name).toBeLessThanOrEqual(320);
  }
  await page.goto(`/people/employees/${e.id}`);
  await noSidewaysScroll(page);
  for (const button of ["Record leave", "Adjust balance", "Record notice"]) {
    const target = page.getByRole(button === "Record leave" ? "link" : "button", { name: button }).first();
    expect((await target.boundingBox())!.height, button).toBeGreaterThanOrEqual(40);
  }
  await page.getByRole("button", { name: "Adjust balance" }).click();
  await noSidewaysScroll(page);
  const dialog = (await page.getByRole("dialog").boundingBox())!;
  expect(dialog.x).toBeGreaterThanOrEqual(0);
  expect(dialog.x + dialog.width).toBeLessThanOrEqual(320);
});

test("the rules and holidays pages fit at 320px", async ({ page }) => {
  await loginToPeople(page, "narrow", "ready", "r");
  for (const path of ["/people/policy", "/people/holidays", "/people/leave"]) {
    await page.goto(path);
    await noSidewaysScroll(page);
  }
  await page.goto("/people/policy");
  for (const label of ["Probation for new joiners (months)", "Notice period"]) {
    const box = (await page.getByLabel(label, { exact: true }).boundingBox())!;
    expect(box.height, label).toBeGreaterThanOrEqual(40);
  }
  expect((await page.getByRole("checkbox", { name: "Mon" }).boundingBox())!.height).toBeGreaterThanOrEqual(40);
  expect((await page.getByRole("button", { name: "Save rules" }).boundingBox())!.height).toBeGreaterThanOrEqual(40);
});
