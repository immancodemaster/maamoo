// Snaps: daily photos and 2-second videos that disappear after 24 hours.
//
// Free-plan friendly (no Cloud Storage, no Cloud Functions):
// - couples/{id}/snaps/{snapId}      small metadata doc (who, when, dare, hearts, night drop…)
// - couples/{id}/snapMedia/{snapId}  the compressed photo/video as a data URL (< 900 KB)
// Security rules refuse to hand out the media after it expires (unless both kept it)
// and before a night drop's unlock time. Expired docs are deleted by whichever
// partner opens Snaps next; a Firestore TTL policy on `expireAt` can do it too.
import { collection, doc, limit, onSnapshot, orderBy, query, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';
import { readUnlocked } from './freshRead.js';
import { createId, localDay } from './couple.js';

export const DAY_MS = 86400000;
export const SNAP_LIFE_MS = DAY_MS;
export const DARE_WINDOW_MS = 5 * 60000;
export const VIDEO_MS = 2000;
export const MAX_MEDIA_CHARS = 900000;
export const NIGHT_DROP_HOUR = 22;

// ---------- daily dare ----------
export const DARE_PROMPTS = [
  'Un view ippo 👀',
  'Innaiku saapadu 🍛',
  'Un kai mattum ✋',
  'Un shoes / chappal 👟',
  'Ippo un face, filter illa 😐',
  'Un pakkathula irukura oru color item 🎨',
  'Window veliya enna theriyudhu? 🪟',
  'Un bag ulla 🎒',
  'Sky ippo ☁️',
  'Unakku ippo pidicha song play aagura screen 🎧',
  'Un desk / table 🗂️',
  'Oru silly face 🤪',
  'Un drink ☕',
  'Oru random object, close-up 🔍',
  'Un shadow 👤',
  'Ippo nee padikura / paakura vishayam 📖',
  'Un favourite corner 🛋️',
  'Oru thumbs up, crazy background-la 👍',
  'Un watch / phone time ⌚',
  'Partner-ku pidikkum nu nee nenaikura onnu 💝'
];

// Small stable string hash (FNV-1a) so both phones pick the same time and prompt.
export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// The dare for one room on one local day: a surprise time between 10:00 and 21:00
// and one prompt. Pure, so it needs no server and both partners get the same one.
export function dareFor(coupleId, day) {
  const h = hashString(`${coupleId}|${day}`);
  const minute = 10 * 60 + (h % (11 * 60));
  const [y, m, d] = day.split('-').map(Number);
  const at = new Date(y, m - 1, d, Math.floor(minute / 60), minute % 60, 0, 0).getTime();
  const prompt = DARE_PROMPTS[hashString(`${day}|${coupleId}|p`) % DARE_PROMPTS.length];
  return { day, at, closesAt: at + DARE_WINDOW_MS, prompt };
}

// 'waiting' (before the time), 'open' (5-minute window), 'late' (after the window, same day).
export function dareState(dare, now = Date.now()) {
  if (now < dare.at) return 'waiting';
  if (now <= dare.closesAt) return 'open';
  return 'late';
}

// Moon streak logic lives in couple.js (it's stored on the room doc).
export { bumpMoon, moonState, MOON_CYCLE } from './couple.js';

// ---------- night drop ----------
// The next 10 PM: today's if it's still before 10 PM, else tomorrow's.
export function nextNightDrop(now = Date.now()) {
  const d = new Date(now);
  d.setHours(NIGHT_DROP_HOUR, 0, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

export const isLocked = (snap, now = Date.now()) => Boolean(snap.unlockAt) && now < snap.unlockAt;
export const isExpired = (snap, now = Date.now()) => !snap.kept && now >= snap.expiresAt;
export const monthOf = (ts) => localDay(ts).slice(0, 7);

// ---------- media capture ----------
const readAsDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

// Shrink a picked/camera photo to a JPEG data URL that fits in one Firestore doc.
// Draw any image/video frame to a JPEG data URL that fits in one snap.
// flip = mirror left-right (used by the Flip button and for front-camera captures if wanted).
export function drawToJpeg(source, width, height, { flip = false, maxSide = 1080 } = {}) {
  let side = maxSide;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const scale = Math.min(1, side / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (flip) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', attempt < 3 ? 0.75 - attempt * 0.1 : 0.5);
    if (data.length <= MAX_MEDIA_CHARS) return data;
    if (attempt >= 2) side = Math.round(side * 0.75);
  }
  throw new Error('Photo is too big. Try another.');
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Could not open the photo. Try another.'));
    i.src = src;
  });
}

export async function compressImage(file, maxSide = 1080, { flip = false } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return drawToJpeg(img, img.naturalWidth, img.naturalHeight, { flip, maxSide });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Mirror an existing photo (the Flip button in review).
export async function flipPhoto(dataUrl) {
  const img = await loadImage(dataUrl);
  return drawToJpeg(img, img.naturalWidth, img.naturalHeight, { flip: true });
}

// Take a photo from the live camera. The saved photo is the true view (like the back camera and
// like your partner sees you), not the mirror view the front preview shows.
export function captureFrame(video) {
  if (!video?.videoWidth) throw new Error('Camera is not ready yet.');
  return drawToJpeg(video, video.videoWidth, video.videoHeight);
}

function pickVideoType() {
  const types = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  return types.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(t)) || '';
}

export async function openCamera(facing = 'user', { audio = true, photo = false } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This phone does not support camera video here.');
  const video = photo
    ? { facingMode: facing, width: { ideal: 1440 }, height: { ideal: 1920 } }
    : { facingMode: facing, width: { ideal: 480 }, height: { ideal: 640 } };
  if (!audio) return navigator.mediaDevices.getUserMedia({ video, audio: false });
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: true });
  } catch {
    // Mic refused or missing: record without sound.
    return navigator.mediaDevices.getUserMedia({ video, audio: false });
  }
}

