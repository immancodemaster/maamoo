// Chat, 24h stories and profile card against the emulators, with four accounts:
// A + B share a room, C is A's friend, D is nobody.
import { beforeAll, describe, expect, it } from 'vitest';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase.js';
import { createCouple, deleteMyAccount, joinWithCode, logIn, saveUserProfile, signUp, unpairAndDeleteRoom } from '../src/lib/account.js';
import { normalizeCouple } from '../src/lib/couple.js';
import { acceptFriend, ensureFriendCode, friendshipId, publishPublicProfile, removeFriend, sendFriendRequest } from '../src/lib/friends.js';
import {
  canEdit, chatIdFor, cleanupMessages, deleteForAll, editMessage, endCool, ensureChat, hideForMe, lastLine, linkParts, loadChatMedia, markRead,
  openOnce, previewOf, react, sendMessage, setDisappear, setMuted, star, starred, startCool, visibleMessages
} from '../src/lib/chat.js';
import { deleteMoment, loadMoment, postMoment, viewMoment } from '../src/lib/moments.js';
import { saveBio, savePhoto } from '../src/lib/profile.js';
import { HIDDEN, previewFor, sendChatPush } from '../functions/chatPush.js';

const stamp = Date.now();
const user = (n) => ({ email: `chat-${n}${stamp}@test.dev`, password: 'secret123', nickname: n });
const [A, B, C, D] = ['Kutty', 'Chellam', 'Snoopy', 'Stranger'].map(user);
const PHOTO = 'data:image/jpeg;base64,AAAA';
const as = async (u) => { await logIn(u.email, u.password); return auth.currentUser.uid; };
const denied = async (fn) => { await expect(fn()).rejects.toMatchObject({ code: 'permission-denied' }); };
const chatOf = async (id) => ({ id, ...(await getDoc(doc(db, 'chats', id))).data() });
const msg = async (id, mid) => ({ id: mid, ...(await getDoc(doc(db, 'chats', id, 'messages', mid))).data() });
let coupleId; let love; let gang; let fid;

beforeAll(async () => {
  for (const u of [A, B, C, D]) { u.uid = (await signUp(u.email, u.password)).user.uid; await saveUserProfile(u.uid, u); await publishPublicProfile(u.uid, { nickname: u.nickname }); }
  await as(A);
  coupleId = await createCouple(auth.currentUser, A, { type: 'lover' });
  const code = (await getDoc(doc(db, 'couples', coupleId))).data().inviteCode;
  await as(B);
  await joinWithCode(auth.currentUser, B, code, { type: 'lover' });
  await as(C);
  const friendCode = await ensureFriendCode(C.uid, {});
  await as(A);
  await sendFriendRequest(A.uid, A.nickname, friendCode);
  fid = friendshipId(A.uid, C.uid);
  await as(C);
  await acceptFriend(fid, C.uid, C.nickname);
  love = { kind: 'couple', ref: coupleId, members: [A.uid, B.uid] };
  gang = { kind: 'friend', ref: fid, members: [A.uid, C.uid] };
}, 60000);

