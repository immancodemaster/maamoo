# maamOo Web App Product Spec

## Core Concept

maamOo is a private relationship web app for two partners to manage playful crimes, negotiated punishments, bonus points, pick-up lines, daily stories, games, and future dreams together.

The tagline is:

```text
Being cringe personally
```

The app is not public social media. It is a private room for exactly two partners plus an optional Admin account.

## Login And Identity

The app uses Firebase Auth email/password login.

Signup collects:

- Nickname
- Gender
- Account type: Partner or Admin

Visible UI should address people by nickname only.

Internal partner slots are:

- `partnerA`
- `partnerB`

Old `maan` / `moon` data is migrated gently into `partnerA` / `partnerB`.

Admin remains separate and can manage both partner accounts.

## Gender-Based Welcome

After successful login, partner accounts see a full-screen 2-second preloader:

- Male: single blue/green full screen with `maanuu`
- Female: single pink/teal full screen with `moon eHhhh`

Gender controls theme and preloader only. Nickname controls how the user is addressed.

## UX Tone

The UI should feel fun, romantic, and personal.

Examples of short toast/instruction messages:

- Login successfully
- Proposal sent successfully
- Cart list added successfully
- You won
- Sorry, you lose
- Game invite sent
- Edited and accepted
- Accepted with tiny drama

## App Tour

New people should get an automatic first-login knowledge-transfer tour.

The tour explains:

- Home: crime rate, punishments, bonus, partner status
- Proposals: send proposal, accept, choose game, edit punishment
- Crime Cart: reuse accepted crimes and submit repeated crimes
- Games: invite partner and play online
- Pick-Up: post lines and earn bonus
- Stories and ASEL: diary and future dreams

A Tour button should allow replay anytime.

## Proposal Flow

When one partner proposes a crime/rule/punishment:

1. The other partner receives the proposal.
2. The receiver can:
   - Accept
   - Choose game

If accepted, the crime and punishment are added to the receiver's accepted crime list.

If game is chosen, the receiver selects a game from the game list and the proposer gets a notification.

## Game System

Games are realtime through the shared room document.

Games can be:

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

Proposal result logic:

- Proposer wins: proposal is added automatically
- Receiver wins: receiver can accept original, edit punishment and accept, or deny
- Draw: play again

Casual games only record winner/activity and do not affect proposals.

## Crime Cart

Crime Cart works like an add-to-cart system.

Accepted crimes become reusable templates.

Only the person who originally created/proposed a crime template can delete it.

## Punishments

Punishments are split into:

- Online punishments
- Offline / when-we-meet punishments

Completion flow:

1. Punished person clicks "I completed".
2. Assigner reviews.
3. Assigner can accept or move it to when-we-meet.

Completed or bonus-removed punishments lower crime rate.

## Bonus Points

Bonus points are earned when a pick-up line impresses the partner.

1 bonus point can remove 1 active punishment.

## Pick-Up Lines

Pick-up lines support:

- Question type with response button and punchline
- Quote type with direct rating

Positive rating gives the writer 1 bonus point.

## Stories And ASEL

Stories are permanent diary entries.

ASEL Corner is password-protected and stores shared dreams/future plans with edit history.

## Hosting And Verification

Frontend:

- React + Vite

Backend/realtime:

- Firebase Auth
- Firestore room document

Verify with:

```bash
npm.cmd run lint
npm.cmd run build
```

Run locally:

```bash
npm.cmd run dev
```
