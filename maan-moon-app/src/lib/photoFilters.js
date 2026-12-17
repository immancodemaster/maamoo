// Surprise filters: every photo snap gets one random funny / ugly filter, done on the phone before upload.
// No face detection (free, works offline): warps aim at where a selfie face usually sits
// (middle of the frame, a little above centre). Pure pixel math on { data, width, height } so it can be tested.

export const FILTERS = [
  { id: 'bigeyes', name: 'Mutta kannu', emoji: '👀' },
  { id: 'potato', name: 'Potato moonji', emoji: '🥔' },
  { id: 'alien', name: 'Alien mama', emoji: '👽' },
  { id: 'swirl', name: 'Kozhambu swirl', emoji: '🌀' },
  { id: 'thatha', name: 'Thatha mode', emoji: '👴' },
  { id: 'glitch', name: 'Glitch aagiduchu', emoji: '📺' },
  { id: 'long', name: 'Neelama moonji', emoji: '🥒' },
  { id: 'wide', name: 'Agalama moonji', emoji: '🍔' },
  { id: 'wave', name: 'Alai alai', emoji: '🌊' },
  { id: 'fisheye', name: 'Meen kannu', emoji: '🐟' },
  { id: 'twins', name: 'Rendu per', emoji: '👯' },
  { id: 'nokia', name: '2005 Nokia cam', emoji: '📱' },
  { id: 'thermal', name: 'Thermal camera', emoji: '🔥' },
  { id: 'deepfry', name: 'Deep fry', emoji: '🍳' },
  { id: 'zombie', name: 'Zombie', emoji: '🧟' },
  { id: 'clones', name: 'Naalu per', emoji: '🪞' },
  { id: 'nose', name: 'Periya mookku', emoji: '👃' },
  { id: 'tiny', name: 'Kutti moonji', emoji: '🐜' }
];

export const filterById = (id) => FILTERS.find((f) => f.id === id) || null;

export function pickFilter(rand = Math.random, lastId = null) {
  const pool = FILTERS.filter((f) => f.id !== lastId);
  return pool[Math.floor(rand() * pool.length) % pool.length];
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function sampler(src) {
  const { data, width: w, height: h } = src;
  return (x, y, out, o) => {
    x = clamp(x, 0, w - 1);
    y = clamp(y, 0, h - 1);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.min(w - 1, x0 + 1);
    const y1 = Math.min(h - 1, y0 + 1);
    const fx = x - x0;
    const fy = y - y0;
    const a = (y0 * w + x0) * 4;
    const b = (y0 * w + x1) * 4;
    const c = (y1 * w + x0) * 4;
    const d = (y1 * w + x1) * 4;
    for (let k = 0; k < 3; k += 1) {
      const top = data[a + k] + (data[b + k] - data[a + k]) * fx;
      const bot = data[c + k] + (data[d + k] - data[c + k]) * fx;
      out[o + k] = top + (bot - top) * fy;
    }
    out[o + 3] = 255;
  };
}

// Geometric warp: map(x, y) -> [sx, sy] in source pixels.
function warp(src, map) {
  const { width: w, height: h } = src;
  const out = new Uint8ClampedArray(w * h * 4);
  const s = sampler(src);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [sx, sy] = map(x, y);
      s(sx, sy, out, (y * w + x) * 4);
    }
  }
  return { data: out, width: w, height: h };
}

// Bulge (k > 1 = magnify the middle) or pinch (k < 1 = shrink it) inside a circle.
function lens(cx, cy, r, k) {
  return (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d >= r || d === 0) return [x, y];
    const nd = (d / r) ** k * r;
    return [cx + (dx / d) * nd, cy + (dy / d) * nd];
  };
}

const chain = (...maps) => (x, y) => maps.reduceRight(([px, py], m) => m(px, py), [x, y]);

