import { expect, test, type Page } from "@playwright/test";

import { createEmployee, loginToPeople, noSidewaysScroll, readyEmail } from "./helpers";

// Company "e2e-p-<project>" is read only here and has 33 people: Asha Rao (manager), Ben Carter (reports to Asha), Chen Wei (inactive)
// and Many Person 01..30. Sorted by name that is Asha, Ben, Chen, then the Many Persons (25 per page).
// Tests that add or edit people use the separate company "e2e-q-<project>" (Asha, Ben, Chen only), so counts here stay put.

const vis = (page: Page, text: string | RegExp) => page.getByText(text).locator("visible=true"); // table and cards both exist; one is hidden
const personLink = (page: Page, name: string) => page.getByRole("link", { name }).locator("visible=true");
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

test("the list shows people, newest page rules and the count", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  await page.goto("/people/employees");
  await expect(page.getByRole("heading", { name: "Employees" })).toBeVisible();
  await expect(page.getByText("33 people")).toBeVisible();
  await expect(vis(page, "Asha Rao").first()).toBeVisible();
  await expect(vis(page, "Chen Wei").first()).toBeVisible();
  await expect(page.getByText("1-25 of 33")).toBeVisible();
  await noSidewaysScroll(page);

  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText("26-33 of 33")).toBeVisible();
  await expect(personLink(page, "Many Person 30")).toBeVisible();
  await expect(personLink(page, "Asha Rao")).toHaveCount(0);
});

test("search and the status filter live in the URL and survive a reload", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  await page.goto("/people/employees");
  await page.getByLabel("Search employees").fill("ben");
  await expect(page).toHaveURL(/q=ben/);
  await expect(page.getByText("1 match")).toBeVisible();
  await expect(personLink(page, "Ben Carter")).toBeVisible();
  await expect(personLink(page, "Asha Rao")).toHaveCount(0); // (Asha's name still shows in Ben's Manager column)
  await page.reload();
  await expect(page.getByLabel("Search employees")).toHaveValue("ben");
  await expect(page.getByText("1 match")).toBeVisible();

  await page.getByLabel("Search employees").fill("");
  await page.getByRole("combobox", { name: "Show" }).click();
  await page.getByRole("option", { name: "Inactive" }).click();
  await expect(page).toHaveURL(/status=inactive/);
  await expect(vis(page, "Chen Wei").first()).toBeVisible();
  await expect(page.getByText("1 match")).toBeVisible();

  await page.getByLabel("Search employees").fill("zzz-nobody");
  await expect(page.getByText("No employees match these filters")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("33 people")).toBeVisible();
});

test("a search is text, not a pattern", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  await page.goto("/people/employees?q=.*");
  await expect(page.getByText("No employees match these filters")).toBeVisible();
});

test("add an employee: checked as you type, saved, then shown", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  await page.goto("/people/employees/new");
  await page.getByRole("button", { name: "Add employee" }).click(); // empty: nothing is sent
  await expect(page.getByText("Name is required")).toBeVisible();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await expect(page).toHaveURL(/\/people\/employees\/new$/);

  const id = unique();
  await page.getByLabel("Full name").fill(`Dev ${id}`);
  await page.getByLabel("Work email").fill("not-an-email");
  await page.getByLabel("Work email").blur();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await page.getByLabel("Work email").fill(`dev.${id}@example.test`);
  await page.getByLabel("Joining date").fill("2025-02-10");
  await page.getByLabel("Designation").fill("Engineer");
  await page.getByRole("combobox", { name: "Reports to" }).click();
  await page.getByRole("option", { name: /Asha Rao/ }).click();
  await page.getByRole("button", { name: "Add employee" }).click();

  await expect(page).toHaveURL(/\/people\/employees\/[0-9a-f]{24}$/);
  await expect(page.getByRole("heading", { name: new RegExp(`Dev ${id}`) })).toBeVisible();
  await expect(page.getByText(/EMP-\d{4} · Joined 10 Feb 2025/)).toBeVisible(); // a number was assigned
  await expect(page.getByRole("link", { name: "Asha Rao" })).toBeVisible();
  await expect(page.getByText("No login yet")).toBeVisible();
});

test("the server's refusals are shown, not swallowed", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  await page.goto("/people/employees/new");
  await page.getByLabel("Full name").fill("Copycat");
  await page.getByLabel("Work email").fill(`ASHA@e2e-q-${info.project.name}.test`); // Asha's email, other case
  await page.getByLabel("Joining date").fill("2025-01-01");
  await page.getByRole("button", { name: "Add employee" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "work email already exists" })).toBeVisible();
  await expect(page).toHaveURL(/\/people\/employees\/new$/);
});