describe('chat', () => {
  it('partner chat: send, unread, read, react, edit, star', async () => {
    await as(A);
    const id = await ensureChat(love);
    expect(await ensureChat(love)).toBe(id);
    const mid = await sendMessage(await chatOf(id), A.uid, { text: ' Saptiya? ' });
    await as(B);
    let chat = await chatOf(id);
    expect(chat.unread[B.uid]).toBe(1);
    expect(chat.last.text).toBe('Saptiya?');
    await markRead(id, B.uid);
    await react(id, await msg(id, mid), B.uid, '❤️');
    await star(id, await msg(id, mid), B.uid);
    expect((await starred(id, B.uid)).map((m) => m.id)).toEqual([mid]);
    await denied(() => updateDoc(doc(db, 'chats', id, 'messages', mid), { text: 'hacked', editedAt: Date.now() }));
    await denied(() => updateDoc(doc(db, 'chats', id, 'messages', mid), { [`reactions.${A.uid}`]: '😂' }));
    await denied(() => updateDoc(doc(db, 'chats', id), { [`read.${A.uid}`]: 1 }));
    await as(A);
    chat = await chatOf(id);
    expect(chat.read[B.uid]).toBeGreaterThan(0);
    expect(await editMessage(chat, await msg(id, mid), 'Saptiya da?')).toBe(true);
    expect((await chatOf(id)).last.text).toBe('Saptiya da?');
    expect((await msg(id, mid)).reactions[B.uid]).toBe('❤️');
  });

  it('nobody else can read or write it, or pretend to be someone', async () => {
    const id = chatIdFor('couple', coupleId);
    for (const u of [C, D]) {
      await as(u);
      await denied(() => getDoc(doc(db, 'chats', id)));
      await denied(() => getDocs(collection(db, 'chats', id, 'messages')));
      await denied(() => sendMessage({ id, members: love.members }, u.uid, { text: 'hi' }));
      await denied(() => ensureChat({ kind: 'friend', ref: friendshipId(u.uid, B.uid), members: [u.uid, B.uid] }));
    }
    await as(B);
    await denied(() => sendMessage({ id, members: love.members }, A.uid, { text: 'I am A' }));
  });

  it('1-time photo opens once, only for the other person', async () => {
    await as(A);
    const id = chatIdFor('couple', coupleId);
    const mid = await sendMessage(await chatOf(id), A.uid, { kind: 'photo', data: PHOTO, once: true });
    await denied(async () => loadChatMedia(id, await msg(id, mid)));
    await as(B);
    expect(await openOnce(id, await msg(id, mid))).toBe(PHOTO);
    expect((await msg(id, mid)).openedAt).toBeGreaterThan(0);
    await expect(openOnce(id, await msg(id, mid))).rejects.toThrow('already open');
  });

  it('time-lock message: words stay on the server until then', async () => {
    await as(A);
    const id = chatIdFor('couple', coupleId);
    const later = await sendMessage(await chatOf(id), A.uid, { text: 'Happy birthday', unlockAt: Date.now() + 3600000 });
    const mid = await sendMessage(await chatOf(id), A.uid, { text: 'Happy birthday', unlockAt: Date.now() + 1000 });
    expect((await chatOf(id)).last.text).not.toContain('birthday');
    await as(B);
    const m = await msg(id, mid);
    expect(JSON.stringify(m)).not.toContain('birthday');
    await denied(async () => loadChatMedia(id, await msg(id, later)));
    await new Promise((r) => { setTimeout(r, 2200); });
    expect(await loadChatMedia(id, m)).toBe('Happy birthday');
  });

  it('delete for everyone, delete for me, disappearing', async () => {
    await as(A);
    const id = chatIdFor('couple', coupleId);
    const mid = await sendMessage(await chatOf(id), A.uid, { kind: 'photo', data: PHOTO, text: 'secret' });
    await as(B);
    expect(await loadChatMedia(id, await msg(id, mid))).toBe(PHOTO);
    await denied(async () => deleteForAll(await chatOf(id), await msg(id, mid)));
    await hideForMe(id, await msg(id, mid), B.uid);
    expect(visibleMessages([await msg(id, mid)], await chatOf(id), B.uid)).toEqual([]);
    await as(A);
    await deleteForAll(await chatOf(id), await msg(id, mid));
    expect((await msg(id, mid)).text).toBe('');
    expect((await chatOf(id)).last.text).toBe('Message deleted');
    expect((await getDoc(doc(db, 'chats', id, 'media', mid))).exists()).toBe(false);

    await setDisappear(id, 86400000);
    const chat = { ...(await chatOf(id)), disappear: 1500 };
    const gone = await sendMessage(chat, A.uid, { kind: 'voice', data: 'data:audio/webm;base64,AA', secs: 3 });
    const list = [await msg(id, gone)];
    await as(B);
    await new Promise((r) => { setTimeout(r, 1600); });
    await denied(() => loadChatMedia(id, list[0]));
    expect(visibleMessages(list, chat, B.uid)).toEqual([]);
    expect(await cleanupMessages(await chatOf(id), list)).toBe(1);
    expect((await getDoc(doc(db, 'chats', id, 'messages', gone))).exists()).toBe(false);
    expect((await chatOf(id)).last).toBe(null);
    await setDisappear(id, 0);
  }, 20000);

  it('pause: only the one who asked can end it', async () => {
    await as(A);
    const id = chatIdFor('couple', coupleId);
    await startCool(id, A.uid);
    await as(B);
    await denied(() => endCool(id));
    await as(A);
    await endCool(id);
    expect((await chatOf(id)).cool).toBe(null);
  });

  it('friend chat works while friends, and becomes read-only after', async () => {
    await as(C);
    const id = await ensureChat(gang);
    await sendMessage(await chatOf(id), C.uid, { text: 'Machan' });
    await as(A);
    const mid = await sendMessage(await chatOf(id), A.uid, { text: 'Sollu da' });
    await as(B);
    await denied(() => getDoc(doc(db, 'chats', id)));
    await as(A);
    await removeFriend(fid);
    await denied(async () => sendMessage(await chatOf(id), A.uid, { text: 'hello?' }));
    await as(C);
    await denied(async () => sendMessage(await chatOf(id), C.uid, { text: 'hello?' }));
    await denied(async () => react(id, await msg(id, mid), C.uid, '🔥'));
    expect((await getDocs(collection(db, 'chats', id, 'messages'))).size).toBe(2);
    await markRead(id, C.uid).then(() => { throw new Error('unread must not change'); }, () => {});
    await setMuted(id, C.uid, true);
    // friends again for the next tests
    const code = await ensureFriendCode(C.uid, (await getDoc(doc(db, 'users', C.uid))).data());
    await as(A);
    await sendFriendRequest(A.uid, A.nickname, code);
    await as(C);
    await acceptFriend(fid, C.uid, C.nickname);
  });
});

