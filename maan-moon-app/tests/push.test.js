import { describe, expect, it } from 'vitest';
import { messageFor, pushesFor, sendPushes } from '../functions/push.js';

const slots = { partnerA: 'uidA', partnerB: 'uidB' };
const n = (id, target, extra = {}) => ({ id, target, title: 'New case ⚖️', message: 'Kutty filed a case', type: 'proposal', readBy: [], ...extra });
const room = (...notifications) => ({ slots, notifications });

describe('phone notifications', () => {
  it('sends only new ones, only to the person they are for', () => {
    const old = n('1', 'partnerA');
    expect(pushesFor(room(old), room(n('2', 'partnerB'), old)).map((p) => [p.uid, p.id])).toEqual([['uidB', '2']]);
    expect(pushesFor(room(old), room({ ...old, readBy: ['partnerA'] }))).toEqual([]);
    expect(pushesFor(room(), room(n('3', 'both'))).map((p) => p.uid)).toEqual(['uidA', 'uidB']);
  });
  it('skips an empty seat, a deleted room and a flood', () => {
    expect(pushesFor(room(), { slots: { partnerA: 'uidA', partnerB: null }, notifications: [n('1', 'partnerB')] })).toEqual([]);
    expect(pushesFor(room(n('1', 'partnerA')), undefined)).toEqual([]);
    expect(pushesFor(room(), room(...'abcdef'.split('').map((id) => n(id, 'partnerA'))))).toHaveLength(3);
  });
  it('stacks separate notices but keeps a panchayat as one', () => {
    const tag = (extra) => messageFor(pushesFor(room(), room(n('9', 'partnerA', extra)))[0], ['t']).android.notification.tag;
    expect(tag({})).toBe('9');
    expect(tag({ type: 'naatamai' })).toBe('naatamai');
  });
  it('forgets phones that no longer have the app, and keeps the rest', async () => {
    const forgot = [];
    const io = {
      tokensOf: async (uid) => (uid === 'uidB' ? ['good', 'gone', 'busy'] : []),
      send: async (m) => ({ responses: m.tokens.map((t) => (t === 'good' ? { success: true } : { success: false, error: { code: t === 'gone' ? 'messaging/registration-token-not-registered' : 'messaging/internal-error' } })) }),
      forget: async (uid, tokens) => forgot.push([uid, tokens])
    };
    expect(await sendPushes(room(), room(n('1', 'both')), io)).toBe(1);
    expect(forgot).toEqual([['uidB', ['gone']]]);
  });
  it('says only "Pudhu message" to someone with the app lock on', async () => {
    const out = [];
    const io = { tokensOf: async () => ['t'], isQuiet: async (uid) => uid === 'uidA', send: async (m) => { out.push(m.notification); return { responses: [{ success: true }] }; } };
    await sendPushes(room(), room(n('9', 'both')), io);
    expect(out).toEqual([{ title: 'maamOo', body: 'Pudhu message' }, { title: 'New case ⚖️', body: 'Kutty filed a case' }]);
  });
});
