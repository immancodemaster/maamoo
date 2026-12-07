# maamOo 🦌🌙

**Being cringe, personally.** A private, playful room for couples — make rules, catch each other's cute "crimes", fight punishments with mini games, earn bonus with pick-up lines, keep a shared diary and let the AI "Naatamai" settle fights.

React + Vite + Firebase, packaged for Android with Capacitor.

```bash
npm install
cp .env.example .env     # add your Firebase web config
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run lint` / `npm run build` | Checks + production build |
| `npm run test:emulators` | End-to-end tests against Firebase emulators |
| `npm run android:sync` | Build web + copy into the Android project |
| `npm run android:open` | Open in Android Studio |
| `npm run deploy:web` | Deploy hosting + Firestore rules |

- **Handoff / setup / Play Store guide:** [HANDOFF.md](./HANDOFF.md)
- **Progress tracker:** [STATUS.md](./STATUS.md)
