// Chat: one-to-one messages with your partner and with friends.
// - chats/{chatId}                 who is in it, last message, unread counts, read / typing times, settings
// - chats/{chatId}/messages/{id}   one doc per message (text lives here)
// - chats/{chatId}/media/{id}      photo or voice as a data URL (< 900 KB), or the text of a time-locked message.
//                                  The rules refuse it before unlockAt, after expiresAt, and once a 1-time photo was opened.
// chatId = "c_<coupleId>" for the partner chat, "f_<friendshipId>" for a friend.
import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, increment, limit, onSnapshot, orderBy, query, setDoc, updateDoc, where, writeBatch
} from 'firebase/firestore';
import { db } from './firebase.js';
import { readUnlocked } from './freshRead.js';
import { createId } from './couple.js';

export const MAX_TEXT = 2000;
export const MAX_MEDIA = 900000;
export const EDIT_MS = 15 * 60000;
export const VOICE_LIMIT_MS = 60000;
export const COOL_MS = 15 * 60000;
export const REACTIONS = ['❤️', '😂', '🥺', '😮', '🔥', '👍'];
export const DISAPPEAR = [
  { value: 0, label: 'Off' },
  { value: 86400000, label: '24 hours' },
  { value: 7 * 86400000, label: '7 days' }
];
export const THEMES = ['plain', 'rose', 'moon', 'mint', 'sunset', 'night'];
export const STICKERS = [
  { id: 'love', emoji: '💘', text: 'Love you' }, { id: 'miss', emoji: '🌙', text: 'Miss you' },
  { id: 'sorry', emoji: '🥺', text: 'Sorry da' }, { id: 'angry', emoji: '😤', text: 'Kovam!' },
  { id: 'ate', emoji: '🍛', text: 'Saptiya?' }, { id: 'loosu', emoji: '🤪', text: 'Loosu' },
  { id: 'sleep', emoji: '😴', text: 'Thookam varudhu' }, { id: 'hug', emoji: '🤗', text: 'Oru hug' },
  { id: 'mass', emoji: '😎', text: 'Mass!' }, { id: 'lol', emoji: '😂', text: 'Mudiyala' },
  { id: 'come', emoji: '🏃', text: 'Seekiram vaa' }, { id: 'gn', emoji: '✨', text: 'Good night' }
];
export const stickerOf = (id) => STICKERS.find((s) => s.id === id) || { id, emoji: '✨', text: '' };

export const chatIdFor = (kind, ref) => `${kind === 'couple' ? 'c' : 'f'}_${ref}`;
const chatRef = (id) => doc(db, 'chats', id);
const messageRef = (id, mid) => doc(db, 'chats', id, 'messages', mid);
const mediaRef = (id, mid) => doc(db, 'chats', id, 'media', mid);

// ---------- pure helpers ----------
export const isGone = (m, now = Date.now()) => Boolean(m?.expiresAt) && now >= m.expiresAt;
export const isLocked = (m, now = Date.now()) => Boolean(m?.unlockAt) && now < m.unlockAt;
export const canEdit = (m, uid, now = Date.now()) => m.from === uid && m.kind === 'text' && !m.deleted && !m.unlockAt && now - m.at < EDIT_MS;

// One line for the chat list and for quotes. Never gives away a locked message or a 1-time photo.
export function previewOf(m) {
  if (!m) return '';
  if (m.deleted) return 'Message deleted';
  if (m.unlockAt) return '⏳ Time-lock message';
  if (m.kind === 'photo') return m.once ? '① 1-time photo' : `📷 ${m.text || 'Photo'}`;
  if (m.kind === 'voice') return '🎤 Voice message';
  if (m.kind === 'sticker') { const s = stickerOf(m.text); return `${s.emoji} ${s.text}`; }
  return String(m.text || '').replace(/\s+/g, ' ').slice(0, 100);
}

export function visibleMessages(list, chat, uid, now = Date.now()) {
  const cleared = chat?.cleared?.[uid] || 0;
  return list.filter((m) => m.at > cleared && !m.hidden?.[uid] && !isGone(m, now));
}

export const unreadOf = (chat, uid) => chat?.unread?.[uid] || 0;
export const lastLine = (chat, uid, now = Date.now()) => {
  const l = chat?.last;
  if (!l || isGone(l, now) || l.at <= (chat.cleared?.[uid] || 0)) return null;
  return l;
};

