// Movie Night: two people watch the same thing at the same moment.
//
// Modes. In the first three maamOo never holds the film:
// - youtube : an official / own YouTube video, played in YouTube's own player
// - file    : each person picks the video already on their own phone. Only the
//             position is synced; the file itself never leaves the phone.
// - ott     : each person plays it in their own OTT app; maamOo is the shared clock.
// - upload  : a personal video, uploaded for the two of them only (see movieUpload.js), then deleted.
//
// Firestore (couples/{id}/movies/{movieId}):
//   the movie doc       invite, start time, who is ready, and `play` (the shared play state)
//   /notes/{noteId}     comments and reactions, each with the film time it belongs to
//   /viewers/{slot}     each person's own status (where they are, buffering, away)
//
// `play` = { playing, pos, rate, at, by, seq }: at server time `at` the film was at `pos` seconds.
// Both phones work out the current position from that, so nothing has to be written while it plays.
import {
  addDoc, collection, deleteDoc, doc, getDocFromServer, getDocs, limit, limitToLast, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, setDoc, writeBatch
} from 'firebase/firestore';
import { db } from './firebase.js';
import { removeVideo } from './movieUpload.js';
import { SLOTS } from './couple.js';

export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
export const REACTIONS = ['😂', '😍', '😭', '😱', '🔥', '👏'];
export const START_DELAY_MS = 5000;
export const MAX_NOTE = 300;
export const MODES = {
  youtube: { label: 'YouTube', emoji: '▶️', hint: 'Official padam illa unga sondha video link' },
  file: { label: 'Phone file', emoji: '📱', hint: 'Rendu phone layum irukra video file' },
  ott: { label: 'OTT', emoji: '📺', hint: 'Avanga avanga OTT app, timing inga' },
  upload: { label: 'Namma video', emoji: '🎥', hint: 'Unga sondha video, rendu perum mattum paakalam' }
};

