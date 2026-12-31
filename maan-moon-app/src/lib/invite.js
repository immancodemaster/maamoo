// Invite links: the code sits after #, so it opens the web app with the code filled in
// and never reaches a server log.
const KEY = 'maamoo.invite';
const SITE = `https://${import.meta.env.VITE_FIREBASE_PROJECT_ID || 'maamoo-ad539'}.web.app`;

export const inviteLink = (code) => `${SITE}/#join=${code}`;
export const inviteText = (code, emoji = '💘') => `maamOo-la namakku oru private room open panniruken ${emoji}\n\n1. Indha link-ah open pannu: ${inviteLink(code)}\n2. Account create pannitu Join click pannu\n\nRoom code: ${code}`;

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
