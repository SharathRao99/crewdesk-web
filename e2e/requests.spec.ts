import { expect, test, type Page } from "@playwright/test";

import { addDays, createEmployee, employeeSession, fillStable, flipSwitch, gotoReady, loginToPeople, mondayOfWeek, openMenu } from "./helpers";

// Company "e2e-q-<project>" keeps the standard rules; each test makes its own people and uses a week of its own
// (weeks 10..29 of March next year, clear of the leave tests). Company "e2e-s-<project>" is where the manager-approval
// switch is turned off and on again (the rules page saves every rule at once, so it has a company of its own).

// Several signed-in people per test (HR, a manager, an employee): give them time.
test.describe.configure({ timeout: 150_000 });

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const person = (hr: Page, name: string, extra: Record<string, unknown> = {}) => {
  const id = unique();
  return createEmployee(hr, { name: `${name} ${id}`, work_email: `${name.toLowerCase()}.${id}@example.test`, joining_date: "2024-01-15", ...extra });
};
const origin = (p: Page) => new URL(p.url()).origin;

async function requestLeave(emp: Page, o: { type: string; start: string; end?: string; reason?: string }) {
  await gotoReady(emp, "/people/me/requests/new");
  await emp.getByRole("combobox", { name: "Leave type" }).click();
  await emp.getByRole("option", { name: new RegExp(o.type) }).click();
  await fillStable(emp.getByLabel("First day"), o.start);
  if (o.end) await fillStable(emp.getByLabel(/Last day/), o.end);
  if (o.reason) await fillStable(emp.getByLabel("Reason (optional)"), o.reason);
}

test("an employee asks, their manager approves, and the leave is recorded", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const boss = await person(page, "Boss");
  const asha = await person(page, "Asha", { manager_id: boss.id });
  const bossSession = await employeeSession(browser, page, boss.id);
  const ashaSession = await employeeSession(browser, page, asha.id);
  const monday = mondayOfWeek(10);

  const a = ashaSession.page;
  await requestLeave(a, { type: "Planned leave", start: monday, end: addDays(monday, 4), reason: "Family trip" });
  await expect(a.getByText(/Requests go to/).first()).toContainText(boss.name);
  await expect(a.getByText("5 days").first()).toBeVisible();
  await a.getByRole("button", { name: "Send request" }).click();
  await expect(a.getByText("Request sent")).toBeVisible();
  await expect(a).toHaveURL(/\/people\/me\/requests$/);
  await expect(a.getByText("Waiting")).toBeVisible();
  await expect(a.getByText(/Family trip/)).toBeVisible();

  const b = bossSession.page;
  await b.goto("/people/me");
  await openMenu(b);
  await expect(b.getByRole("link", { name: /Team requests/ })).toBeVisible();
  await expect(b.getByLabel("1 waiting")).toBeVisible(); // the badge in the menu
  await b.getByRole("link", { name: /Team requests/ }).click();
  await expect(b.getByText(asha.name)).toBeVisible();
  await expect(b.getByText(/18 left, 13 after this/)).toBeVisible();
  await b.getByRole("button", { name: "Approve", exact: true }).click();
  await b.getByLabel(/Note for the employee/).fill("Enjoy the trip");
  await b.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(b.getByText("Approved: the leave is recorded")).toBeVisible();
  await expect(b.getByText("Nothing is waiting for you")).toBeVisible();

  await a.reload();
  await expect(a.getByText(new RegExp(`Approved by ${boss.name}`))).toBeVisible();
  await expect(a.getByText(/Enjoy the trip/)).toBeVisible();
  await a.goto("/people/me/leave");
  await expect(a.getByText("1 record")).toBeVisible();

  await page.goto(`/people/leave?employee_id=${asha.id}`); // HR sees it recorded, approved by the manager
  await expect(page.getByText(boss.name).locator("visible=true").first()).toBeVisible(); // (a table on wide screens, cards on phones)
  await bossSession.ctx.close(); await ashaSession.ctx.close();
});