function eachPixel(src, fn) {
  const { data, width: w, height: h } = src;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const [r, g, b] = fn(data[i], data[i + 1], data[i + 2], x, y);
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
function vignette(x, y, w, h, amt) {
  const dx = (x - w / 2) / (w / 2);
  const dy = (y - h / 2) / (h / 2);
  return 1 - amt * Math.min(1, (dx * dx + dy * dy) * 0.6);
}

export function applyFilter(id, src, rand = Math.random) {
  const { width: w, height: h } = src;
  const m = Math.min(w, h);
  const cx = w / 2;
  const cy = h * 0.45; // selfie faces sit a bit above the middle
  const noise = () => (rand() - 0.5);
  switch (id) {
    case 'bigeyes': {
      const r = m * 0.17;
      return warp(src, chain(lens(cx - m * 0.13, cy - m * 0.05, r, 1.9), lens(cx + m * 0.13, cy - m * 0.05, r, 1.9)));
    }
    case 'potato': {
      const r = m * 0.48;
      const bulge = lens(cx, cy + m * 0.05, r, 1.6);
      const squash = (x, y) => [cx + (x - cx) * 0.8, cy + (y - cy) * 1.15];
      const out = warp(src, chain(squash, bulge));
      return eachPixel(out, (r2, g, b) => [r2 * 1.05 + 18, g * 0.92 + 8, b * 0.7]);
    }
    case 'alien': {
      const head = lens(cx, cy - m * 0.12, m * 0.42, 1.7);
      const chin = lens(cx, cy + m * 0.25, m * 0.25, 0.6);
      const out = warp(src, chain(head, chin));
      return eachPixel(out, (r, g, b) => [r * 0.6, g * 1.1 + 40, b * 0.7 + 10]);
    }
    case 'swirl': {
      const r = m * 0.45;
      return warp(src, (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.hypot(dx, dy);
        if (d >= r) return [x, y];
        const a = Math.atan2(dy, dx) + 3.2 * (1 - d / r) ** 2;
        return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      });
    }
    case 'thatha':
      return eachPixel(src, (r, g, b, x, y) => {
        const l = lum(r, g, b);
        const v = vignette(x, y, w, h, 0.7);
        const gr = noise() * 40;
        return [(l * 1.0 + 35 + gr) * v, (l * 0.88 + 20 + gr) * v, (l * 0.65 + gr) * v];
      });
    case 'glitch': {
      const out = new Uint8ClampedArray(src.data.length);
      const shift = Math.max(2, Math.round(w * 0.025));
      let rowShift = 0;
      for (let y = 0; y < h; y += 1) {
        if (y % Math.max(4, Math.round(h / 24)) === 0) rowShift = rand() < 0.35 ? Math.round(noise() * w * 0.12) : 0;
        for (let x = 0; x < w; x += 1) {
          const i = (y * w + x) * 4;
          const at = (xx) => (y * w + clamp(xx + rowShift, 0, w - 1)) * 4;
          out[i] = src.data[at(x + shift)];
          out[i + 1] = src.data[at(x) + 1];
          out[i + 2] = src.data[at(x - shift) + 2];
          out[i + 3] = 255;
        }
      }
      return { data: out, width: w, height: h };
    }
    case 'long': {
      const s = m * 0.35;
      return warp(src, (x, y) => {
        const g = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s));
        return [cx + (x - cx) * (1 + 0.75 * g), cy + (y - cy) * (1 - 0.3 * g)];
      });
    }
    case 'wide': {
      const s = m * 0.35;
      return warp(src, (x, y) => {
        const g = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s));
        return [cx + (x - cx) * (1 - 0.45 * g), cy + (y - cy) * (1 + 0.25 * g)];
      });
    }
    case 'wave': {
      const amp = m * 0.035;
      const len = m * 0.12;
      return warp(src, (x, y) => [x + amp * Math.sin(y / len * 2), y + amp * Math.sin(x / len * 2)]);
    }
    case 'fisheye': {
      const r = Math.hypot(w, h) / 2;
      return warp(src, (x, y) => {
        const dx = (x - w / 2) / r;
        const dy = (y - h / 2) / r;
        const d = Math.hypot(dx, dy);
        const f = d === 0 ? 1 : (d ** 1.7) / d;
        return [w / 2 + dx * f * r, h / 2 + dy * f * r];
      });
    }
    case 'twins':
      return warp(src, (x, y) => [x > w / 2 ? w - 1 - x : x, y]);
    case 'nokia': {
      const block = Math.max(2, Math.round(m / 55));
      const out = new Uint8ClampedArray(src.data.length);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const bx = Math.min(w - 1, Math.floor(x / block) * block);
          const by = Math.min(h - 1, Math.floor(y / block) * block);
          const j = (by * w + bx) * 4;
          const i = (y * w + x) * 4;
          for (let k = 0; k < 3; k += 1) out[i + k] = Math.round((src.data[j + k] * 1.15 + 10) / 64) * 64;
          out[i + 1] = Math.min(255, out[i + 1] + 12);
          out[i + 3] = 255;
        }
      }
      return { data: out, width: w, height: h };
    }
    case 'thermal':
      return eachPixel(src, (r, g, b) => {
        const t = lum(r, g, b) / 255;
        return [255 * clamp(t * 2.2 - 0.3, 0, 1), 255 * clamp(Math.sin(Math.PI * t) * 1.1, 0, 1), 255 * clamp(1 - t * 2, 0, 1)];
      });
    case 'deepfry':
      return eachPixel(src, (r, g, b) => {
        const l = lum(r, g, b);
        const sat = (c) => l + (c - l) * 2.6;
        const con = (c) => (c - 128) * 1.9 + 128;
        const gr = noise() * 50;
        return [Math.round(con(sat(r)) / 48) * 48 + 30 + gr, Math.round(con(sat(g)) / 48) * 48 + gr, Math.round(con(sat(b)) / 48) * 48 - 30 + gr];
      });
    case 'zombie':
      return eachPixel(src, (r, g, b, x, y) => {
        const l = lum(r, g, b);
        const v = vignette(x, y, w, h, 0.85);
        return [(l * 0.75 + r * 0.1) * v, (l * 0.85 + 35) * v, (l * 0.7 + 10) * v];
      });
    case 'clones':
      return warp(src, (x, y) => [(x * 2) % w, (y * 2) % h]);
    case 'nose':
      return warp(src, lens(cx, cy + m * 0.07, m * 0.2, 2.2));
    case 'tiny':
      return warp(src, lens(cx, cy, m * 0.42, 0.55));
    default:
      return src;
  }
}

// Browser: apply a random filter to a photo data URL. Returns { data, filter }.
export async function surpriseFilter(dataUrl, { rand = Math.random, lastId = null, toJpeg } = {}) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Photo open aagala.'));
    i.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const filter = pickFilter(rand, lastId);
  const src = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const out = applyFilter(filter.id, { data: src.data, width: src.width, height: src.height }, rand);
  ctx.putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
  return { data: toJpeg(canvas, canvas.width, canvas.height), filter };
}
