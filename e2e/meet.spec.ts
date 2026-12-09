import { expect, test } from "@playwright/test";
import { USER_ID, mockApi, profile, savedCharts, signIn } from "./helpers";

// Meet people: a private profile is invited to go public in one step, choosing which chart is them.
test("a private profile can go public and choose which chart is them", async ({ page }) => {
  await signIn(page);
  const calls = await mockApi(page, {
    "GET /profile": profile({ isPublic: false, displayName: "", chartEventId: null }),
    [`GET /events/${USER_ID}`]: savedCharts,
    "PUT /profile": (r: import("@playwright/test").Request) => profile({ ...r.postDataJSON(), isPublic: true }),
    "GET /meet/unread": { unread: 0 },
  });
  await page.goto("/meet");

  await page.getByLabel("Display name").fill("Ana Test");
  await page.getByLabel("Your birth chart").selectOption({ label: "Ben" });
  await page.getByRole("button", { name: "Make my profile public" }).click();

  await expect.poll(() => calls.find((c) => c.method === "PUT" && c.path === "/profile")?.body)
    .toMatchObject({ displayName: "Ana Test", isPublic: true, chartEventId: 2 });
});
