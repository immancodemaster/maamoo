import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, inMemoryPersistence, initializeAuth } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const firebaseReady = Object.values(firebaseConfig).every(Boolean);

export const app = firebaseReady ? initializeApp(firebaseConfig) : null;

// initializeAuth (not getAuth) so it works inside the Android WebView:
// getAuth pulls in the popup/redirect resolver which hangs in Capacitor.
const hasWindow = typeof window !== 'undefined';
export const auth = app
  ? initializeAuth(app, { persistence: hasWindow ? [indexedDBLocalPersistence, browserLocalPersistence] : inMemoryPersistence })
  : null;

// ignoreUndefinedProperties: optional fields can be left undefined without crashing a write.
export const db = app ? initializeFirestore(app, { ignoreUndefinedProperties: true }) : null;

// Local testing against `firebase emulators:start` (set VITE_USE_EMULATORS=true in .env.local)
if (app && import.meta.env.VITE_USE_EMULATORS === 'true') {
  const host = import.meta.env.VITE_EMULATOR_HOST || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}

// Firebase App Check. The AI does not use it: ai-worker/ checks the login itself.
// Optional: only switched on when a reCAPTCHA Enterprise site key is configured.
export async function setupAppCheck() {
  if (!app) return;
  const siteKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY;
  const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  if (!siteKey && !debugToken) return;
  if (debugToken) self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey || 'debug'),
    isTokenAutoRefreshEnabled: true
  });
}
