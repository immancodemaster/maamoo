// A personal video for one Movie Night, in the project's private storage bucket.
// Movie Night is upload-only. The bucket needs a paid-plan (Blaze) Firebase project with Cloud Storage on.
import { app } from './firebase.js';
import { holdAwake } from './keepAwake.js';

export const uploadsOn = true;
export const MAX_VIDEO_BYTES = 2 * 1024 ** 3;

let storageJob = null;
function sdk() {
  storageJob ||= import('firebase/storage').then((mod) => {
    const storage = mod.getStorage(app);
    storage.maxUploadRetryTime = 3600000; // keep trying through an hour of bad net
    if (import.meta.env.VITE_USE_EMULATORS === 'true') mod.connectStorageEmulator(storage, import.meta.env.VITE_EMULATOR_HOST || '127.0.0.1', 9199);
    return { mod, at: (coupleId, movieId) => mod.ref(storage, `couples/${coupleId}/movies/${movieId}/video`) };
  }).catch((e) => { storageJob = null; throw e; });
  return storageJob;
}

export function checkVideo(file) {
  if (!file) throw new Error('Choose a video file.');
  if (!file.type.startsWith('video/')) throw new Error('This is not a video file.');
  if (file.size > MAX_VIDEO_BYTES) throw new Error('Video must be under 2 GB.');
}

// Uploads live here, not in a screen, so moving around the app doesn't stop them.
const running = new Map(); // movieId → { pct, error, task }
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());
export const watchUploads = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const uploadOf = (movieId) => running.get(movieId) || null;

// No bytes moved for this long: say so, so a slow or broken net doesn't look like a frozen 0%.
export const STALL_MS = 90000;
const mb = (n) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : `${Math.round(n / 1024 ** 2)} MB`);
export function uploadLabel(job, now = Date.now()) {
  if (!job) return '';
  const size = job.total ? `${mb(job.sent || 0)} / ${mb(job.total)}` : `${job.pct || 0}%`;
  const stuck = job.movedAt && now - job.movedAt > STALL_MS;
  return { size, stuck };
}
// For the Android app's background upload (nativeUpload.js), which reports into the same list.
export const setJob = (movieId, patch) => { running.set(movieId, { ...running.get(movieId), ...patch }); tell(); };
export const clearJob = (movieId) => { running.delete(movieId); tell(); };

export async function startUpload(coupleId, movieId, file, { onPct = () => {}, onDone }) {
  checkVideo(file);
  if (running.get(movieId)?.task) return;
  const set = (patch) => { running.set(movieId, { ...running.get(movieId), ...patch }); tell(); };
  set({ pct: 0, sent: 0, total: file.size, movedAt: Date.now(), error: '', task: null });
  const letSleep = holdAwake(); // screen stays on till the upload ends
  try {
    const { mod, at } = await sdk();
    const task = mod.uploadBytesResumable(at(coupleId, movieId), file, {
      contentType: file.type,
      contentDisposition: 'attachment; filename="maamoo-video"' // the player ignores this; a browser saves the file
    });
    set({ task });
    task.on('state_changed', (s) => {
      const pct = Math.floor((s.bytesTransferred / s.totalBytes) * 100);
      const prev = running.get(movieId);
      if (s.bytesTransferred !== prev?.sent) set({ pct, sent: s.bytesTransferred, total: s.totalBytes, movedAt: Date.now() });
      if (pct !== prev?.pct) onPct(pct);
    });
    await task;
    await onDone({ size: file.size, at: Date.now() });
    running.delete(movieId);
    tell();
  } catch (e) {
    if (e?.code === 'storage/canceled') { running.delete(movieId); tell(); return; }
    console.warn('movie upload', e);
    set({ task: null, error: e?.code === 'storage/unauthorized' ? 'No permission to upload.' : 'Upload stopped. Try again.' });
  } finally {
    letSleep();
  }
}

export const stopUpload = (movieId) => { const t = running.get(movieId)?.task; if (t?.cancel) t.cancel(); else if (t?.stop) t.stop(); };

export const videoUrl = async (coupleId, movieId) => { const { mod, at } = await sdk(); return mod.getDownloadURL(at(coupleId, movieId)); };

// 402 from Storage (billing off) arrives as quota-exceeded: not the person's internet.
export const videoProblem = (e) => (e?.code === 'storage/quota-exceeded'
  ? 'Video storage is off right now. Your internet is fine. Try again later.'
  : 'Could not open the video. Check your internet and try again.');

export async function removeVideo(coupleId, movieId) {
  const { mod, at } = await sdk();
  await mod.deleteObject(at(coupleId, movieId)).catch((e) => { if (e.code !== 'storage/object-not-found') throw e; });
}
