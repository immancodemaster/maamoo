# MaaN & MoON Webapp

Realtime relationship room inspired by the enhancement plan:

- Crime CRUD with creator permissions
- Accept, reject, and challenge approval flow
- Notification badges
- Activity feed
- Memories timeline
- XP, streaks, and relationship level
- Optional Firebase sync with local demo fallback
- PWA manifest and service worker for hosting/install support

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Firebase Setup

1. Create a Firebase project.
2. Enable Firestore Database.
3. Copy `.env.example` to `.env`.
4. Fill in the Firebase values.
5. Deploy or adjust `firestore.rules` for your auth model.
6. Restart `npm run dev`.

When Firebase variables are missing, the app uses browser local storage and cross-tab sync so it can still be tested immediately.

## Host

```bash
npm run build
```

Deploy the generated `dist` folder to Vercel, Netlify, or Firebase Hosting.

Included hosting config files:

- `vercel.json`
- `netlify.toml`
- `firebase.json`
