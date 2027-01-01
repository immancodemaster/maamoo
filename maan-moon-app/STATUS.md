# maamOo — Project Status

_Living tracker. Update the date, the board and the changelog every work session. Details and setup live in [HANDOFF.md](./HANDOFF.md)._

**Last updated:** 2026-12-31 · **Branch:** `rebuild` · **Version:** 2.0.0 (versionCode 1) · **Owner:** Imman

## Where we are

**Phase: v2 rebuild done → Firebase setup + Play Store closed testing next.**

| Area | State |
|---|---|
| Security rules | ✅ Written & tested on emulators — ⏳ **not deployed yet** |
| Pairing (invite codes) | ✅ Done, tested |
| Core features (proposals, games, cart, punishments, bonus, pick-up, stories, dreams, panchayat) | ✅ Ported to v2 |
| Relationship types (lover, best friend, annan/akka, thambi/thangachi, special, unknown, custom) | ✅ Done 2026-12-09, tested — ⏳ redeploy rules |
| Friends gang (friend code, requests, leaderboard, pokes) | ✅ Done 2026-12-09, tested — ⏳ redeploy rules |
| Bento + glassy + gamified UI | ✅ Done (XP, levels, streak, confetti, haptics) |
| Logo (deer + moon) | ✅ App icon, adaptive icon, splash, PWA icons |
| AI (Naatamai etc.) | ✅ Moved to Cloudflare Workers AI (Gemma 4, free) — ⏳ new APK, test with a real login |
| Android (Capacitor 8, SDK 36) | ✅ Project generated — ⏳ first signed build on Imman's PC |
| Privacy policy / delete-account pages | ✅ Written, support email filled, friends section added — ⏳ redeploy |
| Snaps v3: NPPT voice (song or plain), 18 surprise photo filters, partner-only delete + "Enkitta kenji", web blur | ✅ Done 2026-12-17, tested — ⏳ merge + redeploy rules |
| Movie Night: upload-only (planner uploads a video, both watch in sync, download anytime; video stays until you delete the night) | ✅ Live on rebuild 2026-12-27; upload-only with Download / Live stream / Watch together on `feat/movie-upload-only` (2026-12-27; Watch together starts at its time even if one is late) — ⏳ needs Blaze + Cloud Storage on before merging; the deploy now also ships storage rules |
| Date Quest + Passport | 🧪 On `feat/date-quest`, tested on emulators with two accounts, not live |
| Question packs, Pudhu Date deck, "Idhu venaam" list | ✅ On `rebuild` since 2026-12-31, together with the UI fixes (`feat/ui-polish`) |
| Play Console | ⏳ Not started |
| Chat (partner + friends), profile photo + bio, 24h stories, instant photos | 🧪 On `feat/chat`, tested on emulators with three accounts, not live. Needs rules deploy + `pushOnChat` function |
| Push notifications | 🧪 Code merged (Android app only); needs the Cloud Function deployed from Imman's PC |
| Safety: block, report, both-say-yes bond card, 7-day hold after Unpair, last seen off, app lock | ✅ On `feat/safety`, tested on emulators |
| Namma neram, Namma veedu, Maasa recap, Pallanguzhi, Gang room, try before login | ✅ On `feat/safety`, tested on emulators |
| Game Zone: cartoon Games tab, 105 games, on one phone, live on two phones, for cases, with anyone, old games in cartoon scenes | 🧪 On `feat/games-for-all`, tested with two accounts in a browser, not live, untested on real phones. No rules change. Live games need `play-worker` deployed |
| Google login | ✅ On in Firebase 2026-12-31 (web popup, Android account picker); a Play Store build needs the Play signing key's SHA-1 added too |

## Feature check (2026-12-09)

Lint clean, build OK, **16/16 emulator tests pass**, every screen opened in a headless browser with a seeded demo couple and no console errors.

