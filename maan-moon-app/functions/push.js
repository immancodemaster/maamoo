// Works out which phone notifications one change to a room should send. No Firebase imports, so it is easy to test.
const SLOTS = ['partnerA', 'partnerB'];
const MAX_PER_CHANGE = 3;
const DEAD = 'messaging/registration-token-not-registered';

<<<<<<< HEAD
export const cut = (text, max) => { const s = String(text || ''); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };
=======
const cut = (text, max) => { const s = String(text || ''); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };
>>>>>>> ca13511d47470d0afc0fd53fac9ef33e5fd3cbbe

export function pushesFor(before, after) {
  const seen = new Set((before?.notifications || []).map((n) => n.id));
  const fresh = (after?.notifications || []).filter((n) => n?.id && !seen.has(n.id)).slice(0, MAX_PER_CHANGE);
  return fresh.flatMap((n) => SLOTS
    .filter((slot) => (n.target === 'both' || n.target === slot) && !(n.readBy || []).includes(slot) && after.slots?.[slot])
    .map((slot) => ({ uid: after.slots[slot], id: String(n.id), type: String(n.type || ''), title: cut(n.title, 80), body: cut(n.message, 200) })));
}

export function messageFor(push, tokens) {
  return {
    tokens,
    notification: { title: push.title, body: push.body },
<<<<<<< HEAD
    data: { type: push.type, ...(push.data || {}) },
=======
    data: { type: push.type },
>>>>>>> ca13511d47470d0afc0fd53fac9ef33e5fd3cbbe
    android: {
      priority: 'high',
      // Same tag = replaced, not stacked: a repeated delivery never shows twice, and a long panchayat stays one line.
      notification: { channelId: 'maamoo', tag: push.type === 'naatamai' ? 'naatamai' : push.id }
    }
  };
}

<<<<<<< HEAD
// One notification to one person's phones; phones that no longer have the app are forgotten.
export async function sendTo(push, tokens, io) {
  const { responses } = await io.send(messageFor(push, tokens));
  const dead = tokens.filter((_, i) => responses[i].error?.code === DEAD);
  if (dead.length) await io.forget(push.uid, dead);
  return responses.filter((r) => r.success).length;
}

=======
>>>>>>> ca13511d47470d0afc0fd53fac9ef33e5fd3cbbe
// io: { tokensOf(uid), send(message), forget(uid, tokens) }
export async function sendPushes(before, after, io) {
  let sent = 0;
  for (const push of pushesFor(before, after)) {
    const tokens = await io.tokensOf(push.uid);
    if (!tokens.length) continue;
<<<<<<< HEAD
    sent += await sendTo(push, tokens, io);
=======
    const { responses } = await io.send(messageFor(push, tokens));
    sent += responses.filter((r) => r.success).length;
    const dead = tokens.filter((_, i) => responses[i].error?.code === DEAD);
    if (dead.length) await io.forget(push.uid, dead);
>>>>>>> ca13511d47470d0afc0fd53fac9ef33e5fd3cbbe
  }
  return sent;
}