// Text split into plain parts and https links, so a link can be tapped.
export const linkParts = (text) => String(text || '').split(/(https?:\/\/[^\s<>"']+)/g).filter(Boolean)
  .map((t) => ({ text: t, link: /^https?:\/\//.test(t) }));

// ---------- chat doc ----------
export function newChat(kind, ref, members) {
  return {
    kind, ref, members: kind === 'friend' ? [...members].sort() : members,
    last: null, unread: {}, read: {}, typing: {}, muted: {}, cleared: {}, theme: 'plain', disappear: 0, pin: null, cool: null, createdAt: Date.now()
  };
}

// The chat doc is made the first time either person opens it.
export async function ensureChat({ kind, ref, members }) {
  const id = chatIdFor(kind, ref);
  const there = await getDoc(chatRef(id));
  if (there.exists()) return id;
  try {
    await setDoc(chatRef(id), newChat(kind, ref, members));
  } catch (error) {
    // Both opened it at the same moment: theirs won.
    if (!(await getDoc(chatRef(id))).exists()) throw error;
  }
  return id;
}

export const watchChat = (id, onData, onError) => onSnapshot(chatRef(id), (s) => onData(s.exists() ? { id: s.id, ...s.data() } : null), onError);

export function watchMessages(id, max, onData, onError) {
  return onSnapshot(query(collection(db, 'chats', id, 'messages'), orderBy('at', 'desc'), limit(max)), { includeMetadataChanges: true },
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data(), sending: d.metadata.hasPendingWrites })).reverse()), onError);
}

const mine = (key, uid, value) => (id) => updateDoc(chatRef(id), { [`${key}.${uid}`]: value });
export const markRead = (id, uid) => updateDoc(chatRef(id), { [`read.${uid}`]: Date.now(), [`unread.${uid}`]: 0 });
export const setTyping = (id, uid, on) => mine('typing', uid, on ? Date.now() : 0)(id);
export const setMuted = (id, uid, on) => mine('muted', uid, on ? true : deleteField())(id);
export const clearChat = (id, uid) => updateDoc(chatRef(id), { [`cleared.${uid}`]: Date.now(), [`unread.${uid}`]: 0 });
export const setTheme = (id, theme) => updateDoc(chatRef(id), { theme: THEMES.includes(theme) ? theme : 'plain' });
export const setDisappear = (id, ms) => updateDoc(chatRef(id), { disappear: DISAPPEAR.some((d) => d.value === ms) ? ms : 0 });
export const pinMessage = (id, m) => updateDoc(chatRef(id), { pin: m ? { id: m.id, text: previewOf(m) } : null });
// "Konjam neram kudu": a 15 minute pause either partner can call. Only the one who asked can end it early.
export const startCool = (id, uid) => updateDoc(chatRef(id), { cool: { by: uid, until: Date.now() + COOL_MS } });
export const endCool = (id) => updateDoc(chatRef(id), { cool: null });

// ---------- messages ----------
// msg: { kind, text, data, once, unlockAt, replyTo, secs, story, forwarded }
export async function sendMessage(chat, from, msg, now = Date.now()) {
  const kind = msg.kind || 'text';
  const text = String(msg.text || '').trim().slice(0, MAX_TEXT);
  const unlockAt = msg.unlockAt || null;
  if (kind === 'text' && !text) return null;
  if (unlockAt && (kind !== 'text' || unlockAt <= now)) throw new Error('Varra neram onnu select pannunga.');
  if (['photo', 'voice'].includes(kind) && (!msg.data || msg.data.length > MAX_MEDIA)) throw new Error('File is too big.');
  const once = kind === 'photo' && Boolean(msg.once);
  const id = createId('m');
  const expiresAt = chat.disappear ? Math.max(now, unlockAt || 0) + chat.disappear : null;
  const m = {
    from, kind, text: unlockAt ? '' : text, at: now, replyTo: msg.replyTo || null, once, unlockAt, expiresAt,
    secs: kind === 'voice' ? Math.round(msg.secs || 0) : null, story: msg.story || null, forwarded: Boolean(msg.forwarded),
    reactions: {}, stars: {}, hidden: {}, editedAt: null, deleted: false, openedAt: null
  };
  const data = unlockAt ? text : msg.data;
  const batch = writeBatch(db);
  batch.set(messageRef(chat.id, id), m);
  if (data && kind !== 'sticker') batch.set(mediaRef(chat.id, id), { from, data, once, unlockAt, expiresAt });
  const patch = { last: { id, from, at: now, expiresAt, text: previewOf(m) }, [`read.${from}`]: now, [`unread.${from}`]: 0, [`typing.${from}`]: 0 };
  chat.members.filter((u) => u !== from).forEach((u) => { patch[`unread.${u}`] = increment(1); });
  batch.update(chatRef(chat.id), patch);
  await batch.commit();
  return id;
}

export const replyInfo = (m) => ({ id: m.id, from: m.from, text: previewOf(m) });

export const react = (id, m, uid, emoji) => updateDoc(messageRef(id, m.id), { [`reactions.${uid}`]: m.reactions?.[uid] === emoji ? deleteField() : emoji });
export const star = (id, m, uid) => updateDoc(messageRef(id, m.id), { [`stars.${uid}`]: m.stars?.[uid] ? deleteField() : true });
export const hideForMe = (id, m, uid) => updateDoc(messageRef(id, m.id), { [`hidden.${uid}`]: true });

export async function starred(id, uid) {
  const snap = await getDocs(query(collection(db, 'chats', id, 'messages'), where(`stars.${uid}`, '==', true)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => !m.deleted && !m.hidden?.[uid] && !isGone(m)).sort((a, b) => b.at - a.at);
}

const isLast = (chat, m) => chat.last?.id === m.id;
const isPinned = (chat, m) => chat.pin?.id === m.id;

export async function editMessage(chat, m, text) {
  const clean = String(text || '').trim().slice(0, MAX_TEXT);
  if (!clean || clean === m.text) return false;
  const batch = writeBatch(db);
  batch.update(messageRef(chat.id, m.id), { text: clean, editedAt: Date.now() });
  const patch = {};
  if (isLast(chat, m)) patch.last = { ...chat.last, text: previewOf({ ...m, text: clean }) };
  if (isPinned(chat, m)) patch.pin = { id: m.id, text: previewOf({ ...m, text: clean }) };
  if (Object.keys(patch).length) batch.update(chatRef(chat.id), patch);
  await batch.commit();
  return true;
}

// Delete for everyone: the words and the file go, a "deleted" line stays.
export async function deleteForAll(chat, m) {
  const batch = writeBatch(db);
  batch.update(messageRef(chat.id, m.id), { text: '', deleted: true, replyTo: null, story: null });
  batch.delete(mediaRef(chat.id, m.id));
  const patch = {};
  if (isLast(chat, m)) patch.last = { ...chat.last, text: 'Message deleted' };
  if (isPinned(chat, m)) patch.pin = null;
  if (Object.keys(patch).length) batch.update(chatRef(chat.id), patch);
  await batch.commit();
}

const cache = new Map();
export async function loadChatMedia(id, m) {
  const key = `${id}/${m.id}`;
  if (cache.has(key)) return cache.get(key);
  const snap = await readUnlocked(mediaRef(id, m.id), m.unlockAt);
  const data = snap.exists() ? snap.data().data : null;
  if (data && !m.once) {
    cache.set(key, data);
    if (cache.size > 40) cache.delete(cache.keys().next().value);
  }
  return data;
}

// A 1-time photo: fetched, then removed from the server before it is shown.
export async function openOnce(id, m) {
  const data = await loadChatMedia(id, m);
  if (!data) throw new Error('Idhu already open aagiduchu.');
  const batch = writeBatch(db);
  batch.update(messageRef(id, m.id), { openedAt: Date.now() });
  batch.delete(mediaRef(id, m.id));
  await batch.commit();
  return data;
}

// Remove disappearing messages whose time is over. Runs when either person opens the chat.
export async function cleanupMessages(chat, list, now = Date.now()) {
  const gone = list.filter((m) => isGone(m, now));
  for (let i = 0; i < gone.length; i += 200) {
    const batch = writeBatch(db);
    gone.slice(i, i + 200).forEach((m) => { batch.delete(messageRef(chat.id, m.id)); batch.delete(mediaRef(chat.id, m.id)); });
    await batch.commit().catch(() => {});
  }
  const patch = {};
  if (isGone(chat.last, now)) patch.last = null;
  if (chat.pin && gone.some((m) => m.id === chat.pin.id)) patch.pin = null;
  if (Object.keys(patch).length) await updateDoc(chatRef(chat.id), patch).catch(() => {});
  return gone.length;
}

async function deleteMessages(id, docs) {
  for (let i = 0; i < docs.length; i += 200) {
    const batch = writeBatch(db);
    docs.slice(i, i + 200).forEach((d) => { batch.delete(d.ref); batch.delete(mediaRef(id, d.id)); });
    await batch.commit();
  }
}

// The room is being removed (couple.closing is already true): everything in the partner chat goes.
export async function deleteCoupleChat(coupleId) {
  const id = chatIdFor('couple', coupleId);
  if (!(await getDoc(chatRef(id))).exists()) return;
  await deleteMessages(id, (await getDocs(collection(db, 'chats', id, 'messages'))).docs);
  await deleteDoc(chatRef(id));
}

// Account deletion: my messages leave every chat. What the other person wrote stays theirs.
export async function deleteMyMessages(uid) {
  const chats = await getDocs(query(collection(db, 'chats'), where('members', 'array-contains', uid)));
  for (const c of chats.docs) {
    await deleteMessages(c.id, (await getDocs(query(collection(db, 'chats', c.id, 'messages'), where('from', '==', uid)))).docs);
    await updateDoc(c.ref, { last: null, pin: null }).catch(() => {});
  }
}