| Feature | Result |
|---|---|
| Sign up / login / profile | ✅ Works (emulator) |
| Pairing with invite code, strangers blocked | ✅ Works, tested |
| Proposals → accept / edit / fight with a game / deny | ✅ Works, tested |
| Crime cart → claim done → review → XP | ✅ Works, tested |
| Bonus (earn, gift, use to skip) | ✅ Logic in place; earn tested |
| 11 games | ✅ All finish correctly (unit tested); Quick Tap fix below |
| Pick-up lines + rating | ✅ Works, tested |
| Stories + reactions | ✅ Works, tested |
| Dreams / ASEL PIN, love notes, panchayat | ✅ Screens load; not covered by automated tests |
| XP / levels / streak | ✅ Works; streak display fixed below |
| Unpair, delete account | ✅ Works, tested |
| AI (Naatamai, AI lines, AI punishments) | ⚠️ Worker and login check tested with a fake model; real Tanglish replies untested until the Worker is deployed |
| v1 import | ⚠️ Untested: needs the real `maamoo_001` data |
| Android build | ⚠️ Untested here: needs Android Studio on Imman's PC |

Fixed today:
- Quick Tap could be used to fight a proposal: the person who started it taps first and always wins, so any rule could be dodged. It is now hidden and refused for proposal fights (still fine for casual games).
- Streak on Home kept showing the old number after a missed day. It now shows 0 once the streak is broken.
- Delete account was only in Settings inside a paired room. Someone who signed up but never paired had no way to delete their account (Play policy). Added "Delete my account" on the pair and waiting screens.

## Next steps (in order)

0. [ ] **Pull `rebuild` and run `npm run deploy:web` again** — the new friends collections need the new rules, otherwise Friends screen fails in production.

1. [ ] Rotate/delete the old Gemini API key in Google AI Studio (it was public inside v1).
2. [ ] Fill `[SUPPORT EMAIL]` in `public/privacy.html` and `public/delete-account.html`.
3. [ ] `.env` from `.env.example` → `npm run deploy:web` (deploys rules + hosting).
4. [ ] Both partners: sign up in v2, pair, Settings → Import from old maamOo (`maamoo_001`). Then remove the `rooms` block from `firestore.rules` and redeploy.
5. [x] Deploy `ai-worker/` to a free Cloudflare account (HANDOFF.md section 4, step 3).
6. [ ] Android Studio: first signed `.aab` (back up the keystore!). Decide final package name before upload.
7. [ ] Play Console: create app, store listing, data safety, content rating, closed test track.
8. [ ] Recruit **12+ testers** and keep them opted in for **14 days** (college gang).
9. [ ] Screenshots + 1024×500 feature graphic for the listing.
10. [ ] Apply for production access.

## Backlog (v2.1+)

- Push notifications (FCM via `@capacitor-firebase/messaging`) for proposals, game turns, love notes.
- Native App Check with Play Integrity (`@capacitor-firebase/app-check`) so AI works in production Android.
- Cloud Function referee for hidden-move games (no peeking).
- Badges/achievements screen (first win, 7-day streak, 10 loved lines…).
- Weekly "couple report" card to share on Instagram (marketing for college crowd).
- Friend-gang group rooms (3+ people in one room) — friends list + leaderboard shipped; shared group room still parked.
- Pick-up lines feel odd for sibling rooms: maybe swap to "cringe lines" when the relationship isn't Lover.
- Push notification for friend requests and pokes.
- Tamil UI language toggle.
- Dark mode.

## Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-08 | Public app for any couple, 2-person rooms with invite codes | Play Store target: college students |
| 2026-12-08 | Remove couple photo logo → deer + moon mascot | Privacy; name = Maan (deer) + Moon |
| 2026-12-08 | Bento + glassy + gamified style (Imman: "UI apro fix panikalam, recommendation-la poidalam") | Picked from 14 mockups |
| 2026-12-08 | Capacitor 8 wrapper (not TWA/PWA) | Real app store package, native back button, haptics, share |
| 2026-12-08 | Firebase AI Logic instead of client API key | Key was leaking in the bundle |
| 2026-12-08 | Remove Admin role + gender-based rules | Not appropriate for a public couples app |
| 2026-12-08 | Love notes replace one-way "Why maamOo" quote | Both partners can write one |
| 2026-12-31 | Cloudflare Workers AI instead of Gemini | Imman's choice: free, never bills past the limit, chats not used for training |
| 2026-12-09 | Room can be any relationship, each person picks their own label before create/join; the two labels can differ | Imman: "yen adhu lover ah than irukanuma" |
| 2026-12-09 | Friends are a separate layer: friend code → request → accept. Friends see only a public card (nickname, bond, level, streak), never the room | Keeps rooms private, adds the college-gang angle |

## Risks / watch list

- 🔴 Old rules still live in production until step 3 — anyone can read `rooms/*`.
- 🟠 14-day closed test can't start until 12 testers are ready — start recruiting now.
- 🟡 Cloudflare can retire models or change the free 10,000 neurons a day. Change `MODEL` in `ai-worker/wrangler.jsonc`; no app update needed.
- 🟡 Keystore loss = painful. Back it up the day you create it.

## Games for cases and for anyone (versionCode 18, branch `feat/games-for-all`, on top of `fix/game-zone-audit`)
- Removed, as Imman asked: Lucky Dice, High Card, Coin Toss Duel, Secret Number, Love Meter Guess, Word Scramble Race, Ludo Race, Quick Tap, Nuts and Bolts, Ball Run, Animal Stack, Yazy Classic, Crabby Volley. 105 games stay. A saved case with a removed game asks for another one.
- Every game can settle a case: online on two phones, or both on one phone (`CaseGameSheet` in `screens/Games.jsx`). On one phone, a loss of the phone's owner counts at once; a win needs a yes from the other person (`claim` on the proposal, `playedCaseHere` / `answerClaim`). Without internet the result waits on the phone (`lib/caseResults.js`).
- "Play with: Someone else": on one phone with any name, or on two phones with a room code (`arcade/OpenRoom.jsx`, `lib/playRoom.js`, `c=open` in `play-worker`). The room's maker needs a login, the other one only the code. No random strangers, no XP.
- The Game Zone also opens without login, without a partner and without internet (`solo` in `App.jsx`).
- **Needs the Worker in `play-worker/` deployed again** (older apps keep working) and a new APK. No rules change. `#play=CODE` links work only once this is live on the web.
- Not tested: real phones, and a real login at the deployed Worker.

