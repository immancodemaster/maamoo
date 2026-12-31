// Friends: people outside your room you can add with a friend code.
// - friendCodes/{code}      : code → uid (anyone signed in can look up one code)
// - friendships/{a_b}       : one doc per pair (uids sorted), pending → accepted, plus pokes
// - publicProfiles/{uid}    : small card your friends can see (nickname, bond, level, streak)
// Rooms stay private: friends never read your room, only your public card.
import {
  collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, setDoc, updateDoc, where, writeBatch
} from 'firebase/firestore';
import { db } from './firebase.js';
import { deleteMyMessages } from './chat.js';
import { deleteAllMoments } from './moments.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');

export const POKES = ['👋', '🔥', '😂', '💘', '🫣', '👀'];

export const friendshipId = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
export const cleanCode = (raw) => String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

// Every user gets one permanent friend code, created the first time it is needed.
export async function ensureFriendCode(uid, userDoc) {
  if (userDoc?.friendCode) return userDoc.friendCode;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeCode();
    try {
      // setDoc on an existing code is an update, which the rules refuse → retry with another code.
      await setDoc(doc(db, 'friendCodes', code), { uid, createdAt: Date.now() });
      await updateDoc(doc(db, 'users', uid), { friendCode: code });
      return code;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
  return null;
}

export async function sendFriendRequest(me, myName, rawCode) {
  const code = cleanCode(rawCode);
  if (code.length !== 6) throw new Error('Friend code 6 letters irukkanum.');
  const snap = await getDoc(doc(db, 'friendCodes', code));
  if (!snap.exists()) throw new Error('Friend code not found.');
  const other = snap.data().uid;
  if (other === me) throw new Error('That is your own code 😅');
  const id = friendshipId(me, other);
  const ref = doc(db, 'friendships', id);
  try {
    await setDoc(ref, {
      members: [me, other].sort(),
      requestedBy: me,
      status: 'pending',
      names: { [me]: myName },
      pokes: {},
      createdAt: Date.now()
    });
    return { id, status: 'sent' };
  } catch {
    // Already exists: either they asked us first (accept it) or we are already linked.
    const existing = await getDoc(ref).catch(() => null);
    if (!existing?.exists()) throw new Error('Could not send the request. Try again later.');
    const data = existing.data();
    if (data.status === 'accepted') throw new Error('You are already friends.');
    if (data.requestedBy === me) throw new Error('Request already sent.');
    await acceptFriend(id, me, myName);
    return { id, status: 'accepted' };
  }
}

export const acceptFriend = (id, me, myName) => updateDoc(doc(db, 'friendships', id), {
  status: 'accepted',
  acceptedAt: Date.now(),
  [`names.${me}`]: myName
});

export const removeFriend = (id) => deleteDoc(doc(db, 'friendships', id));

export const pokeFriend = (id, me, emoji) => updateDoc(doc(db, 'friendships', id), {
  [`pokes.${me}`]: { emoji: POKES.includes(emoji) ? emoji : '👋', at: Date.now() }
});

export function watchFriendships(uid, onData, onError = () => {}) {
  const q = query(collection(db, 'friendships'), where('members', 'array-contains', uid));
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

export function watchPublicProfile(uid, onData) {
  return onSnapshot(doc(db, 'publicProfiles', uid), (snap) => onData(snap.exists() ? snap.data() : null), () => onData(null));
}

export const publishPublicProfile = (uid, card) => setDoc(doc(db, 'publicProfiles', uid), { ...card, updatedAt: Date.now() }, { merge: true });

// Account deletion: remove every trace in the friends system.
export async function deleteFriendData(uid, friendCode) {
  await deleteMyMessages(uid).catch(() => {});
  await deleteAllMoments(uid).catch(() => {});
  const mine = await getDocs(query(collection(db, 'friendships'), where('members', 'array-contains', uid))).catch(() => null);
  if (mine?.docs.length) {
    const batch = writeBatch(db);
    mine.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit().catch(() => {});
  }
  await deleteDoc(doc(db, 'publicProfiles', uid)).catch(() => {});
  if (friendCode) await deleteDoc(doc(db, 'friendCodes', friendCode)).catch(() => {});
}
