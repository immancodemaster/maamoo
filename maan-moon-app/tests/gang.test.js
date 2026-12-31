// Gang room rules against the emulators.
import { expect, it } from 'vitest';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase.js';
import { deleteMyAccount, logIn, saveUserProfile, signUp } from '../src/lib/account.js';
import { acceptFriend, blockFriend, ensureFriendCode, sendFriendRequest } from '../src/lib/friends.js';
import { addGangRule, createGang, declineGangCase, doneGangDare, inviteToGang, joinGang, leaveGang, loadStep, openGangCase, postStep, removeFromGang, voteGangCase, weekNow } from '../src/lib/gangs.js';

const stamp = Date.now();
const [A, B, C, D] = ['Ajay', 'Bala', 'Chitra', 'Deepa'].map((n) => ({ email: `g${n}${stamp}@test.dev`, password: 'secret123', nickname: n }));
const as = async (u) => { await logIn(u.email, u.password); return auth.currentUser; };
const denied = async (fn) => { await expect(fn()).rejects.toThrow(); };
let id;
const gang = async () => ({ id, ...(await getDoc(doc(db, 'gangs', id))).data() });

it('friends only, join by yourself, votes, dares, step videos after yours, leave', async () => {
  for (const u of [A, B, C, D]) { const { user } = await signUp(u.email, u.password); u.uid = user.uid; await saveUserProfile(u.uid, u); u.code = await ensureFriendCode(u.uid, {}); }
  await as(A);
  const links = [];
  for (const u of [B, C]) links.push([u, (await sendFriendRequest(A.uid, A.nickname, u.code)).id]);
  for (const [u, fid] of links) { await as(u); await acceptFriend(fid, u.uid, u.nickname); }

  await as(A);
  id = await createGang(A.uid, A.nickname, { name: 'Last bench', emoji: '🔥' });
  await denied(() => inviteToGang(id, D.uid)); // not a friend
  await denied(() => updateDoc(doc(db, 'gangs', id), { members: [A.uid, B.uid] })); // can't be put in
  await inviteToGang(id, B.uid);
  await inviteToGang(id, C.uid);
  await as(D);
  await denied(gang);
  await as(B);
  await denied(() => addGangRule(id, B.uid, 'x')); // invited, not in yet
  await joinGang(id, B.uid, B.nickname);
  await expect(openGangCase(id, B.uid, A.uid, 'late')).rejects.toThrow('3 people');
  await as(C);
  await joinGang(id, C.uid, C.nickname);
  expect((await gang()).names[C.uid]).toBe('Chitra');

  await openGangCase(id, C.uid, A.uid, 'Plan-ku late');
  const [k] = (await gang()).cases;
  await voteGangCase(id, C.uid, k.id, 1);
  await as(A);
  expect(await voteGangCase(id, A.uid, k.id, 0)).toBe(false); // no vote on your own case
  await declineGangCase(id, A.uid, k.id);
  await as(B);
  expect(await voteGangCase(id, B.uid, k.id, 0)).toBe(false);
  const week = weekNow();
  await doneGangDare(id, B.uid, week);
  await postStep(id, B.uid, week, 'data:video/webm;base64,AA');
  await as(C);
  await denied(() => loadStep(id, week, B.uid)); // post yours first
  await denied(() => postStep(id, B.uid, week, 'data:x')); // not as someone else
  await postStep(id, C.uid, week, 'data:video/webm;base64,BB');
  expect(await loadStep(id, week, B.uid)).toContain('AA');
  await denied(() => removeFromGang(id, B.uid)); // only the owner

  await as(A);
  await leaveGang(await gang(), A.uid); // the owner hands it over
  await denied(gang);
  await as(B);
  let g = await gang();
  expect([g.owner, g.members]).toEqual([B.uid, [B.uid, C.uid]]);
  await as(C);
  await deleteMyAccount(C.password, null);
  await as(B);
  g = await gang();
  expect(g.members).toEqual([B.uid]);
  await blockFriend(B.uid, A.uid, 'Ajay');
  await denied(() => inviteToGang(id, A.uid));
  await leaveGang(g, B.uid);
  await denied(gang);
});
