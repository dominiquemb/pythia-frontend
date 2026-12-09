import { expect, test } from "@playwright/test";
import { USER_ID, fixtures, mockApi, profile, savedCharts, signIn } from "./helpers";

/**
 * Compare page regressions:
 * - Readings show the House overlays section, named by each chart's house system, with signs.
 * - The comparison wheel draws houses only for a chart with a known birth time (not 12:00).
 */

const comparison = (labelA: string, labelB: string, reading: { summary: string; pros: string[]; cons: string[]; aspects: unknown[] }) => ({
  id: 99, labelA, labelB, relationship: "romantic", ...reading, readingSource: "library",
  photoA: null, photoB: null, subjectA: "event:1", subjectB: "event:2", createdAt: "2026-12-09T12:00:00.000Z",
});

async function openCompare(page: import("@playwright/test").Page, post: unknown) {
  await signIn(page);
  const calls = await mockApi(page, {
    [`GET /events/${USER_ID}`]: savedCharts,
    "GET /profile": profile(),
    "GET /profiles": [],
    "GET /synastry": [],
    "POST /synastry": post,
  });
  await page.goto("/compare");
  await expect(page.getByRole("heading", { name: "Compare charts" })).toBeVisible();
  return calls;
}

const choose = async (page: import("@playwright/test").Page, which: "First chart" | "Second chart", label: string) => {
  const select = page.getByLabel(which);
  const value = await select.locator("option", { hasText: label }).first().getAttribute("value");
  await select.selectOption(value!);
};

test("a library reading shows house overlays with each chart's house system and signs", async ({ page }) => {
  const calls = await openCompare(page, comparison("Ana", "Ben", fixtures.readings.anaBen));
  await choose(page, "First chart", "Ana");
  await choose(page, "Second chart", "Ben");
  await page.getByRole("button", { name: "Compare", exact: true }).click();

  await expect(page.getByRole("heading", { name: "House overlays" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ana’s planets in Ben’s houses (Whole Sign)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ben’s planets in Ana’s houses (Placidus)" })).toBeVisible();
  await expect(page.getByText(/Ana’s Sun in Taurus \(sense of identity\)/)).toBeVisible();
  await expect(page.getByText(/house, which begins in \w+|’s \w+ \d+\w\w house|on the \w+ cusp/).first()).toBeVisible();

  const sent = calls.find((c) => c.method === "POST" && c.path === "/synastry");
  // Ana is the user's own chart, so she is sent as the user; Ben as a saved chart.
  expect(sent?.body).toMatchObject({ a: { type: "user", id: USER_ID }, b: { type: "event", id: "2" }, relationship: "general", useAI: false });
});

test("a reading with a 12:00 chart explains why its houses are left out", async ({ page }) => {
  await openCompare(page, comparison("Ana", "Noon", fixtures.readings.anaNoon));
  await choose(page, "First chart", "Ana");
  await choose(page, "Second chart", "Noon");
  await page.getByRole("button", { name: "Compare", exact: true }).click();

  await expect(page.getByText("Noon’s birth time isn’t known", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Ana’s planets in Noon’s houses/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Noon’s planets in Ana’s houses (Placidus)" })).toBeVisible();
});

test("the wheel draws houses for a timed chart but not for a 12:00 chart", async ({ page }) => {
  await openCompare(page, {});
  await choose(page, "First chart", "Ana");
  await choose(page, "Second chart", "Ben");
  await expect(page.getByText(/\(inner, with houses\)/)).toBeVisible();

  await choose(page, "First chart", "Noon");
  await expect(page.getByText(/Noon \(inner\)/)).toBeVisible();
  await expect(page.getByText(/\(inner, with houses\)/)).toHaveCount(0);
});
