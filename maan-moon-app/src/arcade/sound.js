// Game Zone sounds. They are made in code, so there are no sound files to load. One mute switch for the whole zone.
const KEY = 'maamoo_zone_mute';
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked: sound stays on */ }
let ctx = null;
let out = null;
let hiss = null;
const last = {};

// Each note: [wave, from Hz, to Hz, seconds, loudness, start after]. 'hiss' is filtered noise, its Hz is the filter.
const SOUNDS = {
  tap: [['sine', 520, 700, 0.05, 0.16, 0]],
  hit: [['triangle', 300, 130, 0.09, 0.5, 0], ['hiss', 1800, 900, 0.03, 0.25, 0]],
  shoot: [['hiss', 600, 2600, 0.14, 0.3, 0]],
  card: [['hiss', 3200, 1600, 0.06, 0.3, 0]],
  dice: [0, 0.07, 0.13, 0.22].map((t, i) => ['triangle', 900 - i * 120, 500, 0.04, 0.3, t]),
  turn: [['triangle', 440, 440, 0.07, 0.2, 0], ['triangle', 587, 587, 0.09, 0.2, 0.07]],
  tick: [['sine', 880, 880, 0.04, 0.12, 0]],
  count: [['square', 440, 440, 0.12, 0.13, 0]],
  go: [['square', 880, 880, 0.3, 0.14, 0]],
  point: [['triangle', 660, 660, 0.09, 0.4, 0], ['triangle', 990, 990, 0.16, 0.4, 0.08]],
  lost: [['triangle', 440, 330, 0.2, 0.35, 0]],
  wrong: [['sawtooth', 210, 120, 0.22, 0.2, 0]],
  win: [523, 659, 784, 1047].map((f, i) => ['triangle', f, f, i === 3 ? 0.45 : 0.13, 0.45, i * 0.12]),
  lose: [440, 392, 330].map((f, i) => ['triangle', f, f * 0.97, i === 2 ? 0.4 : 0.17, 0.35, i * 0.17]),
  draw: [523, 523].map((f, i) => ['triangle', f, f, 0.15, 0.35, i * 0.18])
};
export const SOUND_NAMES = Object.keys(SOUNDS);
const GAP = { hit: 0.08, tick: 0.12, point: 0.15, wrong: 0.3 }; // seconds before the same sound may play again

function wake() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  if (!ctx) {
    ctx = new Ctx();
    out = ctx.createDynamicsCompressor(); // many sounds at once must not crackle
    out.connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return true;
}

export function play(name, strength = 1) {
  if (muted || !SOUNDS[name] || document.hidden) return;
  try {
    if (!wake()) return;
    const now = ctx.currentTime;
    if (now - (last[name] ?? -1) < (GAP[name] ?? 0.03)) return;
    last[name] = now;
    const pitch = 0.95 + Math.random() * 0.1; // the same sound is never exactly the same twice
    SOUNDS[name].forEach(([wave, from, to, len, loud, late]) => {
      const t = now + late;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, loud * strength), t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      gain.connect(out);
      let node;
      if (wave === 'hiss') {
        node = ctx.createBufferSource();
        node.buffer = hiss;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.setValueAtTime(from, t);
        band.frequency.exponentialRampToValueAtTime(to, t + len);
        node.connect(band).connect(gain);
      } else {
        node = ctx.createOscillator();
        node.type = wave;
        node.frequency.setValueAtTime(from * pitch, t);
        node.frequency.exponentialRampToValueAtTime(to * pitch, t + len);
        node.connect(gain);
      }
      node.start(t);
      node.stop(t + len + 0.02);
    });
  } catch { /* a game never stops because of a sound */ }
}
export const isMuted = () => muted;
export function setMuted(on) {
  muted = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* lasts until the app closes */ }
  if (on) hush();
}
// Nothing may sound in the background or after leaving the Game Zone.
export function hush() { if (ctx?.state === 'running') ctx.suspend().catch(() => {}); }
