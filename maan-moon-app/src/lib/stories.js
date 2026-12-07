// Stories (diary) live in their own subcollection so the room document never hits Firestore's 1 MB limit.
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';

export function watchStories(coupleId, callback, max = 60) {
  const q = query(collection(db, 'couples', coupleId, 'stories'), orderBy('createdAt', 'desc'), limit(max));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => callback([]));
}

export function postStory(coupleId, { author, authorUid, mood, text }) {
  return addDoc(collection(db, 'couples', coupleId, 'stories'), {
    author, authorUid, mood: String(mood || '').trim().slice(0, 40), text: String(text || '').trim().slice(0, 2000), createdAt: Date.now(), reactions: {}
  });
}

export function toggleReaction(coupleId, story, emoji, slot) {
  const current = story.reactions?.[emoji] || [];
  const next = current.includes(slot) ? current.filter((s) => s !== slot) : [...current, slot];
  return updateDoc(doc(db, 'couples', coupleId, 'stories', story.id), { [`reactions.${emoji}`]: next });
}

export function deleteStory(coupleId, storyId) {
  return deleteDoc(doc(db, 'couples', coupleId, 'stories', storyId));
}
