// NPPT, "Nee Pesunaaley Paatu Thaan": turn a 3 sec voice clip into a little sung tune, all on the phone (no server, no paid API).
// Speech -> syllables -> each syllable gets a note of a short tune, the last vowel of each word is held
// ("ennaaaa panraaaa imaaaanuuuu"), pitch is moved with TD-PSOLA (keeps the voice sounding like the person),
// then a soft drone + pad + reverb are added and it is written out as a small WAV.
// Everything here is plain math on Float32Arrays so it can be tested in node.

export const SING_RATE = 22050;
export const VOICE_MS = 3000;
export const TUNES = [
  { name: 'Kuthu', bpm: 100, style: 'kuthu', notes: [0, 4, 7, 4, 9, 7, 4, 2] },
  { name: 'Melody', bpm: 84, style: 'soft', notes: [7, 4, 2, 4, 0, 2, 4, 0] },
  { name: 'Happy', bpm: 108, style: 'happy', notes: [0, 0, 7, 7, 9, 9, 7, 5, 4, 2] },
  { name: 'Romance', bpm: 78, style: 'soft', notes: [0, 3, 7, 5, 3, 2, 0, -2] },
  { name: 'Thaalattu', bpm: 70, style: 'lullaby', notes: [0, 2, 4, 2, 0, -3, 0] }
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
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Each syllable becomes one note, and every note starts on the beat ("ennaaa | panraaa | imaaa-nuuu").
// The consonant at the start keeps its natural speed; only the vowel is held to fill the note.
export function planSong(a, tuneIndex = 0, sr = SING_RATE) {
  const syl = syllables(a);
  const tune = TUNES[((tuneIndex % TUNES.length) + TUNES.length) % TUNES.length];
  const pitched = [];
  for (let k = 0; k < a.count; k += 1) if (a.voiced[k]) pitched.push(a.f0[k]);
  const med = median(pitched) || 160;
  // Root: the voice's own middle pitch rounded to a semitone, so the tune sits where they naturally talk.
  const root = 440 * 2 ** (Math.round(12 * Math.log2(med / 440)) / 12);
  const eighth = (60 / tune.bpm / 2) * sr; // samples
  const stretch = new Float32Array(a.count).fill(1);
  const note = new Float32Array(a.count); // target Hz, 0 = keep as is (consonants / silence)
  const noteIndex = new Int32Array(a.count).fill(-1);
  // Before the first syllable: keep at most ~0.12 s of lead-in.
  if (syl.length) {
    const lead = syl[0].from;
    const keep = Math.round((0.12 * sr) / HOP);
    for (let k = 0; k < lead; k += 1) stretch[k] = lead > keep ? keep / lead : 1;
  }
  const notes = [];
  syl.forEach((s, i) => {
    const isFinal = i === syl.length - 1;
    const nextFrom = isFinal ? a.count : syl[i + 1].from;
    const len = s.to - s.from;
    const cons = Math.max(1, Math.round(len * 0.22));
    // gap after the syllable (unvoiced consonants / breath): natural, but at most ~0.14 s
    const gap = nextFrom - s.to;
    const gapKeep = Math.round((0.14 * sr) / HOP);
    const gapStretch = gap > gapKeep ? gapKeep / gap : 1;
    const gapOut = gap * HOP * gapStretch;
    const consOut = cons * HOP * 1.05;
    // natural sung length, then snapped to whole eighths
    const want = len * HOP * (isFinal ? 4.2 : s.last ? 3.0 : 1.7) + gapOut;
    let n = Math.max(isFinal ? 4 : s.last ? 2 : 1, Math.round(want / eighth));
    // vowel frames get a smooth ramp up to the hold factor
    const ramp = [];
    for (let k = s.from + cons; k < s.to; k += 1) ramp.push(Math.min(1, (k - s.from - cons + 1) / 3));
    const rampSum = ramp.reduce((x, y) => x + y, 0) || 1;
    const vowelFrames = ramp.length;
    let v = 1;
    for (let tries = 0; tries < 8; tries += 1) {
      const target = n * eighth - consOut - gapOut;
      v = 1.05 + (target / HOP - 1.05 * vowelFrames) / rampSum;
      if (v >= 1) break;
      n += 1;
    }
    v = clamp(v, 1, 12);
    const freq = semi(root, isFinal ? 0 : tune.notes[i % tune.notes.length]);
    for (let k = s.from; k < s.to; k += 1) {
      const r = k - s.from - cons;
      stretch[k] = r < 0 ? 1.05 : 1.05 + (v - 1.05) * ramp[r];
      note[k] = freq;
      noteIndex[k] = i;
    }
    for (let k = s.to; k < nextFrom; k += 1) stretch[k] = isFinal ? Math.min(1, gapStretch) : gapStretch;
    notes.push({ freq, beats: n, from: s.from });
  });
  return { stretch, note, noteIndex, notes, root, tune, eighth, syllables: syl.length };
}

// ---------- synthesis (TD-PSOLA with grain blending) ----------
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

function markBefore(marks, t) {
  let lo = 0;
  let hi = marks.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (marks[mid] <= t) lo = mid; else hi = mid - 1; }
  return lo;
}