test("HR decides a request from someone with no manager, and the page says it goes to HR", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const dan = await person(page, "Dan");
  const s = await employeeSession(browser, page, dan.id);
  await requestLeave(s.page, { type: "Sick leave", start: mondayOfWeek(11) });
  await expect(s.page.getByText(/Requests go to/).first()).not.toContainText("and HR"); // no manager: just HR
  await s.page.getByRole("button", { name: "Send request" }).click();
  await expect(s.page.getByText("Waiting")).toBeVisible();

  await page.goto("/people/requests");
  const card = page.getByRole("listitem").filter({ hasText: dan.name });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved: the leave is recorded")).toBeVisible();

  await s.page.goto("/people/me/requests");
  await expect(s.page.getByText("Approved by HR")).toBeVisible();
  await s.ctx.close();
});

test("a rejection needs a reason, and the employee reads it", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await person(page, "Rae");
  const s = await employeeSession(browser, page, e.id);
  await requestLeave(s.page, { type: "Planned leave", start: mondayOfWeek(12) });
  await s.page.getByRole("button", { name: "Send request" }).click();
  await expect(s.page.getByText("Waiting")).toBeVisible();

  await page.goto("/people/requests");
  const card = page.getByRole("listitem").filter({ hasText: e.name });
  await card.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByText(/Give a reason/)).toBeVisible(); // nothing sent without one
  await page.getByLabel("Reason").fill("Release week, please pick another date");
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByText("Request rejected")).toBeVisible();

  await s.page.goto("/people/me/requests");
  await expect(s.page.getByText("Rejected", { exact: true })).toBeVisible();
  await expect(s.page.getByText(/Release week, please pick another date/)).toBeVisible();
  await s.page.goto("/people/me/leave");
  await expect(s.page.getByText("No leave to show")).toBeVisible();
  await s.ctx.close();
});

test("going over the balance is for HR: a manager is told so, HR must tick a box", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const boss = await person(page, "Boss");
  const e = await person(page, "Over", { manager_id: boss.id });
  const bs = await employeeSession(browser, page, boss.id);
  const es = await employeeSession(browser, page, e.id);
  const monday = mondayOfWeek(13);
  await requestLeave(es.page, { type: "Planned leave", start: monday, end: addDays(monday, 25) }); // 20 working days against 18
  await expect(es.page.getByText(/more than your balance/)).toBeVisible();
  await es.page.getByRole("button", { name: "Send request" }).click();
  await expect(es.page.getByText("Waiting")).toBeVisible();

  await bs.page.goto("/people/requests");
  await expect(bs.page.getByText(/only HR can approve it/i).first()).toBeVisible();
  await bs.page.getByRole("button", { name: "Approve", exact: true }).click();
  await bs.page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(bs.page.getByRole("alert").filter({ hasText: "Only HR can approve it" })).toBeVisible();
  await bs.page.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/people/requests");
  const card = page.getByRole("listitem").filter({ hasText: e.name });
  await card.getByRole("button", { name: "Approve", exact: true }).click();
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  await expect(approve).toBeDisabled();
  await page.getByRole("checkbox", { name: /over the balance/ }).click();
  await approve.click();
  await expect(page.getByText("Approved: the leave is recorded")).toBeVisible();
  await bs.ctx.close(); await es.ctx.close();
});

test("an employee can withdraw a waiting request", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await person(page, "Wes");
  const s = await employeeSession(browser, page, e.id);
  await requestLeave(s.page, { type: "Planned leave", start: mondayOfWeek(14) });
  await s.page.getByRole("button", { name: "Send request" }).click();
  await s.page.getByRole("button", { name: "Withdraw request" }).click();
  await expect(s.page.getByText("Request withdrawn")).toBeVisible();
  await expect(s.page.getByText("Withdrawn by the employee.")).toBeVisible();
  await page.goto("/people/requests");
  await expect(page.getByRole("listitem").filter({ hasText: e.name })).toHaveCount(0);
  await s.ctx.close();
});

