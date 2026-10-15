import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import { addDays, createEmployee, fillStable, gotoReady, leaveTypeId, loginToPeople, mondayOfWeek, recordLeave } from "./helpers";

// Company "e2e-q-<project>" starts with default rules and is never reconfigured, so every test here works on a fresh
// employee and a week of its own (weeks 0..9 of March next year), and nothing collides when tests run side by side.

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const fresh = (page: Page, joining = "2024-01-15") => {
  const id = unique();
  return createEmployee(page, { name: `Leave ${id}`, work_email: `leave.${id}@example.test`, joining_date: joining });
};
/** The balance card opens on the current leave year; the leave in these tests is next year, so step forward once. */
async function toNextLeaveYear(page: Page) {
  const next = String(new Date().getFullYear() + 1);
  await page.getByRole("button", { name: "Next leave year" }).click();
  await expect(page.getByText(next, { exact: true })).toBeVisible();
}
const counts = (page: Page) => page.getByRole("region", { name: "What this leave counts as" });

async function fillForm(page: Page, o: { employee: string; type: string; start: string; end?: string }) {
  await gotoReady(page, "/people/leave/new");
  await page.getByRole("combobox", { name: "Employee" }).fill(o.employee);
  await page.getByRole("option", { name: new RegExp(o.employee) }).click();
  await page.getByRole("combobox", { name: "Leave type" }).click();
  await page.getByRole("option", { name: new RegExp(o.type) }).click();
  await fillStable(page.getByLabel("First day"), o.start);
  if (o.end) await fillStable(page.getByLabel(/Last day/), o.end);
}

test("recording leave works out the days: weekends are not counted", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  const monday = mondayOfWeek(0);
  await fillForm(page, { employee: e.name, type: "Planned leave", start: addDays(monday, 4), end: addDays(monday, 8) }); // Fri to Tue
  await expect(counts(page).getByText("3 days")).toBeVisible();
  await expect(counts(page).getByText(/2 weekly off days/)).toBeVisible();
  await expect(counts(page).getByText(/18 left, 15 after/)).toBeVisible();
  await page.getByLabel("Reason (optional)").fill("Family function");
  await page.getByRole("button", { name: "Record leave" }).click();
  await expect(page.getByText("Leave recorded: 3 days")).toBeVisible();
  await expect(page).toHaveURL(/\/people\/leave$/);
  await expect(page.getByText(e.name).locator("visible=true").first()).toBeVisible();

  await page.goto(`/people/employees/${e.id}`);
  await toNextLeaveYear(page);
  await expect(page.getByText(/15\s+left of 18/)).toBeVisible(); // planned leave
  await expect(page.getByText(/12\s+left of 12/)).toBeVisible(); // sick leave untouched
});

test("a company holiday inside the dates is not counted, and the preview says which", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  const monday = mondayOfWeek(1);
  const name = `Founders ${unique()}`;
  const res = await page.request.post("/api/backend/people/holidays", { data: { date: addDays(monday, 2), name }, headers: { Origin: new URL(page.url()).origin } });
  expect(res.status()).toBe(201);
  await fillForm(page, { employee: e.name, type: "Planned leave", start: monday, end: addDays(monday, 4) });
  await expect(counts(page).getByText("4 days")).toBeVisible();
  await expect(counts(page).getByText(new RegExp(name))).toBeVisible();
});

test("a half day counts as half", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  await fillForm(page, { employee: e.name, type: "Sick leave", start: mondayOfWeek(2) });
  await page.getByRole("radio", { name: "First half" }).click();
  await expect(counts(page).getByText("0.5 days")).toBeVisible();
  await page.getByLabel(/Last day/).fill(addDays(mondayOfWeek(2), 1));
  await expect(page.getByRole("radio", { name: "First half" })).toBeDisabled(); // a half day is one date
  await page.getByLabel(/Last day/).fill("");
  await page.getByRole("radio", { name: "First half" }).click();
  await page.getByRole("button", { name: "Record leave" }).click();
  await expect(page.getByText("Leave recorded: 0.5 days")).toBeVisible();
});

