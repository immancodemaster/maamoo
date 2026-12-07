# maamOo v2 — Handoff

> Being cringe, personally. A private room for couples: rules, playful "crimes", punishments, 11 mini games, pick-up lines, a shared diary, future dreams and an AI "Naatamai" who settles fights.

This document is for whoever picks the project up next (future you, a teammate, or Claude). Read it top to bottom once. The living progress tracker is **[STATUS.md](./STATUS.md)**.

---

## 1. What changed from v1 → v2

| Area | v1 (old) | v2 (this branch) |
|---|---|---|
| Who it's for | Just one couple (hardcoded room `maamoo_001`) | Any couple. Sign up → create room → share 6-letter invite code → partner joins |
| Security | Firestore `read: if true` — anyone could read every room | Locked rules: only the 2 members can read/write their room; tested |
| Data writes | Whole room overwritten from a local copy (lost edits when both used it) | Every change is a Firestore **transaction** on the latest server copy |
| Stories | Inside the room doc (1 MB limit) | Own subcollection `couples/{id}/stories` |
| AI | Gemini API key bundled inside the app (`VITE_GEMINI_API_KEY`) | **Firebase AI Logic** — no key in the app |
| Logo | Photo of Imman & partner | Deer (maan) + Moon mascot, no real faces |
| UI | 1,828-line `main.jsx`, sidebar desktop layout | Mobile-first Bento + glassy + gamified, split into screens |
| Gamification | Fake seeded XP/streak | Real XP, 9 level titles, daily streak, level-up popup, confetti, haptics |
| Admin role | Admin could act as either partner | Removed (not appropriate for a public app) |
| Gender | Male/female drove theme + room rules | Removed. Each person picks a colour theme (Rose / Lilac / Mint / Sunset) |
| "Why maamOo" quote | Only "male" edits, only "female" reads | **Love notes** — both partners can leave a secret note |
| ASEL password | Hardcoded `asel`, shown in the placeholder | Optional couple PIN (hashed) |
| Play Store | Not possible | Capacitor 8 Android project (target SDK 36), icons, splash, account deletion, privacy policy |

The old app is untouched on `main`. All v2 work is on the `rebuild` branch.

---

## 2. Project layout (`maan-moon-app/`)

```
src/
  main.jsx            entry: fonts, styles, App, native status bar/splash
  App.jsx             auth → profile → pairing → room; tabs, back button, level-up
  styles.css          the whole design system (tokens, glass, bento, animations)
  lib/
    firebase.js       Firebase init (Auth with WebView-safe persistence, Firestore, emulators, App Check)
    account.js        sign up/in, profile, create room, invite codes, join, unpair, delete account, import v1 room
    couple.js         room document model + ALL game actions (transactions), XP/levels/streak
    games.js          pure logic for the 11 games
    stories.js        diary subcollection
    ai.js             Gemini via Firebase AI Logic (judge fights, pick-up lines, punishments)
  ui/kit.jsx          Glass, Button, Sheet, Toasts, Confetti, mascot, haptics, useRunner()
  screens/            Auth, Home, Proposals, Games, Punishments, Pickup, Stories, Naatamai, Dreams, More, Settings, Tour
public/               privacy.html, delete-account.html, icons/, manifest, sw.js
assets/               source images for app icon + splash (run @capacitor/assets to regenerate)
android/              Capacitor Android project (open in Android Studio)
firestore.rules       security rules (deploy these!)
tests/flow.test.js    end-to-end test of data layer + rules on the emulators
scripts/seed-demo.test.js   seeds a demo couple on the emulators for UI work
```

### Data model (Firestore)

```
users/{uid}                 { nickname, theme, coupleId }
couples/{coupleId}          { members[2], slots{partnerA,partnerB}, profiles, proposals[], crimeLists, carts,
                              loggedCrimes[], gameSessions[], pickupLines[], dreams[], dreamHistory[],
                              notifications[], activities[], panchayat[], bonus, stats{xp, streak}, loveNotes,
                              aselLock, inviteCode, presence, tourSeen }
couples/{coupleId}/stories/{storyId}   { author, authorUid, mood, text, reactions, createdAt }
invites/{CODE}              { coupleId, createdBy }   ← deleted once the partner joins
rooms/{roomId}              v1 data, read-only, only for the one-time import
```

Partners are "slots" (`partnerA` = room creator, `partnerB` = joiner). Lists are capped (proposals 150 finished, crimes 200 finished, etc.) so the room doc stays well under 1 MB.

---

## 3. Run it locally

```bash
cd maan-moon-app
npm install
cp .env.example .env        # fill in the Firebase web config (Console → Project settings → Web app)
npm run dev                 # http://localhost:5173
```

**Without touching real data** (recommended while developing):

```bash
npm i -g firebase-tools
firebase emulators:start --only auth,firestore --project demo-maamoo --config firebase.emu.json
# new terminal:
printf "VITE_USE_EMULATORS=true\n" >> .env.local   # plus the fake values from .env.test
npx vitest run scripts/seed-demo.test.js --environment node   # demo-a@maamoo.dev / demo1234
npm run dev
```

Checks:

```bash
npm run lint
npm run build
npm run test:emulators      # 8 end-to-end tests: pairing, strangers blocked, games, cart, XP, stories, deletion
```

---

## 4. One-time Firebase console setup (project `maamoo-ad539`)

