// "Paatu voice": turn a 3 sec voice clip into a little sung tune, all on the phone (no server, no paid API).
// Speech -> syllables -> each syllable gets a note of a short tune, the last vowel of each word is held
// ("ennaaaa panraaaa imaaaanuuuu"), pitch is moved with TD-PSOLA (keeps the voice sounding like the person),
// then a soft drone + pad + reverb are added and it is written out as a small WAV.
// Everything here is plain math on Float32Arrays so it can be tested in node.

export const SING_RATE = 22050;
export const VOICE_MS = 3000;
export const TUNES = [
  { name: 'Thaalattu', notes: [0, 2, 4, 2, 0, -3, 0] },
  { name: 'Kuthu', notes: [0, 4, 7, 4, 9, 7, 4, 0] },
  { name: 'Melody', notes: [7, 4, 2, 4, 0, 2, 0] },
  { name: 'Romance', notes: [0, 3, 7, 5, 3, 2, 0] },
  { name: 'Happy', notes: [0, 0, 7, 7, 9, 9, 7, 5, 4, 2, 0] }
];

const HOP = 256;
const FRAME = 1024;

// ---------- analysis ----------
export function rmsOf(x, start, len) {
  let s = 0;
  const end = Math.min(x.length, start + len);
  for (let i = start; i < end; i += 1) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, end - start));
}

// Normalised autocorrelation pitch for one frame. Returns { f0, clarity } (f0 = 0 when not pitched).
export function detectPitch(x, start, sr = SING_RATE, len = FRAME, minHz = 75, maxHz = 500) {
  const minLag = Math.floor(sr / maxHz);
  const maxLag = Math.min(Math.ceil(sr / minHz), len - 1);
  const n = Math.min(len, x.length - start);
  if (n < maxLag * 2) return { f0: 0, clarity: 0 };
  const half = n - maxLag;
  let e0 = 0;
  for (let i = 0; i < half; i += 1) e0 += x[start + i] * x[start + i];
  if (e0 <= 1e-9) return { f0: 0, clarity: 0 };
  const nacf = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1 && lag < n - half + 1; lag += 1) {
    let c = 0;
    let e1 = 0;
    for (let i = 0; i < half; i += 1) {
      const a = x[start + i];
      const b = x[start + i + lag] || 0;
      c += a * b;
      e1 += b * b;
    }
    nacf[lag] = c / Math.sqrt(e0 * e1 + 1e-12);
  }
  // First peak that is close to the best one (avoids octave errors).
  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag += 1) best = Math.max(best, nacf[lag]);
  if (best < 0.45) return { f0: 0, clarity: best };
  for (let lag = minLag + 1; lag < maxLag; lag += 1) {
    if (nacf[lag] >= 0.9 * best && nacf[lag] >= nacf[lag - 1] && nacf[lag] >= nacf[lag + 1]) {
      const a = nacf[lag - 1];
      const b = nacf[lag];
      const c = nacf[lag + 1];
      const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
      return { f0: sr / (lag + (Number.isFinite(shift) ? Math.max(-0.5, Math.min(0.5, shift)) : 0)), clarity: b };
    }
  }
  return { f0: 0, clarity: best };
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

// Per-frame energy, pitch and voiced flag.
export function analyse(x, sr = SING_RATE) {
  const count = Math.max(1, Math.floor((x.length - FRAME) / HOP) + 1);
  const rms = new Float32Array(count);
  const f0 = new Float32Array(count);
  let peak = 0;
  for (let k = 0; k < count; k += 1) { rms[k] = rmsOf(x, k * HOP, FRAME); peak = Math.max(peak, rms[k]); }
  const floor = Math.max(0.004, peak * 0.1);
  const voiced = new Uint8Array(count);
  for (let k = 0; k < count; k += 1) {
    if (rms[k] < floor) continue;
    const p = detectPitch(x, k * HOP, sr);
    if (p.f0) { f0[k] = p.f0; voiced[k] = 1; }
  }
  // Median-smooth pitch and drop single-frame blips.
  const sm = new Float32Array(count);
  for (let k = 0; k < count; k += 1) {
    if (!voiced[k]) continue;
    const win = [];
    for (let j = k - 2; j <= k + 2; j += 1) if (j >= 0 && j < count && voiced[j]) win.push(f0[j]);
    sm[k] = median(win);
  }
  for (let k = 1; k < count - 1; k += 1) if (voiced[k] && !voiced[k - 1] && !voiced[k + 1]) { voiced[k] = 0; sm[k] = 0; }
  return { rms, f0: sm, voiced, count, floor };
}

