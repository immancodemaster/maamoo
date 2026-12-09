// End-to-end test of the data layer + security rules against the Firebase emulators.
// Run: npm run test:emulators   (starts auth+firestore emulators and runs this file)
import { describe, expect, it } from 'vitest';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase.js';
import { createCouple, deleteMyAccount, joinWithCode, logIn, saveUserProfile, signUp, unpairAndDeleteRoom } from '../src/lib/account.js';
import { makeActions, normalizeCouple } from '../src/lib/couple.js';
import { postStory, toggleReaction } from '../src/lib/stories.js';

const stamp = Date.now();
const A = { email: `a${stamp}@test.dev`, password: 'secret123', nickname: 'Kutty' };
const B = { email: `b${stamp}@test.dev`, password: 'secret123', nickname: 'Chellam' };
const C = { email: `c${stamp}@test.dev`, password: 'secret123', nickname: 'Snoopy' };
let coupleId;
let code;

const as = async (u) => { await logIn(u.email, u.password); return auth.currentUser; };
const load = async () => ({ id: coupleId, ...normalizeCouple((await getDoc(doc(db, 'couples', coupleId))).data()) });
const denied = async (fn) => { await expect(fn()).rejects.toThrow(); };

describe('maamOo flow', () => {
  it('A signs up and creates a room with an invite code', async () => {
    const { user } = await signUp(A.email, A.password);
    await saveUserProfile(user.uid, A);
    coupleId = await createCouple(user, { nickname: A.nickname, theme: 'rose' });
    const c = await load();
    expect(c.members).toEqual([user.uid]);
    code = c.inviteCode;
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
  });

  it('a stranger cannot read or hijack the room', async () => {
    const { user } = await signUp(C.email, C.password);
    await saveUserProfile(user.uid, C);
    await denied(() => getDoc(doc(db, 'couples', coupleId)));
    await denied(() => updateDoc(doc(db, 'couples', coupleId), { proposals: [] }));
    await denied(() => getDoc(doc(db, 'users', 'someone-else')));
  });

  it('B joins with the code; the room is then closed to others', async () => {
    const { user } = await signUp(B.email, B.password);
    await saveUserProfile(user.uid, B);
    await joinWithCode(user, { nickname: B.nickname }, code);
    const c = await load();
    expect(c.members).toHaveLength(2);
    expect(c.slots.partnerB).toBe(user.uid);
    await as(C);
    await expect(joinWithCode(auth.currentUser, { nickname: C.nickname }, code)).rejects.toThrow();
    await denied(() => updateDoc(doc(db, 'couples', coupleId), { members: [...c.members, auth.currentUser.uid] }));
  });

  it('members cannot change membership', async () => {
    const a = await as(A);
    await denied(() => updateDoc(doc(db, 'couples', coupleId), { members: [a.uid] }));
    await denied(() => updateDoc(doc(db, 'couples', coupleId), { 'slots.partnerB': a.uid }));
  });

  it('proposal → game fight → receiver wins → edited accept', async () => {
    await as(B);
    await makeActions(coupleId, 'partnerB').propose({ crimeName: 'Forgot goodnight', rule: 'Always say goodnight', punishment: 'Voice note', punishmentType: 'online' });
    await as(A);
    const actA = makeActions(coupleId, 'partnerA');
    let c = await load();
    const p = c.proposals[0];
    expect(p.proposedFor).toBe('partnerA');
    await actA.challengeProposal(p.id, 'rps');
    await actA.playProposalMove(p.id, 'rock');
    await as(B);
    await makeActions(coupleId, 'partnerB').playProposalMove(p.id, 'scissors');
    c = await load();
    expect(c.proposals[0].status).toBe('receiver_won');
    expect(c.bonus.partnerA).toBe(1);
    await as(A);
    await actA.acceptProposal(p.id, 'Two voice notes');
    c = await load();
    expect(c.proposals[0].status).toBe('accepted');
    expect(c.crimeLists.partnerA[0].punishment).toBe('Two voice notes');
    expect(c.stats.partnerA.xp).toBeGreaterThan(0);
    expect(c.stats.streak.count).toBe(1);
  });

  it('crime cart → claim done → review → XP', async () => {
    await as(A);
    const actA = makeActions(coupleId, 'partnerA');
    await actA.addToCart({ crimeName: 'Late reply', punishment: '3 compliments' });
    await actA.submitCart();
    let c = await load();
    const log = c.loggedCrimes[0];
    expect(log.against).toBe('partnerB');
    await as(B);
    await makeActions(coupleId, 'partnerB').claimDone(log.id);
    await as(A);
    await actA.reviewDone(log.id, true);
    c = await load();
    expect(c.loggedCrimes.find((l) => l.id === log.id).status).toBe('completed');
    expect(c.stats.partnerB.xp).toBeGreaterThanOrEqual(30);
  });

  it('pick-up line loved → bonus; tic-tac-toe; stories', async () => {
    await as(A);
    const actA = makeActions(coupleId, 'partnerA');
    await actA.sendPickup({ type: 'quote', text: 'You are my Wi-Fi' });
    await as(B);
    const actB = makeActions(coupleId, 'partnerB');
    let c = await load();
    await actB.ratePickup(c.pickupLines[0].id, true);
    c = await load();
    expect(c.bonus.partnerA).toBe(2);

    await as(A);
    await actA.inviteGame('tictactoe');
    c = await load();
    const g = c.gameSessions[0].id;
    const seq = [['A', 0], ['B', 3], ['A', 1], ['B', 4], ['A', 2]];
    for (const [who, cell] of seq) {
      await as(who === 'A' ? A : B);
      await makeActions(coupleId, who === 'A' ? 'partnerA' : 'partnerB').playCasualMove(g, String(cell));
    }
    c = await load();
    expect(c.gameSessions[0].game.winner).toBe('partnerA');

    const b = await as(B);
    const ref = await postStory(coupleId, { author: 'partnerB', authorUid: b.uid, mood: 'Soft', text: 'Good day' });
    await as(A);
    await toggleReaction(coupleId, { id: ref.id, reactions: {} }, '❤️', 'partnerA');
    const story = (await getDoc(ref)).data();
    expect(story.reactions['❤️']).toEqual(['partnerA']);
    await denied(() => updateDoc(ref, { text: 'edited by partner' }));
  });

  it('the receiver cannot fight a proposal with Quick Tap', async () => {
    await as(B);
    await makeActions(coupleId, 'partnerB').propose({ crimeName: 'Seen-zoned', rule: 'No seen-zone', punishment: 'Snack', punishmentType: 'offline' });
    await as(A);
    let c = await load();
    const p = c.proposals.find((x) => x.crimeName === 'Seen-zoned');
    await makeActions(coupleId, 'partnerA').challengeProposal(p.id, 'quicktap');
    c = await load();
    expect(c.proposals.find((x) => x.id === p.id).status).toBe('pending');
  });

  it('someone who never paired can still delete their account', async () => {
    await as(C);
    await deleteMyAccount(C.password, null);
    await expect(logIn(C.email, C.password)).rejects.toThrow();
  });

  it('unpair deletes the room; B can delete their account', async () => {
    const a = await as(A);
    const c = await load();
    await unpairAndDeleteRoom(a.uid, c);
    await as(B);
    await denied(() => getDoc(doc(db, 'couples', coupleId)));
    await deleteMyAccount(B.password, null);
    await expect(logIn(B.email, B.password)).rejects.toThrow();
  });
});
