// Your profile card: photo (DP) and a short bio, next to the nickname and level that friends already see.
// Lives in publicProfiles/{uid}; only you, your partner and accepted friends can read it.
import { doc, setDoc } from 'firebase/firestore';
import { db } from './firebase.js';

export const MAX_BIO = 140;
export const MAX_PHOTO = 80000;

// Square, centred, small enough to sit inside the profile doc.
export async function makeAvatar(dataUrl) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Could not open the photo. Try another.'));
    i.src = dataUrl;
  });
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  for (const [size, q] of [[360, 0.82], [360, 0.65], [256, 0.65], [192, 0.6]]) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    const out = canvas.toDataURL('image/jpeg', q);
    if (out.length <= MAX_PHOTO) return out;
  }
  throw new Error('Photo is too big. Try another.');
}

const save = (uid, nickname, patch) => setDoc(doc(db, 'publicProfiles', uid), { nickname, ...patch, updatedAt: Date.now() }, { merge: true });
export const savePhoto = (uid, nickname, photo) => save(uid, nickname, { photo: photo || null });
export const saveBio = (uid, nickname, bio) => save(uid, nickname, { bio: String(bio || '').trim().slice(0, MAX_BIO) });
