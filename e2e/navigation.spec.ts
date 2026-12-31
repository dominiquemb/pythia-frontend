import { expect, test } from "@playwright/test";
import { USER_ID, mockApi, profile, savedCharts, signIn } from "./helpers";

// The Synastry button sits right after the history charts button and opens the Compare page.
test("the Synastry button is next to the history charts button and opens Compare", async ({ page }) => {
  await signIn(page);
  await mockApi(page, {
    [`GET /events/${USER_ID}`]: savedCharts,
    "GET /profile": profile(),
  });
  await page.goto("/");

  const history = page.getByRole("button", { name: "Slidable Ephemeris History Charts" });
  const synastry = page.getByRole("link", { name: "Synastry", exact: true });
  await expect(history).toBeVisible();
  await expect(synastry).toBeVisible();
  // Directly after it in the tab bar...
  await expect(history.locator("xpath=following-sibling::*[1]")).toHaveText("Synastry");
  // ...and to its right on screen.
  const [h, s] = [await history.boundingBox(), await synastry.boundingBox()];
  expect(s!.x).toBeGreaterThan(h!.x);

  await synastry.click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.getByLabel("First chart")).toBeVisible();
  await expect(page.getByLabel("Second chart")).toBeVisible();
});

test("the buttons in a row are equally tall, and they fit on a phone", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { [`GET /events/${USER_ID}`]: savedCharts, "GET /profile": profile() });
  await page.goto("/");
  const bar = page.getByRole("link", { name: "Synastry", exact: true }).locator("xpath=..");
  await expect(bar).toBeVisible();
  for (const width of [1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const boxes = await bar.locator("> *").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: r.left, right: r.right }; }));
    expect(boxes).toHaveLength(6);
    for (const top of new Set(boxes.map((b) => b.top))) expect(new Set(boxes.filter((b) => b.top === top).map((b) => b.bottom)).size).toBe(1);
    expect(Math.min(...boxes.map((b) => b.left))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...boxes.map((b) => b.right))).toBeLessThanOrEqual(width);
    if (process.env.SHOTS) await bar.screenshot({ path: `${process.env.SHOTS}/bar-${width}.png` });
  }
});

test("the Horoscope button opens a menu with both horoscopes", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { [`GET /events/${USER_ID}`]: savedCharts, "GET /profile": profile() });
  await page.goto("/");
  const button = page.getByRole("button", { name: "Horoscope", exact: true });
  const links = page.locator("#horoscope-menu a");
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await button.click();
    await expect(links).toHaveText(["Monthly Horoscope", "Yearly Horoscope"]);
    for (const link of await links.all()) await link.click({ trial: true }); // on top and not cut off
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/menu-${width}.png` });
    await page.keyboard.press("Escape");
    await expect(links).toHaveCount(0);
    await expect(button).toBeFocused();
  }
  await button.click();
  await page.getByRole("heading").first().click();
  await expect(links).toHaveCount(0);
});

test("the support page offers the source code", async ({ page }) => {
  await page.goto("/support");
  await expect(page.getByRole("link", { name: "the server" })).toHaveAttribute("href", "https://github.com/dominiquemb/pythia-api");
});
