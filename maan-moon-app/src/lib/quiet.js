// With the app lock on, notifications say only "Pudhu message": no names, no text.
// Reminders made on this phone check the lock itself; the push server reads users/{uid}.quietPush.
import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { hasLock } from './appLock.js';

export const QUIET = { title: 'maamOo', body: 'Pudhu message' };
export const quietIf = (n) => (hasLock() ? { ...n, ...QUIET } : n);
export const quietNotifications = (uid, on) => updateDoc(doc(db, 'users', uid), { quietPush: on });