test("an employee can ask to move their last working day, and the answer comes back", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await person(page, "Lea", { joining_date: "2026-08-03" });
  const notice = await page.request.post(`/api/backend/people/employees/${e.id}/notice`, { data: { given_on: "2026-10-01" }, headers: { Origin: origin(page) } });
  expect(notice.status()).toBe(201);
  const s = await employeeSession(browser, page, e.id);
  await s.page.goto("/people/me");
  await expect(s.page.getByText(/Your last working day is/)).toBeVisible();
  await s.page.getByRole("button", { name: "Ask to change it" }).click();
  await s.page.getByLabel("New last working day").fill("2027-01-29");
  await s.page.getByLabel("Why").fill("ab");
  await s.page.getByRole("button", { name: "Send request" }).click();
  await expect(s.page.getByText("Say why, in a few words")).toBeVisible();
  await s.page.getByLabel("Why").fill("To finish a handover");
  await s.page.getByRole("button", { name: "Send request" }).click();
  await expect(s.page.getByText("Request sent")).toBeVisible();

  await page.goto("/people/requests");
  const card = page.getByRole("listitem").filter({ hasText: e.name });
  await expect(card.getByText(/Wants to change their last working day/)).toBeVisible();
  await card.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved: the last working day is changed")).toBeVisible();

  await s.page.goto("/people/me");
  await expect(s.page.getByText(/29 Jan 2027/)).toBeVisible();
  await page.goto(`/people/employees/${e.id}`);
  await expect(page.getByText(/asked by the employee/)).toBeVisible(); // HR's notice history says who asked
  await s.ctx.close();
});

test("HR sees waiting requests in the menu, and who is not a manager sees nothing to approve", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await person(page, "Ivy");
  const s = await employeeSession(browser, page, e.id);
  await requestLeave(s.page, { type: "Planned leave", start: mondayOfWeek(15) });
  await s.page.getByRole("button", { name: "Send request" }).click();
  await expect(s.page.getByText("Waiting")).toBeVisible();

  await page.goto("/people/employees");
  await openMenu(page);
  await expect(page.getByRole("link", { name: /Requests/ })).toBeVisible();
  await expect(page.getByLabel(/\d+ waiting/)).toBeVisible();

  await s.page.goto("/people/me");
  await openMenu(s.page);
  await expect(s.page.getByRole("link", { name: /Team requests/ })).toHaveCount(0); // Ivy manages nobody
  await s.page.goto("/people/requests");
  await expect(s.page.getByText("There is nothing for you to approve")).toBeVisible();
  const api = await s.page.request.get("/api/backend/people/requests");
  expect(api.status()).toBe(403);
  await s.ctx.close();
});

test("a manager cannot see or decide anyone else's requests, by page or by API", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const boss = await person(page, "Boss");
  const mine = await person(page, "Mine", { manager_id: boss.id });
  const other = await person(page, "Other");
  const os = await employeeSession(browser, page, other.id);
  await requestLeave(os.page, { type: "Planned leave", start: mondayOfWeek(16) });
  await os.page.getByRole("button", { name: "Send request" }).click();
  await expect(os.page.getByText("Waiting")).toBeVisible();
  const list = (await (await os.page.request.get("/api/backend/people/me/requests")).json()) as { id: string }[];
  const bs = await employeeSession(browser, page, boss.id);
  await bs.page.goto("/people/requests");
  await expect(bs.page.getByText(other.name)).toHaveCount(0);
  const origin2 = origin(bs.page);
  expect((await bs.page.request.post(`/api/backend/people/requests/${list[0].id}/approve`, { data: {}, headers: { Origin: origin2 } })).status()).toBe(404);
  expect((await bs.page.request.get(`/api/backend/people/requests/${list[0].id}`)).status()).toBe(404);
  expect(mine.id).toBeTruthy();
  await bs.ctx.close(); await os.ctx.close();
});

test("the company can switch manager approval off: managers lose it and employees are told it goes to HR", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "s");
  const boss = await person(page, "Boss");
  const e = await person(page, "Sam", { manager_id: boss.id });
  const bs = await employeeSession(browser, page, boss.id);
  const es = await employeeSession(browser, page, e.id);
  try {
    await es.page.goto("/people/me/requests");
    await expect(es.page.getByText(/Requests go to/)).toContainText(boss.name);
    await bs.page.goto("/people/me");
    await openMenu(bs.page);
    await expect(bs.page.getByRole("link", { name: /Team requests/ })).toBeVisible();

    await gotoReady(page, "/people/policy");
    await flipSwitch(page.getByRole("switch", { name: /Managers can approve/ }));
    await page.getByRole("button", { name: "Save rules" }).click();
    await expect(page.getByText("Company rules saved")).toBeVisible();

    await bs.page.goto("/people/me");
    await openMenu(bs.page);
    await expect(bs.page.getByRole("link", { name: /Team requests/ })).toHaveCount(0);
    await bs.page.goto("/people/requests");
    await expect(bs.page.getByText("There is nothing for you to approve")).toBeVisible();
    await es.page.goto("/people/me/requests");
    await expect(es.page.getByText(/Requests go to/)).not.toContainText(boss.name);
    await expect(es.page.getByText(/Requests go to/)).toContainText("HR");
  } finally {
    await gotoReady(page, "/people/policy"); // put it back, so the next test finds the usual rule
    const toggle = page.getByRole("switch", { name: /Managers can approve/ });
    if (!(await toggle.isChecked())) {
      await flipSwitch(toggle);
      await page.getByRole("button", { name: "Save rules" }).click();
      await expect(page.getByText("Company rules saved")).toBeVisible();
    }
    await bs.ctx.close(); await es.ctx.close();
  }
});