describe('profile and stories', () => {
  it('photo and bio: friends and partner see them, strangers do not; bad values refused', async () => {
    await as(A);
    await savePhoto(A.uid, A.nickname, PHOTO);
    await saveBio(A.uid, A.nickname, ' Tea over coffee ');
    await denied(() => savePhoto(A.uid, A.nickname, 'https://evil.example/x.png'));
    await denied(() => setDoc(doc(db, 'publicProfiles', A.uid), { bio: 'x'.repeat(200) }, { merge: true }));
    for (const u of [B, C]) { await as(u); expect((await getDoc(doc(db, 'publicProfiles', A.uid))).data()).toMatchObject({ photo: PHOTO, bio: 'Tea over coffee' }); }
    await as(D);
    await denied(() => getDoc(doc(db, 'publicProfiles', A.uid)));
    // pointing my user doc at their room does not make me their partner
    await updateDoc(doc(db, 'users', D.uid), { coupleId });
    await denied(() => getDoc(doc(db, 'publicProfiles', A.uid)));
    await updateDoc(doc(db, 'users', D.uid), { coupleId: null });
  });

  it('a partner-only story stays between the two; views are for the owner', async () => {
    await as(A);
    const both = await postMoment(A.uid, { kind: 'text', text: 'Exam over!', audience: 'friends' });
    const secret = await postMoment(A.uid, { kind: 'photo', data: PHOTO, audience: 'partner' });
    const all = collection(db, 'publicProfiles', A.uid, 'stories');
    await as(B);
    expect((await getDocs(all)).size).toBe(2);
    expect((await loadMoment(A.uid, secret)).data).toBe(PHOTO);
    await viewMoment(A.uid, both, B.uid, '🔥');
    await as(C);
    await denied(() => getDocs(all));
    expect((await getDocs(query(all, where('audience', '==', 'friends')))).docs.map((d) => d.id)).toEqual([both]);
    expect((await loadMoment(A.uid, both)).text).toBe('Exam over!');
    await denied(() => loadMoment(A.uid, secret));
    await denied(() => viewMoment(A.uid, secret, C.uid));
    await viewMoment(A.uid, both, C.uid);
    await denied(() => getDocs(collection(db, 'publicProfiles', A.uid, 'stories', both, 'views')));
    await as(D);
    await denied(() => getDocs(query(all, where('audience', '==', 'friends'))));
    await denied(() => loadMoment(A.uid, both));
    await as(A);
    expect((await getDocs(collection(db, 'publicProfiles', A.uid, 'stories', both, 'views'))).size).toBe(2);
    await deleteMoment(A.uid, both);
    expect((await getDoc(doc(db, 'publicProfiles', A.uid, 'storyMedia', both))).exists()).toBe(false);
  });

  it('a finished story cannot be opened', async () => {
    await as(A);
    const b = writeBatch(db);
    const old = { audience: 'friends', expiresAt: Date.now() - 1000 };
    b.set(doc(db, 'publicProfiles', A.uid, 'stories', 'old'), { kind: 'text', at: Date.now() - 90000000, ...old });
    b.set(doc(db, 'publicProfiles', A.uid, 'storyMedia', 'old'), { text: 'late', data: null, bg: 'rose', ...old });
    await b.commit();
    await as(C);
    await denied(() => loadMoment(A.uid, 'old'));
  });
});

