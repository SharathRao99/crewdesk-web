import { expect, test, type Page } from "@playwright/test";

import { loginAs, noSidewaysScroll, readyEmail } from "./helpers";

const avatarSrc = (page: Page) => page.getByRole("button", { name: "Account menu" }).locator("img").getAttribute("src");

async function openPicker(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Change avatar" }).click();
  await expect(page.getByRole("dialog", { name: "Choose your avatar" })).toBeVisible();
}

test("pick an avatar: it saves, shows in the menu and survives a reload", async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
  await expect(page.getByRole("button", { name: "Account menu" }).locator("img")).toBeVisible();
  const before = await avatarSrc(page);

  await openPicker(page);
  await noSidewaysScroll(page);
  await page.getByRole("radio", { name: "Sketch" }).click();
  await page.getByRole("radio", { name: "Face 3" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Avatar updated")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  await expect.poll(() => avatarSrc(page)).not.toBe(before);
  const after = await avatarSrc(page);
  await page.reload();
  expect(await avatarSrc(page)).toBe(after); // stored on the server, not just in this tab
});

test("save stays off until something changed, and shuffle draws new faces", async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "a"));
  await openPicker(page);
  await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
  const first = await page.getByRole("radio", { name: "Face 2" }).locator("img").getAttribute("src");
  await page.getByRole("button", { name: "Shuffle" }).click();
  await expect.poll(() => page.getByRole("radio", { name: "Face 2" }).locator("img").getAttribute("src")).not.toBe(first);
  await page.getByRole("radio", { name: "Face 2" }).click();
  await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("the server refuses an avatar that is not on the list", async ({ page }, info) => {
  await loginAs(page, readyEmail(info.project.name, "b")); // its own account: the picker test changes company A's avatar at the same time
  const put = (data: object) => page.request.put("/api/backend/me/avatar", { data, headers: { Origin: new URL(page.url()).origin } });
  for (const bad of [{ style: "evil", seed: "abc" }, { style: "thumbs", seed: "<script>alert(1)</script>" }, { style: "thumbs", seed: "a".repeat(40) }]) {
    expect((await put(bad)).status()).toBe(422);
  }
  expect((await put({ style: "shapes", seed: "ok123" })).status()).toBe(200);
});

test("with reduced motion the Apps tiles are there at once", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await loginAs(page, readyEmail(info.project.name, "a"));
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Hiring/ })).toBeVisible({ timeout: 1000 });
  await expect(page.getByRole("link", { name: /People/ })).toBeVisible();
});

test("avatar drawing code is not downloaded until the picker needs it", async ({ page }, info) => {
  // Style packages hold large illustration data (two are over 100 KB each). These strings only appear inside them.
  const HEAVY = { Sketch: "Zoish", Peeps: "Pablo Stanley", Portrait: "Lisa Wischofsky" };
  const loaded: string[] = [];
  page.on("response", async (res) => {
    if (res.request().resourceType() !== "script") return;
    try { loaded.push(await res.text()); } catch { /* a navigation cancelled it */ }
  });
  const has = (marker: string) => loaded.some((body) => body.includes(marker));

  await loginAs(page, readyEmail(info.project.name, "a"));
  await expect(page.getByRole("button", { name: "Account menu" }).locator("img")).toBeVisible(); // drawn by the server
  for (const marker of Object.values(HEAVY)) expect(has(marker), `${marker} downloaded on an ordinary page`).toBe(false);

  await openPicker(page);
  await page.getByRole("radio", { name: "Sketch" }).click();
  await expect.poll(() => has(HEAVY.Sketch)).toBe(true); // fetched when that style is chosen...
  expect(has(HEAVY.Peeps)).toBe(false); // ...and not the others
});
