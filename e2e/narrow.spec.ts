import { expect, test, type Page } from "@playwright/test";

import { loginAs, loginToPeople, noSidewaysScroll, readyEmail, roleFor, seededLinks } from "./helpers";

// The smallest phones still in use are 320px wide. These run only at that width (see playwright.config.ts).

/** Text that must stay on one line: a number that wraps ("1 / 10" over three lines) looks broken. */
async function staysOnOneLine(page: Page, text: string | RegExp) {
  const box = await page.getByText(text).first().boundingBox();
  expect(box, `${text} is on the page`).not.toBeNull();
  expect(box!.height, `${text} wrapped onto several lines`).toBeLessThan(30);
}

test.describe("320px wide", () => {
  test("the pagination bar fits, whatever the numbers", async ({ page }) => {
    await loginAs(page, readyEmail("narrow", "a"));
    await page.goto(`/hiring/candidates?role=${roleFor("narrow")}-many`);
    const nav = page.getByRole("navigation", { name: "Pages" });
    await expect(nav.getByText("1-25 of 250")).toBeVisible(); // the exact text from the bug report
    await expect(nav.getByText("1 / 10")).toBeVisible();

    await staysOnOneLine(page, "1-25 of 250");
    await staysOnOneLine(page, "1 / 10");
    for (const label of ["Previous page", "Next page"]) {
      const box = (await nav.getByRole("button", { name: label }).boundingBox())!;
      expect(box.x, `${label} starts on screen`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${label} ends on screen`).toBeLessThanOrEqual(320);
      expect(box.height).toBeGreaterThanOrEqual(40); // still easy to tap
    }
    await noSidewaysScroll(page);

    // And it works: the last page reads "226-250 of 250" and "10 / 10".
    await page.goto(`/hiring/candidates?role=${roleFor("narrow")}-many&page=10`);
    await expect(nav.getByText("226-250 of 250")).toBeVisible();
    await staysOnOneLine(page, "226-250 of 250");
    await staysOnOneLine(page, "10 / 10");
    await expect(nav.getByRole("button", { name: "Next page" })).toBeDisabled();
    await nav.getByRole("button", { name: "Previous page" }).click();
    await expect(nav.getByText("201-225 of 250")).toBeVisible();
  });

  test("every main screen fits without sideways scrolling", async ({ page }, info) => {
    test.slow();
    const links = seededLinks(info.project.name);
    const role = roleFor(info.project.name);

    for (const path of ["/login", `/s/${links.expired}`, `/s/${links.answered}`]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await noSidewaysScroll(page);
    }

    await loginAs(page, readyEmail(info.project.name, "a"));
    const signedIn: [string, string][] = [
      [`/hiring/candidates?role=${role}`, "Candidates"],
      [`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:ann`)}`, "Why this score"],
      [`/hiring/candidates?role=${role}-pref`, "People in Bengaluru or Bangalore are listed first"],
      ["/hiring/templates", "Email templates"],
      ["/hiring/templates/new", "New template"],
      ["/hiring/roles", "Roles and budget"],
      ["/hiring/roles/new", "New role"],
      [`/hiring/roles/${role}`, "Edit"],
      ["/hiring/jobs", "Sourcing runs"],
    ];
    for (const [path, expected] of signedIn) {
      await page.goto(path);
      await expect(page.getByText(expected).first()).toBeVisible();
      await noSidewaysScroll(page);
    }

    // A run's own page, reached by clicking, with its long activity log.
    await page.goto("/hiring/jobs");
    await page.getByRole("listitem").filter({ hasText: role }).filter({ hasText: "Finished" }).getByRole("link", { name: role }).click();
    await expect(page.getByText("Activity")).toBeVisible();
    await noSidewaysScroll(page);
  });

  test("the page headers stack, so a long description is not squeezed beside a button", async ({ page }) => {
    await loginAs(page, readyEmail("narrow", "a"));
    for (const [path, heading, action] of [["/hiring/roles", "Roles and budget", "New role"], ["/hiring/templates", "Email templates", "New template"]]) {
      await page.goto(path);
      const title = (await page.getByRole("heading", { name: heading }).boundingBox())!;
      const button = (await page.getByRole("link", { name: action }).first().boundingBox())!;
      expect(button.y, `${action} sits below the title`).toBeGreaterThan(title.y + title.height - 1);
      expect(title.width, "the heading has room to breathe").toBeGreaterThan(200);
    }
  });

  test("a tapped control is never smaller than 40px", async ({ page }) => {
    await loginAs(page, readyEmail("narrow", "a"));
    await page.goto(`/hiring/candidates?role=${roleFor("narrow")}`);
    await page.getByRole("button", { name: "Ann", exact: true }).waitFor();
    for (const control of [page.getByRole("button", { name: "Filters" }), page.getByRole("combobox", { name: /Status for Ann/ })]) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    }
  });

  test("the avatar picker fits and its controls are big enough to tap", async ({ page }) => {
    await loginAs(page, readyEmail("narrow", "a"));
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Change avatar" }).click();
    const dialog = page.getByRole("dialog", { name: "Choose your avatar" });
    await expect(dialog).toBeVisible();
    await noSidewaysScroll(page);
    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    for (const target of [dialog.getByRole("radio", { name: "Sketch" }), dialog.getByRole("radio", { name: "Face 1" }), dialog.getByRole("button", { name: "Shuffle" }), dialog.getByRole("button", { name: "Save" })]) {
      const b = (await target.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(40);
      expect(b.width).toBeGreaterThanOrEqual(40);
    }
  });

  test("the employee list and form fit and are easy to tap", async ({ page }) => {
    await loginToPeople(page, "narrow");
    await page.goto("/people/employees");
    await expect(page.getByText("1-25 of 33")).toBeVisible();
    await noSidewaysScroll(page);
    // Phones get cards, not the wide table, and the count and pager each fit on one line.
    await expect(page.getByRole("table")).toBeHidden();
    const count = (await page.getByText("1-25 of 33").boundingBox())!;
    expect(count.height).toBeLessThan(24);
    for (const target of [page.getByLabel("Search employees"), page.getByRole("combobox", { name: "Show" }), page.getByRole("combobox", { name: "Sort by" }), page.getByRole("link", { name: "Add employee" }), page.getByRole("button", { name: "Next page" })]) {
      expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    }

    await page.goto("/people/employees/new");
    await noSidewaysScroll(page);
    for (const label of ["Full name", "Work email", "Joining date", "Employee number", "Designation", "Department", "Phone (optional)"]) {
      const box = (await page.getByLabel(label).boundingBox())!;
      expect(box.height, label).toBeGreaterThanOrEqual(40);
      expect(box.x + box.width, label).toBeLessThanOrEqual(320);
    }
    await page.getByRole("button", { name: "Add employee" }).click();
    await expect(page.getByText("Name is required")).toBeVisible();
    await noSidewaysScroll(page); // error messages do not push the page wider
  });
});