test("HR can make someone a manager, and take it away", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const lead = await person(page, "Lead");
  const ls = await employeeSession(browser, page, lead.id);
  await ls.page.goto("/people/me");
  await openMenu(ls.page);
  await expect(ls.page.getByRole("link", { name: /Team requests/ })).toHaveCount(0); // nobody reports to them, and HR has not made them one

  await page.goto(`/people/employees/${lead.id}`);
  await page.getByRole("switch", { name: "Manager" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Employee saved")).toBeVisible();
  await expect(page.getByText("Manager", { exact: true }).first()).toBeVisible(); // the badge by their name

  await ls.page.goto("/people/me");
  await ls.page.getByRole("button", { name: "Account menu" }).click();
  await expect(ls.page.getByText(/manager · /)).toBeVisible(); // their role in the account menu
  await ls.page.keyboard.press("Escape");
  await openMenu(ls.page);
  await expect(ls.page.getByRole("link", { name: /Team requests/ })).toBeVisible();

  await page.goto(`/people/employees/${lead.id}`);
  await page.getByRole("switch", { name: "Manager" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Employee saved")).toBeVisible();
  await ls.page.goto("/people/me");
  await openMenu(ls.page);
  await expect(ls.page.getByRole("link", { name: /Team requests/ })).toHaveCount(0);
  await ls.ctx.close();
});

test("choosing a manager says what it means for approvals", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const fresh = await person(page, "Fresh");
  const off = await person(page, "Off");
  await page.request.patch(`/api/backend/people/employees/${off.id}`, { data: { is_manager: false }, headers: { Origin: origin(page) } });
  await gotoReady(page, "/people/employees/new");
  await page.getByRole("combobox", { name: "Reports to" }).click();
  await page.getByRole("option", { name: new RegExp(fresh.name) }).click();
  await expect(page.getByText(new RegExp(`${fresh.name} will become a manager`))).toBeVisible();
  await page.getByRole("combobox", { name: "Reports to" }).click();
  await page.getByRole("option", { name: new RegExp(off.name) }).click();
  await expect(page.getByText(new RegExp(`${off.name} is set as not a manager, so only HR`))).toBeVisible();
});

test("decided requests are filed under Approved, Rejected or Withdrawn, never under one vague tab", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await person(page, "Tab");
  const s = await employeeSession(browser, page, e.id);
  const ask = async (week: number) => {
    await requestLeave(s.page, { type: "Planned leave", start: mondayOfWeek(week) });
    await s.page.getByRole("button", { name: "Send request" }).click();
    await expect(s.page.getByText("Request sent")).toBeVisible();
  };
  await ask(17); await ask(18); await ask(19);
  await gotoReady(page, "/people/requests");
  const cards = page.getByRole("listitem").filter({ hasText: e.name });
  await expect(cards).toHaveCount(3);
  await cards.nth(0).getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved: the leave is recorded")).toBeVisible();
  await cards.nth(0).getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByLabel("Reason").fill("Not that week, sorry");
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByText("Request rejected")).toBeVisible();

  await page.getByRole("button", { name: "Approved", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: e.name }).first().getByText("Approved", { exact: true })).toBeVisible();
  await expect(page.getByText("Rejected", { exact: true })).toHaveCount(1); // only the tab itself
  await page.getByRole("button", { name: "Rejected", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: e.name }).first().getByText("Rejected", { exact: true })).toBeVisible();
  await expect(page.getByText(/Approved by/)).toHaveCount(0); // nothing approved on this tab
  await page.getByRole("button", { name: "Withdrawn", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Requests" })).toBeVisible();
  await s.ctx.close();
});
