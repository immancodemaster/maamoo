// Auth, user profile, pairing (invite codes) and account deletion.
import {
  createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, onAuthStateChanged,
  reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut
} from 'firebase/auth';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, writeBatch
} from 'firebase/firestore';
import { stopPush } from './push.js';
import { auth, db } from './firebase.js';
import { createId, emptyCouple, normalizeCouple, otherSlot, slotForUid } from './couple.js';
import { deleteFriendData, publishBond } from './friends.js';
import { leaveAllGangs } from './gangs.js';
import { googleConfirm, usesPassword } from './googleLogin.js';
import { deleteAllMovies } from './movies.js';
import { deleteAllStamps } from './stamps.js';
import { deleteCoupleChat } from './chat.js';
import { cleanRelation } from './relations.js';

const notReady = () => new Error('Firebase is not configured. Copy .env.example to .env and fill in your Firebase keys.');

export function watchAuth(callback) {
  if (!auth) { callback(null); return () => {}; }
  return onAuthStateChanged(auth, callback);
}

export function watchUserDoc(uid, callback) {
  // Without internet an unread document looks like a missing one: wait for the server before saying there is none.
  return onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true }, (snap) => { if (snap.exists() || !snap.metadata.fromCache) callback(snap.exists() ? snap.data() : null); }, () => callback(null));
}

export async function signUp(email, password) {
  if (!auth) throw notReady();
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function logIn(email, password) {
  if (!auth) throw notReady();
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function logOut() {
  if (!auth) return;
  await stopPush();
  await signOut(auth);
}

export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim());

export async function saveUserProfile(uid, { nickname, gender, theme }) {
  const clean = String(nickname || '').trim().slice(0, 24);
  if (!clean) throw new Error('Add a nickname.');
  await setDoc(doc(db, 'users', uid), { nickname: clean, gender: gender || 'other', theme: theme || 'rose', updatedAt: Date.now() }, { merge: true });
}

// ---------- pairing ----------
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I confusion
const makeCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');

const roomProfile = (userDoc, relation) => {
  const rel = cleanRelation(relation);
  if (!rel) throw new Error('Pick who they are to you first.');
  return { nickname: userDoc.nickname, gender: userDoc.gender || 'other', theme: userDoc.theme || 'rose', relation: rel };
};

// relation = how I see the person I'm inviting ({ type, label? } from relations.js).
export async function createCouple(user, userDoc, relation) {
  const profile = roomProfile(userDoc, relation);
  const coupleId = createId('couple');
  await setDoc(doc(db, 'couples', coupleId), emptyCouple(user.uid, profile));
  await updateDoc(doc(db, 'users', user.uid), { coupleId });
  await createInvite(coupleId, user.uid);
  return coupleId;
}

export async function createInvite(coupleId, uid) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeCode();
    try {
      // setDoc on an existing code is an "update", which the rules forbid → retry with a new code.
      await setDoc(doc(db, 'invites', code), { coupleId, createdBy: uid, createdAt: Date.now() });
      await updateDoc(doc(db, 'couples', coupleId), { inviteCode: code });
      return code;
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
  return null;
}

export async function joinWithCode(user, userDoc, rawCode, relation) {
  const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 6) throw new Error('An invite code has 6 letters.');
  const profile = roomProfile(userDoc, relation);
  const invite = await getDoc(doc(db, 'invites', code));
  if (!invite.exists()) throw new Error('Code not found. Check with your partner.');
  const { coupleId } = invite.data();
  try {
    // We can't read the room before joining (rules), so this is a blind, rule-checked update:
    // allowed only when the room has exactly one member and we add ourselves as partnerB.
    await updateDoc(doc(db, 'couples', coupleId), {
      members: arrayUnion(user.uid),
      'slots.partnerB': user.uid,
      'profiles.partnerB': profile,
      updatedAt: Date.now()
    });
  } catch {
    throw new Error('This room is full, or the code expired.');
  }
  await updateDoc(doc(db, 'users', user.uid), { coupleId });
  await deleteDoc(doc(db, 'invites', code)).catch(() => {});
  return coupleId;
}

export async function cancelInvite(code) {
  if (code) await deleteDoc(doc(db, 'invites', code)).catch(() => {});
}