// Split voiced runs into syllables at energy dips. Returns [{ from, to, last }] in frames (to exclusive);
// `last` = last syllable of a word (gets the long held vowel).
export function syllables(a, minFrames = 7) {
  const runs = [];
  let k = 0;
  while (k < a.count) {
    if (!a.voiced[k]) { k += 1; continue; }
    let e = k;
    while (e < a.count && (a.voiced[e] || (e + 1 < a.count && a.voiced[e + 1] && !a.voiced[e]))) e += 1;
    if (e - k >= 3) runs.push([k, e]);
    k = e + 1;
  }
  const out = [];
  for (const [from, to] of runs) {
    const cuts = [from];
    for (let j = from + minFrames; j < to - minFrames; j += 1) {
      const r = a.rms[j];
      const left = Math.max(...a.rms.slice(Math.max(cuts[cuts.length - 1], j - 8), j));
      const right = Math.max(...a.rms.slice(j + 1, Math.min(to, j + 9)));
      if (r < a.rms[j - 1] && r <= a.rms[j + 1] && r < 0.72 * Math.min(left, right) && j - cuts[cuts.length - 1] >= minFrames) cuts.push(j);
    }
    cuts.push(to);
    for (let i = 0; i < cuts.length - 1; i += 1) out.push({ from: cuts[i], to: cuts[i + 1], last: i === cuts.length - 2 });
  }
  return out;
}

// ---------- plan: how long each frame lasts in the output, and which note it sings ----------
const semi = (f, n) => f * 2 ** (n / 12);

export function planSong(a, tuneIndex = 0) {
  const syl = syllables(a);
  const tune = TUNES[((tuneIndex % TUNES.length) + TUNES.length) % TUNES.length];
  const pitched = [];
  for (let k = 0; k < a.count; k += 1) if (a.voiced[k]) pitched.push(a.f0[k]);
  const med = median(pitched) || 160;
  // Root: the voice's own middle pitch rounded to a semitone, so the tune sits where they naturally talk.
  const root = 440 * 2 ** (Math.round(12 * Math.log2(med / 440)) / 12);
  const stretch = new Float32Array(a.count).fill(1);
  const note = new Float32Array(a.count); // target Hz, 0 = keep as is (consonants / silence)
  const noteStart = new Int32Array(a.count).fill(-1);
  syl.forEach((s, i) => {
    const isFinal = i === syl.length - 1;
    const hold = isFinal ? 4.2 : s.last ? 3.1 : 1.7;
    const freq = semi(root, isFinal ? 0 : tune.notes[i % tune.notes.length]);
    const len = s.to - s.from;
    for (let k = s.from; k < s.to; k += 1) {
      const pos = (k - s.from) / Math.max(1, len - 1);
      // Hold the vowel, not the consonant at the start.
      stretch[k] = pos < 0.25 ? 1.15 : 1.15 + (hold - 1.15) * Math.min(1, (pos - 0.25) / 0.35);
      note[k] = freq;
      noteStart[k] = s.from;
    }
  });
  // Gaps between words get a short breath only (no long silences).
  let run = 0;
  for (let k = 0; k < a.count; k += 1) {
    if (a.voiced[k] || note[k]) { run = 0; continue; }
    run += 1;
    if (run > 12) stretch[k] = 0.3;
  }
  return { stretch, note, noteStart, root, tune: tune.name, syllables: syl.length };
}

// ---------- synthesis (TD-PSOLA) ----------
function pitchMarks(x, a, sr) {
  // Epochs: strongest sample in each pitch period of voiced frames; fixed 6 ms marks elsewhere.
  const marks = [];
  const periods = [];
  let t = 0;
  const unv = Math.round(sr * 0.006);
  while (t < x.length) {
    const k = Math.min(a.count - 1, Math.floor(t / HOP));
    const f = a.voiced[k] ? a.f0[k] : 0;
    if (!f) { marks.push(t); periods.push(unv); t += unv; continue; }
    const P = Math.round(sr / f);
    let best = t;
    let bv = -Infinity;
    const from = Math.max(0, Math.round(t - P * 0.3));
    const to = Math.min(x.length - 1, Math.round(t + P * 0.3));
    for (let i = from; i <= to; i += 1) if (x[i] > bv) { bv = x[i]; best = i; }
    if (marks.length && best <= marks[marks.length - 1]) best = marks[marks.length - 1] + Math.max(1, Math.round(P * 0.5));
    marks.push(best);
    periods.push(P);
    t = best + P;
  }
  return { marks, periods };
}

function nearestMark(marks, t) {
  let lo = 0;
  let hi = marks.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (marks[mid] < t) lo = mid + 1; else hi = mid; }
  if (lo > 0 && Math.abs(marks[lo - 1] - t) < Math.abs(marks[lo] - t)) return lo - 1;
  return lo;
}

