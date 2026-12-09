import { expect, test } from "@playwright/test";

// GitHub sign-in is disabled in Supabase, so its button must not come back.
test("the sign-in page offers email sign-in and no GitHub button", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /sign in/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /github/i })).toHaveCount(0);
});
