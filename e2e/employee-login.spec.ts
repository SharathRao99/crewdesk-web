import { expect, test, type Browser, type Page } from "@playwright/test";

import { addDays, createEmployee, leaveTypeId, loginToPeople, mondayThisYear, openMenu, recordLeave } from "./helpers";

// Company "e2e-q-<project>": HR makes a fresh employee and a login link for each test, so tests never share a person.

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const PASSWORD = "an-employee-password-1";

async function freshEmployee(hr: Page, extra: Record<string, unknown> = {}) {
  const id = unique();
  const e = await createEmployee(hr, { name: `Worker ${id}`, work_email: `worker.${id}@example.test`, joining_date: "2024-01-15", ...extra });
  return { ...e, email: `worker.${id}@example.test` };
}

/** HR creates the login link through the page and copies it, exactly as a person would. */
async function createLink(hr: Page, employeeId: string, label = "Create login link") {
  await hr.goto(`/people/employees/${employeeId}`);
  const card = hr.getByRole("region", { name: "Login" });
  await card.getByRole("button", { name: label }).click();
  const dialog = hr.getByRole("dialog", { name: /Login link for/ });
  await expect(dialog.getByText("This is shown once.")).toBeVisible();
  const url = await dialog.getByLabel("Login link").inputValue();
  await dialog.getByRole("button", { name: "Done" }).click();
  expect(url).toMatch(/\/join\/[A-Za-z0-9_-]{43}$/);
  return url;
}

async function openAsEmployee(browser: Browser, hr: Page, url: string) {
  const ctx = await browser.newContext({ baseURL: new URL(hr.url()).origin });
  const page = await ctx.newPage();
  await page.goto(url);
  return { ctx, page };
}

async function setPassword(page: Page, password = PASSWORD) {
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Repeat new password").fill(password);
  await page.getByRole("button", { name: "Set password and continue" }).click();
}

test("HR makes a link, the employee sets a password and sees only their own leave", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await freshEmployee(page);
  const monday = mondayThisYear(2);
  await recordLeave(page, { employee_id: e.id, type_id: await leaveTypeId(page, "PL"), start_date: monday, end_date: addDays(monday, 2), reason: "Family trip" });
  const other = await freshEmployee(page);
  await recordLeave(page, { employee_id: other.id, type_id: await leaveTypeId(page, "SL"), start_date: mondayThisYear(3) });

  await page.goto(`/people/employees/${e.id}`);
  await expect(page.getByRole("region", { name: "Login" }).getByText("No login", { exact: true })).toBeVisible();
  const url = await createLink(page, e.id);
  await expect(page.getByRole("region", { name: "Login" }).getByText("Waiting")).toBeVisible();

  const { ctx, page: emp } = await openAsEmployee(browser, page, url);
  await expect(emp.getByRole("heading", { name: new RegExp(`Welcome, Worker`) })).toBeVisible();
  await emp.getByLabel("New password", { exact: true }).fill(PASSWORD);
  await emp.getByLabel("Repeat new password").fill("something-else-entirely");
  await emp.getByRole("button", { name: "Set password and continue" }).click();
  await expect(emp.getByText("The two passwords do not match")).toBeVisible();
  await emp.getByLabel("New password", { exact: true }).fill("short");
  await emp.getByLabel("Repeat new password").fill("short");
  await emp.getByRole("button", { name: "Set password and continue" }).click();
  await expect(emp.getByText("Use at least 10 characters")).toBeVisible(); // the link is not used up by a weak password
  await setPassword(emp);

  await emp.waitForURL(/\/people\/me$/);
  await expect(emp.getByRole("heading", { name: e.name })).toBeVisible();
  await expect(emp.getByText(/15\s+left of 18/)).toBeVisible();
  await expect(emp.getByText("Family trip")).toHaveCount(0); // (the list shows dates and days, not reasons)
  await openMenu(emp);
  await expect(emp.getByRole("link", { name: "Leave history" })).toBeVisible();
  await expect(emp.getByRole("link", { name: "Employees" })).toHaveCount(0); // HR's menu is not theirs

  await emp.getByRole("link", { name: "Leave history" }).click();
  await expect(emp.getByText("1 record")).toBeVisible();
  await expect(emp.getByText("Planned leave").first()).toBeVisible();
  await expect(emp.getByText(other.name)).toHaveCount(0);
  await openMenu(emp);
  await emp.getByRole("link", { name: "Holidays" }).click();
  await expect(emp.getByRole("heading", { name: "Holidays" })).toBeVisible();

  await page.reload(); // HR sees the login is now live
  await expect(page.getByRole("region", { name: "Login" }).getByText("Can sign in")).toBeVisible();

  // the link is spent
  const again = await openAsEmployee(browser, page, url);
  await expect(again.page.getByRole("heading", { name: "This link is no longer valid" })).toBeVisible();
  await again.ctx.close();

  // and they can sign in later with email and password
  await emp.context().clearCookies();
  await emp.goto("/login");
  await emp.getByLabel("Email").fill(e.email);
  await emp.getByLabel("Password").fill(PASSWORD);
  await emp.getByRole("button", { name: "Sign in" }).click();
  await emp.waitForURL(/\/people\/me$/);
  await ctx.close();
});

