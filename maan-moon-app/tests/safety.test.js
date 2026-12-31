// Block, report, "friends may see us" consent and the 7-day hold after Unpair, against the emulators.
import { describe, expect, it } from 'vitest';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase.js';
import { askReopen, clearHeldRooms, closeRoom, createCouple, deleteMyAccount, joinWithCode, leaveClosedRoom, logIn, openHeldRoom, saveUserProfile, signUp } from '../src/lib/account.js';
import { makeActions, normalizeCouple } from '../src/lib/couple.js';
import { acceptFriend, blockFriend, bondIsShared, ensureFriendCode, friendshipId, publishBond, publishPublicProfile, reportFriend, sendFriendRequest, unblockFriend } from '../src/lib/friends.js';
import { postStory } from '../src/lib/stories.js';
import { roomHtml } from '../src/lib/exportRoom.js';

const stamp = Date.now();
const person = (n) => ({ email: `s${n}${stamp}@test.dev`, password: 'secret123', nickname: n });
const [A, B, F] = ['Kutty', 'Chellam', 'Snoopy'].map(person);
const as = async (u) => { await logIn(u.email, u.password); return auth.currentUser; };
const denied = async (fn) => { await expect(fn()).rejects.toThrow(); };
let id;
const load = async () => ({ id, ...normalizeCouple((await getDoc(doc(db, 'couples', id))).data()) });
const userDoc = async (u) => (await getDoc(doc(db, 'users', u.uid))).data();

