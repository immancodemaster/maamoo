// Phone notifications (Android app only). The server part is functions/: it watches the room's
// notifications list and sends new ones to the phones saved in users/{uid}.pushTokens.
import { Capacitor } from '@capacitor/core';
import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';

// VITE_PUSH must only be on in builds that have android/app/google-services.json: without it, registering crashes the app.
export const pushAvailable = () => import.meta.env.VITE_PUSH === 'true' && Capacitor.getPlatform() === 'android';

// Gives the module, not the plugin: a promise that resolves to a Capacitor plugin never finishes.
const load = () => import('@capacitor/push-notifications');
let current = null; // { uid, token } saved for this phone

export async function pushPermission() {
  if (!pushAvailable()) return 'unavailable';
  const { PushNotifications: Push } = await load();
  return (await Push.checkPermissions()).receive; // 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale'
}

async function register(Push) {
  await Push.createChannel({ id: 'maamoo', name: 'maamOo', description: 'Cases, games, snaps, notes', importance: 4 });
  await Push.register();
}

// Call only from a tap, so the phone's own popup makes sense.
export async function askPush() {
  const { PushNotifications: Push } = await load();
  const { receive } = await Push.requestPermissions();
  if (receive === 'granted') await register(Push);
  return receive;
}

// Saves this phone for the signed-in person and opens the right page when a notification is tapped.
export function startPush(uid, onOpen) {
  if (!pushAvailable()) return undefined;
  let off = false;
  const handles = [];
  (async () => {
    const { PushNotifications: Push } = await load();
    const listen = async (name, fn) => { const h = await Push.addListener(name, fn); if (off) h.remove(); else handles.push(h); };
    await listen('registration', ({ value }) => {
      current = { uid, token: value };
      updateDoc(doc(db, 'users', uid), { pushTokens: arrayUnion(value) }).catch((e) => console.warn('push token', e));
    });
    await listen('registrationError', (e) => console.warn('push', e));
    await listen('pushNotificationActionPerformed', ({ notification }) => onOpen(notification?.data?.type, notification?.data));
    if (!off && (await Push.checkPermissions()).receive === 'granted') await register(Push);
  })().catch((e) => console.warn('push', e));
  return () => { off = true; handles.forEach((h) => h.remove()); };
}

// Before logging out: the next person on this phone must not get the last one's notifications.
export async function stopPush() {
  if (!pushAvailable()) return;
  const mine = current;
  current = null;
  const wait = new Promise((r) => { setTimeout(r, 3000); }); // offline, the write never finishes
  try {
    if (mine) await Promise.race([updateDoc(doc(db, 'users', mine.uid), { pushTokens: arrayRemove(mine.token) }), wait]);
  } catch (e) { console.warn('push stop', e); }
  try { await (await load()).PushNotifications.unregister(); } catch (e) { console.warn('push stop', e); }
}