test("an employee cannot reach HR pages, hiring, or anyone else's data, by page or by API", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await freshEmployee(page);
  const colleague = await freshEmployee(page);
  const { ctx, page: emp } = await openAsEmployee(browser, page, await createLink(page, e.id));
  await setPassword(emp);
  await emp.waitForURL(/\/people\/me$/);

  await emp.goto("/people/employees");
  await expect(emp.getByText("Only HR administrators can open this")).toBeVisible();
  await expect(emp.getByRole("link", { name: "Go to my leave" })).toBeVisible();
  for (const path of [`/people/employees/${colleague.id}`, "/people/leave", "/people/leave/new", "/people/policy", "/people/holidays"]) {
    await emp.goto(path);
    await expect(emp.getByText("Only HR administrators can open this"), path).toBeVisible();
  }
  await emp.goto("/hiring/candidates"); // no hiring module
  await expect(emp).toHaveURL(/\/$/);
  await expect(emp.getByRole("link", { name: /Hiring/ })).toHaveCount(0);

  const api = (path: string, method = "GET", data?: object) =>
    emp.request.fetch(`/api/backend${path}`, { method, data, headers: { Origin: new URL(emp.url()).origin } });
  for (const [path, method] of [["/people/employees", "GET"], [`/people/employees/${colleague.id}`, "GET"], ["/people/leave", "GET"], ["/people/policy", "GET"],
    ["/people/leave-types", "GET"], [`/people/employees/${e.id}/login-link`, "POST"], ["/roles", "GET"], ["/candidates", "GET"]] as const) {
    expect((await api(path, method, method === "POST" ? {} : undefined)).status(), `${method} ${path}`).toBe(403);
  }
  expect((await api("/people/me")).status()).toBe(200);
  expect((await (await api("/people/me")).json()).id).toBe(e.id);
  await ctx.close();
});

test("the first response for an employee already holds their own page", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await freshEmployee(page);
  const { ctx, page: emp } = await openAsEmployee(browser, page, await createLink(page, e.id));
  await setPassword(emp);
  await emp.waitForURL(/\/people\/me$/);
  const html = await (await emp.request.get("/people/me")).text();
  expect(html).toContain(e.name);
  expect(html).toContain("18"); // the balance is in the page, not fetched afterwards
  await ctx.close();
});

