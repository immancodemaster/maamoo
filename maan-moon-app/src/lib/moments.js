// 24 hour stories (WhatsApp Status / Instagram Story). The old shared diary is lib/stories.js.
// - publicProfiles/{uid}/stories/{id}               when, who may see it (no content in here)
// - publicProfiles/{uid}/stories/{id}/views/{uid}   who opened it, and their emoji; only the owner can read these
// - publicProfiles/{uid}/storyMedia/{id}            the photo or words; refused after 24 hours
import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';
import { createId } from './couple.js';

export const STORY_MS = 86400000;
export const MAX_STORY_TEXT = 300;
export const STORY_BGS = ['rose', 'moon', 'mint', 'sunset', 'night'];
const stories = (uid) => collection(db, 'publicProfiles', uid, 'stories');

export const liveStories = (list, now = Date.now()) => list.filter((s) => s.expiresAt > now).sort((a, b) => a.at - b.at);

export async function postMoment(uid, { kind, text = '', data = null, bg = 'rose', audience = 'friends' }, now = Date.now()) {
  const words = String(text).trim().slice(0, MAX_STORY_TEXT);
  if (kind === 'text' ? !words : !data) throw new Error('Add something first.');
  if (data && data.length > 900000) throw new Error('Photo is too big. Try another.');
  const id = createId('st');
  const expiresAt = now + STORY_MS;
  const batch = writeBatch(db);
  batch.set(doc(db, 'publicProfiles', uid, 'stories', id), { kind, audience, at: now, expiresAt });
  batch.set(doc(db, 'publicProfiles', uid, 'storyMedia', id), { text: words, data: data || null, bg, audience, expiresAt });
  await batch.commit();
  return id;
}

// A friend may only ask for the ones shared with friends; the rules refuse a wider question.
export function watchMoments(uid, asFriend, onData, onError) {
  const q = asFriend ? query(stories(uid), where('audience', '==', 'friends')) : stories(uid);
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

export async function loadMoment(uid, id) {
  const snap = await getDoc(doc(db, 'publicProfiles', uid, 'storyMedia', id));
  return snap.exists() ? snap.data() : null;
}

export const viewMoment = (owner, id, viewer, emoji = null) => setDoc(doc(db, 'publicProfiles', owner, 'stories', id, 'views', viewer), { at: Date.now(), emoji }, { merge: true });

export const watchViews = (owner, id, onData) => onSnapshot(collection(db, 'publicProfiles', owner, 'stories', id, 'views'),
  (snap) => onData(snap.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => b.at - a.at)), () => onData([]));

export async function deleteMoment(uid, id) {
  const views = await getDocs(collection(db, 'publicProfiles', uid, 'stories', id, 'views'));
  const batch = writeBatch(db);
  views.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'publicProfiles', uid, 'stories', id));
  batch.delete(doc(db, 'publicProfiles', uid, 'storyMedia', id));
  await batch.commit();
}

// The owner's phone removes finished stories the next time the app is open.
export async function cleanupMoments(uid, list, now = Date.now()) {
  for (const s of list.filter((x) => x.expiresAt <= now)) await deleteMoment(uid, s.id).catch(() => {});
}

export async function deleteAllMoments(uid) {
  const all = await getDocs(stories(uid));
  for (const d of all.docs) await deleteMoment(uid, d.id);
}

// Which stories I have opened, kept on this phone only (for the coloured ring).
const SEEN = 'maamoo.storySeen';
export function seenStories() {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN) || '[]')); } catch { return new Set(); }
}
export function markSeen(id) {
  const all = [...seenStories()].filter((x) => x !== id);
  try { localStorage.setItem(SEEN, JSON.stringify([...all, id].slice(-300))); } catch { /* private mode */ }
}
