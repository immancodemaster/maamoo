// Old diary entries and kept snaps for "On this day". Read once when the page opens.
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from './firebase.js';
import { localDay } from './couple.js';

export async function loadMemories(coupleId, max = 200) {
  const [stories, kept] = await Promise.all([
    getDocs(query(collection(db, 'couples', coupleId, 'stories'), orderBy('createdAt', 'asc'), limit(max))),
    getDocs(query(collection(db, 'couples', coupleId, 'snaps'), where('kept', '==', true), limit(max)))
  ]);
  return [
    ...stories.docs.map((d) => ({ id: d.id, type: 'story', day: localDay(d.data().createdAt), author: d.data().author, mood: d.data().mood, text: d.data().text })),
    ...kept.docs.filter((d) => !d.data().replyTo).map((d) => ({ id: d.id, type: 'snap', day: localDay(d.data().createdAt), author: d.data().author, snap: { id: d.id, ...d.data() } }))
  ];
}