test("HR can switch a login off, which ends the open session, and a new link turns it back on", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await freshEmployee(page);
  const { ctx, page: emp } = await openAsEmployee(browser, page, await createLink(page, e.id));
  await setPassword(emp);
  await emp.waitForURL(/\/people\/me$/);

  await page.goto(`/people/employees/${e.id}`);
  await page.getByRole("region", { name: "Login" }).getByRole("button", { name: "Switch off login" }).click();
  await page.getByRole("button", { name: "Switch off", exact: true }).click();
  await expect(page.getByText("Login switched off")).toBeVisible();
  await expect(page.getByRole("region", { name: "Login" }).getByText("Switched off", { exact: true })).toBeVisible();

  await emp.goto("/people/me"); // their session is over
  await expect(emp).toHaveURL(/\/login$/);
  await emp.getByLabel("Email").fill(e.email);
  await emp.getByLabel("Password").fill(PASSWORD);
  await emp.getByRole("button", { name: "Sign in" }).click();
  await expect(emp.locator("form").getByRole("alert")).toContainText("Invalid email or password");

  const url = await createLink(page, e.id, "Create link and turn login on");
  await emp.goto(url);
  await setPassword(emp, "a-different-password-2");
  await emp.waitForURL(/\/people\/me$/);
  await ctx.close();
});

test("making an employee inactive ends their login at once", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await freshEmployee(page);
  const { ctx, page: emp } = await openAsEmployee(browser, page, await createLink(page, e.id));
  await setPassword(emp);
  await emp.waitForURL(/\/people\/me$/);
  const res = await page.request.patch(`/api/backend/people/employees/${e.id}`, { data: { status: "inactive" }, headers: { Origin: new URL(page.url()).origin } });
  expect(res.status()).toBe(200);
  await emp.goto("/people/me");
  await expect(emp).toHaveURL(/\/login$/);
  await page.goto(`/people/employees/${e.id}`);
  await expect(page.getByRole("region", { name: "Login" }).getByText("Inactive employees cannot sign in.")).toBeVisible();
  await ctx.close();
});

test("a link that is not a link never works, and the page is locked down", async ({ page }) => {
  for (const bad of ["abc", "x".repeat(43), "..%2F..%2Flogin", `${"a".repeat(42)}%2F`]) {
    await page.goto(`/join/${bad}`);
    await expect(page.getByRole("heading", { name: "This link is no longer valid" }), bad).toBeVisible();
  }
  // the setup link and the candidate form both have the address as their only credential
  for (const path of [`/join/${"b".repeat(43)}`, `/s/${"c".repeat(43)}`]) {
    const res = await page.goto(path);
    const h = res!.headers();
    expect(h["referrer-policy"], path).toBe("no-referrer");
    expect(h["x-robots-tag"], path).toContain("noindex");
    expect(h["cache-control"], path).toContain("no-store");
    expect(h["content-security-policy"], path).toContain("frame-ancestors 'none'");
  }
});

test("the setup page runs under the CSP with no violations", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await freshEmployee(page);
  const { ctx, page: emp } = await openAsEmployee(browser, page, await createLink(page, e.id));
  const problems: string[] = [];
  emp.on("console", (m) => { if (/content security policy|refused to/i.test(m.text())) problems.push(m.text()); });
  await emp.reload();
  await emp.getByLabel("New password", { exact: true }).fill("typed-before-submitting");
  await expect(emp.getByLabel("New password", { exact: true })).toHaveValue("typed-before-submitting");
  expect(problems).toEqual([]);
  await ctx.close();
});

test("someone with one app has no All apps button, and the People tile opens their own page", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await freshEmployee(page);
  const { ctx, page: emp } = await openAsEmployee(browser, page, await createLink(page, e.id));
  await setPassword(emp);
  await emp.waitForURL(/\/people\/me$/);
  await openMenu(emp);
  await expect(emp.getByRole("link", { name: "All apps" })).toHaveCount(0); // nothing else to switch to

  await emp.goto("/"); // the Apps screen: only their own app is there
  await expect(emp.getByRole("link", { name: /Hiring/ })).toHaveCount(0);
  await emp.getByRole("link", { name: /People/ }).click();
  await expect(emp).toHaveURL(/\/people\/me$/); // their own page, not the HR page with the "only HR" message
  await expect(emp.getByRole("heading", { name: e.name })).toBeVisible();
  await expect(emp.getByText("Only HR administrators can open this")).toHaveCount(0);

  // while HR, who has two apps, still has the button
  await page.goto("/people/employees");
  await openMenu(page);
  await expect(page.getByRole("link", { name: "All apps" }).first()).toBeVisible();
  await ctx.close();
});