// ---------- deletion ----------
async function deleteCoupleData(coupleId, inviteCode) {
  const stories = await getDocs(collection(db, 'couples', coupleId, 'stories'));
  let batch = writeBatch(db);
  let count = 0;
  for (const story of stories.docs) {
    batch.delete(story.ref);
    count += 1;
    if (count % 400 === 0) { await batch.commit(); batch = writeBatch(db); }
  }
  await batch.commit();
  // Snaps: the media docs can't be listed, so delete them by the snap ids.
  // `closing` lets the poster delete their own snaps too, only while the room is being removed.
  await updateDoc(doc(db, 'couples', coupleId), { closing: true });
  const snaps = await getDocs(collection(db, 'couples', coupleId, 'snaps'));
  for (let i = 0; i < snaps.docs.length; i += 200) {
    const b = writeBatch(db);
    snaps.docs.slice(i, i + 200).forEach((s) => {
      b.delete(s.ref);
      b.delete(doc(db, 'couples', coupleId, 'snapMedia', s.id));
    });
    await b.commit();
  }
  await deleteAllMovies(coupleId);
  await deleteAllStamps(coupleId);
  await deleteCoupleChat(coupleId);
  await cancelInvite(inviteCode);
  await deleteDoc(doc(db, 'couples', coupleId));
}

// Deletes the room at once: a room nobody joined, or one whose 7 days are over. Accounts stay.
export async function unpairAndDeleteRoom(uid, couple) {
  if (couple?.id) await deleteCoupleData(couple.id, couple.inviteCode);
  await updateDoc(doc(db, 'users', uid), { coupleId: null });
  await publishBond(uid, null).catch(() => {});
}

// ---------- 7-day hold after Unpair ----------
// couple.closed = { by: slot, at, deleteAt, back: { slot: true } }. Nobody can add anything to a closed room,
// both can still read and download it, and it opens again only when both say so.
// There is no server job: the room is removed when either of them opens the app after deleteAt.
export const HOLD_DAYS = 7;

export async function closeRoom(uid, couple) {
  const at = Date.now();
  await updateDoc(doc(db, 'couples', couple.id), { closed: { by: slotForUid(couple, uid), at, deleteAt: at + HOLD_DAYS * 86400000, back: {} }, updatedAt: at });
  await publishBond(uid, null).catch(() => {});
}

// Returns true when that opened the room.
export async function askReopen(uid, couple, yes = true) {
  const me = slotForUid(couple, uid);
  const open = yes && couple.closed.back?.[otherSlot(me)] === true;
  await updateDoc(doc(db, 'couples', couple.id), open ? { closed: null, updatedAt: Date.now() } : { [`closed.back.${me}`]: yes });
  return open;
}

// Step out of a closed room to start a new one. It stays reachable from the start screen until deleteAt.
export async function leaveClosedRoom(uid, couple) {
  await askReopen(uid, { ...couple, closed: { ...couple.closed, back: {} } }, false);
  await updateDoc(doc(db, 'users', uid), { coupleId: null, heldRooms: arrayUnion({ id: couple.id, deleteAt: couple.closed.deleteAt }) });
}
export const openHeldRoom = (uid, held) => updateDoc(doc(db, 'users', uid), { coupleId: held.id, heldRooms: arrayRemove(held) });

// Rooms I stepped out of: remove the ones whose 7 days are over.
export async function clearHeldRooms(uid, heldRooms = [], now = Date.now(), all = false) {
  for (const held of heldRooms) {
    if (!all && now < held.deleteAt) continue;
    try {
      const snap = await getDoc(doc(db, 'couples', held.id));
      if (snap.exists() && snap.data().closed) await deleteCoupleData(held.id, snap.data().inviteCode);
    } catch (error) {
      if (error?.code !== 'permission-denied') continue; // offline: try again next time. Refused = already gone.
    }
    await updateDoc(doc(db, 'users', uid), { heldRooms: arrayRemove(held) });
  }
}

// Google Play requires in-app account deletion. Deletes room + profile + login.
export async function deleteMyAccount(password, couple) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in.');
  if (usesPassword(user)) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  else await googleConfirm(user);
  if (couple?.id) await deleteCoupleData(couple.id, couple.inviteCode).catch(() => {});
  await stopPush();
  const profile = await getDoc(doc(db, 'users', user.uid)).catch(() => null);
  await clearHeldRooms(user.uid, profile?.data()?.heldRooms, Date.now(), true).catch(() => {});
  await leaveAllGangs(user.uid).catch(() => {});
  await deleteFriendData(user.uid, profile?.data()?.friendCode);
  await deleteDoc(doc(db, 'users', user.uid)).catch(() => {});
  await deleteUser(user);
}

