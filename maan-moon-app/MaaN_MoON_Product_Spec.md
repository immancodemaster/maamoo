# maamOo Product Spec (v2)

## Core concept
A private room for **two partners** (any couple) to make playful rules, log cute "crimes", negotiate punishments, play quick games, swap pick-up lines, keep a diary and plan future dreams. Tagline: **"Being cringe, personally."** Audience: college students and young couples (18+).

## Accounts & pairing
- Email/password (Firebase Auth), forgot-password, 18+ consent.
- Profile: nickname + colour theme (Rose, Lilac, Mint, Sunset).
- Partner A creates a room → gets a 6-letter invite code → Partner B joins with it. Rooms hold exactly two people.
- Settings: edit profile, love note, import v1 room, logout, unpair & delete room, delete account (Play requirement).

## Features
- **Home (bento):** active crimes, to-review count, bonus, newest proposal with Accept / Fight, quick actions, love note, recent activity, XP card, streak, notifications bell.
- **Proposals:** crime + rule + punishment (online / when-we-meet, severity). Receiver accepts (+20 XP) or fights with a game. Proposer wins → auto-accepted. Receiver wins → accept original, edit punishment & accept, or deny. Rule book lists accepted rules; only the creator deletes a rule. AI punishment ideas.
- **Games (11):** Stone Paper Scissors, Lucky Dice, High Card, Secret Number, Tic Tac Toe, Coin Toss, Quick Tap, Love Meter Guess, Word Scramble, Memory Pair, Ludo Race. Winner +1 bonus, +15 XP. Scoreboard, live games, history, rematch.
- **Crimes & punishments:** crime cart from the partner's accepted rules + starters + custom; log to partner; "I did it" → partner approves (+30 XP) or moves to when-we-meet; 1 bonus skips 1 punishment; gift bonus.
- **Pick-up lines:** question with reveal, or one-liner; partner rates 💘/🙄; loved = +1 bonus, +10 XP. AI lines (filmy, Tanglish, Tamil…).
- **Stories:** permanent shared diary with moods and reactions.
- **ASEL corner:** dreams with edit history, optional couple PIN.
- **Naatamai:** panchayat chat + AI judge (Gemini via Firebase AI Logic), replies in Tamil/Tanglish/English to match.
- **Gamification:** XP per action, levels every 200 XP with 9 titles, daily couple streak, level-up popup, confetti, haptics, couple leaderboard.
- **Tour:** 8-step intro on first open, replay from More.

## Non-goals (for now)
Group/friend-gang rooms, public feeds, ads, payments.