test("dates that are already taken are flagged before saving", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  const monday = mondayOfWeek(3);
  await recordLeave(page, { employee_id: e.id, type_id: await leaveTypeId(page, "PL"), start_date: monday, end_date: addDays(monday, 1) });
  await fillForm(page, { employee: e.name, type: "Sick leave", start: addDays(monday, 1), end: addDays(monday, 2) });
  await expect(counts(page).getByRole("alert")).toContainText(addDays(monday, 1));
  await expect(page.getByRole("button", { name: "Record leave" })).toBeDisabled();
});

test("going over the balance needs a deliberate yes, and shows as over balance", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  const monday = mondayOfWeek(4);
  await fillForm(page, { employee: e.name, type: "Planned leave", start: monday, end: addDays(monday, 25) }); // 4 weeks: 20 working days
  await expect(counts(page).getByText("20 days")).toBeVisible();
  await expect(counts(page).getByText(/-2 after/)).toBeVisible();
  const save = page.getByRole("button", { name: "Record leave" });
  await expect(save).toBeDisabled();
  await page.getByRole("checkbox", { name: "Record anyway" }).click();
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText("Leave recorded: 20 days")).toBeVisible();
  await page.goto(`/people/employees/${e.id}`);
  await toNextLeaveYear(page);
  await expect(page.getByText(/-2\s+left of 18/)).toBeVisible();
});

test("unpaid leave has no limit", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  const monday = mondayOfWeek(5);
  await fillForm(page, { employee: e.name, type: "Unpaid leave", start: monday, end: addDays(monday, 25) });
  await expect(counts(page).getByText("This leave type has no limit.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Record anyway" })).toHaveCount(0);
});

test("cancelling leave gives the days back", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  const monday = mondayOfWeek(6);
  const rec = await recordLeave(page, { employee_id: e.id, type_id: await leaveTypeId(page, "PL"), start_date: monday, end_date: addDays(monday, 2) });
  await page.goto(`/people/employees/${e.id}`);
  await toNextLeaveYear(page);
  await expect(page.getByText(/15\s+left of 18/)).toBeVisible();

  await page.goto(`/people/leave/${rec.id}`);
  await expect(page.getByRole("heading", { name: "Planned leave" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel this leave" }).click();
  await page.getByLabel(/Why is it cancelled/).fill("Plans changed");
  await page.getByRole("button", { name: "Cancel leave" }).click();
  await expect(page.getByText("Leave cancelled")).toBeVisible();
  await expect(page.getByText("This leave was cancelled")).toBeVisible();
  await page.goto(`/people/employees/${e.id}`);
  await toNextLeaveYear(page);
  await expect(page.getByText(/18\s+left of 18/)).toBeVisible();
});

test("edit who approved it and the note, but not the dates", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  const rec = await recordLeave(page, { employee_id: e.id, type_id: await leaveTypeId(page, "SL"), start_date: mondayOfWeek(7) });
  await page.goto(`/people/leave/${rec.id}`);
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await page.getByRole("combobox", { name: "Approved by (optional)" }).fill("Asha");
  await page.getByRole("option", { name: /Asha Rao/ }).click();
  await page.getByLabel("Note").fill("Approved on a call");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Leave saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Note")).toHaveValue("Approved on a call");
  await expect(page.getByRole("combobox", { name: "Approved by (optional)" })).toHaveValue(/Asha Rao/);
  await expect(page.getByLabel("First day")).toHaveCount(0); // dates are not editable here
});

test("adjusting a balance changes what is left, with a reason on record", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await fresh(page);
  await page.goto(`/people/employees/${e.id}`);
  await page.getByRole("button", { name: "Adjust balance" }).click();
  await page.getByLabel("Days (+ or -)").fill("2");
  await page.getByLabel("Reason").fill("Worked a holiday");
  await page.getByRole("button", { name: "Adjust", exact: true }).click();
  await expect(page.getByText("Balance adjusted")).toBeVisible();
  await expect(page.getByText(/20\s+left of 20/)).toBeVisible();
  await page.getByRole("button", { name: "Adjust balance" }).click();
  await page.getByLabel("Days (+ or -)").fill("0");
  await page.getByLabel("Reason").fill("x");
  await page.getByRole("button", { name: "Adjust", exact: true }).click();
  await expect(page.getByText(/not zero/)).toBeVisible();
});

