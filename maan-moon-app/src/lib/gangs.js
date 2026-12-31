// Gang room: 3 to 8 friends. gangs/{id} holds the gang, its rules, votes and weekly dares.
// gangs/{id}/steps/{week_uid}: one 10 second step video per person per week. You can open the others' only after posting yours.
// Only friends can be invited, everyone joins by themselves, and nobody but the owner can remove someone else.
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, runTransaction, setDoc, where
} from 'firebase/firestore';
import { db } from './firebase.js';
import { createId, localDay, weekOf } from './couple.js';
import { hashText } from './small.js';
import { MAX_MEDIA_CHARS } from './snaps.js';

export const GANG_MIN = 3;
export const GANG_MAX = 8;
export const STEP_MS = 10000;
export const VOTE_MS = 24 * 3600000;

export const GANG_DARES = [
  ['📸', 'Oru pazhaya school / college photo anupunga. Yaaru semma-ah maaritaanga nu sollunga.'],
  ['🎤', 'Ellaarum ore paattu, aalukku oru line. Voice note-la.'],
  ['🍜', 'Indha vaaram oru pudhu saapadu. 10-ku mark kudunga.'],
  ['📞', 'Romba naal pesaadha oru friend-ku call pannunga.'],
  ['😂', 'Aalukku oru mokka joke. Yaarum sirikala-na thirumba.'],
  ['🚶', '20 nimisham nadanga. Vazhila paatha oru azhagaana vishayam sollunga.'],
  ['🎬', 'Namma gang-ku oru padam title vainga. Yaaru enna role?'],
  ['📚', 'Oru naal reels illa. Yaaru mudichaanga?'],
  ['💛', 'Gang-la oruthar pathi oru nalla vishayam sollunga.'],
  ['🧹', 'Un room before / after photo. Best cleaning yaaru?'],
  ['🎨', 'Kanna moodi pakkathula irukkavanga moonjiya varainga.'],
  ['🌅', 'Oru naal sunrise paarunga. Proof photo venum.']
];
export const GANG_STEPS = ['Kuthu 2-step', 'Robot walk', 'Slow motion entry', 'Mass hero walk', 'Kaal thattu, kai thattu', 'Kozhi dance', 'Thavil adi step', 'Umbrella dance'];
export const GANG_THANDANAI = ['Ellaarukkum tea vaangu', 'Mokka joke 3 sollu', '1 naal gang admin nu koopidanum', 'Oru paattu paadu', 'Oru meme pannu, un moonjiyoda', 'Adutha plan-a nee dhaan organise pannanum'];

export const weekNow = () => weekOf(localDay());
const at = (list, n) => list[n % list.length];
export const dareOf = (gangId, week) => at(GANG_DARES, hashText(gangId) + Math.floor(new Date(`${week}T00:00:00Z`).getTime() / 604800000));
export const stepOf = (gangId, week) => at(GANG_STEPS, hashText(gangId) + 3 + Math.floor(new Date(`${week}T00:00:00Z`).getTime() / 604800000));

const ref = (id) => doc(db, 'gangs', id);
const stepRef = (id, week, uid) => doc(db, 'gangs', id, 'steps', `${week}_${uid}`);
const clean = (v, max) => String(v || '').trim().slice(0, max);

async function change(id, fn) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(id));
    if (!snap.exists()) throw new Error('Gang room illa.');
    const patch = fn(snap.data());
    if (!patch) return false;
    tx.update(ref(id), { ...patch, updatedAt: Date.now() });
    return true;
  });
}

// ---------- membership ----------
export async function createGang(uid, myName, { name, emoji }) {
  const title = clean(name, 24);
  if (!title) throw new Error('Gang-ku oru peru vainga.');
  const now = Date.now();
  const made = await addDoc(collection(db, 'gangs'), { name: title, emoji: clean(emoji, 8) || '🫶', owner: uid, members: [uid], invited: [], names: { [uid]: clean(myName, 24) }, rules: [], cases: [], dares: {}, createdAt: now, updatedAt: now });
  return made.id;
}
export const inviteToGang = (id, friendUid) => change(id, (g) => {
  if (g.members.includes(friendUid) || g.invited.includes(friendUid)) return null;
  if (g.members.length + g.invited.length >= GANG_MAX) throw new Error(`Gang-la ${GANG_MAX} per dhaan.`);
  return { invited: [...g.invited, friendUid] };
});
export const joinGang = (id, uid, myName) => change(id, (g) => (g.invited.includes(uid) ? { invited: g.invited.filter((u) => u !== uid), members: [...g.members, uid], names: { ...g.names, [uid]: clean(myName, 24) } } : null));
export const dropInvite = (id, uid) => change(id, (g) => (g.invited.includes(uid) ? { invited: g.invited.filter((u) => u !== uid) } : null));
const without = (g, uid) => ({ members: g.members.filter((u) => u !== uid), names: Object.fromEntries(Object.entries(g.names).filter(([u]) => u !== uid)) });
export const removeFromGang = (id, uid) => change(id, (g) => (g.members.includes(uid) && g.owner !== uid ? without(g, uid) : null));