// ---------- pure helpers ----------
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export function youtubeId(input) {
  let url;
  const raw = String(input || '').trim();
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  let id = null;
  if (host === 'youtu.be') id = parts[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = parts[0] === 'watch' ? url.searchParams.get('v') : ['live', 'shorts', 'embed'].includes(parts[0]) ? parts[1] : null;
  }
  return YT_ID.test(id || '') ? id : null;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(s % 60).padStart(2, '0')}`;
}

// "12:45" → 765, "1:02:03" → 3723, anything else → null
export function parseTime(text) {
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(String(text || '').trim());
  if (!m || (m[1] && Number(m[2]) > 59)) return null;
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

// Split a comment into plain text and tappable timestamps.
export function splitTimestamps(text) {
  return String(text).split(/(\b(?:\d{1,2}:)?\d{1,3}:[0-5]\d\b)/g)
    .filter(Boolean)
    .map((part) => ({ text: part, time: parseTime(part) }));
}

// Where the film should be at server time `now`.
export function targetAt(play, now) {
  if (!play) return { started: false, playing: false, pos: 0, rate: 1, startsIn: null };
  const elapsed = (now - play.at) / 1000;
  if (play.playing && elapsed < 0) return { started: false, playing: false, pos: play.pos, rate: play.rate, startsIn: -elapsed };
  return { started: true, playing: play.playing, pos: play.playing ? play.pos + elapsed * play.rate : play.pos, rate: play.rate, startsIn: null };
}

// The first play state, once people are ready (null = keep waiting).
// Fixed time: starts at that time when at least one of them is ready before it.
// "Ippove" (no time), or the time passed with nobody there: starts when both are ready.
export function firstPlay(startAt, ready, now, by) {
  const count = Object.values(ready || {}).filter(Boolean).length;
  if (count < (startAt && startAt > now ? 1 : 2)) return null;
  return { playing: true, pos: 0, rate: 1, at: Math.max(startAt || 0, now + START_DELAY_MS), by, seq: 1 };
}

export const isOpen = (m) => m.status === 'invited' || m.status === 'accepted';
export const needsMyAnswer = (m, me) => m.status === 'invited' && m.askedBy !== me;

// ---------- server clock ----------
// Two phones can disagree by many seconds, so shared times use the server's clock.
let clockOffset = 0;
export const serverNow = () => Date.now() + clockOffset;

const movies = (coupleId) => collection(db, 'couples', coupleId, 'movies');
const movieRef = (coupleId, movieId) => doc(db, 'couples', coupleId, 'movies', movieId);
const viewerRef = (coupleId, movieId, slot) => doc(db, 'couples', coupleId, 'movies', movieId, 'viewers', slot);
const notesRef = (coupleId, movieId) => collection(db, 'couples', coupleId, 'movies', movieId, 'notes');

// One measurement at a time: two at once would read each other's half-saved time.
let clockJob = null;
export function syncClock(coupleId, movieId, me, rounds = 3) {
  clockJob ||= measureClock(coupleId, movieId, me, rounds).finally(() => { clockJob = null; });
  return clockJob;
}

async function measureClock(coupleId, movieId, me, rounds) {
  const ref = viewerRef(coupleId, movieId, me);
  let best = null;
  for (let i = 0; i < rounds; i += 1) {
    const sent = Date.now();
    await setDoc(ref, { clock: serverTimestamp() }, { merge: true });
    const back = Date.now();
    const server = (await getDocFromServer(ref)).data()?.clock?.toMillis();
    if (!server) continue;
    const trip = back - sent;
    if (!best || trip < best.trip) best = { trip, offset: server - (sent + back) / 2 };
  }
  if (!best) throw new Error('No server time');
  clockOffset = best.offset;
  return best;
}

// ---------- reading ----------
export const watchMovies = (coupleId, onData, onError) => onSnapshot(
  query(movies(coupleId), orderBy('createdAt', 'desc'), limit(30)),
  (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError
);

export const watchNotes = (coupleId, movieId, onData, onError) => onSnapshot(
  query(notesRef(coupleId, movieId), orderBy('createdAt'), limitToLast(200)),
  (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError
);

export const watchViewer = (coupleId, movieId, slot, onData) => onSnapshot(
  viewerRef(coupleId, movieId, slot), (snap) => onData(snap.data() || null), () => onData(null)
);

// ---------- invite ----------
export async function askMovie(coupleId, me, { mode, title, link, startAt }) {
  const clean = String(title || '').trim().slice(0, 80);
  if (!MODES[mode]) throw new Error('Epdi paakanum nu choose pannunga.');
  if (!clean) throw new Error('Padam peru venum!');
  const videoId = mode === 'youtube' ? youtubeId(link) : null;
  if (mode === 'youtube' && !videoId) throw new Error('Idhu YouTube link illa. YouTube link mattum podunga.');
  if (startAt && startAt < Date.now() - 60000) throw new Error('Andha time mudinjiduchu. Vera time podunga.');
  const now = Date.now();
  const ref = await addDoc(movies(coupleId), {
    mode, title: clean, videoId, video: null, startAt: startAt || null, status: 'invited', askedBy: me, createdBy: me,
    ready: { partnerA: false, partnerB: false }, play: null, createdAt: now, updatedAt: now
  });
  return ref.id;
}

// Read the latest copy, change it, write it. Returns the patch, or false when nothing applies.
// A transaction (not a plain write) so a phone that was offline can't replay an old pause later.
function change(coupleId, movieId, producer) {
  const ref = movieRef(coupleId, movieId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Indha Movie Night delete aagiduchu.');
    const patch = producer(snap.data());
    if (!patch) return false;
    tx.update(ref, { ...patch, updatedAt: Date.now() });
    return patch;
  });
}

export const answerMovie = (coupleId, movieId, me, yes) => change(coupleId, movieId,
  (m) => (needsMyAnswer(m, me) ? { status: yes ? 'accepted' : 'declined' } : null));

// "Vera time": the other person now has to say yes.
export function suggestTime(coupleId, movieId, me, startAt) {
  if (startAt && startAt < Date.now() - 60000) throw new Error('Andha time mudinjiduchu. Vera time podunga.');
  return change(coupleId, movieId, (m) => (isOpen(m) && !m.play
    ? { status: 'invited', askedBy: me, startAt: startAt || null, ready: { partnerA: false, partnerB: false } } : null));
}

export const cancelMovie = (coupleId, movieId) => change(coupleId, movieId, (m) => (isOpen(m) && !m.play ? { status: 'cancelled' } : null));

// ---------- uploaded video ----------
export const saveVideo = (coupleId, movieId, video) => change(coupleId, movieId, (m) => (m.mode === 'upload' && isOpen(m) ? { video } : null));

// Uploaded videos don't stay: a day after the night ends, at once if it was called off, two weeks at most.
export function videoExpired(m, now = Date.now()) {
  if (!m.video) return false;
  if (m.status === 'cancelled' || m.status === 'declined') return true;
  if (m.status === 'ended') return now - m.updatedAt > 86400000;
  return now - m.video.at > 14 * 86400000;
}

// There is no server job, so whoever opens the app next does it (like expired snaps).
export async function cleanupVideos(coupleId, list) {
  for (const m of list.filter((x) => videoExpired(x))) {
    await removeVideo(coupleId, m.id);
    await change(coupleId, m.id, (cur) => (cur.video ? { video: null } : null));
  }
}

// ---------- watching ----------
export const setReady = (coupleId, movieId, me) => change(coupleId, movieId, (m) => {
  if (m.status !== 'accepted') return null;
  const ready = { ...m.ready, [me]: true };
  const play = m.play || firstPlay(m.startAt, ready, serverNow(), me);
  return m.ready[me] && Boolean(play) === Boolean(m.play) ? null : { ready, play };
});

export const sendPlay = (coupleId, movieId, me, next) => change(coupleId, movieId, (m) => (m.status === 'accepted' && m.play
  ? { play: { playing: next.playing, pos: Math.max(0, next.pos), rate: next.rate, at: next.at, by: me, seq: m.play.seq + 1 } } : null));

export const endMovie = (coupleId, movieId) => change(coupleId, movieId, (m) => (m.status === 'accepted' ? { status: 'ended' } : null));

export const saveViewer = (coupleId, movieId, me, status) => setDoc(viewerRef(coupleId, movieId, me), { ...status, seenAt: serverNow() }, { merge: true });

export const VIEWER_FRESH_MS = 75000;
export const isWatching = (viewer, now) => Boolean(viewer?.seenAt) && !viewer.away && now - viewer.seenAt < VIEWER_FRESH_MS;

export function addNote(coupleId, movieId, me, uid, { kind, text, t }) {
  const clean = String(text || '').trim().slice(0, MAX_NOTE);
  if (!clean) return Promise.resolve(false);
  return addDoc(notesRef(coupleId, movieId), {
    kind, text: clean, t: Number.isFinite(t) ? Math.max(0, Math.floor(t)) : null, author: me, authorUid: uid, createdAt: Math.round(serverNow())
  });
}

export const deleteNote = (coupleId, movieId, noteId) => deleteDoc(doc(notesRef(coupleId, movieId), noteId));

// Notes first: the rules look at the movie doc to decide if its notes may go.
export async function deleteMovie(coupleId, movieId, mode) {
  if (mode === 'upload') await removeVideo(coupleId, movieId);
  const notes = await getDocs(notesRef(coupleId, movieId));
  for (let i = 0; i < notes.docs.length; i += 400) {
    const batch = writeBatch(db);
    notes.docs.slice(i, i + 400).forEach((n) => batch.delete(n.ref));
    await batch.commit();
  }
  const batch = writeBatch(db);
  SLOTS.forEach((slot) => batch.delete(viewerRef(coupleId, movieId, slot)));
  batch.delete(movieRef(coupleId, movieId));
  await batch.commit();
}

// Used when the whole room is removed (the room is already marked `closing`).
export async function deleteAllMovies(coupleId) {
  const all = await getDocs(movies(coupleId));
  for (const m of all.docs) await deleteMovie(coupleId, m.id, m.data().mode);
}