test("the leave list filters and shows cancelled leave greyed", async ({ page }, info) => {
  await loginToPeople(page, info.project.name); // company p: Ben has one planned leave and one cancelled sick leave
  await page.goto("/people/leave");
  await expect(page.getByText("2 records")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ben Carter" }).locator("visible=true").first()).toBeVisible();
  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Cancelled" }).click();
  await expect(page).toHaveURL(/status=cancelled/);
  await expect(page.getByText("1 record match")).toBeVisible();
  await expect(page.getByText("Cancelled").locator("visible=true").first()).toBeVisible();
  await page.getByRole("combobox", { name: "Leave type" }).click();
  await page.getByRole("option", { name: "Planned leave" }).click();
  await expect(page.getByText("No leave matches these filters")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("2 records")).toBeVisible();
});

/** Open the Export menu, pick a file type and return what was downloaded. */
async function download(page: Page, format: RegExp, set = 0) {
  await page.getByRole("button", { name: "Export" }).locator("visible=true").first().click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: format }).nth(set).click()]);
  return { name: file.suggestedFilename(), body: readFileSync(await file.path()) };
}

test("HR downloads leave as CSV or Excel: everyone's, filtered, and one employee's", async ({ page }, info) => {
  await loginToPeople(page, info.project.name); // company p: Ben has one planned leave and one cancelled sick leave
  await page.goto("/people/leave");
  await expect(page.getByText("2 records")).toBeVisible();

  const all = await download(page, /CSV/);
  expect(all.name).toBe("leave-records.csv");
  const text = all.body.toString("utf-8");
  expect(text).toContain("Employee,Employee no.,Leave type");
  expect(text).toContain("Ben Carter");
  expect(text.trim().split("\n")).toHaveLength(3);

  const sheet = await download(page, /Excel/);
  expect(sheet.name).toBe("leave-records.xlsx");
  expect(sheet.body.subarray(0, 2).toString()).toBe("PK");

  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Cancelled" }).click();
  await expect(page.getByText("1 record match")).toBeVisible();
  const filtered = await download(page, /CSV/);
  expect(filtered.body.toString("utf-8").trim().split("\n")).toHaveLength(2); // the header and the cancelled one

  const balances = await download(page, /CSV/, 1);
  expect(balances.name).toBe("leave-balances.csv");
  expect(balances.body.toString("utf-8")).toContain("Planned leave");
});

test("one employee's leave can be downloaded from their page", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  await gotoReady(page, "/people/employees");
  await page.getByRole("link", { name: "Ben Carter" }).locator("visible=true").first().click();
  await expect(page.getByRole("heading", { name: "Ben Carter" })).toBeVisible();
  const one = await download(page, /CSV/);
  const lines = one.body.toString("utf-8").trim().split("\n");
  expect(lines).toHaveLength(3);
  expect(lines.slice(1).every((l) => l.startsWith("Ben Carter"))).toBe(true);
});

test("the first response already holds the leave list", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  const html = await (await page.request.get("/people/leave")).text();
  expect(html).toContain("Ben Carter");
  expect(html).toContain("2 records");
});

