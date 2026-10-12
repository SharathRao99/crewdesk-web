import { expect, test, type Page } from "@playwright/test";

import { loginAs, readyEmail, roleFor } from "./helpers";

const people = async (page: Page) => {
  const buttons = page.getByRole("button", { name: /^(Home|Nearby|Far)$/ });
  await buttons.first().waitFor();
  return (await buttons.allInnerTexts()).map((t) => t.split("\n")[0]);
};

test.beforeEach(async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
});

test("people in the preferred places are listed first, then by score", async ({ page }, info) => {
  const role = `${roleFor(info.project.name)}-pref`;
  await page.goto(`/hiring/candidates?role=${role}`);
  // Far has the best score (90) but lives in Hyderabad; Home (60) and Nearby (40) are in Bengaluru and Bangalore.
  expect(await people(page)).toEqual(["Home", "Nearby", "Far"]);
  await expect(page.getByText("People in Bengaluru or Bangalore are listed first")).toBeVisible();
  await expect(page.getByText("Preferred place").locator("visible=true")).toHaveCount(2); // table and cards both exist; one is hidden
});

test("any other sort is exactly what was asked for, and says so", async ({ page }, info) => {
  const role = `${roleFor(info.project.name)}-pref`;
  await page.goto(`/hiring/candidates?role=${role}&sort=name&order=asc`);
  expect(await people(page)).toEqual(["Far", "Home", "Nearby"]);
  await expect(page.getByText(/are listed first/)).toHaveCount(0); // the note only shows when it is true
  await page.goto(`/hiring/candidates?role=${role}&sort=score&order=asc`);
  expect(await people(page)).toEqual(["Nearby", "Home", "Far"]);
});

test("the setting is shown on the role and can be edited like any other rule", async ({ page }, info) => {
  const role = `${roleFor(info.project.name)}-pref`;
  await page.goto("/hiring/roles");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: role, exact: true }) });
  await expect(card.getByText("Shown first:")).toContainText("Bengaluru, Bangalore");

  await page.goto(`/hiring/roles/${role}`);
  await expect(page.getByRole("button", { name: "Remove Bengaluru" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Bangalore" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "What this role means" }).getByText(/People in Bengaluru or Bangalore are listed first/)).toBeVisible();
});

test("a new role can set it, and it survives saving", async ({ page }, info) => {
  const name = `pref-built-${info.project.name}`;
  await page.goto("/hiring/roles/new");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Main languages", { exact: true }).fill("PHP");
  await page.getByLabel("Main languages", { exact: true }).press("Enter");
  await page.getByLabel("Places to look in", { exact: true }).fill("India");
  await page.getByLabel("Places to look in", { exact: true }).press("Enter");
  await page.getByLabel("Show these places first (optional)").fill("Pune, Mumbai");
  await page.getByRole("button", { name: "Save role" }).click();
  await expect(page).toHaveURL(/\/hiring\/roles$/);

  await page.goto(`/hiring/roles/${name}`);
  await expect(page.getByRole("button", { name: "Remove Pune" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Mumbai" })).toBeVisible();
});
