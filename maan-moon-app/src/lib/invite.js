// Invite links: the code sits after #, so it opens the web app with the code filled in
// and never reaches a server log.
const KEY = 'maamoo.invite';
const SITE = `https://${import.meta.env.VITE_FIREBASE_PROJECT_ID || 'maamoo-ad539'}.web.app`;

export const inviteLink = (code) => `${SITE}/#join=${code}`;
export const inviteText = (code, emoji = '💘') => `I opened a private room for us on maamOo ${emoji}\n\n1. Open this link: ${inviteLink(code)}\n2. Create an account and tap Join\n\nRoom code: ${code}`;

export function codeFromHash(hash) {
  const m = /^#join=([A-Za-z0-9]{6})$/.exec(String(hash || ''));
  return m ? m[1].toUpperCase() : '';
}

// Called once at start: remembers the code through sign-up, then cleans the address bar.
export function catchInvite() {
  const code = codeFromHash(window.location.hash);
  if (!code) return;
  try { localStorage.setItem(KEY, code); } catch { /* storage off */ }
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}
export const savedInvite = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const clearInvite = () => { try { localStorage.removeItem(KEY); } catch { /* storage off */ } };

// Names this phone to a room, so a guest whose internet dropped gets their own seat back. Says nothing about the person.
export function phoneKey() {
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(36)).join('');
  try { const kept = localStorage.getItem('maamoo.phone') || fresh; localStorage.setItem('maamoo.phone', kept); return kept; } catch { return fresh; }
}

// ---------- a room in the Game Zone, for anyone ----------
const PLAY_KEY = 'maamoo.play';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1: easy to read out
export const newPlayCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => LETTERS[n % LETTERS.length]).join('');
export const cleanPlayCode = (raw) => String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const isPlayCode = (code) => code.length === 6 && [...code].every((c) => LETTERS.includes(c));
export const playLink = (code) => `${SITE}/#play=${code}`;
export const playText = (code) => `Play games with me on maamOo 🎮\n${playLink(code)}\n\nOr open maamOo, tap Game Zone, Two phones, Someone else, and type this code: ${code}`;
export const playCodeIn = (text) => { const m = /#play=([A-Za-z0-9]{6})\b/.exec(String(text || '')); return m && isPlayCode(m[1].toUpperCase()) ? m[1].toUpperCase() : ''; };
export function catchPlay() {
  const code = playCodeIn(window.location.hash);
  if (!code) return;
  try { sessionStorage.setItem(PLAY_KEY, code); } catch { /* storage off */ }
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}
export const savedPlay = () => { try { return sessionStorage.getItem(PLAY_KEY) || ''; } catch { return ''; } };
export const clearPlay = () => { try { sessionStorage.removeItem(PLAY_KEY); } catch { /* storage off */ } };
