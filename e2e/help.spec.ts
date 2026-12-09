import { expect, test } from "@playwright/test";

// The Help button sends the message to the support inbox through FormSubmit.
test("the Help form sends the message, email and page to FormSubmit", async ({ page }) => {
  let posted: { url: string; body: string } | null = null;
  await page.route("https://formsubmit.co/**", async (route) => {
    posted = { url: route.request().url(), body: route.request().postData() || "" };
    await route.fulfill({ status: 200, contentType: "text/html", body: "<p>ok</p>" });
  });
  await page.goto("/login");

  await page.getByRole("button", { name: "Help" }).click();
  const dialog = page.getByRole("dialog", { name: "Contact us" });
  await dialog.getByLabel("Email").fill("someone@example.com");
  await dialog.getByLabel("Question or issue").fill("Testing the help form.");
  await dialog.getByRole("button", { name: /send/i }).click();

  // FormSubmit is slow in real life, so the form posts in the background and then confirms.
  await expect.poll(() => posted, { timeout: 15_000 }).not.toBeNull();
  await expect(dialog.getByText("Message sent.", { exact: false })).toBeVisible({ timeout: 15_000 });
  expect(posted!.url).toBe("https://formsubmit.co/d@dominique.cc");
  const fields = new URLSearchParams(posted!.body);
  expect(Object.fromEntries(fields)).toMatchObject({
    email: "someone@example.com", message: "Testing the help form.", _subject: "Pythia Help Request", _captcha: "false", page: "/login",
  });
});
