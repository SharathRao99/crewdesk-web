import { expect, test } from "@playwright/test";

import { loginToPeople, noSidewaysScroll } from "./helpers";

// Company "e2e-r-<project>" is where company rules and holidays are changed, in order, one test after another.
// Company "e2e-q-<project>" must never feel any of it: each company has its own rules.
test.describe.configure({ mode: "serial" });

test("a new company starts with the standard rules and leave types (no casual leave)", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "r");
  await page.goto("/people/policy");
  await expect(page.getByRole("heading", { name: "Company rules" })).toBeVisible();
  await expect(page.getByLabel("Probation for new joiners (months)")).toHaveValue("6");
  await expect(page.getByLabel("Notice period", { exact: true })).toHaveValue("2");
  await expect(page.getByRole("combobox", { name: "Notice period unit" })).toContainText("months");
  await expect(page.getByLabel("Notice period during probation", { exact: true })).toHaveValue("7");
  await expect(page.getByRole("combobox", { name: "Notice period during probation unit" })).toContainText("days");
  await expect(page.getByRole("checkbox", { name: "Sat" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("checkbox", { name: "Sun" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("checkbox", { name: "Mon" })).toHaveAttribute("aria-checked", "false");

  await expect(page.getByText("Planned leave")).toBeVisible();
  await expect(page.getByText("18 days a year")).toBeVisible();
  await expect(page.getByText("12 days a year")).toBeVisible();
  await expect(page.getByText("No limit", { exact: true })).toBeVisible();
  await expect(page.getByText("Casual")).toHaveCount(0);
  await noSidewaysScroll(page);
});

test("HR can change the company's rules, and they stick", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "r");
  await page.goto("/people/policy");
  await page.getByLabel("Probation for new joiners (months)").fill("3");
  await page.getByLabel("Notice period", { exact: true }).fill("1");
  await page.getByLabel("Notice period during probation", { exact: true }).fill("14");
  await page.getByRole("checkbox", { name: "Fri" }).click();
  await page.getByRole("switch", { name: "Prorate for new joiners" }).click();
  await page.getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByText("Company rules saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Probation for new joiners (months)")).toHaveValue("3");
  await expect(page.getByLabel("Notice period", { exact: true })).toHaveValue("1");
  await expect(page.getByLabel("Notice period during probation", { exact: true })).toHaveValue("14");
  await expect(page.getByRole("checkbox", { name: "Fri" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("switch", { name: "Prorate for new joiners" })).toBeChecked();
});

test("a new joiner in this company gets this company's probation", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "r");
  const res = await page.request.post("/api/backend/people/employees", {
    data: { name: "Rules Person", work_email: `rules@e2e-r-${info.project.name}.test`, joining_date: "2026-01-12" },
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(res.status()).toBe(201);
  expect((await res.json()).probation.end_date).toBe("2026-04-12"); // three months, not the default six
});

test("another company is not touched by it", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "q");
  await page.goto("/people/policy");
  await expect(page.getByLabel("Probation for new joiners (months)")).toHaveValue("6");
  await expect(page.getByLabel("Notice period", { exact: true })).toHaveValue("2");
  await expect(page.getByRole("checkbox", { name: "Fri" })).toHaveAttribute("aria-checked", "false");
});

test("rules that make no sense are refused before anything is sent", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "r");
  await page.goto("/people/policy");
  await page.getByLabel("Probation for new joiners (months)").fill("abc");
  await page.getByLabel("Probation for new joiners (months)").blur();
  await expect(page.getByText(/whole number/)).toBeVisible();
  await page.getByLabel("Probation for new joiners (months)").fill("30");
  await page.getByLabel("Probation for new joiners (months)").blur();
  await expect(page.getByText(/between 0 and 24/)).toBeVisible();
  await page.getByLabel("Probation for new joiners (months)").fill("3");
  for (const day of ["Mon", "Tue"]) await page.getByRole("checkbox", { name: day }).click(); // now 4 off days (Fri, Sat, Sun + 2)
  await expect(page.getByText("at least four working days")).toBeVisible();
  await page.reload();
});