test("edit an employee: save stays off until something changes, and the change sticks", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  const e = await createEmployee(page, { name: `Edit ${unique()}`, work_email: `edit.${unique()}@example.test`, joining_date: "2024-05-05" });
  await page.goto(`/people/employees/${e.id}`);
  const save = page.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Designation").fill("Team Lead");
  await page.getByLabel("Phone (optional)").fill("+91 98765 43210");
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText("Employee saved")).toBeVisible();
  await expect(save).toBeDisabled(); // saved: nothing left to save
  await page.reload();
  await expect(page.getByLabel("Designation")).toHaveValue("Team Lead");
  await expect(page.getByLabel("Phone (optional)")).toHaveValue("+91 98765 43210");

  await page.getByLabel("Phone (optional)").fill("abc");
  await page.getByLabel("Phone (optional)").blur();
  await expect(page.getByText(/digits, spaces/)).toBeVisible();
});

test("reporting rules: no loops, and nobody with reports can be made inactive", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  await page.goto("/people/employees?q=asha");
  await personLink(page, "Asha Rao").click();
  await expect(page).toHaveURL(/\/people\/employees\/[0-9a-f]{24}$/);

  await page.getByRole("combobox", { name: "Reports to" }).click();
  await page.getByRole("option", { name: /Ben Carter/ }).click(); // Ben already reports to Asha
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "reporting loop" })).toBeVisible();

  await page.reload();
  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: /Inactive/ }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "report to this person" })).toBeVisible();
});

test("a person that does not exist, or an id that is not an id, is a not-found page", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  for (const id of ["a".repeat(24), "not-an-id", "..%2F..%2Fme"]) {
    await page.goto(`/people/employees/${id}`);
    await expect(page.getByText("Page not found")).toBeVisible();
  }
});

test("the first response already holds the list (no loading state to wait through)", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  // The raw HTML the server sends, before any script runs: the data is already in it.
  const html = await (await page.request.get("/people/employees")).text();
  expect(html).toContain("Asha Rao");
  expect(html).toContain("Many Person 22"); // the 25th row of the first page
  expect(html).not.toContain("Many Person 23"); // (the second page is not sent)
  expect(html).toContain("33 people");
  const detail = await (await page.request.get("/people/employees?q=asha")).text();
  expect(detail).toContain("1 match");
});

test("only HR administrators reach employee data, whatever the URL or the API call", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "recruiter");
  await expect(page).toHaveURL(/\/hiring\/candidates/); // a recruiter has Hiring only
  await page.goto("/people/employees");
  await expect(page).toHaveURL(/\/$/); // sent back to the Apps screen
  await expect(page.getByRole("link", { name: /People/ })).toHaveCount(0);
  const refused = await page.request.get("/api/backend/people/employees");
  expect(refused.status()).toBe(403);

  await page.context().clearCookies();
  await loginToPeople(page, info.project.name, "employee");
  await page.goto("/people/employees");
  await expect(page.getByText("Only HR administrators can open this")).toBeVisible();
  expect((await page.request.get("/api/backend/people/employees")).status()).toBe(403);
  expect((await page.request.get("/api/backend/people/employees/options")).status()).toBe(403);
});

test("another company never sees these people, even with the exact address", async ({ page, browser }, info) => {
  await loginToPeople(page, info.project.name);
  await page.goto("/people/employees?q=asha");
  await personLink(page, "Asha Rao").click();
  await page.waitForURL(/\/people\/employees\/[0-9a-f]{24}$/);
  const detail = new URL(page.url()).pathname;

  const other = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const o = await other.newPage();
  await o.goto("/login");
  await o.getByLabel("Email").fill(readyEmail(info.project.name, "b")); // a different company's administrator
  await o.getByLabel("Password").fill("A-brand-new-password-1");
  await o.getByRole("button", { name: "Sign in" }).click();
  await o.waitForURL((url) => url.pathname !== "/login");
  await o.goto(detail);
  await expect(o.getByText("Page not found")).toBeVisible();
  await o.goto("/people/employees");
  await expect(o.getByText("No employees yet")).toBeVisible();
  await other.close();
});

test("every People page opens from a plain address, with no error page", async ({ page }, info) => {
  await loginToPeople(page, info.project.name);
  const pages: [string, RegExp][] = [
    ["/people", /Employees/], ["/people/employees", /Employees/], ["/people/employees/new", /Add employee/], ["/people/leave", /Leave/],
    ["/people/leave/new", /Record leave/], ["/people/holidays", /Holidays/], ["/people/policy", /Company rules/],
  ];
  for (const [path, heading] of pages) {
    const res = await page.goto(path);
    expect(res!.status(), path).toBeLessThan(400);
    await expect(page.getByRole("heading", { name: heading }).first(), path).toBeVisible();
    await expect(page.getByText("Something went wrong"), path).toHaveCount(0);
  }
});
