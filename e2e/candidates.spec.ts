import { expect, test, type Page } from "@playwright/test";

import { loginAs, noSidewaysScroll, openFilters, readyEmail, roleFor } from "./helpers";

// Company A has three candidates per role: Ann (90, has LinkedIn and a phone), Bob (80, has a portfolio), Cy (70).
const NAMES = ["Ann", "Bob", "Cy"];

async function visibleNames(page: Page) {
  await page.getByRole("button", { name: /^(Ann|Bob|Cy|Zed)$/ }).first().waitFor();
  const texts = await page.getByRole("button", { name: /^(Ann|Bob|Cy|Zed)$/ }).allInnerTexts();
  return texts.map((t) => t.split("\n")[0]); // a phone card also shows the @handle under the name
}

test.beforeEach(async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
});

test("lists candidates best first and reads every filter from the URL", async ({ page }, info) => {
  test.slow(); // eight page loads in one test
  const role = roleFor(info.project.name);
  const at = async (query: string) => {
    await page.goto(`/hiring/candidates?role=${role}${query}`);
    return visibleNames(page);
  };
  expect(await at("")).toEqual(NAMES);
  expect(await at("&min=80")).toEqual(["Ann", "Bob"]);
  expect(await at("&phone=true")).toEqual(["Ann"]);
  expect(await at("&linkedin=true")).toEqual(["Ann"]);
  expect(await at("&portfolio=true")).toEqual(["Bob"]);
  expect(await at("&q=cy")).toEqual(["Cy"]);
  expect(await at("&sort=name&order=desc")).toEqual(["Cy", "Bob", "Ann"]);

  await page.goto(`/hiring/candidates?role=${role}&status=hired`);
  await expect(page.getByText("No candidates match these filters")).toBeVisible();
});

test("fits the screen without sideways scrolling, with and without the panel open", async ({ page }, info) => {
  await page.goto(`/hiring/candidates?role=${roleFor(info.project.name)}`);
  await visibleNames(page);
  await noSidewaysScroll(page);
  await page.getByRole("button", { name: "Ann", exact: true }).click();
  await expect(page.getByText("Why this score")).toBeVisible();
  await noSidewaysScroll(page);
});

test("searching narrows the list as you type and is kept in the URL", async ({ page }, info) => {
  const role = roleFor(info.project.name);
  await page.goto(`/hiring/candidates?role=${role}`);
  await visibleNames(page);
  await page.getByLabel("Search candidates").fill("bob");
  await expect.poll(async () => visibleNames(page)).toEqual(["Bob"]);
  expect(page.url()).toContain("q=bob");
  await page.getByLabel("Search candidates").fill("");
  await expect.poll(async () => visibleNames(page)).toEqual(NAMES);
});

test("a status change is saved and survives a reload", async ({ page }, info) => {
  await page.goto(`/hiring/candidates?role=${roleFor(info.project.name)}`);
  await visibleNames(page);
  await page.getByRole("combobox", { name: "Status for Bob" }).click();
  await page.getByRole("option", { name: "Contacted" }).click();
  await expect(page.getByRole("combobox", { name: "Status for Bob" })).toContainText("Contacted");
  await page.reload();
  await visibleNames(page);
  await expect(page.getByRole("combobox", { name: "Status for Bob" })).toContainText("Contacted");
});