describe('leaving', () => {
  it('delete account removes my messages, not theirs', async () => {
    const id = chatIdFor('friend', fid);
    await as(C);
    await deleteMyAccount(C.password, null);
    await as(A);
    const left = (await getDocs(collection(db, 'chats', id, 'messages'))).docs.map((d) => d.data().from);
    expect(left).toEqual([A.uid]);
  });
  it('unpair removes the whole partner chat', async () => {
    await as(B);
    const id = chatIdFor('couple', coupleId);
    await sendMessage(await chatOf(id), B.uid, { kind: 'photo', data: PHOTO });
    await as(A);
    await unpairAndDeleteRoom(A.uid, { id: coupleId, ...normalizeCouple((await getDoc(doc(db, 'couples', coupleId))).data()) });
    expect((await getDoc(doc(db, 'chats', id))).exists()).toBe(false);
  });
});

describe('small helpers', () => {
  it('previews, links, edit window', () => {
    expect(previewOf({ kind: 'photo', once: true, text: 'x' })).toBe('① 1-time photo');
    expect(linkParts('see https://a.in/x now').map((p) => p.link)).toEqual([false, true, false]);
    expect(linkParts('javascript:alert(1)')[0].link).toBe(false);
    expect(canEdit({ from: 'a', kind: 'text', at: Date.now() - 16 * 60000 }, 'a')).toBe(false);
    expect(lastLine({ last: { at: 5 }, cleared: { a: 6 } }, 'a')).toBe(null);
  });
  it('phone notification hides the words unless the receiver asked for them', async () => {
    expect(previewFor({ kind: 'text', text: 'love you' }, false)).toBe(HIDDEN);
    expect(previewFor({ kind: 'text', text: 'love you' }, true)).toBe('love you');
    expect(previewFor({ kind: 'text', text: '', unlockAt: 5 }, true)).toBe(HIDDEN);
    const out = [];
    const io = { userOf: async () => ({ pushTokens: ['t'] }), nameOf: async () => 'Kutty', send: async (m) => { out.push(m); return { responses: [{ success: true }] }; }, forget: async () => {} };
    expect(await sendChatPush('c_1', { members: ['a', 'b'], muted: {} }, { from: 'a', kind: 'text', text: 'love you' }, io)).toBe(1);
    expect(out[0]).toMatchObject({ notification: { title: 'Kutty', body: HIDDEN }, data: { type: 'chat', chatId: 'c_1' } });
    // App lock on: no sender name, no words, even with the words turned on.
    await sendChatPush('c_1', { members: ['a', 'b'], muted: {} }, { from: 'a', kind: 'text', text: 'love you' }, { ...io, userOf: async () => ({ pushTokens: ['t'], quietPush: true, pushPreview: true }) });
    expect(out[1].notification).toEqual({ title: 'maamOo', body: 'Pudhu message' });
    expect(await sendChatPush('c_1', { members: ['a', 'b'], muted: { b: true } }, { from: 'a', kind: 'text', text: 'x' }, io)).toBe(0);
  });
});