export function singVoice(input, { sr = SING_RATE, tune = 0, maxSeconds = 11 } = {}) {
  const x = trimAndNormalise(input, sr);
  const a = analyse(x, sr);
  const plan = planSong(a, tune);
  const { marks, periods } = pitchMarks(x, a, sr);
  // Time map (frame resolution): cumulative output samples at each input frame.
  const cum = new Float64Array(a.count + 1);
  for (let k = 0; k < a.count; k += 1) cum[k + 1] = cum[k] + HOP * plan.stretch[k];
  const tail = x.length - a.count * HOP;
  const outLen = Math.min(Math.round(cum[a.count] + Math.max(0, tail)), Math.round(sr * maxSeconds));
  const voice = new Float32Array(outLen + sr);
  const toInput = (tOut) => {
    let lo = 0;
    let hi = a.count;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= tOut) lo = mid; else hi = mid - 1; }
    if (lo >= a.count) return a.count * HOP + (tOut - cum[a.count]);
    const frac = (tOut - cum[lo]) / Math.max(1e-9, cum[lo + 1] - cum[lo]);
    return (lo + frac) * HOP;
  };
  let tOut = 0;
  let logF = 0;
  while (tOut < outLen) {
    const tIn = Math.min(x.length - 1, toInput(tOut));
    const k = Math.min(a.count - 1, Math.floor(tIn / HOP));
    const m = nearestMark(marks, tIn);
    const Pin = periods[m];
    let Pout = Pin;
    if (plan.note[k] && a.voiced[k]) {
      const target = Math.log(plan.note[k]);
      logF = logF ? logF + (target - logF) * 0.18 : target; // short glide between notes
      const sinceStart = (tOut - cum[Math.max(0, plan.noteStart[k])]) / sr;
      const vib = sinceStart > 0.18 ? 0.012 * Math.min(1, (sinceStart - 0.18) / 0.3) * Math.sin(2 * Math.PI * 5.4 * (tOut / sr)) : 0;
      const f = Math.exp(logF + vib);
      Pout = Math.max(sr / 900, Math.min(sr / 60, sr / f));
    } else {
      logF = 0;
    }
    const half = Math.min(Pin, Math.round(Pout * 1.6));
    const center = marks[m];
    const gain = Math.min(1.4, Pout / Pin + 0.15);
    const at = Math.round(tOut);
    for (let i = -half; i < half; i += 1) {
      const src = center + i;
      if (src < 0 || src >= x.length) continue;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * i) / half);
      const dst = at + i;
      if (dst >= 0 && dst < voice.length) voice[dst] += x[src] * w * gain;
    }
    tOut += Pout;
  }
  const song = mixSong(voice.subarray(0, outLen + Math.round(sr * 0.8)), plan, a, cum, sr);
  return { samples: song, sr, tune: plan.tune, seconds: song.length / sr, syllables: plan.syllables };
}

function trimAndNormalise(input, sr) {
  let peak = 0;
  for (let i = 0; i < input.length; i += 1) peak = Math.max(peak, Math.abs(input[i]));
  const g = peak > 1e-4 ? 0.9 / peak : 1;
  const thr = 0.04;
  let s = 0;
  let e = input.length;
  const win = Math.round(sr * 0.02);
  while (s < input.length - win && rmsOf(input, s, win) * g < thr) s += win;
  while (e > s + win && rmsOf(input, e - win, win) * g < thr) e -= win;
  s = Math.max(0, s - win * 2);
  e = Math.min(input.length, e + win * 2);
  const out = new Float32Array(Math.max(FRAME * 2, e - s));
  for (let i = 0; i < e - s; i += 1) out[i] = input[s + i] * g;
  // Gentle DC removal.
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < out.length; i += 1) { const v = out[i] - prevIn + 0.995 * prevOut; prevIn = out[i]; prevOut = v; out[i] = v; }
  return out;
}