## Game Zone fixes and sound (versionCode 17, branch `fix/game-zone-audit`)
- Fixed from the audit: fair first-tap games up to 250 ms each way (`MAX_LEAD` in `netplay.js`, with a test); the list keeps its place after a game and the splash shows only once; Home shows a live invite with a Join button; "left the game" text; a mark on each colour in Water Game and Nuts and Bolts; text that lay on top of other text in Hammer Hit, Happy Birds, Brick Blast and Wheelie.
- Sound: `sound.js` makes the sounds in code (no files), `listen.js` works out from a game's state when to play one, so games have no sound code. The mute button is in the Game Zone header and in every game, and the choice stays on the phone.
- The Last Sashimi is removed (Imman's ask). Saved games of a removed type are not shown.
- Not checked: how it sounds on a real phone; two real phones.

## Changelog

### 2027-01-01 — All the games, and live play on two phones (same branch)
- 109 games in `src/arcade/` (`list.js` is the list; the new ones are in `more/`, built with the helpers in `kit.js`). The names come from public lists of the Play Store app; the rules, code and art are our own. Search and kinds: `Finder.jsx`.
- Every game also plays live on two phones: `play-worker/` (Cloudflare Durable Object) only passes messages between the two members of a room and stores nothing. `netplay.js`: one phone runs the game, the other guesses ahead and is corrected. `LiveStage.jsx` is the screen.
- Live games need both people there at the same time. Pool, Mini Golf, Penalty Kicks, Chess, Tic Tac Toe, Stone Paper Scissors and the old short games can also be played at different times.
- An invite to a live game ends after 3 hours. privacy.html names Cloudflare for live games.
- Deploy order: `play-worker` first, then the web. Not tried yet: real phones, a real mobile network, the Worker on Cloudflare.

### 2027-01-01 — Game Zone (branch `feat/two-player-games`, from `rebuild` a898222)
- The Games tab is now a full-screen cartoon world (`src/arcade/GameZone.jsx`, `zone.css`), without the bottom menu. Exit or the phone's back button leaves it.
- "One phone": Ping Pong, Air Hockey, Pool, Penalty Kicks, Sumo, Spinner War, Snakes, Car Race, Sword Fight, Mini Golf, Chess, Tic Tac Toe. All code and art are our own. Each game is one file in `src/arcade/games/` (pure logic + canvas drawing on a 360 x 640 field).
- Wins on one phone are counted only on that phone. They give no XP or escape passes, because nobody can check who really played.
- "Two phones": the old games, plus Chess (`src/lib/chess.js`). Chess can't be used to fight a case.
- New font in the Game Zone: Lilita One (`@fontsource/lilita-one`, OFL).

### 2026-12-31 — simple English text (branch `feat/simple-english`)
- App text rule: simple English everywhere. Kept on purpose: Naatamai, Thandanai, Pallanguzhi, NPPT, a few stickers and game words, and the Tanglish/Tamil pick-up styles people choose.
- Settings > Language (was Chat style): questions and date cards stay English unless a language is picked; the AI rewrites them.
- `functions/push.js` and `functions/chatPush.js` changed ("New message"): needs a functions deploy.
- versionCode 13. Small icon buttons are at least 44 px wide.

### 2026-12-31 — Chat, profile, 24h stories, instant photos (branch `feat/chat`, on top of `feat/safety` and `feat/push-v10`)
- New **Chat** tab (the shared diary, once the Stories tab, is now More → Diary). Code: `src/lib/chat.js`, `moments.js`, `profile.js`, `useSocial.js`; screens `Chat`, `ChatRoom`, `Moments`, `Profile`; styles in `src/chat.css`.
- Chat: ticks, typing, reply, reactions, edit (15 min), delete, star, pin, forward, search, mute, clear, colours, disappearing messages, stickers, voice (1 min), photos, 1-time photos. Own ideas: time-lock message, "Konjam neram kudu" 15-min pause, "Case podu" from a message.
- Data: `chats/c_<coupleId>` and `chats/f_<friendshipId>` with `messages` and `media`; stories under `publicProfiles/{uid}/stories`. Photos and voice are data URLs under 900 KB, no Cloud Storage.
- Notification: `functions/chatPush.js` (`pushOnChat`), not deployed. Words are hidden unless `users/{uid}.pushPreview` is true.
- Left out: calls, group chat, GIFs, documents, story highlights. Not end-to-end encrypted.
- Not tested on a real phone: camera, mic, notification tap, screenshot block on 1-time photos.

### 2026-12-31 — All remaining research features (branch `feat/safety`)
- **Safety**: `blocks`, `reports`, `publicBonds` collections; friends see the bond only while both said yes; a closed room is read-only for 7 days (`couples/{id}.closed`, `users/{uid}.heldRooms`). There is no server job: the room is deleted when either person next opens the app after 7 days. Reports are read in the Firebase console (`reports`).
- **Room doc fields added**: talks, movieTalks, news, rituals, songs, home, tally, shareBond, hideSeen, closed. No answers go into notifications.
- **Streak leave**: 2 missed days a month never break a streak (`leaveState` in `couple.js`); the weekly freeze is used first.
- **Gang room**: `gangs/{id}` (3 to 8 friends) and `gangs/{id}/steps/{week_uid}`. Rules: friends only, everyone joins by themselves, step videos open only after your own.
- **App lock**: PIN stays on the phone (PBKDF2). `users/{uid}.quietPush` makes the push function send only "Pudhu message".
- **Before Play Store**: 18+ or teenagers is still open.

### 2026-12-31 — Free AI on Cloudflare (branch `feat/cloudflare-ai`, merged into `rebuild`)
- Gemini stopped on prepaid credit. `src/lib/ai.js` now calls our Worker (`ai-worker/`), which checks the Firebase login, allows 8 requests a minute per person and asks Gemma 4 26B on Workers AI. Prompts are unchanged.
- App Check is no longer needed for AI, so the same path works in the Android app.
- Worker deployed 2026-12-31 (`maamoo-ai.maamoo.workers.dev`), about 7 neurons per Naatamai verdict and 2 per line, so 1,000+ replies a day are free. Privacy page updated.

### 2026-12-31 — Date Quest + Passport (branch `feat/date-quest`, on top of `feat/simple-ui`)

- Both pick the same date card, plan a day and time (the other says OK or changes it), then both tap ready within 30 minutes. Step 1: act out a word, the other phone has four options, then swap. Step 2: the date itself with a timer and one secret task each; optional photo or 3 sec voice. Step 3: guess the secret task, one line, place. Then a Passport stamp and 15 XP each, once.
- `couple.quest` (one open quest, survives Sunday) and `couple.passport` (last 200 stamps), logic in `src/lib/quest.js`, screens in `src/screens/DateQuest.jsx`. Stop any time, no penalty. "Quest illaama mudichitom" keeps the old short way.
- Photo and voice: `couples/{id}/stamps/{questId_slot}` (`src/lib/stamps.js`), new Firestore rules block, deleted with the room, privacy page updated. Photo button is hidden if either "Idhu venaam" list has photo.
- Words, secret tasks and date cards now skip what is on either list. No location, nothing sent to AI.
- Phone reminder 1 hour before and at the time (Android, needs a new APK, versionCode 7+). Untested: real phones.

### 2026-12-31 — Question packs, Pudhu Date deck, "Idhu venaam" (branch `feat/date-deck`, merged into `rebuild` with `feat/ui-polish`)
Imman picked these three from the research list. No Firestore rule changes: everything is on the room doc (`qPack`, `deck`, `limits`, `weekly.<week>.cards/picks`).
- **Question packs** (`src/lib/questionPacks.js`): Yaarukum, Friends, Lovers, Long distance, Newly married. Guessed from the two relation labels (Lovers / Friends only if both sides match), changeable on the daily card for both. The first answer of the day fixes that day's pack.
- **Pudhu Date deck** (`src/lib/dateDeck.js`): replaces the 8 fixed weekly challenges. Three cards a week, filter by near / far and ₹0 / ₹200, both must pick the same card, both mark it done for 15 XP each. No repeat for at least 5 weeks.
- **Idhu venaam** (`src/lib/limits.js`, Settings): 9 topics + 5 own words. A case, cart item or repeat case that mentions one is refused in the app (word match only, not in the rules). "Idhu venaam" on a new case, a given thandanai or an accepted rule closes it with no penalty.
- An old app version shows the old question and weekly challenge next to a new one, so both phones should update together.

### 2026-12-27 — Own video upload for Movie Night (branch `feat/movie-upload`, on top of `feat/movie-night`, not merged)
- New mode "Namma video": the person who plans the night uploads a personal video (up to 2 GB), both stream it with the same sync, with a download link. They must tick that it's their own video or that they may share it, and that it isn't a cinema film.
- Storage: Firebase Cloud Storage, Imman's choice on 2026-12-27 over Cloudflare R2. Needs the Blaze plan. Free: 5 GB stored and 100 GB downloaded a month, only for buckets in us-central1, us-west1 or us-east1. No hard spending cap, so set a budget alert.
- Off until `VITE_MOVIE_UPLOAD=true`. Turn on in this order: Blaze, Storage > Get started (US region), `npm run deploy:storage` (say yes when it asks to let Storage rules read Firestore), `.env`, `npm run deploy:web`. Add the same line to the `MAAMOO_ENV` GitHub secret, or the next automatic deploy hides it again.
- `storage.rules`: only the two in the room can open a video, only the planner can upload. The link itself works for anyone who has it until the video is deleted.
- Deleted a day after the night ends, at once if cancelled, or after 14 days. There is no server job: it happens when either of them next opens the app. Add a 15 day delete rule on the bucket as a backstop (Google Cloud console > Storage > Lifecycle).
- An upload survives bad net but not closing the app: then it starts again from 0.
- Not tested: the real bucket, a 1.6 GB file, uploading from an Android phone.

### 2026-12-27 — Movie Night (branch `feat/movie-night`, not merged)
- Ask "Sendhu paklama?" with a fixed time or "Ippove"; the other person says yes, no, or suggests another time.
- Three modes: a YouTube link, a video file each person already has (only the position is synced), or OTT (a shared timer that tells you when to play / pause). maamOo never uploads, hosts or shares a film; the rules accept a YouTube video id and nothing else. No Telegram or download links, by decision.
- Pause, play, ±10 s, seek and speed apply to both. Reactions, comments, tappable timestamps ("12:45"). 15 XP each when a film ends after 10+ minutes.
- Sync: `src/lib/movieSync.js` (no Firebase, unit tested). The movie doc stores "at server time X the film was at Y seconds", so nothing is written while it plays except a 30 s "I'm here" per person (about 480 writes for a 2 hour film; the free plan allows 20,000 a day).
- Data: `couples/{id}/movies/{movieId}` + `notes` + `viewers`. **Deploy the new rules first**: without them Movie Night doesn't load and Unpair / Delete account fail, because they also clean up movies.
- Reminders 10 min before and at the start: Android only, set on the phone itself (`@capacitor/local-notifications`), so a phone gets them only if maamOo was opened after the plan was confirmed. The invite itself needs push (still v2.1). They can be a few minutes late: we don't ask for exact alarms.
- Check on real phones: YouTube inside the Android app (YouTube needs a referrer; the app sends `https://localhost`, error 153 means it was refused), MKV / HEVC files (often not supported by the WebView; MP4 H.264 is safe), full screen.
- YouTube rule to keep: nothing may be drawn on top of its player, so reactions stay in the bar below it.
- Tests need Java 25 with the newest firebase-tools; with Java 21 use `firebase-tools@14`.

### 2026-12-17 — Photo mirror fix + 3 sec paatu voice
- Photo now uses an in-app camera (front camera by default, Gallery button too). The saved photo is the true view, and a Flip button in review lets you mirror it before Send. The old native camera picker sometimes saved selfies mirrored.
- New "3 sec paatu" snap: records 3 sec of voice and turns it into a short sung clip on the phone (src/lib/singVoice.js: syllables, held vowels, pitch moved onto a tune with TD-PSOLA, drone + pad + reverb, WAV). 5 tunes ("Vera tune"). No server, no paid API. Snap kind 'voice' (rules updated); counts for the moon streak; replies stay video only.
- A real AI singing voice (sounds like a singer, not a filter) would need a paid voice API; not added.
- Play data safety / privacy page: mention voice audio too.

### 2026-12-17 — Snaps + 5 features (branch `feat/snaps-5-features`, not merged)
- New **Snaps** page (More → Snaps, and two cards on Home): daily photo or 2-second video, gone after 24 hrs. Screenshots/screen recording blocked on Android while Snaps or Keep jar is open (FLAG_SECURE via a small local plugin `SecureScreenPlugin.java`). Web/iOS can't block screenshots.
- **Daily dare**: each room gets one prompt at a surprise time between 10:00 and 21:00, worked out on the phone from room id + date (no server), 5-minute window, after that the snap gets a "late" tag.
- **Moon streak**: a day counts when both post a snap; moon fills over 30 days (full moon), a missed day = amavasai (0). Stored on the room doc as `moon`.
- **Keep jar**: both ❤️ a snap → it stops expiring and shows in Keep jar, grouped by month.
- **Night drop**: tick "Night drop" before posting → partner can open it only from the next 10 PM (rules refuse the media before then). It lives 24 hrs from 10 PM.
- **2 sec reply**: reply to a partner's snap with a 2-second front-camera video only (rules force video).
- Free plan, no Cloud Storage / Functions: media is a compressed data URL (<900 KB) in `couples/{id}/snapMedia/{snapId}`, metadata in `couples/{id}/snaps/{snapId}`. Expired snaps are deleted when either partner opens Snaps. Optional: Firestore TTL policy on field `expireAt` for both collection groups (console) to delete even if nobody opens the app.
- Android: CAMERA + RECORD_AUDIO permissions added. Play Console data safety must now say **photos and videos** are collected (shared only with the partner, deleted after 24h unless kept); privacy policy needs the same line.
- Not done yet: dare-time notification (needs `@capacitor/local-notifications` or push).

### 2026-12-09 — AI fix (model retired)
- All AI features (Naatamai, AI suggest, pickup lines) failed with "Naatamai ku puriyala". Real cause: Google returns 404 "gemini-2.5-flash is no longer available to new users".
- Default model is now `gemini-3.5-flash-lite`; `ai.js` tries the `.env` model, then `gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3-flash-preview`, and logs the real error to the console.
- Set `VITE_GEMINI_MODEL=gemini-3.5-flash-lite` in `.env` (or delete the line), then `npm run deploy:web`.

### 2026-12-09 — relationship types + friends gang
- Pair screen: step 1 "Avanga unga-ku yaaru?" (Lover, Best friend, Annan/Akka, Thambi/Thangachi, Special person, Unknown, Custom word) is required before Create or Join. Stored as `profiles.<slot>.relation`; change it any time in Settings.
- Home shows the bond ("Couple", "Best friends", "Siblings", "Something special") and both sides' labels. "Couple" wording made neutral (Legendary Duo, room PIN, AI prompts).
- Friends gang screen (More → Friends gang): permanent friend code, share/copy, add by code, accept/decline/cancel, gang leaderboard by XP with bond + streak, 6 emoji pokes, unfriend. More tab badge for requests and new pokes.
- New collections + rules: `friendCodes`, `friendships`, `publicProfiles`. Delete account also wipes these.
- 18/18 emulator tests (2 new: relationship per side, full friends flow incl. strangers blocked). UI smoke in headless Chrome, no console errors.
- Privacy policy: friends section, support email filled.

### 2026-12-09 — feature check
- Fixed Quick Tap proposal exploit, stale streak display, delete account before pairing.
- Added `tests/logic.test.js` (streak + game logic) and 2 flow tests (16 total).

### 2026-12-08 — v2.0.0 rebuild (branch `rebuild`)
- Full rewrite into `src/lib` + `src/screens` + `src/ui`; deleted the 1,828-line `main.jsx`, `roomStore.js`, `gemini.js`.
- New data model: `users`, `couples`, `couples/*/stories`, `invites`; transactional writes.
- New Firestore rules + 8 passing emulator tests (`npm run test:emulators`).
- Firebase AI Logic for Naatamai judge, AI pick-up lines, AI punishment ideas.
- Deer + moon mascot, app icons, adaptive icon, splash (light + dark).
- Bento glassy gamified UI: XP/levels (9 titles), streak, level-up modal, confetti, haptics, animated tiles.
- New: love notes, couple PIN for ASEL, couple leaderboard, rematch, game scoreboard, v1 import.
- Capacitor 8 Android project (`com.maamoo.app`, target SDK 36), back-button handling.
- Privacy policy + account-deletion page; in-app delete account + unpair.
- Removed Netlify/Vercel configs (Firebase Hosting only).
