// End-to-end test of the data layer + security rules against the Firebase emulators.
// Run: npm run test:emulators   (starts auth+firestore emulators and runs this file)
import { describe, expect, it } from 'vitest';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase.js';
import { createCouple, deleteMyAccount, importLegacyRoom, joinWithCode, logIn, saveUserProfile, signUp, unpairAndDeleteRoom } from '../src/lib/account.js';
import { makeActions, normalizeCouple } from '../src/lib/couple.js';
import { postStory, toggleReaction } from '../src/lib/stories.js';
import { begDelete, deleteSnap, heartSnap, loadMedia, postSnap } from '../src/lib/snaps.js';
import { loadStampMedia, removeStampMedia, saveStampMedia } from '../src/lib/stamps.js';
import { addNote, addVideo, answerMovie, askMovie, backToLibrary, deleteMovie, deleteNote, endMovie, saveVideo, saveViewer, sendPlay, setReady, suggestTime, syncClock, watchAt, watchNow } from '../src/lib/movies.js';
import { removeVideo, startUpload, uploadOf, videoUrl } from '../src/lib/movieUpload.js';
import { finishHeaders, startResumable } from '../src/lib/nativeUpload.js';
import { app } from '../src/lib/firebase.js';
import { acceptFriend, ensureFriendCode, friendshipId, pokeFriend, publishPublicProfile, sendFriendRequest, watchFriendships } from '../src/lib/friends.js';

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
    await expect(createCouple(user, { nickname: A.nickname, theme: 'rose' }, null)).rejects.toThrow();
    coupleId = await createCouple(user, { nickname: A.nickname, theme: 'rose' }, { type: 'lover' });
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
    await joinWithCode(user, { nickname: B.nickname }, code, { type: 'custom', label: '  Rival  ' });
    const c = await load();
    expect(c.profiles.partnerA.relation).toEqual({ type: 'lover' });
    expect(c.profiles.partnerB.relation).toEqual({ type: 'custom', label: 'Rival' });
    expect(c.members).toHaveLength(2);
    expect(c.slots.partnerB).toBe(user.uid);
    await as(C);
    await expect(joinWithCode(auth.currentUser, { nickname: C.nickname }, code, { type: 'bestie' })).rejects.toThrow();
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

  it('a case cannot be fought with a game that was removed', async () => {
    await as(B);
    await makeActions(coupleId, 'partnerB').propose({ crimeName: 'Seen-zoned', rule: 'No seen-zone', punishment: 'Snack', punishmentType: 'offline' });
    await as(A);
    let c = await load();
    const p = c.proposals.find((x) => x.crimeName === 'Seen-zoned');
    await makeActions(coupleId, 'partnerA').challengeProposal(p.id, 'quicktap');
    c = await load();
    expect(c.proposals.find((x) => x.id === p.id).status).toBe('pending');
  });

  it('each person can change only their own relationship', async () => {
    await as(B);
    await makeActions(coupleId, 'partnerB').updateMyProfile({ relation: { type: 'special' } });
    const c = await load();
    expect(c.profiles.partnerB.relation).toEqual({ type: 'special' });
    expect(c.profiles.partnerA.relation).toEqual({ type: 'lover' });
  });

  it('friends: add by code, accept, see the public card, poke', async () => {
    const a = await as(A);
    const codeA = await ensureFriendCode(a.uid, {});
    expect(codeA).toMatch(/^[A-Z2-9]{6}$/);
    expect(await ensureFriendCode(a.uid, { friendCode: codeA })).toBe(codeA);
    await publishPublicProfile(a.uid, { nickname: A.nickname, xp: 40, level: 1, bond: { title: 'Couple', emoji: '💞', partnerNickname: B.nickname } });

    const c = await as(C);
    const fid = friendshipId(a.uid, c.uid);
    await expect(sendFriendRequest(c.uid, C.nickname, 'ZZZZZZ')).rejects.toThrow();
    // Strangers can't see A's card, and can't fake an accepted friendship.
    await denied(() => getDoc(doc(db, 'publicProfiles', a.uid)));
    await denied(() => setDoc(doc(db, 'friendships', fid), { members: [a.uid, c.uid].sort(), requestedBy: c.uid, status: 'accepted', names: {}, pokes: {}, createdAt: 1 }));
    const r = await sendFriendRequest(c.uid, C.nickname, codeA);
    expect(r.status).toBe('sent');
    await expect(sendFriendRequest(c.uid, C.nickname, codeA)).rejects.toThrow(/already/);
    await denied(() => acceptFriend(fid, c.uid, C.nickname)); // can't accept your own request
    await denied(() => getDoc(doc(db, 'publicProfiles', a.uid)));

    await as(A);
    const list = await new Promise((resolve) => { const stop = watchFriendships(a.uid, (rows) => { stop(); resolve(rows); }); });
    expect(list.map((f) => f.id)).toContain(fid);
    await acceptFriend(fid, a.uid, A.nickname);
    await pokeFriend(fid, a.uid, '🔥');

    await as(C);
    const card = (await getDoc(doc(db, 'publicProfiles', a.uid))).data();
    expect(card.bond).toBeUndefined(); // the partner is never on this card
    const f = (await getDoc(doc(db, 'friendships', fid))).data();
    expect(f.status).toBe('accepted');
    expect(f.names).toEqual({ [a.uid]: A.nickname, [c.uid]: C.nickname });
    expect(f.pokes[a.uid].emoji).toBe('🔥');
    await denied(() => updateDoc(doc(db, 'friendships', fid), { [`pokes.${a.uid}`]: { emoji: '👋', at: 1 } }));
    await pokeFriend(fid, c.uid, '😂');

    // B is A's partner: may see A's card (photo, bio), but not the friendship or C's card.
    await as(B);
    await denied(() => getDoc(doc(db, 'friendships', fid)));
    expect((await getDoc(doc(db, 'publicProfiles', a.uid))).data().nickname).toBe(A.nickname);
    await denied(() => getDoc(doc(db, 'publicProfiles', c.uid)));
  });

  it('passport media: members only, you add only your own, either can delete', async () => {
    const pic = 'data:image/jpeg;base64,AAAA';
    const b = await as(B);
    await denied(() => saveStampMedia(coupleId, 'q1', 'partnerA', b.uid, 'photo', pic));
    await denied(() => saveStampMedia(coupleId, 'q1', 'partnerB', b.uid, 'video', pic));
    await denied(() => setDoc(doc(db, 'couples', coupleId, 'stamps', 'other'), { questId: 'q1', author: 'partnerB', authorUid: b.uid, kind: 'photo', data: pic, createdAt: Date.now() }));
    await saveStampMedia(coupleId, 'q1', 'partnerB', b.uid, 'photo', pic);
    await saveStampMedia(coupleId, 'q1', 'partnerB', b.uid, 'voice', 'data:audio/webm;base64,AAAA');
    await as(C);
    await denied(() => loadStampMedia(coupleId, 'q1', 'partnerB'));
    await denied(() => removeStampMedia(coupleId, 'q1', 'partnerB'));
    const a = await as(A);
    expect((await loadStampMedia(coupleId, 'q1', 'partnerB')).kind).toBe('voice');
    await denied(() => updateDoc(doc(db, 'couples', coupleId, 'stamps', 'q1_partnerB'), { data: 'x' }));
    await removeStampMedia(coupleId, 'q1', 'partnerB');
    expect(await loadStampMedia(coupleId, 'q1', 'partnerB')).toBe(null);
    await saveStampMedia(coupleId, 'q2', 'partnerA', a.uid, 'photo', pic); // left for the room deletion below
  });

  it('snaps: post, night drop lock, 2 sec reply, paatu voice, both hearts = keep jar', async () => {
    const pic = 'data:image/jpeg;base64,AAAA';
    const a = await as(A);
    const actA = makeActions(coupleId, 'partnerA');
    const id = await postSnap(coupleId, { author: 'partnerA', authorUid: a.uid, kind: 'photo', data: pic });
    await actA.recordSnap({});
    const drop = await postSnap(coupleId, { author: 'partnerA', authorUid: a.uid, kind: 'photo', data: pic, nightDrop: true });
    // can't pretend to be the partner, or skip the 24h limit
    await denied(() => postSnap(coupleId, { author: 'partnerB', authorUid: a.uid, kind: 'photo', data: pic }));
    await denied(() => setDoc(doc(db, 'couples', coupleId, 'snaps', 'cheat'), { author: 'partnerA', authorUid: a.uid, kind: 'photo', createdAt: Date.now(), expiresAt: Date.now() + 30 * 86400000, hearts: [], kept: false, replyTo: null, unlockAt: null }));

    const b = await as(B);
    expect(await loadMedia(coupleId, id)).toBe(pic);
    // night drop is locked until 10 PM, unless the test happens to run in the 2h before it
    const unlockAt = (await getDoc(doc(db, 'couples', coupleId, 'snaps', drop))).data().unlockAt;
    if (Date.now() < unlockAt) await denied(() => getDoc(doc(db, 'couples', coupleId, 'snapMedia', drop)));
    // reply must be a video
    await expect(postSnap(coupleId, { author: 'partnerB', authorUid: b.uid, kind: 'photo', data: pic, replyTo: id })).rejects.toThrow();
    await postSnap(coupleId, { author: 'partnerB', authorUid: b.uid, kind: 'video', data: 'data:video/webm;base64,AAAA', replyTo: id });
    // 3 sec paatu voice snap is allowed; any other kind isn't
    const song = 'data:audio/wav;base64,UklGRgAAAABXQVZF';
    const voiceId = await postSnap(coupleId, { author: 'partnerB', authorUid: b.uid, kind: 'voice', data: song });
    expect(await loadMedia(coupleId, voiceId)).toBe(song);
    await denied(() => setDoc(doc(db, 'couples', coupleId, 'snaps', 'odd'), { author: 'partnerB', authorUid: b.uid, kind: 'gif', createdAt: Date.now(), expiresAt: Date.now() + 86400000, hearts: [], kept: false, replyTo: null, unlockAt: null }));
    const actB = makeActions(coupleId, 'partnerB');
    await actB.recordSnap({});
    let c = await load();
    expect(c.moon.count).toBe(1);

    // NPPT tag and surprise filter are saved with the snap
    expect((await getDoc(doc(db, 'couples', coupleId, 'snaps', voiceId))).data().voiceMode).toBe('song');
    const fx = await postSnap(coupleId, { author: 'partnerB', authorUid: b.uid, kind: 'photo', data: pic, filter: { id: 'potato', name: 'Potato moonji', emoji: '🥔' } });
    expect((await getDoc(doc(db, 'couples', coupleId, 'snaps', fx))).data().filter.id).toBe('potato');
    // the uploader can't delete their own live snap, only ask ("Enkitta kenji")
    await denied(() => deleteSnap(coupleId, fx));
    await denied(() => updateDoc(doc(db, 'couples', coupleId, 'snaps', fx), { begged: true, kept: true }));
    await begDelete(coupleId, fx);
    expect((await getDoc(doc(db, 'couples', coupleId, 'snaps', fx))).data().begged).toBe(true);
    await actB.begDelete('Potato moonji');
    // the partner can't fake a beg, but can delete it right away
    await as(A);
    await denied(() => updateDoc(doc(db, 'couples', coupleId, 'snaps', voiceId), { begged: true }));
    await deleteSnap(coupleId, fx);
    expect((await getDoc(doc(db, 'couples', coupleId, 'snaps', fx))).exists()).toBe(false);
    await makeActions(coupleId, 'partnerA').snapDeleted();
    await as(B);

    // hearts: only your own, once; both = kept
    const snapDoc = async () => ({ id, ...(await getDoc(doc(db, 'couples', coupleId, 'snaps', id))).data() });
    await denied(() => updateDoc(doc(db, 'couples', coupleId, 'snaps', id), { hearts: ['partnerA'] }));
    expect(await heartSnap(coupleId, await snapDoc(), 'partnerB')).toBe(false);
    await denied(() => updateDoc(doc(db, 'couples', coupleId, 'snaps', id), { hearts: ['partnerB', 'partnerB'] }));
    await as(A);
    expect(await heartSnap(coupleId, await snapDoc(), 'partnerA')).toBe(true);
    const kept = await snapDoc();
    expect(kept.kept).toBe(true);
    expect((await getDoc(doc(db, 'couples', coupleId, 'snapMedia', id))).data().kept).toBe(true);

    // strangers see nothing
    await as(C);
    await denied(() => getDoc(doc(db, 'couples', coupleId, 'snapMedia', id)));
    c = await load().catch(() => null);
    expect(c).toBeNull();
  });

  it('movie night: ask, other time, yes, ready, shared pause, comments, end', async () => {
    const a = await as(A);
    const at = (id) => doc(db, 'couples', coupleId, 'movies', id);
    const get = async (id) => (await getDoc(at(id))).data();
    await expect(askMovie(coupleId, 'partnerA', { mode: 'youtube', title: 'X', link: 'https://t.me/films/123' })).rejects.toThrow();
    const id = await askMovie(coupleId, 'partnerA', { mode: 'youtube', title: 'Our film', link: 'https://youtu.be/dQw4w9WgXcQ', startAt: Date.now() + 3600000 });
    // I can't say yes to my own invite, not even with a direct write
    expect(await answerMovie(coupleId, id, 'partnerA', true)).toBe(false);
    await denied(() => updateDoc(at(id), { status: 'accepted' }));
    // no other link can be stored
    const { ...raw } = await get(id);
    await denied(() => setDoc(at('bad1'), { ...raw, videoId: 'https://t.me/x' }));
    await denied(() => setDoc(at('bad2'), { ...raw, fileUrl: 'https://x.y/film.mp4' }));

    const b = await as(B);
    await suggestTime(coupleId, id, 'partnerB', null);
    await denied(() => updateDoc(at(id), { status: 'accepted' }));
    await as(A);
    expect(await answerMovie(coupleId, id, 'partnerA', true)).toBeTruthy();
    await denied(() => updateDoc(at(id), { 'ready.partnerB': true }));
    const clock = await syncClock(coupleId, id, 'partnerA', 1);
    expect(Math.abs(clock.offset)).toBeLessThan(2000);
    await denied(() => setDoc(doc(db, 'couples', coupleId, 'movies', id, 'viewers', 'partnerB'), { pos: 1 }));
    await setReady(coupleId, id, 'partnerA');
    expect((await get(id)).play).toBeNull();
    await as(B);
    await setReady(coupleId, id, 'partnerB');
    expect((await get(id)).play).toMatchObject({ playing: true, pos: 0, seq: 1 });
    await sendPlay(coupleId, id, 'partnerB', { playing: false, pos: 765, rate: 1, at: Date.now() });
    expect((await get(id)).play).toMatchObject({ playing: false, pos: 765, by: 'partnerB', seq: 2 });
    await saveViewer(coupleId, id, 'partnerB', { pos: 765, away: false });

    const note = await addNote(coupleId, id, 'partnerB', b.uid, { kind: 'comment', text: '12:45 semma', t: 765 });
    await denied(() => addNote(coupleId, id, 'partnerA', b.uid, { kind: 'comment', text: 'fake', t: 1 }));
    await as(A);
    await denied(() => deleteNote(coupleId, id, note.id));
    await addNote(coupleId, id, 'partnerA', a.uid, { kind: 'reaction', text: '😂', t: 765 });
    await denied(() => deleteMovie(coupleId, id)); // not while it is on

    await as(C);
    await denied(() => getDoc(at(id)));
    await denied(() => addNote(coupleId, id, 'partnerA', auth.currentUser.uid, { kind: 'comment', text: 'hi', t: 1 }));
    await as(A);
    expect(await endMovie(coupleId, id)).toBeTruthy();
    expect(await endMovie(coupleId, id)).toBe(false);
    expect(await sendPlay(coupleId, id, 'partnerA', { playing: true, pos: 0, rate: 1, at: 1 })).toBe(false);
    await deleteMovie(coupleId, id);
    expect((await getDoc(at(id))).exists()).toBe(false);
    // left open on purpose: unpairing below has to clean it up
    const open = await askMovie(coupleId, 'partnerA', { mode: 'ott', title: 'Later', startAt: null });
    await addNote(coupleId, open, 'partnerA', a.uid, { kind: 'comment', text: 'popcorn', t: null });
  });

  it('own video: only the planner uploads, only the two can open it, gone after', async () => {
    const file = new Blob([new Uint8Array(400000)], { type: 'video/mp4' });
    await as(A);
    const id = await askMovie(coupleId, 'partnerA', { mode: 'upload', title: 'Our trip', startAt: null });
    let saved = null;
    const up = (who) => startUpload(coupleId, who, file, { onDone: (v) => { saved = v; return saveVideo(coupleId, who, v); } });

    await as(B); // the partner can't upload into it, nor claim it's there
    await up(id);
    expect(uploadOf(id).error).toBeTruthy();
    await denied(() => saveVideo(coupleId, id, { size: 1, at: 1 }));

    await as(A);
    await up(id);
    expect(saved.size).toBe(400000);
    expect(uploadOf(id)).toBeNull();
    await as(B);
    const url = await videoUrl(coupleId, id);
    const part = await fetch(url, { headers: { Range: 'bytes=1000-1999' } });
    expect([part.status, (await part.arrayBuffer()).byteLength]).toEqual([206, 1000]);
    expect(part.headers.get('content-disposition')).toContain('attachment'); // the download link saves, not plays
    await as(C);
    await denied(() => videoUrl(coupleId, id));
    await denied(() => removeVideo(coupleId, id));

    await as(A);
    const film = await askMovie(coupleId, 'partnerA', { mode: 'file', title: 'x', startAt: null });
    await up(film); // only "upload" nights can hold a video
    expect(uploadOf(film).error).toBeTruthy();
    await answerMovie(coupleId, film, 'partnerA', true);
    await as(B);
    await answerMovie(coupleId, id, 'partnerB', true);
    await endMovie(coupleId, id, 'partnerB'); // an uploaded video goes back to the list, it doesn't end
    expect((await getDoc(doc(db, 'couples', coupleId, 'movies', id))).data().status).toBe('library');
    await updateDoc(doc(db, 'couples', coupleId, 'movies', id), { video: null }); // clearing a video is still allowed
    await denied(() => updateDoc(doc(db, 'couples', coupleId, 'movies', id), { video: { size: 1, at: 1 } }));
    await deleteMovie(coupleId, id, 'upload');
    await denied(() => videoUrl(coupleId, id));
  });

  it('uploaded video list: Live stream and Watch together start without a yes; back to the list after', async () => {
    const file = new Blob([new Uint8Array(200000)], { type: 'video/mp4' });
    const movie = async (id) => (await getDoc(doc(db, 'couples', coupleId, 'movies', id))).data();
    await as(A);
    const id = await addVideo(coupleId, 'partnerA', 'Our song');
    expect((await movie(id)).status).toBe('library');
    expect(await watchNow(coupleId, id, 'partnerA')).toBe(false); // nothing to watch before the upload
    await startUpload(coupleId, id, file, { onDone: (v) => saveVideo(coupleId, id, v) });
    expect((await movie(id)).video.size).toBe(200000);

    await as(B); // the partner can start it live
    await watchNow(coupleId, id, 'partnerB');
    let m = await movie(id);
    expect([m.status, m.play.playing, m.play.pos, m.askedBy]).toEqual(['accepted', true, 0, 'partnerB']);
    await setReady(coupleId, id, 'partnerB');
    await endMovie(coupleId, id, 'partnerB');
    m = await movie(id);
    expect([m.status, m.play, m.video.size]).toEqual(['library', null, 200000]); // the video stays

    await as(A); // Watch together at a time: the play time is set ahead, no yes needed
    const at = Date.now() + 3600000;
    await expect(watchAt(coupleId, id, 'partnerA', Date.now() + 1000)).rejects.toThrow();
    await watchAt(coupleId, id, 'partnerA', at);
    m = await movie(id);
    expect([m.status, m.startAt, m.play.playing]).toEqual(['accepted', at, true]);
    expect(Math.abs(m.play.at - at)).toBeLessThan(60000);
    await backToLibrary(coupleId, id, 'partnerA');
    expect((await movie(id)).status).toBe('library');

    // 'library' is only for uploads; a stranger still can't touch it
    const film = await askMovie(coupleId, 'partnerA', { mode: 'file', title: 'y', startAt: null });
    await denied(() => updateDoc(doc(db, 'couples', coupleId, 'movies', film), { status: 'library' }));
    await as(C);
    await denied(() => watchNow(coupleId, id, 'partnerA'));
    await as(A);
    await updateDoc(doc(db, 'couples', coupleId, 'movies', film), { status: 'cancelled' });
    await deleteMovie(coupleId, film, 'file');
    await deleteMovie(coupleId, id, 'upload');
  });

  it('background upload (Android app): the same two requests the phone sends; only the planner may upload', async () => {
    const movie = async (id) => (await getDoc(doc(db, 'couples', coupleId, 'movies', id))).data();
    const base = 'http://127.0.0.1:9199';
    const bucket = app.options.storageBucket;
    const path = (id) => `couples/${coupleId}/movies/${id}/video`;
    const sendAll = async (token, id, type = 'video/mp4') => {
      try {
        const url = await startResumable({ token, bucket, path: path(id), size: 150000, type, base });
        return (await fetch(url, { method: 'POST', headers: finishHeaders(token, type), body: new Uint8Array(150000) })).ok;
      } catch { return false; }
    };
    await as(A);
    const id = await addVideo(coupleId, 'partnerA', 'Big film');
    const aToken = await auth.currentUser.getIdToken(true);
    expect(await sendAll(aToken, id, 'text/plain')).toBe(false); // only videos
    expect(await sendAll(aToken, id)).toBe(true);
    expect(await saveVideo(coupleId, id, { size: 150000, at: Date.now() })).toBeTruthy();
    expect((await movie(id)).video.size).toBe(150000);

    await as(B); // the partner can open it, but uploading this one isn't theirs
    expect(await videoUrl(coupleId, id)).toMatch(/^http/);
    expect(await sendAll(await auth.currentUser.getIdToken(true), id)).toBe(false);
    const other = await addVideo(coupleId, 'partnerA', 'Not mine').catch(() => null);
    expect(other).toBeNull(); // B can't add a video in A's name either
    await as(C);
    expect(await sendAll(await auth.currentUser.getIdToken(true), id)).toBe(false);
    await as(A);
    await deleteMovie(coupleId, id, 'upload');
  });

  it('an old v1 room opens only for the two people in it, and nobody can list them', async () => {
    const a = await as(A);
    const put = await fetch(`http://127.0.0.1:8080/v1/projects/${app.options.projectId}/databases/(default)/documents/rooms/old_1`, {
      method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { partnerSlots: { mapValue: { fields: { partnerA: { stringValue: a.uid }, partnerB: { nullValue: null } } } } } })
    });
    expect(put.ok).toBe(true);
    expect((await getDoc(doc(db, 'rooms', 'old_1'))).exists()).toBe(true);
    await denied(() => getDocs(collection(db, 'rooms')));
    await denied(() => updateDoc(doc(db, 'rooms', 'old_1'), { stories: [] }));
    await expect(importLegacyRoom('no_such_room', await load(), a.uid)).rejects.toThrow('Old room not found');
    expect((await importLegacyRoom('old_1', await load(), a.uid)).stories).toBe(0);
    await as(C);
    await denied(() => getDoc(doc(db, 'rooms', 'old_1')));
  });

  it('someone who never paired can still delete their account', async () => {
    await as(C);
    await deleteMyAccount(C.password, null);
    await expect(logIn(C.email, C.password)).rejects.toThrow();
    // Their friendships went with them.
    const a = await as(A);
    const left = await getDocs(query(collection(db, 'friendships'), where('members', 'array-contains', a.uid)));
    expect(left.size).toBe(0);
  });

  it('unpair deletes the room; B can delete their account', async () => {
    const a = await as(A);
    const c = await load();
    const movies = await getDocs(collection(db, 'couples', coupleId, 'movies'));
    expect(movies.size).toBe(2);
    await unpairAndDeleteRoom(a.uid, c);
    await as(B);
    await denied(() => getDoc(doc(db, 'couples', coupleId)));
    await deleteMyAccount(B.password, null);
    await expect(logIn(B.email, B.password)).rejects.toThrow();
  });
});
