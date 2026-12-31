// Age question. The birth date is checked on the phone and never saved or sent; the account only keeps "18+".
import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';

export const MIN_AGE = 18;
export const ADULT = '18+';

export function ageOn(y, m, d, now = new Date()) {
  const born = new Date(y, m - 1, d);
  if (born.getFullYear() !== y || born.getMonth() !== m - 1 || born > now || y < 1900) return null; // 31 February, or the future
  const before = now.getMonth() < m - 1 || (now.getMonth() === m - 1 && now.getDate() < d);
  return now.getFullYear() - y - (before ? 1 : 0);
}

// Kept on the phone too: a new account has no users/{uid} document until it picks a nickname.
const key = (uid) => `maamoo.age.${uid}`;
export const ageAnswer = (uid) => { try { return localStorage.getItem(key(uid)); } catch { return null; } };
export const keepAge = (uid, value) => { try { localStorage.setItem(key(uid), value); } catch { /* asked again next time */ } };
export const saveAge = (uid) => updateDoc(doc(db, 'users', uid), { age: ADULT });
