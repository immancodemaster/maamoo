// Passport photos and voice clips: couples/{id}/stamps/{questId_slot}, one per person per quest.
// They stay until either of you removes them or the room is deleted.
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';
import { MAX_MEDIA_CHARS } from './snaps.js';

const ref = (coupleId, questId, slot) => doc(db, 'couples', coupleId, 'stamps', `${questId}_${slot}`);

export async function saveStampMedia(coupleId, questId, slot, authorUid, kind, data) {
  if (!data || data.length > MAX_MEDIA_CHARS) throw new Error('File is too big.');
  await setDoc(ref(coupleId, questId, slot), { questId, author: slot, authorUid, kind, data, createdAt: Date.now() });
}
export async function loadStampMedia(coupleId, questId, slot) {
  const snap = await getDoc(ref(coupleId, questId, slot));
  return snap.exists() ? snap.data() : null;
}
export const removeStampMedia = (coupleId, questId, slot) => deleteDoc(ref(coupleId, questId, slot));

export async function deleteAllStamps(coupleId) {
  const all = await getDocs(collection(db, 'couples', coupleId, 'stamps'));
  for (let i = 0; i < all.docs.length; i += 200) {
    const b = writeBatch(db);
    all.docs.slice(i, i + 200).forEach((d) => b.delete(d.ref));
    await b.commit();
  }
}
