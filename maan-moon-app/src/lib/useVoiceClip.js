// Record a voice message: start, then stop to keep it or cancel to drop it. Stops by itself at one minute.
import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_MEDIA, VOICE_LIMIT_MS } from './chat.js';

const asDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

export function useVoiceClip(onReady, onError) {
  const [secs, setSecs] = useState(null); // null = not recording
  const job = useRef(null);
  const cb = useRef({ onReady, onError });
  useEffect(() => { cb.current = { onReady, onError }; });

  const finish = useCallback((keep) => {
    const j = job.current;
    if (!j) return;
    j.keep = keep;
    if (j.rec?.state === 'recording') j.rec.stop();
  }, []);

  const start = useCallback(async () => {
    if (job.current) return;
    const j = { keep: true, chunks: [] };
    job.current = j;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('This phone can\'t record voice here.');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        .catch(() => { throw new Error('Mic did not open. Allow microphone in Settings.'); });
      const stopTracks = () => stream.getTracks().forEach((t) => t.stop());
      if (job.current !== j) { stopTracks(); return; } // left the chat while the phone was asking
      const rec = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      j.rec = rec;
      const at = Date.now();
      const tick = window.setInterval(() => {
        const ms = Date.now() - at;
        setSecs(Math.floor(ms / 1000));
        if (ms >= VOICE_LIMIT_MS) finish(true);
      }, 250);
      rec.ondataavailable = (e) => { if (e.data?.size) j.chunks.push(e.data); };
      rec.onstop = async () => {
        window.clearInterval(tick);
        stopTracks();
        if (job.current === j) job.current = null;
        setSecs(null);
        const ms = Date.now() - at;
        if (!j.keep || ms < 700) return;
        const data = await asDataUrl(new Blob(j.chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] })).catch(() => '');
        if (!data || data.length > MAX_MEDIA) cb.current.onError(new Error('Voice save aagala. Konjam chinnadha try pannunga.'));
        else cb.current.onReady(data, Math.max(1, Math.round(ms / 1000)));
      };
      rec.start();
      setSecs(0);
    } catch (error) {
      job.current = null;
      setSecs(null);
      cb.current.onError(error);
    }
  }, [finish]);

  useEffect(() => () => { const j = job.current; finish(false); if (j && !j.rec) job.current = null; }, [finish]);
  return { secs, start, stop: () => finish(true), cancel: () => finish(false) };
}