// ---------- one-time import from the old single-document "rooms" app ----------
export async function importLegacyRoom(roomId, couple, myUid) {
  // The rules refuse a room that is missing or that you aren't in; both look the same from here.
  const snap = await getDoc(doc(db, 'rooms', roomId.trim())).catch((e) => { if (e.code !== 'permission-denied') throw e; });
  if (!snap?.exists()) throw new Error('Old room not found, or your account is not in it. Check the room ID.');
  const old = snap.data();
  const oldSlots = old.partnerSlots || {};
  // Map old slot → new slot using the uid (same Firebase project = same accounts).
  const slotMap = {};
  ['partnerA', 'partnerB'].forEach((oldSlot) => {
    const uid = oldSlots[oldSlot];
    const newSlot = Object.keys(couple.slots).find((s) => couple.slots[s] === uid);
    if (newSlot) slotMap[oldSlot] = newSlot;
  });
  if (!Object.keys(slotMap).length) throw new Error('Your account is not in this old room.');
  ['partnerA', 'partnerB'].forEach((s) => { if (!slotMap[s]) slotMap[s] = Object.values(slotMap)[0] === 'partnerA' ? 'partnerB' : 'partnerA'; });
  const ms = (v) => (v === 'maan' ? slotMap.partnerA : v === 'moon' ? slotMap.partnerB : slotMap[v] || v);
  const fix = (item) => {
    const out = { ...item };
    ['proposedBy', 'proposedFor', 'createdBy', 'loggedBy', 'against', 'author', 'target', 'actor'].forEach((k) => { if (out[k]) out[k] = ms(out[k]); });
    delete out.game;
    if (out.status === 'game') out.status = 'pending';
    if (out.status === 'claimed_completed') out.status = 'claimed';
    return out;
  };
  const ref = doc(db, 'couples', couple.id);
  const current = normalizeCouple((await getDoc(ref)).data());
  const remapLists = (obj = {}) => ({
    partnerA: [...(current.crimeLists.partnerA || []), ...((obj[Object.keys(slotMap).find((k) => slotMap[k] === 'partnerA')] || []).map(fix))],
    partnerB: [...(current.crimeLists.partnerB || []), ...((obj[Object.keys(slotMap).find((k) => slotMap[k] === 'partnerB')] || []).map(fix))]
  });
  await updateDoc(ref, {
    proposals: [...current.proposals, ...(old.proposals || []).filter((p) => !p.id?.includes('seed')).map(fix)],
    crimeLists: remapLists(old.crimeLists),
    loggedCrimes: [...current.loggedCrimes, ...(old.loggedCrimes || []).filter((p) => !p.id?.includes('seed')).map(fix)],
    pickupLines: [...current.pickupLines, ...(old.pickupLines || []).filter((p) => !p.id?.includes('seed')).map((l) => ({ ...fix(l), loved: l.rating === 'positive', punchline: l.punchline || l.reply || '' }))],
    dreams: [...current.dreams, ...(old.dreams || [])],
    bonus: { partnerA: (current.bonus.partnerA || 0) + (old.bonus?.[Object.keys(slotMap).find((k) => slotMap[k] === 'partnerA')] || 0), partnerB: (current.bonus.partnerB || 0) + (old.bonus?.[Object.keys(slotMap).find((k) => slotMap[k] === 'partnerB')] || 0) },
    importedFrom: roomId,
    updatedAt: Date.now()
  });
  const stories = (old.stories || []).filter((s) => !s.id?.includes('seed'));
  for (let i = 0; i < stories.length; i += 400) {
    const batch = writeBatch(db);
    stories.slice(i, i + 400).forEach((s) => {
      batch.set(doc(db, 'couples', couple.id, 'stories', s.id || createId('s')), { author: ms(s.author), authorUid: myUid, mood: String(s.mood || '').slice(0, 40), text: String(s.text || '').slice(0, 2000), createdAt: s.createdAt || Date.now(), reactions: {} });
    });
    await batch.commit();
  }
  return { stories: stories.length, proposals: (old.proposals || []).length };
}
