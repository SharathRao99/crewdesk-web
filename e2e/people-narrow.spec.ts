import { expect, test, type Page } from "@playwright/test";

import { createEmployee, employeeSession, fillStable, gotoReady, loginToPeople, mondayOfWeek, noSidewaysScroll } from "./helpers";


// The People screens at 320px, the smallest phones still in use (this file runs only in the "narrow" project).
// Several signed-in people per test: give them time.
test.describe.configure({ timeout: 150_000 });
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
  await page.waitForLoadState("networkidle");
  for (const label of ["Probation for new joiners (months)", "Notice period"]) {
    const field = page.getByLabel(label, { exact: true });
    await expect(field).toBeVisible();
    expect((await field.boundingBox())!.height, label).toBeGreaterThanOrEqual(40);
  }
  const mon = page.getByRole("checkbox", { name: "Mon" });
  await expect(mon).toBeVisible();
  expect((await mon.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  const save = page.getByRole("button", { name: "Save rules" });
  await expect(save).toBeVisible();
  expect((await save.boundingBox())!.height).toBeGreaterThanOrEqual(40);
});

test("the setup link page and the employee screens fit and are easy to tap", async ({ page, browser }) => {
  await loginToPeople(page, "narrow", "ready", "q");
  const e = await fresh(page);
  await page.goto(`/people/employees/${e.id}`);
  await noSidewaysScroll(page); // the new Login card too
  await page.getByRole("region", { name: "Login" }).getByRole("button", { name: "Create login link" }).click();
  const dialog = page.getByRole("dialog", { name: /Login link for/ });
  const url = await dialog.getByLabel("Login link").inputValue();
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect((await dialog.getByRole("button", { name: "Copy" }).boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await dialog.getByRole("button", { name: "Done" }).click();

  const ctx = await browser.newContext({ baseURL: new URL(page.url()).origin, viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  const emp = await ctx.newPage();
  await emp.goto(url);
  await noSidewaysScroll(emp);
  for (const label of ["New password", "Repeat new password"]) {
    const b = (await emp.getByLabel(label, { exact: true }).boundingBox())!;
    expect(b.height, label).toBeGreaterThanOrEqual(40);
    expect(b.x + b.width, label).toBeLessThanOrEqual(320);
  }
  expect((await emp.getByRole("button", { name: "Set password and continue" }).boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await emp.getByLabel("New password", { exact: true }).fill("a-long-enough-password");
  await emp.getByLabel("Repeat new password").fill("a-long-enough-password");
  await emp.getByRole("button", { name: "Set password and continue" }).click();
  await emp.waitForURL(/\/people\/me$/);
  for (const path of ["/people/me", "/people/me/leave", "/people/me/holidays"]) {
    await emp.goto(path);
    await expect(emp.getByRole("heading").first()).toBeVisible();
    await noSidewaysScroll(emp);
  }
  await emp.goto("/people/me");
  for (const name of ["Previous leave year", "Next leave year"]) expect((await emp.getByRole("button", { name }).boundingBox())!.height, name).toBeGreaterThanOrEqual(40);
  await ctx.close();
});

test("the request screens fit and are easy to tap", async ({ page, browser }) => {
  await loginToPeople(page, "narrow", "ready", "q");
  const boss = await fresh(page);
  const id = unique();
  const asha = await createEmployee(page, { name: `Asha ${id}`, work_email: `asha.${id}@example.test`, joining_date: "2024-01-15", manager_id: boss.id });
  const a = await employeeSession(browser, page, asha.id);
  const b = await employeeSession(browser, page, boss.id);

  await gotoReady(a.page, "/people/me/requests/new");
  await noSidewaysScroll(a.page);
  for (const name of ["Leave type", "First day", "Last day (leave empty for one day)", "Reason (optional)"]) {
    const box = (await (name === "Leave type" ? a.page.getByRole("combobox", { name }) : a.page.getByLabel(name)).boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(40);
    expect(box.x + box.width, name).toBeLessThanOrEqual(320);
  }
  await a.page.getByRole("combobox", { name: "Leave type" }).click();
  await a.page.getByRole("option", { name: /Planned leave/ }).click();
  await fillStable(a.page.getByLabel("First day"), mondayOfWeek(30));
  await expect(a.page.getByText("1 day").first()).toBeVisible();
  await noSidewaysScroll(a.page);
  expect((await a.page.getByRole("button", { name: "Send request" }).boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await a.page.getByRole("button", { name: "Send request" }).click();
  await expect(a.page.getByText("Waiting")).toBeVisible();
  await noSidewaysScroll(a.page);
  expect((await a.page.getByRole("button", { name: "Withdraw request" }).boundingBox())!.height).toBeGreaterThanOrEqual(40);

  await gotoReady(b.page, "/people/requests");
  await expect(b.page.getByText(asha.name).first()).toBeVisible();
  await noSidewaysScroll(b.page);
  for (const name of ["Approve", "Reject", "Waiting", "Approved", "Rejected", "Withdrawn"]) {
    expect((await b.page.getByRole("button", { name, exact: true }).first().boundingBox())!.height, name).toBeGreaterThanOrEqual(40);
  }
  await b.page.getByRole("button", { name: "Approve", exact: true }).click();
  const dialog = (await b.page.getByRole("dialog").boundingBox())!;
  expect(dialog.x).toBeGreaterThanOrEqual(0);
  expect(dialog.x + dialog.width).toBeLessThanOrEqual(320);
  await a.ctx.close(); await b.ctx.close();
});

test("the work from home screens fit and are easy to tap", async ({ page, browser }) => {
  await loginToPeople(page, "narrow", "ready", "q");
  const boss = await fresh(page);
  const id = unique();
  const asha = await createEmployee(page, { name: `Asha ${id}`, work_email: `asha.${id}@example.test`, joining_date: "2024-01-15", manager_id: boss.id });
  const a = await employeeSession(browser, page, asha.id);
  const b = await employeeSession(browser, page, boss.id);

  await a.page.goto("/people/me/wfh");
  await noSidewaysScroll(a.page);
  for (const name of ["Previous month", "Next month"]) expect((await a.page.getByRole("button", { name }).boundingBox())!.height, name).toBeGreaterThanOrEqual(40);
  expect((await a.page.getByRole("link", { name: /Request/ }).boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await gotoReady(a.page, "/people/me/wfh/new");
  await noSidewaysScroll(a.page);
  for (const label of ["First day", "Last day (leave empty for one day)", "Reason (optional)"]) {
    const box = (await a.page.getByLabel(label).boundingBox())!;
    expect(box.height, label).toBeGreaterThanOrEqual(40);
    expect(box.x + box.width, label).toBeLessThanOrEqual(320);
  }
  await fillStable(a.page.getByLabel("First day"), mondayOfWeek(45));
  await expect(a.page.getByText("1 day").first()).toBeVisible();
  await noSidewaysScroll(a.page);
  await a.page.getByRole("button", { name: "Send request" }).click();
  await expect(a.page.getByText("Waiting")).toBeVisible();

  await b.page.goto("/people/requests");
  await expect(b.page.getByText("Work from home request").first()).toBeVisible();
  await noSidewaysScroll(b.page);
  await b.page.goto("/people/wfh");
  await noSidewaysScroll(b.page);
  for (const name of ["Who is out", "By person", "Records"]) expect((await b.page.getByRole("button", { name }).boundingBox())!.height, name).toBeGreaterThanOrEqual(40);

  await page.goto("/people/wfh");
  await noSidewaysScroll(page);
  await page.goto("/people/wfh/new");
  await noSidewaysScroll(page);
  for (const name of ["Employee", "First day", "Reason (optional)"]) {
    const box = (await (name === "Employee" ? page.getByRole("combobox", { name }) : page.getByLabel(name)).boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(40);
    expect(box.x + box.width, name).toBeLessThanOrEqual(320);
  }
  await a.ctx.close(); await b.ctx.close();
});
