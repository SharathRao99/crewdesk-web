import { expect, test, type Page } from "@playwright/test";

import { loginAs, noSidewaysScroll, readyEmail, roleFor } from "./helpers";

test.beforeEach(async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
});

const preview = (page: Page) => page.getByRole("complementary", { name: "Preview" });

async function fillTemplate(page: Page, v: { name: string; role?: string; subject: string; body: string }) {
  await page.getByLabel("Name").fill(v.name);
  if (v.role) {
    await page.getByRole("combobox", { name: "Use for" }).click();
    await page.getByRole("option", { name: v.role, exact: true }).click();
  }
  await page.getByLabel("Subject").fill(v.subject);
  await page.getByLabel("Message").fill(v.body);
}

test("create, edit and delete a template", async ({ page }, info) => {
  test.slow(); // several page loads
  const name = `${info.project.name} intro`;
  await page.goto("/hiring/templates/new");
  await fillTemplate(page, { name, role: roleFor(info.project.name), subject: "Hello {first_name}", body: "Hi {first_name}, we like {repo}.\nhttps://example.com/careers" });
  await expect(preview(page).getByText("Hello Alex")).toBeVisible(); // filled in with the sample candidate
  await page.getByRole("button", { name: "Save template" }).click();

  await expect(page).toHaveURL(/\/hiring\/templates$/);
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card.getByText("Version 1")).toBeVisible();

  await card.getByRole("link", { name: `Edit ${name}` }).click();
  await page.getByLabel("Subject").fill("Hi again {first_name}");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name }).getByText("Version 2")).toBeVisible();

  await page.getByRole("button", { name: `Delete ${name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toHaveCount(0);
});

test("an unknown placeholder is flagged as you type and cannot be saved", async ({ page }, info) => {
  await page.goto("/hiring/templates/new");
  await fillTemplate(page, { name: `${info.project.name} typo`, subject: "Hi {firstname}", body: "Hello" });
  await expect(preview(page).getByRole("alert")).toContainText("{firstname}");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Unknown placeholder" })).toContainText("{firstname}");
  await expect(page).toHaveURL(/\/hiring\/templates\/new$/); // nothing was saved
});

test("empty fields are rejected with a clear message", async ({ page }) => {
  await page.goto("/hiring/templates/new");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText("Give the template a name")).toBeVisible();
  await expect(page.getByText("The subject cannot be empty")).toBeVisible();
  await expect(page.getByText("The message cannot be empty")).toBeVisible();
});

test("placeholder buttons insert at the cursor of the field you were in", async ({ page }) => {
  await page.goto("/hiring/templates/new");
  await page.getByLabel("Message").fill("Hello , welcome");
  await page.getByLabel("Message").evaluate((el: HTMLTextAreaElement) => { el.focus(); el.setSelectionRange(6, 6); });
  await page.getByRole("button", { name: "{first_name}", exact: true }).click();
  await expect(page.getByLabel("Message")).toHaveValue("Hello {first_name}, welcome");

  await page.getByLabel("Subject").click();
  await page.getByRole("button", { name: "{company_name}", exact: true }).click();
  await expect(page.getByLabel("Subject")).toHaveValue("{company_name}");
});

test("the preview can use a real candidate", async ({ page }, info) => {
  await page.goto("/hiring/templates/new");
  await fillTemplate(page, { name: `${info.project.name} preview`, role: roleFor(info.project.name), subject: "For {full_name}", body: "{repo} in {location}" });
  await page.getByRole("combobox", { name: "Preview as" }).click();
  await page.getByRole("option", { name: "Ann" }).click();
  await expect(preview(page).getByText("For Ann")).toBeVisible();
  await expect(preview(page).getByText("ann-shop in Bengaluru, India")).toBeVisible();
  await expect(preview(page).getByText("real details")).toBeVisible();
});

test("a role's default template is what that role's candidates are written with", async ({ page }, info) => {
  test.slow(); // saves a template, sets it as default, then checks a candidate
  const role = roleFor(info.project.name);
  const name = `${info.project.name} default`;
  await page.goto("/hiring/templates/new");
  await fillTemplate(page, { name, role, subject: "DEFAULT-CHECK {first_name}", body: "Body for {first_name}" });
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page).toHaveURL(/\/hiring\/templates$/);

  await page.getByRole("combobox", { name: `Default template for ${role}`, exact: true }).click();
  await page.getByRole("option", { name }).click();
  await expect(page.getByText("Default template updated")).toBeVisible();

  await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:bob`)}`);
  await expect(page.getByRole("dialog").getByText("DEFAULT-CHECK Bob")).toBeVisible();

  // Deleting it clears the default, so the role falls back to its built-in text.
  await page.goto("/hiring/templates");
  await page.getByRole("button", { name: `Delete ${name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toHaveCount(0);
  await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:bob`)}`);
  await expect(page.getByRole("dialog").getByText("Role at Alpha Co")).toBeVisible();
});

test("another company never sees these templates", async ({ browser }, info) => {
  const page = await (await browser.newContext()).newPage();
  await loginAs(page, readyEmail(info.project.name, "b"));
  await page.goto("/hiring/templates");
  await expect(page.getByText("No templates yet")).toBeVisible();
});

test("the list and the editor fit the screen", async ({ page }) => {
  await page.goto("/hiring/templates");
  await expect(page.getByRole("heading", { name: "Email templates" })).toBeVisible();
  await noSidewaysScroll(page);
  await page.goto("/hiring/templates/new");
  await expect(page.getByRole("heading", { name: "New template" })).toBeVisible();
  await noSidewaysScroll(page);
});
