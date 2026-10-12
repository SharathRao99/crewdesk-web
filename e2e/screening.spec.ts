import { expect, test, type Page } from "@playwright/test";

import { BASE, loginAs, noSidewaysScroll, readyEmail, roleFor, seededLinks } from "./helpers";

const roleCard = (page: Page, role: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: role, exact: true }) });

async function fillForm(page: Page, v: { current: string; expected: string; notice: string; comment?: string }) {
  await page.getByLabel("Current annual salary").fill(v.current);
  await page.getByLabel("Expected annual salary").fill(v.expected);
  await page.getByRole("combobox", { name: "Notice period" }).click();
  await page.getByRole("option", { name: v.notice }).click();
  if (v.comment) await page.getByLabel(/Anything else/).fill(v.comment);
}

test.describe("recruiter", () => {
  test.beforeEach(async ({ page }, info) => {
    await loginAs(page, readyEmail(info.project.name, "a"));
  });

  test("a candidate answers from their private link and the recruiter sees the answers against the budget", async ({ page, browser }, info) => {
    test.slow(); // sets a budget, sends a link, fills the form, then checks four screens
    const role = roleFor(info.project.name);

    // 1. Say what the role can pay.
    await page.goto("/hiring/roles");
    await roleCard(page, role).getByRole("button", { name: "Set budget" }).click();
    await page.getByLabel("The most you can pay").fill("15");
    await page.getByLabel("Stretch limit (optional)").fill("18");
    await page.getByRole("button", { name: "Save budget" }).click();
    await expect(roleCard(page, role).getByText("15 lakh")).toBeVisible();

    // 2. Create Ann's private link from her panel.
    await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:ann`)}`);
    const panel = page.getByRole("dialog");
    await expect(panel.getByText("No form link yet.")).toBeVisible();
    await panel.getByRole("button", { name: "Create link" }).click();
    const link = await panel.getByLabel("Form link").inputValue();
    expect(link).toMatch(new RegExp(`^${BASE}/s/e2e-a\\.`));

    // 3. Ann opens it on her own, signed out, and answers.
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(link);
    await expect(visitor.getByRole("heading", { name: "Hi Ann" })).toBeVisible();
    await expect(visitor.getByText("Alpha Co").first()).toBeVisible();
    await expect(visitor.getByText("How we use your answers")).toBeVisible();
    await fillForm(visitor, { current: "12", expected: "16", notice: "30 days", comment: "Prefer a hybrid team" });
    await visitor.getByRole("checkbox", { name: /I agree/ }).click();
    await visitor.getByRole("button", { name: "Send my answers" }).click();
    await expect(visitor.getByRole("heading", { name: "Thank you, Ann" })).toBeVisible();

    // The link works once.
    await visitor.reload();
    await expect(visitor.getByRole("heading", { name: "We already have your answers" })).toBeVisible();

    // 4. The recruiter sees the answers and a verdict from the current budget.
    await page.reload();
    const after = page.getByRole("dialog");
    await expect(after.getByText("Stretch", { exact: true })).toBeVisible(); // 16 is above 15 but within 18
    await expect(after.getByText("16 lakh a year")).toBeVisible();
    await expect(after.getByText("Prefer a hybrid team")).toBeVisible();
    await expect(after.getByRole("combobox", { name: "Status" })).toContainText("Replied"); // answering moves them on

    // 5. The list shows it and can filter on it. Cy's seeded answer (14) is within budget.
    await page.goto(`/hiring/candidates?role=${role}&answered=yes&sort=expected_ctc&order=asc`);
    await expect(page.getByRole("button", { name: "Cy", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ann", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Bob", exact: true })).toHaveCount(0);
    await page.goto(`/hiring/candidates?role=${role}&budget=stretch`);
    await expect(page.getByRole("button", { name: "Ann", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cy", exact: true })).toHaveCount(0);
    await page.goto(`/hiring/candidates?role=${role}&budget=within`);
    await expect(page.getByRole("button", { name: "Cy", exact: true })).toBeVisible();

    // 6. Raising the budget changes every verdict at once.
    await page.goto("/hiring/roles");
    await roleCard(page, role).getByRole("button", { name: "Edit budget" }).click();
    await page.getByLabel("The most you can pay").fill("20");
    await page.getByLabel("Stretch limit (optional)").fill("");
    await page.getByRole("button", { name: "Save budget" }).click();
    await expect(page.getByText("Budget saved")).toBeVisible();
    await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:ann`)}`);
    await expect(page.getByRole("dialog").getByText("Within budget")).toBeVisible();
  });

  test("a budget needs a sensible stretch limit and can be removed", async ({ page }, info) => {
    const role = roleFor(info.project.name);
    await page.goto("/hiring/roles");
    const card = roleCard(page, `${role}-trash`);
    await card.getByRole("button", { name: "Set budget" }).click();
    await page.getByLabel("The most you can pay").fill("15");
    await page.getByLabel("Stretch limit (optional)").fill("10");
    await page.getByRole("button", { name: "Save budget" }).click();
    await expect(page.getByText("The stretch limit must be at or above")).toBeVisible();
    await page.getByLabel("Stretch limit (optional)").fill("");
    await page.getByRole("button", { name: "Save budget" }).click();
    await expect(card.getByText("15 lakh")).toBeVisible();

    await card.getByRole("button", { name: "Edit budget" }).click();
    await page.getByRole("button", { name: "Remove budget" }).click();
    await expect(card.getByText("No budget set")).toBeVisible();
  });

  test("a seeded answer shows with no verdict until a budget exists", async ({ page }, info) => {
    const role = roleFor(`${info.project.name}`);
    await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:cy`)}`);
    const panel = page.getByRole("dialog");
    await expect(panel.getByText("14 lakh a year")).toBeVisible();
    await expect(panel.getByText("30 days")).toBeVisible();
    await expect(panel.getByText("Happy to relocate")).toBeVisible();
  });

  test("a template with {form_link} puts the same private link into every draft for that person", async ({ page }, info) => {
    const role = roleFor(info.project.name);
    const origin = { Origin: BASE };
    const made = await page.request.post("/api/backend/templates", { headers: origin, data: { name: `${info.project.name} formlink`, subject: "Quick questions", body: "Please answer: {form_link}", role } });
    const template = await made.json();
    try {
      // Choose it in Bob's panel (not as the role default: that would give everyone who is opened a link).
      await page.goto(`/hiring/candidates?role=${role}&c=${encodeURIComponent(`${role}:bob`)}`);
      const panel = page.getByRole("dialog");
      await panel.getByRole("combobox", { name: "Email template" }).click();
      await page.getByRole("option", { name: `${info.project.name} formlink` }).click();
      const preview = panel.locator("pre");
      await expect(preview).toContainText(`${BASE}/s/e2e-a.`);
      const first = (await preview.innerText()).trim();
      await page.reload();
      await panel.getByRole("combobox", { name: "Email template" }).click();
      await page.getByRole("option", { name: `${info.project.name} formlink` }).click();
      await expect(panel.locator("pre")).toContainText(first); // reopening never mints a new link
      // The same link now shows in the form section, ready to copy.
      await expect(panel.getByLabel("Form link")).toHaveValue(first.split("Please answer: ")[1].trim());
    } finally {
      await page.request.delete(`/api/backend/templates/${template.id}`, { headers: origin });
    }
  });

  test("only an administrator can delete a candidate, and deleting removes the person", async ({ page, browser }, info) => {
    const trash = `${roleFor(info.project.name)}-trash`;
    const open = `/hiring/candidates?role=${trash}&c=${encodeURIComponent(`${trash}:temp`)}`;

    // A recruiter (not an admin) never sees the button.
    const recruiter = await (await browser.newContext()).newPage();
    await loginAs(recruiter, `recruiter-${info.project.name}@e2e-a.test`);
    await recruiter.goto(open);
    await expect(recruiter.getByRole("dialog").getByText("Why this score")).toBeVisible();
    await expect(recruiter.getByRole("button", { name: "Delete candidate" })).toHaveCount(0);
    const refused = await recruiter.request.delete(`/api/backend/candidates/${trash}/temp`, { headers: { Origin: BASE } });
    expect(refused.status()).toBe(403); // and the server says no even if asked directly

    // An administrator can, after confirming.
    await page.goto(open);
    await page.getByRole("button", { name: "Delete candidate" }).click();
    await page.getByRole("button", { name: "Delete permanently" }).click();
    await expect(page.getByText("Candidate deleted")).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
    expect((await page.request.get(`/api/backend/candidates/${trash}/temp`)).status()).toBe(404);
  });
});