function addGrain(out, wsum, x, center, half, at, gain) {
  for (let i = -half; i < half; i += 1) {
    const src = center + i;
    const dst = at + i;
    if (src < 0 || src >= x.length || dst < 0 || dst >= out.length) continue;
    const w = (0.5 + 0.5 * Math.cos((Math.PI * i) / half)) * gain;
    out[dst] += x[src] * w;
    wsum[dst] += w;
  }
}

// Sing the voice on the plan. Returns the dry voice, already placed on the beat grid (starts at `lead`).
function synthVoice(x, a, plan, sr, lead, maxLen) {
  const { marks, periods } = pitchMarks(x, a, sr);
  const cum = new Float64Array(a.count + 1);
  for (let k = 0; k < a.count; k += 1) cum[k + 1] = cum[k] + HOP * plan.stretch[k];
  const start0 = plan.notes.length ? cum[plan.notes[0].from] : 0;
  const shift = lead - start0; // so the first sung note lands exactly on the beat after the intro
  const outLen = Math.min(maxLen, Math.round(cum[a.count] + shift + sr * 0.2));
  const out = new Float32Array(outLen);
  const wsum = new Float32Array(outLen);
  const toInput = (tOut) => {
    const t = tOut - shift;
    if (t <= 0) return t / Math.max(0.05, plan.stretch[0] || 1);
    let lo = 0;
    let hi = a.count;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= t) lo = mid; else hi = mid - 1; }
    if (lo >= a.count) return a.count * HOP + (t - cum[a.count]);
    const frac = (t - cum[lo]) / Math.max(1e-9, cum[lo + 1] - cum[lo]);
    return (lo + frac) * HOP;
  };
  let tOut = Math.max(0, shift);
  let logF = 0;
  let lastNote = -1;
  let noteStartOut = 0;
  let drift = 0;
  while (tOut < outLen) {
    const tIn = toInput(tOut);
    if (tIn < 0) { tOut += sr * 0.005; continue; }
    if (tIn >= x.length - 1) break;
    const k = Math.min(a.count - 1, Math.floor(tIn / HOP));
    const m = markBefore(marks, tIn);
    const m2 = Math.min(marks.length - 1, m + 1);
    const span = Math.max(1, marks[m2] - marks[m]);
    const alpha = m2 === m ? 0 : clamp((tIn - marks[m]) / span, 0, 1);
    const Pin = periods[m];
    let Pout = Pin;
    if (plan.note[k] && a.voiced[k]) {
      const idx = plan.noteIndex[k];
      if (idx !== lastNote) { lastNote = idx; noteStartOut = tOut; }
      const since = (tOut - noteStartOut) / sr;
      // little scoop up into each note, then steady, then vibrato on held notes
      const scoop = since < 0.07 ? -0.045 * (1 - since / 0.07) : 0;
      const target = Math.log(plan.note[k]) + scoop;
      logF = logF ? logF + (target - logF) * 0.35 : target;
      const vibAmt = since > 0.25 ? 0.011 * Math.min(1, (since - 0.25) / 0.35) : 0;
      drift = drift * 0.98 + (Math.sin(tOut * 0.0007) * 0.002);
      const f = Math.exp(logF + vibAmt * Math.sin(2 * Math.PI * 5.2 * (tOut / sr)) + drift);
      Pout = clamp(sr / f, sr / 900, sr / 60);
    } else {
      logF = 0;
      lastNote = -1;
    }
    const at = Math.round(tOut);
    const half = Pin;
    // Blend the two nearest input periods so held vowels don't buzz from one repeated grain.
    if (alpha < 0.98) addGrain(out, wsum, x, marks[m], half, at, 1 - alpha);
    if (alpha > 0.02) addGrain(out, wsum, x, marks[m2], periods[m2], at, alpha);
    tOut += Pout;
  }
  for (let i = 0; i < outLen; i += 1) out[i] /= Math.max(1, wsum[i]);
  return { voice: out, cum, shift };
}

