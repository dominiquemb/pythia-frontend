import type { Page, Request } from "@playwright/test";
import { readFileSync } from "node:fs";

// Made-up charts and readings, generated with the API's own chart and reading code.
const fixtures = JSON.parse(readFileSync(new URL("./fixtures/charts.json", import.meta.url), "utf8"));

export { fixtures };
export const API = "http://127.0.0.1:8787/api";
export const USER_ID = "e2e-user-1";

// Signs in without Supabase: supabase-js reads its session from localStorage
// ("sb-<first part of the Supabase host>-auth-token"), and this one doesn't expire.
export async function signIn(page: Page) {
  await page.addInitScript((userId) => {
    const session = {
      access_token: "test-token-" + userId, refresh_token: "e2e-refresh", token_type: "bearer",
      expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365,
      user: { id: userId, aud: "authenticated", email: "e2e@example.com", app_metadata: {}, user_metadata: {} },
    };
    window.localStorage.setItem("sb-127-auth-token", JSON.stringify(session));
  }, USER_ID);
  await page.route("http://127.0.0.1:54321/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
}

type Handler = unknown | ((request: Request) => unknown);

// Answers API calls from `responses` ("GET /profile": body). Unlisted calls get an empty answer,
// and every request is recorded so tests can check what the site sent.
export async function mockApi(page: Page, responses: Record<string, Handler>) {
  const calls: { method: string; path: string; body: any }[] = [];
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api/, "");
    let body: any = null;
    try { body = request.postDataJSON(); } catch { body = request.postData(); }
    calls.push({ method: request.method(), path, body });
    const key = `${request.method()} ${path}`;
    const handler = responses[key];
    const result = typeof handler === "function" ? await (handler as (r: Request) => unknown)(request) : handler;
    const fallback = request.method() === "GET" ? [] : {};
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(result ?? fallback) });
  });
  return calls;
}

// Saved charts as the API's GET /events/:userId returns them.
export const savedCharts = [
  { event_id: 1, label: "Ana", photo_url: null, event_data: fixtures.charts.ana },
  { event_id: 2, label: "Ben", photo_url: null, event_data: fixtures.charts.ben },
  { event_id: 3, label: "Noon", photo_url: null, event_data: fixtures.charts.noon },
];

export const profile = (overrides: Record<string, unknown> = {}) => ({
  userId: USER_ID, displayName: "Ana", bio: null, lookingFor: null, photoUrl: null,
  isPublic: true, signs: { sun: "Taurus", moon: null, rising: null }, chartEventId: 1, ...overrides,
});