1. **Authentication → Sign-in method:** Email/Password ON. Templates → set the app name to "maamOo" for reset emails.
2. **Firestore → Rules:** deploy `firestore.rules` → `firebase deploy --only firestore:rules`.
   - ⚠️ Do this **before** releasing — the old rules expose everything.
   - After you and your partner have imported your v1 room, delete the `match /rooms/{roomId}` block and redeploy.
3. **AI Logic (for Naatamai + AI suggestions):** Console → AI Services → AI Logic → Get started → choose **Gemini Developer API** (free tier, no billing). Since July 2026 the console turns on **App Check** for AI Logic automatically:
   - Web: create a reCAPTCHA Enterprise key, put it in `VITE_RECAPTCHA_ENTERPRISE_KEY`.
   - Android app (WebView): reCAPTCHA doesn't work reliably inside the WebView. For testing, set `VITE_APPCHECK_DEBUG_TOKEN=true`, run the app once, copy the debug token from the console log and register it in Firebase → App Check → Manage debug tokens. For production Android, add the native plugin `@capacitor-firebase/app-check` with the **Play Integrity** provider (see TODO in STATUS.md). Until then AI buttons show a friendly "AI is locked" message — everything else works.
   - Remove the old `VITE_GEMINI_API_KEY` from `.env`, and **rotate/delete that key** in Google AI Studio — it was shipped inside the v1 bundle, so treat it as leaked.
4. **Hosting:** `npm run deploy:web` publishes the web app + `privacy.html` + `delete-account.html` to `https://maamoo-ad539.web.app`.

---

## 5. Build the Android app

Requirements: Node 22+, Android Studio Otter (2025.2.1) or newer, JDK 21.

```bash
npm run android:sync        # vite build + copy into android/
npm run android:open        # opens Android Studio
```

In Android Studio: **Build → Generate Signed App Bundle → Android App Bundle (.aab)** → create an upload keystore.
**Back up the keystore + passwords somewhere safe** (Google Drive, password manager). Lose it and you need Google's upload-key reset.

- Package name: `com.maamoo.app` (in `capacitor.config.json` + `android/app/build.gradle`). Change it **before** the first upload if you want something else — it can never change afterwards.
- Version: bump `versionCode` (+1 every upload) and `versionName` in `android/app/build.gradle`.
- Icons/splash: edit files in `assets/`, then `npx @capacitor/assets generate --android --iconBackgroundColor '#2b2340' --splashBackgroundColor '#efeaf7'`.
- Target SDK is 36 (Android 16) — meets Google Play's requirement for new apps since 31 Aug 2026.

---

## 6. Google Play checklist

1. Play Console account ($25 one-time). **Personal accounts created after 13 Nov 2023 must run a closed test with ≥12 testers opted in for 14 continuous days** before production. Recruit testers early (college friends, your partner, classmates). Internal testing doesn't count toward this.
2. Create app → name "maamOo", category **Lifestyle** (it is for existing couples, so not Dating).
3. Store listing: short description, full description, 512×512 icon (`public/icons/icon-512.png`), feature graphic 1024×500 (TODO), 2–8 phone screenshots.
4. **Privacy policy URL:** `https://maamoo-ad539.web.app/privacy.html` (fill in `[SUPPORT EMAIL]` first!).
5. **App access:** give reviewers a demo login pair (create two test accounts already paired), since the app needs a partner to be useful.
6. **Data safety form** (answers that match the code):
   - Collected: Email address (account management), User IDs, Other user-generated content (app functionality). Not shared. Encrypted in transit: Yes.
   - Users can request deletion: Yes — in-app (Settings → Delete my account) + web link `https://maamoo-ad539.web.app/delete-account.html`.
   - No location, contacts, photos, financial info, ads ID.
7. **Content rating questionnaire:** user-generated content between two users, no public sharing. Mark that users can interact. Expect Teen/Mature 17+; the signup asks for 18+.
8. **Target audience:** 18+ only (keeps it out of the Families policy).
9. Ads: No. In-app purchases: No.

---

## 7. Known limitations / honest notes

- **Game fairness:** moves for hidden-choice games (Stone Paper Scissors etc.) sit in the shared room document. A partner with developer tools could peek. Fine for a couple's fun app; a Cloud Function would be needed for true secrecy.
- **ASEL PIN** is a convenience lock for shared phones, not encryption — dreams are readable by both members anyway.
- **No push notifications** yet — notifications show inside the app (bell + badges). Adding FCM is the top v2.1 item.
- **Offline:** reading works from cache, but actions need internet (transactions can't run offline). Users get a toast.
- **Bundle size** ~900 KB JS (mostly Firebase). Fine for an installed app.
- `CONVERSATION_LOG.md` and `MaaN_MoON_Product_Spec.md` describe v1 history; `MaaN_MoON_Product_Spec.md` was updated for v2.
- The repo root is a Salesforce DX project; the app lives entirely in `maan-moon-app/`. Consider moving the app to its own repo later.

---

## 8. Design source

- Style: **Bento grid + glassy + gamified** (picked from 14 explored options).
- Mockups canvas: https://claude.ai/artifact/XsPJNxwhqU67bAjNMrEC46 (board "7 · Bento grid — glassy + gamified" is the reference; Logo board has the mascot).
- Tokens live at the top of `src/styles.css` (`--ink #2b2340`, `--rose #e8577e`, `--butter #fbe8b0`, `--lilac #dcd6f7`, `--mint #cdeedd`, `--gold #f2c14e`). Font: Manrope (bundled, works offline).
- Motion: everything respects `prefers-reduced-motion`.
