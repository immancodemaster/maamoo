// The 3 sec "paatu voice" filter: pure math, no emulator needed.
import { describe, expect, it } from 'vitest';
import { analyse, detectPitch, encodeWav, planSong, SING_RATE, singVoice, syllables, TUNES } from '../src/lib/singVoice.js';

const sr = SING_RATE;
function voiced(dur, f0a, f0b = f0a) {
  const n = Math.round(dur * sr);
  const o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i += 1) {
    ph += (2 * Math.PI * (f0a + ((f0b - f0a) * i) / n)) / sr;
    let v = 0;
    for (let h = 1; h <= 10; h += 1) v += Math.sin(h * ph) / h;
    o[i] = v * 0.2 * Math.min(1, i / (0.02 * sr)) * Math.min(1, (n - i) / (0.02 * sr));
  }
  return o;
}
const quiet = (dur) => new Float32Array(Math.round(dur * sr));
function join(parts) {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
// "enna ... panra ... immanu": three words, the last two with two syllables each
const speech = join([quiet(0.2), voiced(0.18, 150, 160), quiet(0.03), voiced(0.22, 160, 140), quiet(0.12), voiced(0.3, 155, 135), quiet(0.1), voiced(0.15, 150), voiced(0.2, 165, 150), quiet(0.06), voiced(0.3, 150, 120), quiet(0.4)]);

describe('paatu voice', () => {
  it('finds the pitch of a voice', () => {
    expect(detectPitch(voiced(0.1, 220), 0).f0).toBeCloseTo(220, 0);
    expect(detectPitch(voiced(0.1, 110), 0).f0).toBeCloseTo(110, 0);
    expect(detectPitch(quiet(0.1), 0).f0).toBe(0);
  });
  it('splits speech into syllables', () => {
    const syl = syllables(analyse(speech));
    expect(syl.length).toBeGreaterThanOrEqual(4);
    expect(syl.length).toBeLessThanOrEqual(8);
  });
  it('stretches the words and sings them on the tune', () => {
    const a = analyse(speech);
    const plan = planSong(a, 1);
    const r = singVoice(speech, { tune: 1 });
    const spoken = (speech.length / sr) - 0.6; // minus the trimmed silence
    expect(r.seconds).toBeGreaterThan(spoken * 1.6);
    expect(r.seconds).toBeLessThanOrEqual(12);
    // The held notes land on the tune's notes (within a semitone).
    const wanted = TUNES[1].notes.map((n) => plan.root * 2 ** (n / 12));
    let hits = 0;
    for (let s = 0.3; s < r.seconds - 0.6; s += 0.25) {
      const p = detectPitch(r.samples, Math.round(s * sr));
      if (p.f0 && wanted.some((w) => Math.abs(12 * Math.log2(p.f0 / w)) < 1)) hits += 1;
    }
    expect(hits).toBeGreaterThanOrEqual(5);
    expect(Math.max(...r.samples.map(Math.abs))).toBeLessThanOrEqual(1);
  });
  it('fits in one snap as a WAV', () => {
    const r = singVoice(join([speech, speech]), { tune: 0 });
    const wav = encodeWav(r.samples);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(Math.ceil((wav.length * 4) / 3)).toBeLessThan(900000);
  });
});
