import { expect, test, type Page } from "@playwright/test";

import { BASE, finishRun, loginAs, makeRole, noSidewaysScroll, readyEmail, roleFor } from "./helpers";

const card = (page: Page, role: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: role, exact: true }) });

async function tag(page: Page, label: string, ...words: string[]) {
  for (const w of words) {
    await page.getByLabel(label, { exact: true }).fill(w);
    await page.getByLabel(label, { exact: true }).press("Enter");
  }
}

test.describe("role builder", () => {
  test.beforeEach(async ({ page }, info) => {
    await loginAs(page, readyEmail(info.project.name, "a"));
  });

  test("build a role, read what it means in plain words, save it, and edit it later", async ({ page }, info) => {
    test.slow();
    const name = `built-${info.project.name}`;
    await page.goto("/hiring/roles/new");
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Title for emails (optional)").fill("React Developer");
    await tag(page, "Main languages", "JavaScript", "TypeScript");
    await tag(page, "Words that show the framework or tool", "react");
    await page.getByLabel("Places to look in").fill("Pune, Mumbai"); // a pasted list is split on commas
    await tag(page, "Places to leave out (optional)", "Pakistan");
    await page.getByLabel("Least years of experience").fill("3");
    await page.getByLabel("Most years of experience").fill("7");
    await page.getByLabel("The most you can pay").fill("18");
    await page.getByLabel("Stretch limit").fill("21");

    const summary = page.getByRole("complementary", { name: "What this role means" });
    await expect(summary.getByText("in Pune or Mumbai, but not Pakistan")).toBeVisible();
    await expect(summary.getByText(/JavaScript or TypeScript makes up at least 30%/)).toBeVisible();
    await expect(summary.getByText(/about 3 to 7 years/)).toBeVisible();
    await expect(summary.getByText(/up to 18 lakh a year, stretch to 21/)).toBeVisible();

    await page.getByRole("button", { name: "Save role" }).click();
    await expect(page).toHaveURL(/\/hiring\/roles$/);
    await expect(card(page, name).getByText("18 lakh")).toBeVisible();

    // Editing: the name is fixed, rules change, nothing else is lost.
    await page.getByRole("link", { name: `Edit the rules for ${name}` }).click();
    await expect(page.getByLabel("Name", { exact: true })).toBeDisabled();
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue(name);
    await expect(page.getByRole("button", { name: "Remove TypeScript" })).toBeVisible(); // the saved languages came back
    await page.getByLabel("Most years of experience").fill("9");
    await page.getByRole("button", { name: "Save role" }).click();
    await expect(page).toHaveURL(/\/hiring\/roles$/);
    await page.getByRole("link", { name: `Edit the rules for ${name}` }).click();
    await expect(page.getByLabel("Most years of experience")).toHaveValue("9");
    await expect(page.getByLabel("The most you can pay")).toHaveValue("18");
  });

  test("mistakes are explained and nothing is saved until they are fixed", async ({ page }, info) => {
    const name = `bad-${info.project.name}`;
    await page.goto("/hiring/roles/new");
    await page.getByLabel("Name", { exact: true }).fill("Not Valid");
    await page.getByRole("button", { name: "Save role" }).click();
    await expect(page.getByText(/3 to 50 characters: lowercase letters/)).toBeVisible();
    await expect(page.getByText("Add at least one language")).toBeVisible();
    await expect(page.getByText("Add at least one place")).toBeVisible();

    await page.getByLabel("Name", { exact: true }).fill(name);
    await tag(page, "Main languages", "PHP");
    await tag(page, "Places to look in", "Pune");
    await page.getByLabel("Least years of experience").fill("8");
    await page.getByLabel("Most years of experience").fill("3");
    await page.getByLabel("The most you can pay").fill("10");
    await page.getByLabel("Stretch limit").fill("5");
    await page.getByRole("button", { name: "Save role" }).click();
    await expect(page.getByText("The maximum cannot be below the minimum")).toBeVisible();
    await expect(page.getByText("The stretch limit must be at or above")).toBeVisible();
    await expect(page).toHaveURL(/\/hiring\/roles\/new$/);

    await page.getByLabel("Least years of experience").fill("2");
    await page.getByLabel("Stretch limit").fill("12");
    await page.getByRole("button", { name: "Save role" }).click();
    await expect(page).toHaveURL(/\/hiring\/roles$/); // fixing the fields and sending again works
  });

  test("a role can be copied, and a name that is taken is refused", async ({ page }, info) => {
    const main = roleFor(info.project.name);
    await page.goto("/hiring/roles");
    await page.getByRole("link", { name: `Copy ${main}`, exact: true }).click();
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue(`${main}-copy`);
    await expect(page.getByText("PHP", { exact: true }).first()).toBeVisible(); // the rules came across
    await page.getByLabel("Name", { exact: true }).fill(main); // already exists
    await page.getByRole("button", { name: "Save role" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "already exists" })).toBeVisible();
  });

  test("the editor fits a phone", async ({ page }) => {
    await page.goto("/hiring/roles/new");
    await expect(page.getByRole("heading", { name: "New role" })).toBeVisible();
    await noSidewaysScroll(page);
  });
});