// ---------- background + reverb ----------
function mixSong(voice, plan, a, cum, sr) {
  const n = voice.length;
  const out = new Float32Array(n);
  // Tanpura-style drone on the root (low root + fifth), always on.
  const root = plan.root / 2;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const env = Math.min(1, t / 0.6) * Math.min(1, (n - i) / (sr * 0.6));
    const drone = Math.sin(2 * Math.PI * root * t) * 0.6 + Math.sin(2 * Math.PI * root * 1.5 * t) * 0.3 + Math.sin(2 * Math.PI * root * 2 * t) * 0.2;
    out[i] = drone * 0.045 * env * (0.85 + 0.15 * Math.sin(2 * Math.PI * 0.7 * t));
  }
  // Soft pad that follows the tune, one chord per sung note.
  let k = 0;
  while (k < a.count) {
    if (!plan.note[k]) { k += 1; continue; }
    const f = plan.note[k];
    let e = k;
    while (e < a.count && plan.note[e] === f && plan.noteStart[e] === plan.noteStart[k]) e += 1;
    const s0 = Math.round(cum[k]);
    const s1 = Math.min(n, Math.round(cum[e]) + Math.round(sr * 0.25));
    const len = Math.max(1, s1 - s0);
    for (let i = s0; i < s1; i += 1) {
      const t = (i - s0) / sr;
      const env = Math.min(1, t / 0.08) * Math.min(1, (s1 - i) / (sr * 0.2));
      const pad = Math.sin(2 * Math.PI * (f / 2) * t) + 0.5 * Math.sin(2 * Math.PI * (f / 2) * 1.25 * t) + 0.4 * Math.sin(2 * Math.PI * (f / 2) * 1.5 * t);
      // little pluck on each new note
      const pluck = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 7) * 0.5;
      out[i] += (pad * 0.035 + pluck * 0.08) * env;
    }
    k = e + (len ? 0 : 1);
  }
  // Voice on top (normalised), plus a small room reverb over everything.
  let vp = 0;
  for (let i = 0; i < n; i += 1) vp = Math.max(vp, Math.abs(voice[i]));
  const vg = vp > 1e-6 ? 0.75 / vp : 1;
  for (let i = 0; i < n; i += 1) out[i] += voice[i] * vg;
  const wet = reverb(out, sr);
  let peak = 0;
  for (let i = 0; i < n; i += 1) { out[i] = out[i] * 0.82 + wet[i] * 0.3; peak = Math.max(peak, Math.abs(out[i])); }
  const g = peak > 0.95 ? 0.95 / peak : 1;
  const fade = Math.round(sr * 0.4);
  for (let i = 0; i < n; i += 1) {
    let v = Math.tanh(out[i] * g * 1.1) / Math.tanh(1.1);
    if (i > n - fade) v *= (n - i) / fade;
    out[i] = v;
  }
  return out;
}

export function reverb(x, sr = SING_RATE) {
  const scale = sr / 44100;
  const combs = [1116, 1188, 1277, 1356].map((d) => Math.round(d * scale));
  const out = new Float32Array(x.length);
  for (const d of combs) {
    const buf = new Float32Array(d);
    let idx = 0;
    let lp = 0;
    for (let i = 0; i < x.length; i += 1) {
      const y = buf[idx];
      lp = y * 0.7 + lp * 0.3;
      buf[idx] = x[i] + lp * 0.8;
      idx = (idx + 1) % d;
      out[i] += y * 0.25;
    }
  }
  for (const d of [556, 441].map((v) => Math.round(v * scale))) {
    const buf = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < out.length; i += 1) {
      const b = buf[idx];
      const y = -out[i] + b;
      buf[idx] = out[i] + b * 0.5;
      idx = (idx + 1) % d;
      out[i] = y;
    }
  }
  return out;
}

// ---------- WAV ----------
export function encodeWav(samples, sr = SING_RATE) {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(bytes.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i += 1) bytes[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return bytes;
}

export function wavDataUrl(samples, sr = SING_RATE) {
  const bytes = encodeWav(samples, sr);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:audio/wav;base64,${btoa(bin)}`;
}

export function resample(data, fromRate, toRate = SING_RATE) {
  if (fromRate === toRate) return Float32Array.from(data);
  const ratio = fromRate / toRate;
  const out = new Float32Array(Math.floor(data.length / ratio));
  // simple box low-pass when going down, then linear interpolation
  const k = Math.max(1, Math.round(ratio));
  for (let i = 0; i < out.length; i += 1) {
    const p = i * ratio;
    const j = Math.floor(p);
    let s = 0;
    let c = 0;
    for (let q = 0; q < k; q += 1) { const v = data[j + q]; if (v !== undefined) { s += v; c += 1; } }
    out[i] = c ? s / c : 0;
  }
  return out;
}

// ---------- recording (browser only) ----------
export async function recordVoice(ms = VOICE_MS) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Indha phone-la voice record panna mudiyala.');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    throw new Error('Mic open aagala. Settings-la microphone permission kudu.');
  }
  try {
    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    const done = new Promise((resolve) => { rec.onstop = resolve; });
    rec.start();
    await new Promise((r) => setTimeout(r, ms));
    rec.stop();
    await done;
    const buf = await new Blob(chunks, { type: rec.mimeType || 'audio/webm' }).arrayBuffer();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    try {
      const audio = await ctx.decodeAudioData(buf);
      const ch = audio.getChannelData(0);
      return resample(ch, audio.sampleRate, SING_RATE);
    } finally {
      ctx.close?.();
    }
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
