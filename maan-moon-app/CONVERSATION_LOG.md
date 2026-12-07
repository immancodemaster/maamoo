> **Note (Dec 2026):** this log describes v1. v2 is a full rebuild — see `HANDOFF.md` and `STATUS.md`.

# maamOo Conversation Log

## Project

This conversation focused on building and evolving a private relationship web app now named **maamOo**.

Original app idea:

- Private room for two people
- Playful crimes and punishments
- Proposal acceptance/game challenge flow
- Crime cart
- Bonus points
- Pick-up lines
- Stories
- ASEL future dreams
- Firebase Auth and Firestore

Current app identity:

- App name: `maamOo`
- Tagline: `Being cringe personally`
- Partner accounts use nicknames and gender
- Internal partner slots: `partnerA` and `partnerB`
- Admin account remains separate

## Firebase Setup

Firebase config was copied from Firebase Console and converted into Vite `.env` format.

The app expects:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Required Firebase console setup:

- Enable Firebase Authentication
- Enable Email/Password sign-in
- Create Firestore Database
- Use test mode for development

Important note:

- After editing `.env`, restart the Vite dev server.

## Authentication And Identity Changes

Initial implementation used demo role/PIN login:

- MaaN
- MoON
- Admin

It was replaced with Firebase email/password authentication.

Signup now collects:

- Email
- Password
- Nickname
- Gender
- Account type: Partner or Admin

Visible UI should use nicknames instead of fixed role names.

Old `maan` / `moon` data is migrated gently to:

- `partnerA`
- `partnerB`

## Gender-Based UI

Gender controls visual theme and login preloader.

Male login:

- Full-screen preloader for 2 seconds
- Text: `maanuu`
- Blue/green style

Female login:

- Full-screen preloader for 2 seconds
- Text: `moon eHhhh`
- Pink/teal style

## Admin Behavior

Admin remains available.

Admin can:

- View partner account cards
- Enable/disable partner accounts
- Act as either partner in app-level acting mode

Admin acting mode is not true Firebase Auth impersonation. It is app-level behavior.

## Proposal And Crime Logic

Proposal flow:

1. One partner sends a proposal.
2. The other partner can accept or choose a game.
3. If accepted, the crime template is added.
4. If a game is played:
   - Proposer wins: proposal applies automatically.
   - Receiver wins: receiver can accept original, edit punishment and accept, or deny.

Edited punishment acceptance requires:

- Non-empty punishment text
- Different text from the original punishment

Accepted crime templates can only be deleted by the creator.

## Crime Cart

Crime Cart works like an add-to-cart flow.

User can:

- Quick-add accepted crime templates
- Add linked punishment in parallel
- Remove cart item before submission
- Submit all to partner

Toast message added:

```text
Cart list added successfully
```

## Games

Game selection changed from random game to user-chosen game.

Game modes:

- Proposal challenge games
- Casual anytime games

Game list:

- Stone Paper Scissors
- Lucky Dice
- High Card
- Secret Number
- Tic Tac Toe
- Coin Toss Duel
- Quick Tap
- Love Meter Guess
- Word Scramble Race
- Memory Pair Duel

Notifications use nickname-based messages.

Example:

```text
{nickname} invites you to play {gameName} for your proposal.
```

Game result toasts/messages include:

- `You won`
- `Sorry, you lose`

## App Tour

A knowledge-transfer app tour was added.

It appears automatically on first login and can be replayed with the Tour button.

Tour sections explain:

- Home
- Proposals
- Crime Cart
- Games
- Pick-Up
- Stories and ASEL

## UI/UX Refresh

The UI was made more fun, romantic, and personal.

Added:

- Warmer copy
- Nickname-based labels
- Toast messages
- Love/vector doodles
- Cartoon banners
- Mini couple scene
- More romantic empty states and panel styling

Instruction/toast examples:

- `Login successfully`
- `Proposal sent successfully`
- `Cart list added successfully`
- `Game invite sent`
- `Accepted with tiny drama`
- `Edited and accepted`
- `You won`
- `Sorry, you lose`

## App Icon

The provided image was added as the app icon.

File:

```text
public/app-icon.png
```

Updated:

- `index.html`
- `public/manifest.webmanifest`
- `public/icon.svg`

If the old icon still appears, clear browser cache or hard refresh.

## Product Spec

The original product spec was rewritten to match the current maamOo direction.

File:

```text
MaaN_MoON_Product_Spec.md
```

Main changes:

- maamOo naming
- Partner-slot model
- Nickname-first identity
- App tour
- 10-game system
- Firebase Auth + Firestore

## Verification Commands

The app was repeatedly verified with:

```bash
npm.cmd run lint
npm.cmd run build
```

Both passed after implementation changes.

## Local Development

Run locally:

```bash
npm.cmd run dev
```

The dev server used:

```text
http://localhost:5175/
```

Port may change if another dev server is already running.

## Free Hosting Notes

Suggested free hosting options:

- Firebase Hosting
- Vercel Hobby
- Netlify Free

Firebase Hosting is convenient because the app already uses Firebase Auth and Firestore.

Vercel is usually the easiest static frontend deployment flow.

## Important Files Changed

Core app:

```text
src/main.jsx
src/roomStore.js
src/styles.css
```

Assets and PWA:

```text
public/app-icon.png
public/icon.svg
public/manifest.webmanifest
index.html
```

Docs:

```text
MaaN_MoON_Product_Spec.md
CONVERSATION_LOG.md
```