// Record a short clip (2 seconds by default) from an open camera stream; returns a data URL.
export async function recordTwoSeconds(stream, ms = VIDEO_MS) {
  if (typeof MediaRecorder === 'undefined') throw new Error('This phone can\'t record video here.');
  const mimeType = pickVideoType();
  // Longer clips get a lower rate, so the first try fits and nobody has to record twice.
  for (const bits of ms > 5000 ? [380000, 200000] : [600000, 300000]) {
    const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: bits, audioBitsPerSecond: 32000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    const done = new Promise((resolve) => { rec.onstop = resolve; });
    rec.start();
    await new Promise((r) => setTimeout(r, ms));
    rec.stop();
    await done;
    const data = await readAsDataUrl(new Blob(chunks, { type: rec.mimeType || mimeType || 'video/webm' }));
    if (data.length <= MAX_MEDIA_CHARS) return data;
  }
  throw new Error('Video is too big. Try again in better light.');
}

// ---------- reads ----------
export function watchSnaps(coupleId, callback, max = 120) {
  const q = query(collection(db, 'couples', coupleId, 'snaps'), orderBy('createdAt', 'desc'), limit(max));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => callback([]));
}

export function watchJar(coupleId, callback) {
  const q = query(collection(db, 'couples', coupleId, 'snaps'), where('kept', '==', true));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt - a.createdAt)),
    () => callback([])
  );
}

const mediaCache = new Map();
export async function loadMedia(coupleId, snapId, unlockAt = null) {
  if (mediaCache.has(snapId)) return mediaCache.get(snapId);
  const snap = await readUnlocked(doc(db, 'couples', coupleId, 'snapMedia', snapId), unlockAt);
  const data = snap.exists() ? snap.data().data : null;
  if (data) {
    mediaCache.set(snapId, data);
    if (mediaCache.size > 40) mediaCache.delete(mediaCache.keys().next().value);
  }
  return data;
}