test.describe("sourcing runs", () => {
  test.beforeEach(async ({ page }, info) => {
    await loginAs(page, readyEmail(info.project.name, "a"));
  });

  test("start a run, then pause, resume and cancel it", async ({ page }, info) => {
    test.slow();
    const role = `run-${info.project.name}`;
    await page.goto("/hiring/roles");
    await makeRole(page, role);
    await page.reload();

    await card(page, role).getByRole("button", { name: "Find people" }).click();
    await page.getByRole("combobox", { name: "How thorough" }).click();
    await page.getByRole("option", { name: /Quick/ }).click();
    await page.getByLabel("Stop after checking").fill("50");
    await page.getByRole("button", { name: "Start run" }).click();

    await expect(page).toHaveURL(/\/hiring\/jobs\/[0-9a-f]{24}$/);
    await expect(page.getByRole("heading", { name: role })).toBeVisible();
    await expect(page.getByText("Waiting for the worker").first()).toBeVisible(); // no worker runs in browser tests
    await expect(page.getByText(`Queued by ${readyEmail(info.project.name, "a")}`)).toBeVisible();

    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("Paused", { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "Resume" }).click();
    await expect(page.getByText("Waiting for the worker").first()).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0); // a finished run offers nothing more
  });

  test("a second run for the same role cannot be started while one is open", async ({ page }, info) => {
    const role = `dup-${info.project.name}`;
    await page.goto("/hiring/roles");
    await makeRole(page, role);
    await page.reload();
    await card(page, role).getByRole("button", { name: "Find people" }).click();
    await page.getByRole("button", { name: "Start run" }).click();
    await expect(page).toHaveURL(/\/hiring\/jobs\//);

    await page.goto("/hiring/roles");
    await card(page, role).getByRole("button", { name: "Find people" }).click();
    await page.getByRole("button", { name: "Start run" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "already queued, running or paused" })).toBeVisible();
  });

  test("you are told when a run finishes, wherever you are", async ({ page }, info) => {
    test.slow();
    const role = `fin-${info.project.name}`;
    await page.goto("/hiring/roles");
    await makeRole(page, role);
    await page.reload();
    await card(page, role).getByRole("button", { name: "Find people" }).click();
    await page.getByRole("button", { name: "Start run" }).click();
    await expect(page).toHaveURL(/\/hiring\/jobs\//);

    await page.goto("/hiring/templates"); // somewhere else entirely
    await expect(page.getByRole("heading", { name: "Email templates" })).toBeVisible();
    finishRun(role, 7); // the worker finishes it
    await expect(page.getByText(`Finished: ${role}. Found 7 people.`)).toBeVisible({ timeout: 20_000 });
    await page.goto("/hiring/jobs");
    await expect(page.getByRole("listitem").filter({ hasText: role }).getByText("Finished", { exact: true })).toBeVisible();
  });

  test("running, finished and failed runs show what they should", async ({ page }, info) => {
    const main = roleFor(info.project.name);
    const trash = `${main}-trash`;
    await page.goto("/hiring/jobs");
    const running = page.getByRole("listitem").filter({ hasText: trash });
    await expect(running.getByText("Running", { exact: true })).toBeVisible();
    await expect(running.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "36"); // 40 of 100 checked
    await expect(running.getByText(/Checked 40 of 100 · 12 kept/)).toBeVisible();
    await expect(running.getByText(/Waiting on GitHub \(rate limit\)/)).toBeVisible();
    await expect(running.getByRole("button", { name: "Pause" })).toBeVisible();

    const done = page.getByRole("listitem").filter({ hasText: main }).filter({ hasText: "Finished" });
    await expect(done.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    const failed = page.getByRole("listitem").filter({ hasText: main }).filter({ hasText: "Stopped with an error" });
    await expect(failed.getByRole("alert")).toContainText("10 people in a row failed");
    await expect(failed.getByRole("button", { name: "Try again" })).toBeVisible();
    await noSidewaysScroll(page);

    // The finished run's page: every step done, the counts, the log, and a way to see who was found.
    await done.getByRole("link", { name: main }).click();
    await expect(page.getByRole("heading", { name: main })).toBeVisible();
    await expect(page.getByText("Checked everyone: 3 kept")).toBeVisible();
    await expect(page.getByText("Found 10 possible people to check")).toBeVisible();
    await expect(page.getByRole("link", { name: "See the 3 people found" })).toBeVisible();
    await noSidewaysScroll(page);
  });

  test("another company sees none of this, and cannot start a run without a GitHub token", async ({ browser }, info) => {
    const page = await (await browser.newContext()).newPage();
    await loginAs(page, readyEmail(info.project.name, "b"));
    await page.goto("/hiring/jobs");
    await expect(page.getByText("No runs yet")).toBeVisible();
    await page.goto("/hiring/roles");
    await makeRole(page, `b-${info.project.name}`);
    await page.reload();
    await page.getByRole("button", { name: "Find people" }).first().click();
    await page.getByRole("button", { name: "Start run" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "no GitHub token" })).toBeVisible();
    void BASE;
  });
});
