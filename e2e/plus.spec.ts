import { expect, test } from "@playwright/test";
import { API, mockApi, signIn } from "./helpers";

const status = (o = {}) => ({ isPlus: false, sources: [], onSale: true, subscription: null, ...o });

test("someone without Plus sees the price and terms, and goes to checkout", async ({ page }) => {
  await signIn(page);
  const calls = await mockApi(page, { "GET /plus": status(), "POST /plus/checkout": { url: "http://127.0.0.1:4273/privacy?checkout" } });
  await page.goto("/plus");
  await expect(page.getByText("$6.99")).toBeVisible();
  await expect(page.getByText(/Renews automatically every month until you cancel/)).toBeVisible();
  await page.getByRole("button", { name: "Get Pythia Plus" }).click();
  await expect(page).toHaveURL(/privacy\?checkout/);
  expect(calls.some((c) => c.path === "/plus/checkout")).toBe(true);
});

test("before it is on sale there is nothing to buy", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { "GET /plus": status({ onSale: false }) });
  await page.goto("/plus");
  await expect(page.getByText(/isn’t on sale yet/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Get Pythia Plus" })).toHaveCount(0);
});

test("coming back from checkout confirms the payment and shows the renewal date", async ({ page }) => {
  await signIn(page);
  const calls = await mockApi(page, {
    "POST /plus/confirm": { isPlus: true },
    "GET /plus": status({ isPlus: true, sources: ["stripe"], subscription: { status: "active", renews: true, periodEnd: "2027-02-15T12:00:00Z" } }),
  });
  await page.goto("/plus?session_id=cs_test_1");
  await expect(page.getByText(/Welcome to Pythia Plus/)).toBeVisible();
  await expect(page.getByText(/Renews on .*2027.* for \$6\.99/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage or cancel subscription" })).toBeVisible();
  await expect(page).toHaveURL(/\/plus$/);
  expect(calls.find((c) => c.path === "/plus/confirm")?.body).toEqual({ sessionId: "cs_test_1" });
});

test("a member added by hand has nothing to cancel", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { "GET /plus": status({ isPlus: true, sources: ["manual"] }) });
  await page.goto("/plus");
  await expect(page.getByText("You have Pythia Plus.")).toBeVisible();
  await expect(page.getByRole("button", { name: /cancel/ })).toHaveCount(0);
});

test("a failed checkout shows the reason", async ({ page }) => {
  await signIn(page);
  await mockApi(page, { "GET /plus": status() });
  await page.route(`${API}/plus/checkout`, (r) => r.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "You already have Pythia Plus." }) }));
  await page.goto("/plus");
  await page.getByRole("button", { name: "Get Pythia Plus" }).click();
  await expect(page.getByRole("alert")).toHaveText("You already have Pythia Plus.");
});