test("only HR administrators open leave, and another company's records are not found", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name);
  const list = (await (await page.request.get("/api/backend/people/leave")).json()) as { items: { id: string }[] };
  const theirs = list.items[0].id;

  const recruiter = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const r = await recruiter.newPage();
  await loginToPeople(r, info.project.name, "recruiter");
  await r.goto("/people/leave");
  await expect(r).toHaveURL(/\/$/);
  expect((await r.request.get("/api/backend/people/leave")).status()).toBe(403);
  await r.close(); await recruiter.close();

  const employee = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const emp = await employee.newPage();
  await loginToPeople(emp, info.project.name, "employee");
  await emp.goto("/people/leave");
  await expect(emp.getByText("Only HR administrators can open this")).toBeVisible();
  expect((await emp.request.get("/api/backend/people/policy")).status()).toBe(403);
  await emp.close(); await employee.close();

  const other = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const o = await other.newPage();
  await loginToPeople(o, info.project.name, "ready", "q"); // a different company's administrator
  await o.goto(`/people/leave/${theirs}`);
  await expect(o.getByText("Page not found")).toBeVisible();
  expect((await o.request.get(`/api/backend/people/leave/${theirs}`)).status()).toBe(404);
  await o.close(); await other.close();
});

test("probation: shown from the start, extended with a reason, then confirmed", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const id = unique();
  const e = await createEmployee(page, { name: `Probie ${id}`, work_email: `probie.${id}@example.test`, joining_date: addDays(new Date().toISOString().slice(0, 10), -30) });
  await page.goto(`/people/employees/${e.id}`);
  const card = page.getByRole("region", { name: "Probation" });
  await expect(card.getByText("On probation")).toBeVisible();
  await expect(card.getByText(/Ends on/)).toBeVisible();

  await card.getByRole("button", { name: "Extend probation" }).click();
  await page.getByLabel("New end date").fill(addDays(new Date().toISOString().slice(0, 10), 400));
  await page.getByLabel("Reason").fill("ab");
  await page.getByRole("button", { name: "Extend", exact: true }).click();
  await expect(page.getByText("Say why, in a few words")).toBeVisible();
  await page.getByLabel("Reason").fill("Performance needs improving");
  await page.getByRole("button", { name: "Extend", exact: true }).click();
  await expect(page.getByText("Probation extended")).toBeVisible();
  await expect(card.getByText(/Extended to/)).toBeVisible();
  await expect(card.getByText(/Performance needs improving/)).toBeVisible();

  await card.getByRole("button", { name: "Confirm employee" }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(card.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Extend probation" })).toHaveCount(0);
});

test("notice: the last working day follows the company rule, and changes keep their history", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const id = unique();
  const e = await createEmployee(page, { name: `Leaver ${id}`, work_email: `leaver.${id}@example.test`, joining_date: "2026-08-03" });
  await page.goto(`/people/employees/${e.id}`);
  const card = page.getByRole("region", { name: "Notice period" });
  await card.getByRole("button", { name: "Record notice" }).click();
  await page.getByLabel("Notice given on").fill("2026-10-01");
  await page.getByRole("button", { name: "Record notice", exact: true }).click();
  await expect(page.getByText(/Last working day: 8 Oct 2026/)).toBeVisible(); // not confirmed: seven days
  await expect(card.getByText("Probation notice")).toBeVisible();

  await card.getByRole("button", { name: "Change last day" }).click();
  await page.getByLabel("New last working day").fill("2026-10-31");
  await page.getByLabel("Reason").fill("Asked to finish a handover");
  await page.getByRole("button", { name: "Change", exact: true }).click(); // "The employee" is the default requester
  await expect(page.getByText("Last working day changed")).toBeVisible();
  await expect(card.getByText(/Moved to 31 Oct 2026/)).toBeVisible();
  await expect(card.getByText(/asked by the employee/)).toBeVisible();

  await card.getByRole("button", { name: "Withdraw notice" }).click();
  await page.getByRole("button", { name: "Withdraw notice" }).last().click();
  await expect(page.getByText("Notice withdrawn")).toBeVisible();
  await expect(card.getByRole("button", { name: "Record notice" })).toBeVisible();
});
