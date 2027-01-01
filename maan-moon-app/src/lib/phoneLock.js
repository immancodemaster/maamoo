// The phone's own screen lock (fingerprint, face, pattern, PIN or password), Android app only.
// The phone asks and checks; the app only hears yes or no.
// Import the module, never return the plugin itself from a promise: a Capacitor plugin looks like a promise and never settles.
import { Capacitor } from '@capacitor/core';

const load = () => import('@aparajita/capacitor-biometric-auth');

// True when this phone has a screen lock we can ask for.
export async function phoneLockReady() {
  if (!Capacitor.isNativePlatform()) return false;
  try { return (await (await load()).BiometricAuth.checkBiometry()).deviceIsSecure; } catch { return false; }
}

// True when the person unlocked it; false when they cancelled or it did not work.
export async function askPhoneLock() {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await (await load()).BiometricAuth.authenticate({ androidTitle: 'Open maamOo', androidSubtitle: 'Use your phone lock', reason: 'Open maamOo', allowDeviceCredential: true, androidConfirmationRequired: false });
    return true;
  } catch { return false; }
}
