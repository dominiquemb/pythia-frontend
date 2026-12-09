# Pythia: App Store submission kit

App: **Pythia** (Expo SDK 54 / React Native 0.81, native iOS app, not a web wrapper)
Bundle ID: `cc.dominique.pythia.mobile` · Version **1.0.0** · Build **1** · iPhone only (`supportsTablet: false`)
Team: **Xocolatl LLC (MHQ996636Y)**. The App Store will list **Xocolatl LLC** as the seller.
Backend: `https://dominique.cc/astrology/api` · Auth/data: Supabase `dldezknthsmgskwvhqtk` · AI: Google Vertex AI Gemini 2.5 Pro (called by the backend)

---

## 0. Status of the review blockers (updated)

| # | Item | Status |
|---|------|--------|
| 1 | **In-app account deletion** (guideline 5.1.1(v)) | **Done and deployed.** Account → Delete account (with confirmation) calls `DELETE /api/account`. Tested end to end on production on 2026-12-08 with a throwaway user. Server commit 3bf7553 in pythia-api. |
| 2 | **Privacy policy** | **Done and pushed** (pythia-frontend main, deea545): `https://pythia-astrology.com/privacy`. Support contact: d@dominique.cc. |
| 3 | **Support URL** | `https://pythia-astrology.com/support` |
| 4 | **Demo account for App Review** | **Done.** `pythia.review@dominique.cc` (already confirmed) with a saved chart, "Sample: Alex (Paris)". The password is in `REVIEW_ACCOUNT.local.md` (gitignored). The daily limit is 60. |
| 5 | **Password reset** | **Done.** The app sends reset emails to `https://pythia-astrology.com/reset-password`. The site is hosted on the dominique.cc server (Apache + Let's Encrypt). Supabase Site URL and redirect URLs are set and checked. |
| 6 | **Supabase redirect URL for the app** | **Done.** `pythia://auth/callback` is in the Supabase redirect URLs. |
| 7 | **Chart delete was broken on the server** (the handler used an undefined `userId`, so every delete threw) | **Fixed and deployed** (same server commit). |
| 8 | **AI data consent** (5.1.2(i)) | **Done.** Before the first question, a one-time prompt explains that questions, chart details and attachments go to Google Gemini; Agree / Not now / Privacy policy. The Account menu also links to the privacy policy. |

GitHub sign-in is hidden unless `EXPO_PUBLIC_ENABLE_GITHUB=true`. Keep it off for v1: offering it would trigger guideline 4.8, which requires adding Sign in with Apple.


## 0b. User messaging (Meet tab, added 2026-12-09) and App Review

The Meet tab lets members with a public profile find each other and send direct messages. Guideline 1.2 (user-generated content) is covered by:
- **Report** (reason list, optional last message attached) and **Block** inside every conversation; reporting also blocks. Server: `POST /api/meet/reports`, `/api/meet/blocks/:id` (pythia-api `meet.js`). Reports are logged in the `user_reports` table and the server log; someone must review them.
- A visible notice on the Meet tab: no tolerance for objectionable content or abusive users, plus the contact d@dominique.cc.
- Messaging needs a public profile (display name and birth chart), rate limits, and no messaging between blocked pairs. Account deletion removes messages, blocks and reports.
- Privacy policy has a "Meet people and messages" section (messages are not end-to-end encrypted).

Notes for App Review (paste into App Review Information): "The Meet tab is optional. To try it, sign in with the demo account, open Meet > My profile, pick the saved chart, switch on Public profile and save. A second public member, Danny, appears under Discover. Every conversation has Report and Block. Reports are reviewed by the developer."
Also answer the age rating questions for user-generated content / messaging accordingly (likely 12+ or higher), and update the App Privacy label: add **User Content > Messages** (linked to user, App Functionality, not tracking).

## 1b. Steps that need you

**Supabase** (dashboard → project dldezknthsmgskwvhqtk → Authentication → URL Configuration):
- Site URL: `https://pythia-astrology.com`
- Redirect URLs: add `https://pythia-astrology.com/**`, `https://www.pythia-astrology.com/**`, `pythia://auth/callback`. Keep `https://pythia-astrology.netlify.app/**` while the old links are still around.

**Server** (account deletion + chart-delete fix; leaves the uncommitted August changes in place and commits nothing):
```bash
scp ~/dev/pythia-mobile/backend/apply-account-deletion.py ubuntu@dominique.cc:/tmp/
```
```bash
ssh ubuntu@dominique.cc 'cd ~/conejoplata-home/astrology-api && cp server.js ~/server.js.bak-$(date +%Y%m%d-%H%M%S) && python3 /tmp/apply-account-deletion.py server.js && node --check server.js && pm2 restart astrology-api'
```
To undo it, copy the backup back over `server.js` and run `pm2 restart astrology-api`.

**Frontend:** merge `app-store-pages` into main and push (Netlify deploys it).

## 1. Build and upload (what's done, what's yours)

Done on this Mac:
- Project moved to `~/dev/pythia-mobile`; `npm ci`; `.env.local` generated from `pythia-frontend/.env`; tests and typecheck pass.
- `npx expo prebuild -p ios` → `ios/` (it's gitignored; re-generate with prebuild); `pod install`.
- Release archive: `build/Pythia.xcarchive` (build log: `build/archive.log`).
- Distribution signing checked: `build/export/Pythia.ipa` (8.5 MB) is signed **Apple Distribution: Xocolatl LLC** with the profile **iOS Team Store Provisioning Profile: cc.dominique.pythia.mobile** (Xcode created it automatically). It is **not uploaded**.

Yours to do (Apple account / 2FA):
1. **Xcode → Settings → Accounts**: make sure an Apple ID on the Xocolatl LLC team (MHQ996636Y) is signed in with the Admin or App Manager role.
2. App ID and App Store profile: already registered by automatic signing. Nothing to do.
3. **App Store Connect → Apps → +New App**: Platform iOS, Name "Pythia" (if taken: "Pythia Astrology"), language English (U.S.), bundle ID above, SKU `pythia-ios-001`, Full Access.
4. Upload (after you OK it): open Xcode → Window → Organizer → Pythia 1.0.0 (1) → **Distribute App** → App Store Connect → Upload. Or from the terminal:
   ```bash
   xcodebuild -exportArchive -archivePath ~/dev/pythia-mobile/build/Pythia.xcarchive -exportOptionsPlist ~/dev/pythia-mobile/build/ExportOptions.plist -exportPath ~/dev/pythia-mobile/build/export -allowProvisioningUpdates
   ```
5. **Export compliance** (asked per build in App Store Connect / TestFlight): the app encrypts saved chats on the device with AES-256-GCM and PBKDF2 (`@noble/ciphers`) when the user opts in, in addition to HTTPS. Answer **Yes, uses encryption** → **qualifies for the exemption** (standard algorithms, mass-market, user data protection). Once you've decided, you can add `ITSAppUsesNonExemptEncryption = false` to `app.json → ios.infoPlist` to skip the prompt.
6. **TestFlight**: add yourself as an internal tester (no review needed). External testers need Beta App Review.

For each new build, bump `expo.ios.buildNumber` in `app.json`, run `npx expo prebuild -p ios`, and archive again.

---

## 2. Store listing (ready to paste)

**Name** (30): `Pythia: Astrology Chat`
**Subtitle** (30): `Ask your birth chart anything`
**Category**: Primary **Lifestyle**, secondary **Entertainment**
**Promotional text** (170):
> Ask about your birth chart, relationships, progressions and transits, and get answers grounded in your actual chart.

**Description**:
> Pythia is an astrology companion you can talk to. Enter your birth date, time and place, and Pythia calculates your chart precisely: planets, houses and aspects. Then ask it anything.
>
> • Ask questions about your natal chart in plain language
> • Explore relationships with synastry and composite charts
> • Look ahead with progressed charts and transits over any date range
> • Save the charts of friends, family and partners
> • See a clear chart wheel with planets, signs, houses and aspects
> • Attach an image or PDF, such as a chart from another app, and ask about it
> • Optional end-to-end encryption for saved conversations, protected by a passphrase only you know
>
> Try the sample chart without an account.
>
> Pythia is for entertainment and self-reflection. It doesn't predict the future or replace professional advice.

**Keywords** (100):
`astrology,horoscope,birth chart,natal,zodiac,synastry,transits,tarot,compatibility,moon,ai,chart`

**Support URL**: `https://pythia-astrology.com/support`
**Marketing URL** (optional): `https://pythia-astrology.com`
**Privacy Policy URL**: `https://pythia-astrology.com/privacy`
**Copyright**: `2026 Xocolatl LLC`

---

## 3. App Privacy ("nutrition label") answers

Data is not used for tracking, and is not shared with data brokers or used for ads. No third-party analytics SDK is included.

| Data type | Collected | Linked to user | Tracking | Purpose |
|-----------|-----------|----------------|----------|---------|
| Contact Info → **Email Address** | Yes | Yes | No | App Functionality (account) |
| User Content → **Other User Content** (chat questions and answers, saved charts' birth date/time/place, chart labels) | Yes | Yes | No | App Functionality |
| User Content → **Photos or Videos** (only if attached to a chat) | Yes | Yes | No | App Functionality |
| User Content → **Other** (attached PDFs/text) | Yes | Yes | No | App Functionality |
| Identifiers → **User ID** (Supabase user ID) | Yes | Yes | No | App Functionality |
| Location | **No**: the place of birth is typed text, not device location. It's covered under User Content. | | | |
| Diagnostics / Usage Data | No (unless server logs are counted; they're kept only for operating the service) | | | |

Disclose in the privacy policy (Apple also asks about this under guideline 5.1.2(i) for AI): chat text, chart data and attachments are sent to **Google Vertex AI (Gemini)** through the Pythia server to generate answers; accounts and data are stored with **Supabase** and on Pythia's server.

---

## 4. Age rating questionnaire

All "None" except:
- **Unrestricted Web Access**: No
- **User-Generated Content / chat with others**: No (users chat with the AI only)
- **AI-generated content**: if the questionnaire asks, answer Yes; the answers are generated by Gemini with Google's safety filters.
- Mature/Suggestive themes, gambling, etc.: None

Expected rating: **12+** if you declare AI-generated content that could be unmoderated; otherwise **4+**. Answer honestly; 12+ is the safe choice.

---

## 5. Privacy policy draft (for `/privacy` on the frontend)

> **Pythia Privacy Policy** · Last updated: [date]
> Pythia is operated by Xocolatl LLC ("we").
> **What we collect.** Your email address and password (stored by our authentication provider, Supabase); birth details and labels you enter for charts; the questions you ask and Pythia's answers; any files or images you attach to a question.
> **How we use it.** Only to run Pythia: to sign you in, calculate charts, answer your questions and show your history. We don't sell your data, show ads or track you across apps.
> **Service providers.** Supabase (accounts and data storage); Google Cloud Vertex AI (Gemini), which receives your question, the relevant chart data and attachments to generate an answer, and doesn't use them to train its models; our own server at dominique.cc, which stores charts and chat history.
> **Encryption.** If you turn on encrypted chats, saved conversations are encrypted on your device with a key derived from your passphrase. We can't read them. Questions are still sent to the AI model to be answered.
> **Retention and deletion.** Your data is kept until you delete it. Delete individual charts and conversations in the app, or delete your whole account in the app (Account → Delete account), which removes your account and all associated data.
> **Children.** Pythia isn't directed to children under 13.
> **Contact.** [support email]

---

## 6. Screenshots

Required: **6.9" iPhone** (1320×2868 or 1290×2796). Apple scales these for smaller iPhones. No iPad shots are needed (the app is iPhone-only).
Suggested set (3–5):
1. Welcome screen ("Ask your birth chart anything")
2. Chart wheel for the sample chart
3. A chat answer about a natal placement
4. Synastry / choosing two charts
5. Transits over a date range

Capture them in the iPhone 17 Pro Max simulator with the demo account (`xcrun simctl io booted screenshot shot1.png`). Don't show other people's real birth data.

---

## 7. Notes for App Review (paste into "App Review Information")

> Pythia is a native iOS app (React Native) for exploring astrology charts and asking an AI assistant questions about them.
>
> Demo account: [appreview email] / [password]
> The account has a saved sample birth chart. You can also tap "Explore sample charts" on the first screen to try the chart features without signing in.
>
> How to test: sign in → Charts (see the chart wheel) → Chat: choose the saved chart and ask e.g. "What does my Moon sign say about me?". Answers are generated by Google Gemini through our server and take 10–30 seconds.
> Account deletion: tap Account (top right) → Delete account.
> Encrypted chats are optional; if enabled, the app asks for a passphrase.
> The content is for entertainment and self-reflection; the app makes no medical, legal or financial claims.

Contact: your name, phone, email (required fields).

---

## 8. App Review risks

- **4.2 Minimum functionality**: low risk. This is a native RN app with native screens (chart wheel in react-native-svg, secure keychain storage, document picker), not a WebView wrapper. Make sure the reviewer can reach chat (demo account) so the app doesn't look empty.
- **5.1.1(v) Account deletion**: built in the app; the server endpoint must be deployed before review (§1b).
- **5.1.1 / 5.1.2 Privacy**: the privacy policy must name the third-party AI provider and what is sent (§5). Apple also expects consent before personal data goes to a third-party AI. Consider a one-time notice before the first question: "Your question and chart are sent to Google Gemini to generate an answer."
- **4.3 Spam / astrology**: Apple rejects astrology and horoscope apps that look like templates. The chart engine and conversational features make this one distinct; lead the screenshots with the chart wheel and chat, not generic horoscopes.
- **4.8 Login services**: fine while GitHub sign-in is off (only email/password).
- **2.1 Completeness**: the backend must be up during review (pm2 `astrology-api`, the Vertex quota, monitoring is in place). The daily limit (60) won't block the reviewer.
- **1.4 / disclaimers**: keep the "entertainment" disclaimer; avoid health or financial predictions in screenshots.

---

## 9. Checklist

- [ ] Blockers 1–7 above
- [ ] Xcode signed in to the Xocolatl LLC team
- [ ] App record created in App Store Connect
- [ ] Archive uploaded (with your OK) → build processed → export compliance answered
- [ ] TestFlight internal test on a real iPhone: sign up, email confirmation link, sign in, chart, chat, attachment, encrypted chat, password reset, sign out, delete account
- [ ] Listing text (§2), privacy answers (§3), age rating (§4), screenshots (§6), review notes and demo login (§7)
- [ ] Pricing: Free; Availability: all regions (or choose)
- [ ] Submit for review (with your OK)