test("leave types can be added, edited, retired and restored", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "r");
  await page.goto("/people/policy");
  await page.getByRole("button", { name: "Add leave type" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Study leave");
  await page.getByLabel("Code").fill("st");
  await page.getByLabel("Days per year").fill("5");
  await page.getByRole("button", { name: "Add leave type" }).last().click();
  await expect(page.getByText("Leave type added")).toBeVisible();
  await expect(page.getByText("Study leave")).toBeVisible();
  await expect(page.getByText("5 days a year")).toBeVisible();

  await page.getByRole("button", { name: "Add leave type" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Another");
  await page.getByLabel("Code").fill("ST");
  await page.getByLabel("Days per year").fill("2");
  await page.getByRole("button", { name: "Add leave type" }).last().click();
  await expect(page.getByRole("alert").filter({ hasText: "short code already exists" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Edit Study leave" }).click();
  await expect(page.getByLabel("Code")).toBeDisabled(); // a code never changes
  await page.getByLabel("Days per year").fill("7.5");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Leave type saved")).toBeVisible();
  await expect(page.getByText("7.5 days a year")).toBeVisible();

  await page.getByRole("button", { name: "Retire Study leave" }).click();
  await expect(page.getByText("Retired", { exact: true })).toBeVisible();
  await page.mouse.move(0, 0); // a message under the pointer waits; move away so it can clear (on a phone it sits over the buttons)
  await expect(page.getByText(/retired\. Past records/)).toBeHidden({ timeout: 10_000 });
  await page.getByRole("button", { name: "Restore Study leave" }).click();
  await expect(page.getByText("Retired", { exact: true })).toHaveCount(0);
});

test("holidays: add, refuse a second on the same date, edit, delete, and years are separate", async ({ page }, info) => {
  await loginToPeople(page, info.project.name, "ready", "r");
  const year = new Date().getFullYear() + 1;
  await page.goto(`/people/holidays?year=${year}`);
  await page.waitForLoadState("networkidle"); // let the page finish loading, or typing into it can be reset
  await expect(page.getByText(`No holidays for ${year} yet`)).toBeVisible();
  await page.getByLabel("Date").fill(`${year}-01-26`);
  await page.getByLabel("Name").fill("Republic Day");
  await page.getByRole("button", { name: "Add holiday" }).click();
  await expect(page.getByText("Holiday added")).toBeVisible();
  await expect(page.getByText("Republic Day")).toBeVisible();

  await page.getByLabel("Date").fill(`${year}-01-26`);
  await page.getByLabel("Name").fill("Same day again");
  await page.getByRole("button", { name: "Add holiday" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "already a holiday on that date" })).toBeVisible();

  await page.getByLabel("Date").fill("");
  await page.getByLabel("Name").fill("");
  await page.getByRole("button", { name: "Add holiday" }).click();
  await expect(page.getByText("Choose the date")).toBeVisible();
  await expect(page.getByText("Name is required")).toBeVisible();

  await page.getByRole("button", { name: "Edit Republic Day" }).click();
  await page.getByLabel("Name").last().fill("Republic Day (national)");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Republic Day (national)")).toBeVisible();

  await page.getByRole("button", { name: "Next year" }).click();
  await expect(page).toHaveURL(new RegExp(`year=${year + 1}`));
  await expect(page.getByText(`No holidays for ${year + 1} yet`)).toBeVisible();
  await page.getByRole("button", { name: "Previous year" }).click();

  await page.getByRole("button", { name: "Delete Republic Day (national)" }).click();
  await page.getByRole("button", { name: "Delete holiday" }).click();
  await expect(page.getByText("Holiday deleted")).toBeVisible();
  await expect(page.getByText(`No holidays for ${year} yet`)).toBeVisible();
});
