import { expect, test, type Page } from "@playwright/test";

import { addDays, createEmployee, employeeSession, fillStable, gotoReady, leaveTypeId, loginToPeople, mondayOfWeek, monthOf, openMenu, recordLeave } from "./helpers";

// Weeks 40+ of March next year are kept for these tests, clear of the leave and request tests. Company "e2e-q-<project>"
// has the standard rules; company "e2e-t-<project>" is where the monthly limit and the on/off setting are changed.
test.describe.configure({ timeout: 150_000 });

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const person = (hr: Page, name: string, extra: Record<string, unknown> = {}) => {
  const id = unique();
  return createEmployee(hr, { name: `${name} ${id}`, work_email: `${name.toLowerCase()}.${id}@example.test`, joining_date: "2024-01-15", ...extra });
};
const origin = (p: Page) => new URL(p.url()).origin;
const patchPolicy = (hr: Page, data: object) => hr.request.patch("/api/backend/people/policy", { data, headers: { Origin: origin(hr) } });

async function requestWfh(emp: Page, o: { start: string; end?: string; reason?: string; part?: string }) {
  await gotoReady(emp, "/people/me/wfh/new");
  await fillStable(emp.getByLabel("First day"), o.start); // (a page that has only just loaded can still wipe a field)
  if (o.end) await fillStable(emp.getByLabel(/Last day/), o.end);
  if (o.part) await emp.getByRole("radio", { name: o.part }).click();
  if (o.reason) await emp.getByLabel("Reason (optional)").fill(o.reason);
}

test("an employee asks, their manager approves, and it is tracked for everyone who should see it", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const boss = await person(page, "Boss");
  const asha = await person(page, "Asha", { manager_id: boss.id });
  const bs = await employeeSession(browser, page, boss.id);
  const es = await employeeSession(browser, page, asha.id);
  const monday = mondayOfWeek(40);
  const month = monthOf(monday);

  await requestWfh(es.page, { start: monday, end: addDays(monday, 2), reason: "Plumber visiting" });
  await expect(es.page.getByText("3 days").first()).toBeVisible();
  await es.page.getByRole("button", { name: "Send request" }).click();
  await expect(es.page.getByText("Request sent")).toBeVisible();
  await expect(es.page.getByText("Work from home request")).toBeVisible();
  await expect(es.page.getByText("Waiting")).toBeVisible();

  await bs.page.goto("/people/requests");
  const card = bs.page.getByRole("listitem").filter({ hasText: asha.name });
  await expect(card.getByText("Work from home request")).toBeVisible();
  await card.getByRole("button", { name: "Approve", exact: true }).click();
  await bs.page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(bs.page.getByText("Approved: the work from home is recorded")).toBeVisible();

  await es.page.goto(`/people/me/wfh?month=${month}`);
  await expect(es.page.getByText(/3 days this month/)).toBeVisible();
  await expect(es.page.getByText(new RegExp(`Approved by ${boss.name}`))).toBeVisible();

  await bs.page.goto(`/people/wfh?month=${month}`); // the manager's team view
  await expect(bs.page.getByRole("heading", { name: "Team work from home" })).toBeVisible();
  await expect(bs.page.getByText(asha.name).first()).toBeVisible();
  await bs.page.getByRole("button", { name: "By person" }).click();
  await expect(bs.page.getByText(asha.name)).toBeVisible();
  await expect(bs.page.getByText("3", { exact: true }).first()).toBeVisible();

  await page.goto(`/people/wfh?month=${month}&view=people`); // HR sees everyone
  await expect(page.getByRole("heading", { name: "Work from home" })).toBeVisible();
  await expect(page.getByText(asha.name)).toBeVisible();
  await bs.ctx.close(); await es.ctx.close();
});

test("the form counts working days, takes half days, and refuses a day already on leave", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await person(page, "Wes");
  const s = await employeeSession(browser, page, e.id);
  const monday = mondayOfWeek(41);
  await requestWfh(s.page, { start: addDays(monday, 4), end: addDays(monday, 8) }); // Fri to Tue
  await expect(s.page.getByText("3 days").first()).toBeVisible();
  await expect(s.page.getByText(/2 weekly off days/)).toBeVisible();

  await s.page.getByLabel(/Last day/).fill("");
  await s.page.getByRole("radio", { name: "First half" }).click();
  await expect(s.page.getByText("0.5 days").first()).toBeVisible();

  await recordLeave(page, { employee_id: e.id, type_id: await leaveTypeId(page, "PL"), start_date: monday });
  await requestWfh(s.page, { start: monday });
  await expect(s.page.getByRole("region", { name: "What this counts as" }).getByRole("alert")).toContainText(monday);
  await expect(s.page.getByRole("button", { name: "Send request" })).toBeDisabled();
  await s.ctx.close();
});