export function singVoice(input, { sr = SING_RATE, tune = 0, maxSeconds = 11 } = {}) {
  const x = trimAndNormalise(input, sr);
  const a = analyse(x, sr);
  const plan = planSong(a, tune, sr);
  const beat = plan.eighth * 2;
  const lead = Math.round(beat * 2); // two beats of music before the voice comes in
  const maxLen = Math.round(sr * maxSeconds);
  const { voice } = synthVoice(x, a, plan, sr, lead, maxLen);
  const song = mixSong(voice, plan, sr, lead, maxLen);
  return { samples: song, sr, tune: plan.tune.name, seconds: song.length / sr, syllables: plan.syllables };
}

// Plain voice (tune off): just cleaned up and levelled.
export function plainVoice(input, { sr = SING_RATE } = {}) {
  const x = trimAndNormalise(input, sr);
  // The high-pass can push peaks past full scale, so level it again.
  let peak = 0;
  for (let i = 0; i < x.length; i += 1) peak = Math.max(peak, Math.abs(x[i]));
  if (peak > 0.92) for (let i = 0; i < x.length; i += 1) x[i] *= 0.92 / peak;
  const fade = Math.round(sr * 0.05);
  for (let i = 0; i < fade && i < x.length; i += 1) { x[i] *= i / fade; x[x.length - 1 - i] *= i / fade; }
  return { samples: x, sr, seconds: x.length / sr };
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
  // High-pass (~90 Hz) to drop rumble and DC.
  const rc = 1 / (2 * Math.PI * 90);
  const al = rc / (rc + 1 / sr);
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < out.length; i += 1) { const v = al * (prevOut + out[i] - prevIn); prevIn = out[i]; prevOut = v; out[i] = v; }
  return out;
}

// ---------- the band: drums, bass, chords, a soft lead doubling the tune, reverb ----------
function noiseGen(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; };
}

