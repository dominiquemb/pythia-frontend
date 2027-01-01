import { expect, test } from "@playwright/test";
import { mockApi, signIn as signInOnly, USER_ID } from "./helpers";

test("dates in a reply open the sky chart, with or without a year", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-31T18:00:00Z"));
  await signInOnly(page);
  await page.route("http://127.0.0.1:54321/auth/v1/user", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: USER_ID, aud: "authenticated", email: "e2e@example.com", app_metadata: {}, user_metadata: {} }) }));
  const reply = "**January 5–9:** Venus meets Mars.\nRest on June 12, then act on 2027-03-04.\nYour 7th house is busy in May 2027.";
  await mockApi(page, {
    "POST /chat": { response: reply, conversationId: 5, messageId: 1 },
    [`GET /chat/${USER_ID}/conversation/5`]: { conversationId: 5, total: 1, offset: 0, hasMore: false, nextOffset: null,
      messages: [{ messageId: 1, conversationId: 5, userMessage: "When is a good time?", assistantResponse: reply, eventIdsUsed: [], createdAt: "2026-12-31T18:00:00Z" }] },
    "POST /ephemeris": { positions: { Sun: { sign: "Capricorn", sign_degrees: 14.5, speed: 1, longitude: 284.5 } } },
  });
  const asked: any[] = [];
  page.on("request", (r) => { if (r.url().endsWith("/ephemeris")) asked.push(r.postDataJSON()); });
  await page.goto("/");
  page.once("dialog", (d) => d.accept());
  await page.getByPlaceholder(/Ask a question/).fill("When is a good time?");
  await page.getByRole("button", { name: "Send", exact: true }).click();

  await expect(page.getByTitle(/^View sky chart for/)).toHaveCount(3);
  await expect(page.getByRole("button", { name: "June 12" })).toHaveAttribute("title", "View sky chart for June 12, 2027");
  await page.getByRole("button", { name: "January 5–9" }).click();
  await expect(page.getByRole("heading", { name: "Sky Chart" })).toBeInViewport();
  await expect(page.getByText("Tuesday, January 5, 2027")).toBeInViewport();
  await expect.poll(() => asked.at(-1)).toMatchObject({ year: 2027, month: 1, day: 5 });
  await expect(page.getByRole("cell", { name: /Sun/ })).toBeVisible();
});
