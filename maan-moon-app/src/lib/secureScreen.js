// Blocks screenshots and screen recording while Snaps are on screen (Android FLAG_SECURE).
// Native plugin: android/app/src/main/java/com/maamoo/app/SecureScreenPlugin.java.
// On the web and iOS there is no way to block screenshots, so this does nothing there.
import { Capacitor, registerPlugin } from '@capacitor/core';

const SecureScreen = registerPlugin('SecureScreen');
let holders = 0;

export async function secureOn() {
  holders += 1;
  if (holders === 1 && Capacitor.getPlatform() === 'android') await SecureScreen.enable().catch(() => {});
}

export async function secureOff() {
  holders = Math.max(0, holders - 1);
  if (holders === 0 && Capacitor.getPlatform() === 'android') await SecureScreen.disable().catch(() => {});
}

export const screenshotsBlocked = () => Capacitor.getPlatform() === 'android';