test("HR records work from home directly and can cancel it", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await person(page, "Rec");
  const monday = mondayOfWeek(42);
  await gotoReady(page, "/people/wfh/new");
  await page.getByRole("combobox", { name: "Employee" }).fill(e.name);
  await page.getByRole("option", { name: new RegExp(e.name) }).click();
  await fillStable(page.getByLabel("First day"), monday);
  await fillStable(page.getByLabel(/Last day/), addDays(monday, 1));
  await expect(page.getByText("2 days").first()).toBeVisible();
  await page.getByLabel("Reason (optional)").fill("Moved house");
  await page.getByRole("button", { name: "Record work from home" }).click();
  await expect(page.getByText("Work from home recorded: 2 days")).toBeVisible();
  await expect(page).toHaveURL(/\/people\/wfh\?view=records/);

  await page.goto(`/people/wfh?month=${monthOf(monday)}&view=records&employee_id=${e.id}`);
  await expect(page.getByText(/2 days/).first()).toBeVisible();
  await expect(page.getByText("Approved by HR")).toBeVisible();
  await page.getByRole("button", { name: /^Cancel/ }).first().click();
  await page.getByRole("button", { name: "Cancel work from home" }).click();
  await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
});

// These two change settings of the same company, so they take turns.
test.describe("company t settings", () => {
test.describe.configure({ mode: "serial" });
test("the monthly limit is HR's to go past: a manager is told, HR must tick a box", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "t");
  expect((await patchPolicy(page, { wfh_monthly_limit: 3 })).status()).toBe(200);
  try {
    const boss = await person(page, "Boss");
    const e = await person(page, "Over", { manager_id: boss.id });
    const bs = await employeeSession(browser, page, boss.id);
    const es = await employeeSession(browser, page, e.id);
    const monday = mondayOfWeek(43);
    await requestWfh(es.page, { start: monday, end: addDays(monday, 4) }); // 5 days against 3
    await expect(es.page.getByText(/over the monthly limit/i)).toBeVisible();
    await es.page.getByRole("button", { name: "Send request" }).click();
    await expect(es.page.getByText("Waiting")).toBeVisible();

    await bs.page.goto("/people/requests");
    await expect(bs.page.getByText(/only HR can approve it/i).first()).toBeVisible();
    await bs.page.getByRole("button", { name: "Approve", exact: true }).click();
    await bs.page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(bs.page.getByRole("alert").filter({ hasText: "Only HR can approve it" })).toBeVisible();

    await page.goto("/people/requests");
    const card = page.getByRole("listitem").filter({ hasText: e.name });
    await card.getByRole("button", { name: "Approve", exact: true }).click();
    const approve = page.getByRole("button", { name: "Approve", exact: true });
    await expect(approve).toBeDisabled();
    await page.getByRole("checkbox", { name: /over the monthly limit/ }).click();
    await approve.click();
    await expect(page.getByText("Approved: the work from home is recorded")).toBeVisible();

    await es.page.goto(`/people/me/wfh?month=${monthOf(monday)}`);
    await expect(es.page.getByText(/of 3 allowed this month/)).toBeVisible();
    await expect(es.page.getByText("Over the limit")).toBeVisible();
    await bs.ctx.close(); await es.ctx.close();
  } finally {
    await patchPolicy(page, { wfh_monthly_limit: 0 });
  }
});

test("a company can switch work from home off", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "t");
  const e = await person(page, "Off");
  const es = await employeeSession(browser, page, e.id);
  try {
    expect((await patchPolicy(page, { wfh_enabled: false })).status()).toBe(200);
    await es.page.goto("/people/me/wfh");
    await expect(es.page.getByText("Work from home is not switched on for your company.")).toBeVisible();
    await expect(es.page.getByRole("link", { name: /Request/ })).toHaveCount(0);
    await es.page.goto("/people/me");
    await expect(es.page.getByRole("link", { name: "Request work from home" })).toHaveCount(0);
    const refused = await es.page.request.post("/api/backend/people/me/wfh-requests", { data: { start_date: mondayOfWeek(44) }, headers: { Origin: origin(es.page) } });
    expect(refused.status()).toBe(422);
  } finally {
    await patchPolicy(page, { wfh_enabled: true });
    await es.ctx.close();
  }
});
});

test("everyone finds it in their own menu", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const boss = await person(page, "Boss");
  await person(page, "Report", { manager_id: boss.id });
  const plain = await person(page, "Plain");
  const bs = await employeeSession(browser, page, boss.id);
  const ps = await employeeSession(browser, page, plain.id);
  await page.goto("/people/employees");
  await openMenu(page);
  await expect(page.getByRole("link", { name: "Work from home" })).toBeVisible();
  await bs.page.goto("/people/me");
  await openMenu(bs.page);
  await expect(bs.page.getByRole("link", { name: "Team work from home" })).toBeVisible();
  await expect(bs.page.getByRole("link", { name: "Work from home", exact: true })).toBeVisible(); // and their own
  await ps.page.goto("/people/me");
  await openMenu(ps.page);
  await expect(ps.page.getByRole("link", { name: "Work from home", exact: true })).toBeVisible();
  await expect(ps.page.getByRole("link", { name: "Team work from home" })).toHaveCount(0);
  await ps.page.goto("/people/wfh");
  await expect(ps.page.getByText("There is nothing for you to approve")).toBeVisible(); // not a manager: not theirs to see
  expect((await ps.page.request.get("/api/backend/people/wfh/summary")).status()).toBe(403);
  await bs.ctx.close(); await ps.ctx.close();
});
