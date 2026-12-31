// Full app lock. Either the phone's own screen lock (phoneLock.js; nothing to store here), or a PIN for this phone only. The salted hash stays on the phone; the PIN itself is never kept or sent.
// It keeps someone who picks up the phone out. It is not encryption.
const KEY = 'maamoo.appLock';
export const RELOCK_MS = 60000; // coming back within a minute doesn't ask again
const WAITS = [0, 0, 0, 0, 30000, 60000, 300000]; // after the 5th wrong try the wait grows

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const write = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { throw new Error('The lock does not work in this browser.'); } };

async function hash(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, key, 256);
  return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const lockKind = () => { const lock = read(); return lock?.phone ? 'phone' : lock?.hash ? 'pin' : null; };
export const hasLock = () => Boolean(lockKind());
export const setPhoneLock = () => write({ phone: true });
export const validPin = (pin) => /^\d{4,6}$/.test(pin);
export async function setLock(pin) {
  if (!validPin(pin)) throw new Error('The PIN must be 4 to 6 numbers.');
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, '0')).join('');
  write({ salt, hash: await hash(pin, salt), wrong: 0, until: 0 });
}
export const clearLock = () => write(null);
export const waitLeft = (now = Date.now()) => Math.max(0, (read()?.until || 0) - now);
export async function tryPin(pin, now = Date.now()) {
  const lock = read();
  if (!lock) return true;
  if (lock.phone) return false; // no PIN here, only the phone can open it
  if (now < lock.until) return false;
  if (await hash(pin, lock.salt) === lock.hash) { write({ ...lock, wrong: 0, until: 0 }); return true; }
  const wrong = lock.wrong + 1;
  write({ ...lock, wrong, until: now + WAITS[Math.min(wrong, WAITS.length) - 1] });
  return false;
}