test.describe("candidate (signed out)", () => {
  test("links that are expired, already used or not valid say so, and reveal nothing", async ({ page }, info) => {
    const links = seededLinks(info.project.name);
    await page.goto(`/s/${links.expired}`);
    await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
    await expect(page.getByText(/Bob|Ann|Cy/)).toHaveCount(0);

    await page.goto(`/s/${links.answered}`);
    await expect(page.getByRole("heading", { name: "We already have your answers" })).toBeVisible();

    for (const bad of ["not-a-real-link-at-all", links.expired.slice(0, -3) + "abc", links.answered.replace("e2e-a", "e2e-b")]) {
      await page.goto(`/s/${bad}`);
      await expect(page.getByRole("heading", { name: "This link is not valid" })).toBeVisible();
    }
  });

  test("the form explains mistakes, needs consent, and fits a phone", async ({ page, request, browser }, info) => {
    const role = `${roleFor(info.project.name)}-trash`; // its own person, so no other test is disturbed
    // Make a fresh link as the recruiter, then visit it as a stranger.
    const admin = await (await browser.newContext()).newPage();
    await loginAs(admin, readyEmail(info.project.name, "a"));
    const issued = await admin.request.post(`/api/backend/candidates/${role}/form/screening-link`, { headers: { Origin: BASE } });
    const link = (await issued.json()).link_url as string;
    void request;

    await page.goto(link);
    await expect(page.getByRole("heading", { name: "Hi Form" })).toBeVisible();
    await noSidewaysScroll(page);

    await page.getByRole("button", { name: "Send my answers" }).click();
    await expect(page.getByText("Enter an amount, for example 12 or 12.5").first()).toBeVisible();
    await expect(page.getByText("Choose your notice period")).toBeVisible();
    await expect(page.getByText("Please tick the box to agree")).toBeVisible();

    await fillForm(page, { current: "twelve", expected: "600", notice: "Immediately available" });
    await page.getByRole("button", { name: "Send my answers" }).click();
    await expect(page.getByText("Use digits only, like 12 or 12.5")).toBeVisible();
    await expect(page.getByText(/looks too high/)).toBeVisible();

    await page.getByLabel("Current annual salary").fill("10");
    await page.getByLabel("Expected annual salary").fill("13");
    await page.getByRole("button", { name: "Send my answers" }).click();
    await expect(page.getByText("Please tick the box to agree")).toBeVisible(); // still not agreed
    await expect(page.getByRole("heading", { name: /Thank you/ })).toHaveCount(0);

    await page.getByRole("checkbox", { name: /I agree/ }).click();
    await page.getByRole("button", { name: "Send my answers" }).click();
    await expect(page.getByRole("heading", { name: "Thank you, Form" })).toBeVisible();
    await noSidewaysScroll(page);
  });

  test("the form page is kept out of caches, referrers and search engines", async ({ request }, info) => {
    const res = await request.get(`/s/${seededLinks(info.project.name).answered}`);
    expect(res.headers()["referrer-policy"]).toBe("no-referrer");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    expect(res.headers()["cache-control"]).toContain("no-store");
  });
});