// ---------- writes ----------
// opts: { kind: 'photo'|'video'|'voice', data, dare: true, nightDrop: true, replyTo: snapId }
export async function postSnap(coupleId, { author, authorUid, kind, data, dare = false, nightDrop = false, replyTo = null, filter = null, voiceMode = null }, now = Date.now()) {
  if (!data || data.length > MAX_MEDIA_CHARS) throw new Error('File is too big.');
  if (!['photo', 'video', 'voice'].includes(kind)) throw new Error('This snap type is not supported.');
  if (replyTo && kind !== 'video') throw new Error('Replies can only be 2 sec videos.');
  const id = createId('snap');
  const day = localDay(now);
  const unlockAt = nightDrop && !replyTo ? nextNightDrop(now) : null;
  const expiresAt = (unlockAt || now) + SNAP_LIFE_MS;
  let dareInfo = null;
  if (dare && !replyTo) {
    const d = dareFor(coupleId, day);
    const state = dareState(d, now);
    if (state === 'waiting') throw new Error('The dare has not come yet 😉');
    dareInfo = { day, prompt: d.prompt, late: state === 'late' };
  }
  const meta = {
    author, authorUid, kind, createdAt: now, day, expiresAt, expireAt: Timestamp.fromMillis(expiresAt),
    unlockAt, dare: dareInfo, replyTo: replyTo || null, hearts: [], kept: false, keptMonth: null,
    filter: kind === 'photo' && filter ? { id: filter.id, name: filter.name, emoji: filter.emoji } : null,
    voiceMode: kind === 'voice' ? (voiceMode === 'plain' ? 'plain' : 'song') : null, begged: false
  };
  const batch = writeBatch(db);
  batch.set(doc(db, 'couples', coupleId, 'snaps', id), meta);
  batch.set(doc(db, 'couples', coupleId, 'snapMedia', id), {
    data, authorUid, unlockAt, expiresAt, expireAt: Timestamp.fromMillis(expiresAt), kept: false
  });
  await batch.commit();
  return id;
}

// Heart a snap. When both of you have hearted it, it goes into the keep jar and stops expiring.
export async function heartSnap(coupleId, snap, slot) {
  if ((snap.hearts || []).includes(slot)) return false;
  const hearts = [...(snap.hearts || []), slot];
  const kept = hearts.includes('partnerA') && hearts.includes('partnerB');
  const batch = writeBatch(db);
  if (kept) {
    batch.update(doc(db, 'couples', coupleId, 'snaps', snap.id), { hearts, kept: true, keptMonth: monthOf(snap.createdAt), expireAt: null });
    batch.update(doc(db, 'couples', coupleId, 'snapMedia', snap.id), { kept: true, expireAt: null });
  } else {
    batch.update(doc(db, 'couples', coupleId, 'snaps', snap.id), { hearts });
  }
  await batch.commit();
  return kept;
}

// The person who posted a snap can't delete it. They can only beg ("Enkitta kenji") the partner to.
export async function begDelete(coupleId, snapId) {
  await updateDoc(doc(db, 'couples', coupleId, 'snaps', snapId), { begged: true });
}

// Only the partner can delete a snap early (or anyone once it has expired).
export const canDelete = (snap, me, now = Date.now()) => snap.author !== me || (!snap.kept && now >= snap.expiresAt);

export async function deleteSnap(coupleId, snapId) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'couples', coupleId, 'snaps', snapId));
  batch.delete(doc(db, 'couples', coupleId, 'snapMedia', snapId));
  await batch.commit();
  mediaCache.delete(snapId);
}

// Delete everything past its 24 hours (and not kept). Runs when either of you opens Snaps.
export async function cleanupExpired(coupleId, snaps, now = Date.now()) {
  const gone = snaps.filter((s) => isExpired(s, now));
  for (let i = 0; i < gone.length; i += 200) {
    const batch = writeBatch(db);
    gone.slice(i, i + 200).forEach((s) => {
      batch.delete(doc(db, 'couples', coupleId, 'snaps', s.id));
      batch.delete(doc(db, 'couples', coupleId, 'snapMedia', s.id));
    });
    await batch.commit().catch(() => {});
  }
  return gone.length;
}