function mixSong(voice, plan, sr, lead, maxLen) {
  const beat = plan.eighth * 2;
  const style = plan.tune.style;
  // Song length: voice end, rounded up to the end of the bar, plus a short ring-out.
  let vEnd = voice.length;
  while (vEnd > 0 && Math.abs(voice[vEnd - 1]) < 1e-4) vEnd -= 1;
  const bar = beat * 4;
  const n = Math.min(maxLen, Math.round(Math.ceil(vEnd / bar) * bar + sr * 0.6));
  const band = new Float32Array(n);
  const rnd = noiseGen(7);
  // Note timeline on the beat grid
  const timeline = [];
  let t = lead;
  plan.notes.forEach((nt) => { timeline.push({ at: t, len: nt.beats * plan.eighth, freq: nt.freq }); t += nt.beats * plan.eighth; });
  const rootLow = plan.root / 2;
  const chordOf = (f) => {
    // pick a simple chord root under the sung note (I, IV or V of the key)
    const st = Math.round(12 * Math.log2(f / plan.root));
    const deg = ((st % 12) + 12) % 12;
    if ([5, 9].includes(deg)) return semi(rootLow, 5); // IV
    if ([7, 11, 2].includes(deg)) return semi(rootLow, 7); // V
    return rootLow; // I
  };
  // chords + lead
  const intro = { at: 0, len: lead, freq: plan.root };
  for (const nt of [intro, ...timeline]) {
    const s0 = Math.round(nt.at);
    const s1 = Math.min(n, Math.round(nt.at + nt.len));
    const cr = chordOf(nt.freq);
    for (let i = s0; i < s1; i += 1) {
      const tt = (i - s0) / sr;
      const env = Math.min(1, tt / 0.03) * Math.min(1, (s1 - i) / (sr * 0.05));
      let pad = 0;
      for (const ratio of [1, 1.26, 1.5, 2]) pad += Math.sin(2 * Math.PI * cr * ratio * (i / sr)) * (ratio === 1 ? 0.9 : 0.5);
      band[i] += pad * 0.022 * env;
      // bass on each beat
      const inBeat = ((i - lead + beat * 100) % beat) / sr;
      if (style !== 'lullaby') band[i] += Math.sin(2 * Math.PI * (cr / 2) * inBeat) * Math.exp(-inBeat * 6) * 0.16;
      if (nt !== intro) {
        // soft lead an octave up, doubling the tune quietly so the melody is easy to hear
        const lf = nt.freq * 2;
        band[i] += (Math.sin(2 * Math.PI * lf * tt) + 0.3 * Math.sin(4 * Math.PI * lf * tt)) * Math.exp(-tt * 2.2) * 0.04 * env;
      }
    }
  }
  if (style === 'lullaby') {
    // tanpura-ish drone instead of drums
    for (let i = 0; i < n; i += 1) {
      const tt = i / sr;
      const env = Math.min(1, tt / 0.6) * Math.min(1, (n - i) / (sr * 0.6));
      band[i] += (Math.sin(2 * Math.PI * rootLow * tt) * 0.6 + Math.sin(2 * Math.PI * rootLow * 1.5 * tt) * 0.3) * 0.05 * env;
    }
  } else {
    // drums on the grid: kick, clap, shaker
    const pattern = style === 'kuthu'
      ? { kick: [0, 3, 4, 6], clap: [2, 6], shaker: [0, 1, 2, 3, 4, 5, 6, 7] }
      : style === 'happy'
        ? { kick: [0, 4], clap: [2, 6], shaker: [1, 3, 5, 7] }
        : { kick: [0, 5], clap: [4], shaker: [2, 6] };
    const vol = style === 'kuthu' ? 1 : 0.7;
    for (let step = 0; step * plan.eighth < n; step += 1) {
      const s0 = Math.round(step * plan.eighth);
      const pos = step % 8;
      if (pattern.kick.includes(pos)) for (let i = 0; i < sr * 0.18 && s0 + i < n; i += 1) { const tt = i / sr; band[s0 + i] += Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-tt * 30)) * tt) * Math.exp(-tt * 14) * 0.32 * vol; }
      if (pattern.clap.includes(pos)) for (let i = 0; i < sr * 0.12 && s0 + i < n; i += 1) { const tt = i / sr; band[s0 + i] += rnd() * Math.exp(-tt * 28) * 0.12 * vol; }
      if (pattern.shaker.includes(pos)) for (let i = 0; i < sr * 0.04 && s0 + i < n; i += 1) { const tt = i / sr; band[s0 + i] += rnd() * Math.exp(-tt * 90) * 0.035 * vol; }
    }
  }
  // Voice: level it, light chorus (a slightly moving copy) so it sounds sung, not spoken.
  let vp = 0;
  for (let i = 0; i < voice.length; i += 1) vp = Math.max(vp, Math.abs(voice[i]));
  const vg = vp > 1e-6 ? 0.7 / vp : 1;
  const vox = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const dry = i < voice.length ? voice[i] : 0;
    const d = (0.019 + 0.003 * Math.sin(2 * Math.PI * 0.9 * (i / sr))) * sr;
    const j = i - d;
    const j0 = Math.floor(j);
    const fr = j - j0;
    const wet = j0 >= 0 && j0 + 1 < voice.length ? voice[j0] * (1 - fr) + voice[j0 + 1] * fr : 0;
    vox[i] = (dry + wet * 0.35) * vg;
  }
  const mix = new Float32Array(n);
  for (let i = 0; i < n; i += 1) mix[i] = vox[i] + band[i];
  const wet = reverb(vox, sr);
  let peak = 0;
  for (let i = 0; i < n; i += 1) { mix[i] = mix[i] * 0.85 + wet[i] * 0.32; peak = Math.max(peak, Math.abs(mix[i])); }
  const g = peak > 0.95 ? 0.95 / peak : 1;
  const fade = Math.round(sr * 0.5);
  for (let i = 0; i < n; i += 1) {
    let v = Math.tanh(mix[i] * g * 1.2) / Math.tanh(1.2);
    if (i > n - fade) v *= (n - i) / fade;
    mix[i] = v;
  }
  return mix;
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
