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

test("the support page offers the source code", async ({ page }) => {
  await page.goto("/support");
  await expect(page.getByRole("link", { name: "the server" })).toHaveAttribute("href", "https://github.com/dominiquemb/pythia-api");
});
