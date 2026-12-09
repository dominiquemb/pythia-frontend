# Pythia Mobile

Pythia’s Expo / React Native app for iOS and Android. The app uses the existing Supabase accounts and Pythia API for chats, saved charts, progressed charts, and transit calculations.

## Run locally

Requires Node.js 20.19 or newer.

```sh
npm ci
npm run configure -- /path/to/pythia-frontend/.env
npm start
```

The configuration command copies the browser client’s public Supabase URL, anonymous or publishable key, and API URL into `.env.local`. For manual configuration, copy `.env.example` to `.env.local` and fill in the values. The API URL includes the site's API prefix. Expo embeds these values in the app, so use the public Supabase key.

Press **i** in Expo to open an iOS simulator or **a** to open an Android emulator with Expo Go for SDK 54. You can also use `npm run ios` or `npm run android` to compile the native app locally. Use **Explore sample charts** to try the interface without an account or server configuration.

## Account setup

- Existing email and password accounts use the same credentials as the website.
- Password reset emails open the shared Pythia update-password page in a browser. Supabase Auth should allow `https://pythia-frontend-phi.vercel.app/reset-password` as a redirect. The web app also handles recovery links that land on the Pythia homepage.
- Add `pythia://auth/callback` to Supabase Auth’s allowed redirect URLs for native account confirmation and GitHub sign-in. Test those links in a native build that registers the Pythia URL scheme.
- Set `EXPO_PUBLIC_ENABLE_GITHUB=true` after enabling GitHub in Supabase to show GitHub sign-in.
- The backend change in `backend/owner-scoped-chart-delete.patch` fixes the delete endpoint in the existing Pythia API. Deploy that server update to enable chart deletion against a server running the older handler.

## Verification

Run `npm test` for date validation and compatibility with the web client’s encrypted chats. Run `npm run typecheck` to check the app’s types and `npx expo export --platform all` to generate both mobile bundles.