test("the detail panel explains the score, is addressable by URL and closes with Escape", async ({ page }, info) => {
  const role = roleFor(info.project.name);
  await page.goto(`/hiring/candidates?role=${role}`);
  await visibleNames(page);
  await page.getByRole("button", { name: "Cy", exact: true }).click();

  const panel = page.getByRole("dialog");
  await expect(panel.getByText("Why this score")).toBeVisible();
  await expect(panel.getByText("Framework evidence")).toBeVisible();
  await expect(panel.getByText("Must-haves")).toBeVisible();
  expect(decodeURIComponent(page.url())).toContain(`c=${role}:cy`);

  await page.reload(); // the open candidate is in the URL, so the panel comes back
  await expect(page.getByRole("dialog").getByText("Why this score")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(page.url()).not.toContain("c=");
});

test("previous and next move through the list inside the panel", async ({ page }, info) => {
  await page.goto(`/hiring/candidates?role=${roleFor(info.project.name)}`);
  await visibleNames(page);
  await page.getByRole("button", { name: "Ann", exact: true }).click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("heading", { name: "Ann" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Previous candidate" })).toBeDisabled();
  await panel.getByRole("button", { name: "Next candidate" }).click();
  await expect(panel.getByRole("heading", { name: "Bob" })).toBeVisible();
});

test("notes are saved and appear in the history", async ({ page }, info) => {
  const role = roleFor(info.project.name);
  await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:cy`)}`);
  const panel = page.getByRole("dialog");
  await panel.getByLabel("Notes").fill("Called, will reply next week");
  await panel.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Note saved")).toBeVisible();
  await expect(panel.getByText("Note updated")).toBeVisible();
  await expect(panel.getByText(/ready-\w+@e2e-a\.test/).first()).toBeVisible(); // who made the change

  await page.reload();
  await expect(page.getByRole("dialog").getByLabel("Notes")).toHaveValue("Called, will reply next week");
});

test("the email draft uses the template, opens a pre-addressed Gmail compose and marks the candidate contacted", async ({ page }, info) => {
  const role = roleFor(info.project.name);
  await page.context().route("https://mail.google.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>compose</p>" }));
  await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:ann`)}`);
  const panel = page.getByRole("dialog");

  await expect(panel.getByText("Role at Alpha Co")).toBeVisible(); // {company_name} filled in
  await expect(panel.getByText(/we like ann-shop/)).toBeVisible(); // {repo} filled in
  await panel.getByLabel("Your name").fill("Priya");

  const [popup] = await Promise.all([page.context().waitForEvent("page"), panel.getByRole("button", { name: "Gmail" }).click()]);
  await popup.waitForLoadState("domcontentloaded");
  const url = new URL(popup.url());
  expect(url.hostname).toBe("mail.google.com");
  expect(url.searchParams.get("to")).toBe("ann@example.com");
  expect(url.searchParams.get("su")).toBe("Role at Alpha Co");
  expect(url.searchParams.get("body")).toBeNull(); // the body is pasted from the clipboard so its links stay clickable

  await expect(panel.getByRole("combobox", { name: "Status" })).toContainText("Contacted");
});

test("Excel and CSV exports download a file named after the role", async ({ page }, info) => {
  const role = roleFor(info.project.name);
  await page.goto(`/hiring/candidates?role=${role}`);
  await visibleNames(page);
  await openFilters(page);
  const [excel] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Excel" }).click()]);
  expect(excel.suggestedFilename()).toBe(`${role}.xlsx`);
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV" }).click()]);
  expect(csv.suggestedFilename()).toBe(`${role}.csv`);
});

test("company B only ever sees its own candidate", async ({ browser }, info) => {
  const role = roleFor(info.project.name);
  const page = await (await browser.newContext()).newPage();
  await loginAs(page, readyEmail(info.project.name, "b"));
  await page.goto(`/hiring/candidates?role=${role}`);
  expect(await visibleNames(page)).toEqual(["Zed"]);
  await expect(page.getByText("Beta Co").first()).toBeVisible();
  // Asking for company A's candidate by name finds nothing: the panel reports it is gone.
  await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:ann`)}`);
  await expect(page.getByText("This candidate no longer exists")).toBeVisible();
});

test("on a phone the filters sit behind a button", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout only");
  await page.goto(`/hiring/candidates?role=${roleFor(info.project.name)}`);
  await visibleNames(page);
  await expect(page.getByRole("checkbox", { name: "Has phone" })).toBeHidden();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await expect(page.getByRole("checkbox", { name: "Has phone" })).toBeVisible();
  await noSidewaysScroll(page);
});