const dropSteps = async (gang, uids) => {
  for (const week of Object.keys(gang.dares || {})) for (const u of uids) if (gang.dares[week].steps?.[u]) await deleteDoc(stepRef(gang.id, week, u)).catch(() => {});
};
export async function leaveGang(gang, uid) {
  if (gang.members.length === 1) { await deleteGang(gang); return; }
  await dropSteps(gang, [uid]);
  await change(gang.id, (g) => ({ ...without(g, uid), ...(g.owner === uid ? { owner: g.members.find((u) => u !== uid) } : {}) }));
}
export async function deleteGang(gang) {
  await dropSteps(gang, gang.members);
  await deleteDoc(ref(gang.id));
}
export async function leaveAllGangs(uid) {
  const [mine, asked] = await Promise.all(['members', 'invited'].map((k) => getDocs(query(collection(db, 'gangs'), where(k, 'array-contains', uid)))));
  for (const d of mine.docs) await leaveGang({ id: d.id, ...d.data() }, uid);
  for (const d of asked.docs) await dropInvite(d.id, uid);
}

export function watchGangs(uid, onData) {
  const got = { members: [], invited: [] };
  const unsubs = Object.keys(got).map((k) => onSnapshot(query(collection(db, 'gangs'), where(k, 'array-contains', uid)),
    (snap) => { got[k] = snap.docs.map((d) => ({ id: d.id, ...d.data() })); onData({ mine: got.members, asked: got.invited }); }, () => {}));
  return () => unsubs.forEach((fn) => fn());
}

// ---------- rules, votes, dares ----------
export const addGangRule = (id, uid, text) => change(id, (g) => (clean(text, 80) && g.rules.length < 12 ? { rules: [...g.rules, { id: createId('r'), text: clean(text, 80), by: uid }] } : null));
export const deleteGangRule = (id, ruleId) => change(id, (g) => ({ rules: g.rules.filter((r) => r.id !== ruleId) }));

// A case on someone in the gang: everyone else votes on the thandanai for a day. The person can say "Idhu venaam".
export const openGangCase = (id, uid, about, what) => change(id, (g) => {
  if (!clean(what, 80) || about === uid || !g.members.includes(about)) return null;
  if (g.members.length < GANG_MIN) throw new Error(`Vote-ku ${GANG_MIN} per venum.`);
  const start = hashText(what + Date.now()) % GANG_THANDANAI.length;
  const options = [0, 1, 2].map((k) => at(GANG_THANDANAI, start + k));
  return { cases: [{ id: createId('k'), by: uid, about, what: clean(what, 80), options, votes: {}, endsAt: Date.now() + VOTE_MS, off: false, done: false }, ...g.cases].slice(0, 15) };
});
const onCase = (id, caseId, fn) => change(id, (g) => {
  const cur = g.cases.find((c) => c.id === caseId);
  const next = cur && fn(cur, g);
  return next ? { cases: g.cases.map((c) => (c.id === caseId ? next : c)) } : null;
});
export const voteGangCase = (id, uid, caseId, option) => onCase(id, caseId, (c) => (c.about === uid || c.off || caseResult(c) ? null : { ...c, votes: { ...c.votes, [uid]: option } }));
export const declineGangCase = (id, uid, caseId) => onCase(id, caseId, (c) => (c.about === uid && !c.done ? { ...c, off: true } : null));
export const doneGangCase = (id, uid, caseId) => onCase(id, caseId, (c) => (c.about === uid && !c.off ? { ...c, done: true } : null));

// The chosen thandanai once a day has passed; ties go to the first option. Null while voting, '' when nobody voted.
export function caseResult(c, now = Date.now()) {
  if (now < c.endsAt) return null;
  const counts = c.options.map((_, i) => Object.values(c.votes).filter((v) => v === i).length);
  const top = Math.max(...counts);
  return top ? c.options[counts.indexOf(top)] : '';
}

const onWeek = (id, week, fn) => change(id, (g) => {
  const cur = g.dares?.[week] || {};
  const dares = { ...g.dares, [week]: { ...cur, ...fn(cur) } };
  return { dares: Object.fromEntries(Object.entries(dares).sort(([a], [b]) => b.localeCompare(a)).slice(0, 4)) };
});
export const doneGangDare = (id, uid, week) => onWeek(id, week, (w) => ({ done: { ...w.done, [uid]: Date.now() } }));
export async function postStep(id, uid, week, data) {
  if (!data || data.length > MAX_MEDIA_CHARS) throw new Error('Video romba perusu. Thirumba try pannunga.');
  await setDoc(stepRef(id, week, uid), { uid, week, data, createdAt: Date.now() });
  await onWeek(id, week, (w) => ({ steps: { ...w.steps, [uid]: Date.now() } }));
}
export async function loadStep(id, week, uid) {
  const snap = await getDoc(stepRef(id, week, uid));
  return snap.exists() ? snap.data().data : null;
}
export async function deleteStep(id, week, uid) {
  await deleteDoc(stepRef(id, week, uid));
  await onWeek(id, week, (w) => ({ steps: Object.fromEntries(Object.entries(w.steps || {}).filter(([u]) => u !== uid)) }));
}
