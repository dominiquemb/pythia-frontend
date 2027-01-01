import { expect, test, type Page } from "@playwright/test";
import { API, mockApi, signIn as signInOnly, USER_ID } from "./helpers";

const chats = (left: number, o = {}) => ({ isPlus: false, limit: 20, used: 20 - left, left, resetsOn: "2027-02-01", ...o });
// The chat page also asks Supabase who is signed in.
const signIn = async (page: Page) => {
  await signInOnly(page);
  await page.route("http://127.0.0.1:54321/auth/v1/user", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: USER_ID, aud: "authenticated", email: "e2e@example.com", app_metadata: {}, user_metadata: {} }) }));
};
const ask = async (page: Page) => {
  page.once("dialog", (d) => d.accept()); // "No charts are selected. Continue?"
  await page.getByPlaceholder(/Ask a question/).fill("What is a rising sign?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
};

test("the count goes down with each answer, and the last one brings the Plus offer", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { "GET /chat-limit": chats(1), "POST /chat": { response: "It is the sign on the horizon.", conversationId: 5, messageId: 1, chats: chats(0) } });
  await page.goto("/");
  await expect(page.getByText(/^1 of 20 free chats left this month/)).toBeVisible();
  await ask(page);
  await expect(page.getByText("You’ve used your 20 free chats this month.")).toBeVisible();
  await expect(page.getByText(/ask again from February 1/)).toBeVisible();
  await expect(page.getByRole("link", { name: "See Pythia Plus" })).toHaveAttribute("href", "/plus");
  await page.getByPlaceholder(/Ask a question/).fill("And my Moon?");
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
});

test("running out in another window shows the offer and keeps the question", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { "GET /chat-limit": chats(3) });
  await page.route(`${API}/chat`, (r) => r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "limit", limitReached: true, chats: chats(0) }) }));
  await page.goto("/");
  await ask(page);
  await expect(page.getByText("You’ve used your 20 free chats this month.")).toBeVisible();
  await expect(page.getByPlaceholder(/Ask a question/)).toHaveValue("What is a rising sign?");
});

test("Plus members see their own count and no offer", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { "GET /chat-limit": chats(150, { isPlus: true, limit: 200, used: 50 }) });
  await page.goto("/");
  await expect(page.getByText("150 of 200 chats left this month.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Pythia Plus/ })).toHaveCount(0);
});
