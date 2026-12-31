// Works out which phone notifications one change to a room should send. No Firebase imports, so it is easy to test.
const SLOTS = ['partnerA', 'partnerB'];
const MAX_PER_CHANGE = 3;
const DEAD = 'messaging/registration-token-not-registered';

// For someone with the app lock on: no names, no words.
export const QUIET = { title: 'maamOo', body: 'Pudhu message' };
export const cut = (text, max) => { const s = String(text || ''); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };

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
    data: { type: push.type, ...(push.data || {}) },
    android: {
      priority: 'high',
      // Same tag = replaced, not stacked: a repeated delivery never shows twice, and a long panchayat stays one line.
      notification: { channelId: 'maamoo', tag: push.type === 'naatamai' ? 'naatamai' : push.id }
    }
  };
}

// One notification to one person's phones; phones that no longer have the app are forgotten.
export async function sendTo(push, tokens, io) {
  const { responses } = await io.send(messageFor(push, tokens));
  const dead = tokens.filter((_, i) => responses[i].error?.code === DEAD);
  if (dead.length) await io.forget(push.uid, dead);
  return responses.filter((r) => r.success).length;
}

// io: { tokensOf(uid), isQuiet(uid), send(message), forget(uid, tokens) }
export async function sendPushes(before, after, io) {
  let sent = 0;
  for (const push of pushesFor(before, after)) {
    const tokens = await io.tokensOf(push.uid);
    if (!tokens.length) continue;
    sent += await sendTo(await io.isQuiet?.(push.uid) ? { ...push, ...QUIET } : push, tokens, io);
  }
  return sent;
}
