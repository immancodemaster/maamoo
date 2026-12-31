// Google login. Web: a popup. Android: the phone's own account picker (@capgo/capacitor-social-login).
//
// GOOGLE_CLIENT_ID is public, not a secret: Firebase console → Authentication → Sign-in method → Google →
// Web SDK configuration → "Web client ID". Empty = the Google button is hidden.
// Android also needs the SHA-1 of the key that signs the APK (Firebase console → Project settings → Android app).
import { Capacitor } from '@capacitor/core';
import { browserPopupRedirectResolver, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, signInWithCredential, signInWithPopup } from 'firebase/auth';
import { auth } from './firebase.js';

const GOOGLE_CLIENT_ID = '20378762778-u8sknqksg7qc8s688n5gnbngclnasosk.apps.googleusercontent.com';
export const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID;
export const googleReady = Boolean(googleClientId);

export const usesGoogle = (user) => Boolean(user?.providerData?.some((p) => p.providerId === 'google.com'));
export const usesPassword = (user) => Boolean(user?.providerData?.some((p) => p.providerId === 'password'));

// Closing the Google window is not an error.
export const googleCancelled = (error) => /popup-closed|cancelled-popup|user-cancelled|cancell?ed/i.test(`${error?.code || ''} ${error?.message || ''}`);

let nativeReady = null;
async function nativeCredential() {
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  nativeReady ||= SocialLogin.initialize({ google: { webClientId: googleClientId } });
  try { await nativeReady; } catch (e) { nativeReady = null; throw e; } // try again on the next tap
  const { result } = await SocialLogin.login({ provider: 'google', options: {} });
  if (!result?.idToken) throw new Error('Google login did not work. Use your email.');
  return GoogleAuthProvider.credential(result.idToken);
}

const provider = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };

export async function googleSignIn() {
  if (Capacitor.isNativePlatform()) return signInWithCredential(auth, await nativeCredential());
  return signInWithPopup(auth, provider(), browserPopupRedirectResolver);
}

// Asked again before deleting an account.
export async function googleConfirm(user) {
  if (Capacitor.isNativePlatform()) return reauthenticateWithCredential(user, await nativeCredential());
  return reauthenticateWithPopup(user, provider(), browserPopupRedirectResolver);
}
