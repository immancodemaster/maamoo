// Background upload for the Android app.
// A web upload stops when Android pauses the app, so in the app the phone itself uploads the video
// (a background service with an "Uploading" notification), and the app reads the result when it is next open.
// The website keeps the normal upload (movieUpload.js).
import { Capacitor } from '@capacitor/core';
import { app, auth } from './firebase.js';
import { checkVideo, clearJob, removeVideo, setJob } from './movieUpload.js';
import { saveVideo, saveViewer } from './movies.js';

export const nativeUploads = Capacitor.isNativePlatform();

const KEY = 'maamoo.nativeUploads'; // uploadId → { coupleId, movieId, me, size }
const loadPending = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const savePending = (all) => localStorage.setItem(KEY, JSON.stringify(all));

export function storageUploadUrl(bucket, path, base = 'https://firebasestorage.googleapis.com') {
  return `${base}/v0/b/${bucket}/o?name=${encodeURIComponent(path)}`;
}

// Step 1 (here, a small request): tell Firebase what is coming. The security rules check this.
// Step 2 (the phone, in the background): send the file to the address Firebase gave back.
export async function startResumable({ token, bucket, path, size, type, base }) {
  const res = await fetch(storageUploadUrl(bucket, path, base), {
    method: 'POST',
    headers: {
      Authorization: `Firebase ${token}`,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(size),
      'X-Goog-Upload-Header-Content-Type': type,
      'Content-Type': 'application/json; charset=utf-8'
    },
    body: JSON.stringify({ name: path, contentType: type, contentDisposition: 'attachment; filename="maamoo-video"' })
  });
  const url = res.headers.get('X-Goog-Upload-URL');
  if (!res.ok || !url) {
    const err = new Error(res.status === 403 || res.status === 401 ? 'No permission to upload.' : 'Upload could not start. Try again.');
    err.status = res.status;
    throw err;
  }
  return url;
}

export const finishHeaders = (token, type) => ({
  Authorization: `Firebase ${token}`,
  'X-Goog-Upload-Command': 'upload, finalize',
  'X-Goog-Upload-Offset': '0',
  'Content-Type': type
});

const emuBase = () => (import.meta.env.VITE_USE_EMULATORS === 'true' ? `http://${import.meta.env.VITE_EMULATOR_HOST || '127.0.0.1'}:9199` : undefined);

// The phone's own video picker. Returns the file's address on the phone, not its bytes, so a 1.6 GB film is fine.
export async function pickNativeVideo() {
  const { FilePicker } = await import('@capawesome/capacitor-file-picker');
  const { files } = await FilePicker.pickVideos({ limit: 1 });
  const f = files?.[0];
  if (!f) return null;
  const picked = { native: true, path: f.path, name: f.name, size: f.size, type: f.mimeType || 'video/mp4' };
  checkVideo(picked);
  return picked;
}

async function finish(job, ok, error) {
  if (ok) {
    // Clear the progress only after the video is saved, or the card shows "failed" for a moment.
    try {
      if (!await saveVideo(job.coupleId, job.movieId, { size: job.size, at: Date.now() })) await removeVideo(job.coupleId, job.movieId);
    } catch (err) {
      setJob(job.movieId, { task: null, error: 'Upload stopped. Try again.' });
      throw err;
    }
    clearJob(job.movieId);
    saveViewer(job.coupleId, job.movieId, job.me, { uploadPct: 100, away: true }).catch(() => {});
  } else {
    setJob(job.movieId, { task: null, error: error || 'Upload stopped. Try again.' });
  }
}

function stopNative(Uploader, id, movieId) {
  const all = loadPending();
  delete all[id];
  savePending(all);
  clearJob(movieId);
  return Uploader.removeUpload({ id }).catch(() => {});
}

// Resolves to { Uploader }, never the plugin itself: a promise treats a Capacitor plugin as another
// promise and calls Uploader.then() on the phone, which fails, so the upload would never start.
let listening = null;
function listen() {
  listening ||= import('@capgo/capacitor-uploader').then(async ({ Uploader }) => {
    await Uploader.addListener('events', async (e) => {
      const all = loadPending();
      const job = all[e.id];
      if (job && e.name === 'uploading') {
        const pct = Math.min(99, Math.floor(e.payload?.percent || 0));
        setJob(job.movieId, { pct, sent: Math.round((job.size * pct) / 100), total: job.size, movedAt: Date.now(), error: '', task: { stop: () => stopNative(Uploader, e.id, job.movieId) } });
        if (pct % 5 === 0) saveViewer(job.coupleId, job.movieId, job.me, { uploadPct: pct, away: true }).catch(() => {});
        return;
      }
      if (e.name === 'completed' || e.name === 'failed') {
        if (job) {
          delete all[e.id];
          savePending(all);
          const code = e.payload?.statusCode;
          const ok = e.name === 'completed' && code >= 200 && code < 300;
          await finish(job, ok, code === 401 || code === 403 ? 'No permission to upload. Try again.' : '').catch((err) => console.warn('upload finish', err));
        }
        if (e.eventId) Uploader.acknowledgeEvent({ eventId: e.eventId }).catch(() => {});
      }
    });
    return { Uploader };
  }).catch((err) => { listening = null; throw err; });
  return listening;
}

// Call once when the app opens: picks up uploads that finished while the app was closed.
export function resumeNativeUploads() {
  if (!nativeUploads) return;
  listen().catch((err) => console.warn('upload resume', err));
}

export async function startNativeUpload(coupleId, movieId, me, file) {
  checkVideo(file);
  setJob(movieId, { pct: 0, sent: 0, total: file.size, movedAt: Date.now(), error: '', task: { stop() {} } });
  try {
    const { Uploader } = await listen();
    // A fresh sign-in token; the server checks it when the upload starts.
    const token = await auth.currentUser.getIdToken(true);
    const serverUrl = await startResumable({
      token, bucket: app.options.storageBucket, path: `couples/${coupleId}/movies/${movieId}/video`, size: file.size, type: file.type, base: emuBase()
    });
    const { id } = await Uploader.startUpload({
      filePath: file.path,
      serverUrl,
      method: 'POST',
      uploadType: 'binary',
      mimeType: file.type,
      headers: finishHeaders(token, file.type),
      notificationTitle: 'maamOo: uploading video',
      maxRetries: 3
    });
    savePending({ ...loadPending(), [id]: { coupleId, movieId, me, size: file.size } });
    setJob(movieId, { task: { stop: () => stopNative(Uploader, id, movieId) } });
  } catch (e) {
    console.warn('native upload', e);
    setJob(movieId, { task: null, error: e?.status ? e.message : 'Upload could not start. Try again.' });
  }
}