describe('safety', () => {
  it('sets up a room and a friend', async () => {
    for (const u of [A, B, F]) { const { user } = await signUp(u.email, u.password); u.uid = user.uid; await saveUserProfile(user.uid, u); }
    await as(A);
    id = await createCouple(auth.currentUser, A, { type: 'lover' });
    const { inviteCode } = await load();
    await as(B);
    await joinWithCode(auth.currentUser, B, inviteCode, { type: 'lover' });
    await as(F);
    F.code = await ensureFriendCode(F.uid, {});
    await as(A);
    A.code = await ensureFriendCode(A.uid, {});
    const { id: fid } = await sendFriendRequest(A.uid, A.nickname, F.code);
    await as(F);
    await acceptFriend(fid, F.uid, F.nickname);
  });

  it("the partner's name reaches friends only when both said yes, and stops when one takes it back", async () => {
    const card = { coupleId: id, title: 'Couple', emoji: '💞', partnerNickname: B.nickname };
    const bondOfA = () => getDoc(doc(db, 'publicBonds', A.uid));
    await as(A);
    await publishPublicProfile(A.uid, { nickname: A.nickname, xp: 1, level: 1 });
    await denied(() => updateDoc(doc(db, 'publicProfiles', A.uid), { bond: { partnerNickname: B.nickname } }));
    await makeActions(id, 'partnerA').setShareBond(true);
    expect(bondIsShared(await load())).toBe(false);
    await denied(() => publishBond(A.uid, card));
    await denied(() => updateDoc(doc(db, 'couples', id), { 'shareBond.partnerB': true })); // can't say yes for the other one
    await as(B);
    expect((await load()).notifications[0].type).toBe('friends');
    await makeActions(id, 'partnerB').setShareBond(true);
    await as(A);
    expect(bondIsShared(await load())).toBe(true);
    await publishBond(A.uid, card);
    await as(F);
    expect((await bondOfA()).data().partnerNickname).toBe(B.nickname);
    expect((await getDoc(doc(db, 'publicProfiles', A.uid))).data().nickname).toBe(A.nickname);
    await as(B);
    await makeActions(id, 'partnerB').setShareBond(false); // A's phone hasn't noticed yet, friends are cut off already
    await as(F);
    await denied(bondOfA);
  });

  it('block ends the friendship, hides the card, and new requests fail both ways', async () => {
    await as(F);
    await blockFriend(F.uid, A.uid, A.nickname);
    await denied(() => getDoc(doc(db, 'publicProfiles', A.uid)));
    await expect(sendFriendRequest(F.uid, F.nickname, A.code)).rejects.toThrow();
    await as(A);
    await denied(() => getDoc(doc(db, 'publicProfiles', F.uid)));
    await denied(() => getDoc(doc(db, 'blocks', `${F.uid}_${A.uid}`))); // A can't see that they are blocked
    await expect(sendFriendRequest(A.uid, A.nickname, F.code)).rejects.toThrow('Could not send');
    await denied(() => setDoc(doc(db, 'blocks', `${F.uid}_${B.uid}`), { by: F.uid, uid: B.uid, name: '', createdAt: 1 }));
    await as(F);
    await unblockFriend(F.uid, A.uid);
    await as(A);
    expect((await sendFriendRequest(A.uid, A.nickname, F.code)).status).toBe('sent');
  });

  it('report: once a day per person, never readable in the app', async () => {
    await as(F);
    await reportFriend(F.uid, { about: A.uid, name: A.nickname, reason: 'harass', note: 'x', where: 'chat', messages: ['hi'] });
    await expect(reportFriend(F.uid, { about: A.uid, name: A.nickname, reason: 'other' })).rejects.toThrow('already');
    const rid = `${F.uid}_${A.uid}_${Math.floor(Date.now() / 86400000)}`;
    await denied(() => getDoc(doc(db, 'reports', rid)));
    await as(A);
    await denied(() => reportFriend(F.uid, { about: B.uid, name: 'x', reason: 'fake' })); // not in someone else's name
  });

  it('last seen off clears mine', async () => {
    await as(A);
    const act = makeActions(id, 'partnerA');
    await act.touchPresence();
    await act.setHideSeen(true);
    const c = await load();
    expect([c.hideSeen.partnerA, c.presence.partnerA]).toEqual([true, 0]);
  });

  it('unpair closes the room for 7 days: readable, nothing new, opens only when both want it', async () => {
    await as(A);
    await postStory(id, { author: 'partnerA', authorUid: A.uid, mood: 'x', text: '<b>beach</b> day' });
    const now = Date.now();
    await denied(() => updateDoc(doc(db, 'couples', id), { closed: { by: 'partnerA', at: now, deleteAt: now + 1000, back: {} } })); // no shorter hold
    await denied(() => updateDoc(doc(db, 'couples', id), { closed: { by: 'partnerA', at: now, deleteAt: now + 7 * 86400000, back: { partnerB: true } } }));
    await closeRoom(A.uid, await load());
    await denied(() => makeActions(id, 'partnerA').giftBonus(1, ''));
    await denied(() => updateDoc(doc(db, 'couples', id), { closed: null })); // the one who left can't open it alone
    await as(B);
    const c = await load();
    expect(c.closed.by).toBe('partnerA');
    await denied(() => postStory(id, { author: 'partnerB', authorUid: B.uid, mood: 'x', text: 'late' }));
    expect(await askReopen(B.uid, c)).toBe(false);
    await denied(() => updateDoc(doc(db, 'couples', id), { 'closed.back.partnerA': true }));
    await as(A);
    expect(await askReopen(A.uid, await load())).toBe(true);
    expect((await load()).closed).toBeNull();
    await makeActions(id, 'partnerA').giftBonus(1, '');
  });

  it('stepping out keeps the old room reachable, and it goes after the 7 days', async () => {
    await as(A);
    await closeRoom(A.uid, await load());
    await leaveClosedRoom(A.uid, await load());
    let u = await userDoc(A);
    expect([u.coupleId, u.heldRooms[0].id]).toEqual([null, id]);
    await clearHeldRooms(A.uid, u.heldRooms); // too early
    expect((await load()).closed.back.partnerA).toBe(false);
    await openHeldRoom(A.uid, u.heldRooms[0]);
    u = await userDoc(A);
    expect([u.coupleId, u.heldRooms]).toEqual([id, []]);
    await leaveClosedRoom(A.uid, await load());
    await clearHeldRooms(A.uid, (await userDoc(A)).heldRooms, Date.now() + 8 * 86400000);
    expect((await userDoc(A)).heldRooms).toEqual([]);
    await denied(() => getDoc(doc(db, 'couples', id)));
    await deleteMyAccount(A.password, null);
    await expect(logIn(A.email, A.password)).rejects.toThrow();
    await as(F);
    await denied(() => getDoc(doc(db, 'friendships', friendshipId(A.uid, F.uid))));
  });

  it('the download escapes what people typed', () => {
    const html = roomHtml(normalizeCouple({ slots: {}, profiles: { partnerA: { nickname: 'A<script>' } }, createdAt: 1 }), { stories: [{ author: 'partnerA', mood: '', text: '<img onerror=x>', createdAt: 1 }] });
    expect(html).not.toMatch(/<script|<img onerror/);
    expect(html).toContain('&lt;img onerror=x&gt;');
  });
});
