// Building blocks for the bigger game collection. Everything in a state is plain JSON, and chance comes from s.seed,
// so the second phone can work out the same next moment by itself.
import { box, canRead, circle, clamp, COLORS, dist, face, H, halves, INK, line, roll, textFor, turnLines, W } from './core.js';

export const copy = (v) => JSON.parse(JSON.stringify(v));
export const fresh = (extra) => ({ score: [0, 0], winner: null, seed: Math.floor(Math.random() * 4294967296), ...extra });
export const rnd = (s) => { s.seed = (s.seed * 1664525 + 1013904223) % 4294967296; return s.seed / 4294967296; };
export const int = (s, n) => Math.floor(rnd(s) * n);
export const between = (s, lo, hi) => lo + rnd(s) * (hi - lo);
export const pick = (s, list) => list[int(s, list.length)];
export const shuffle = (s, list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = int(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const range = (n) => Array.from({ length: n }, (_, i) => i);

// A pointer seen from that player's own seat: their edge is always at the bottom.
export const local = (p) => (p.side ? { ...p, x: W - p.x, y: H - p.y } : p);
// Draw as seen from one seat.
export function seat(ctx, side, fn) {
  const old = ctx.seat === 1 ? 1 : 0;
  ctx.save();
  if (side) { ctx.translate(W, H); ctx.rotate(Math.PI); }
  ctx.seat = side;
  fn();
  ctx.seat = old;
  ctx.restore();
}
const flipped = (ctx) => typeof ctx.viewer === 'number' && ctx.viewer !== (ctx.seat === 1 ? 1 : 0);
// Text and pictures that stand upright in the current seat, or for the one person who is looking.
export function say(ctx, str, x, y, size, color = INK) {
  ctx.save();
  ctx.translate(x, y);
  if (flipped(ctx)) ctx.rotate(Math.PI);
  ctx.font = `400 ${size}px 'Lilita One', 'Manrope Variable', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (color !== INK) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, size * 0.2); ctx.strokeStyle = INK; ctx.strokeText(str, 0, 0); }
  ctx.fillStyle = color;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}
export function pic(ctx, emoji, x, y, size, turn = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn + (flipped(ctx) ? Math.PI : 0));
  ctx.font = `${size}px 'Apple Color Emoji', 'Noto Color Emoji', 'Segoe UI Emoji', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(emoji, 0, size * 0.06);
  ctx.restore();
}
// A round cartoon animal. ears: bear, cat, frog, bird or none.
export function critter(ctx, x, y, r, color, { ears = 'bear', mood = 'happy', look, up = 1 } = {}) {
  const e = flipped(ctx) ? -1 : up;
  if (ears === 'bear') [-1, 1].forEach((i) => circle(ctx, x + i * r * 0.72, y - e * r * 0.72, r * 0.36, color, INK, 3));
  if (ears === 'frog') [-1, 1].forEach((i) => circle(ctx, x + i * r * 0.5, y - e * r * 0.85, r * 0.34, color, INK, 3));
  if (ears === 'cat') [-1, 1].forEach((i) => shape(ctx, [[x + i * r * 0.95, y - e * r * 1.15], [x + i * r * 0.95, y - e * r * 0.2], [x + i * r * 0.15, y - e * r * 0.9]], color));
  circle(ctx, x, y, r, color, INK, 3);
  face(ctx, x, y, r * 0.8, { mood, look, up });
  if (ears === 'bird') shape(ctx, [[x - r * 0.25, y + e * r * 0.12], [x + r * 0.25, y + e * r * 0.12], [x, y + e * r * 0.5]], '#ff9d2e');
}
export function shape(ctx, points, fill, width = 3) {
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (width) { ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.stroke(); }
}
export function button(ctx, text, x, y, w, h, on = true, color = '#ffd23f') {
  box(ctx, x - w / 2, y - h / 2 + 4, w, h, 14, INK);
  box(ctx, x - w / 2, y - h / 2, w, h, 14, on ? color : '#d9d4e6');
  say(ctx, text, x, y, 18);
}
export const inBox = (q, x, y, w, h) => Math.abs(q.x - x) <= w / 2 && Math.abs(q.y - y) <= h / 2;

const FLOORS = { grass: ['#8ade7f', '#7dd373'], water: ['#62c9f5', '#55bdec'], sand: ['#ffe0a0', '#fad48c'], ice: ['#dff5ff', '#cdecfb'], night: ['#4a3f86', '#41377a'], wood: ['#e8b67c', '#dfa96c'], road: ['#8d86a6', '#857e9f'], sky: ['#a8e4ff', '#9adcfb'] };
export function floor(ctx, kind) {
  if (!FLOORS[kind]) { halves(ctx); return; }
  for (let i = 0; i < 16; i += 1) { ctx.fillStyle = FLOORS[kind][i % 2]; ctx.fillRect(0, i * 40, W, 40); }
  [0, 1].forEach((side) => { ctx.fillStyle = COLORS[side]; ctx.fillRect(0, side ? 0 : H - 8, W, 8); });
}
export function midline(ctx) { line(ctx, 0, H / 2, W, H / 2, INK, 4); }
export function scores(ctx, s, y = 30) {
  [0, 1].forEach((side) => textFor(ctx, side, String(s.score[side]), side ? 26 : W - 26, side ? H / 2 - y : H / 2 + y, 34, COLORS[side]));
}
export function clockFace(ctx, left, { x = W / 2, y = H / 2 } = {}) {
  box(ctx, x - 27, y - 16, 54, 32, 14, left < 6 ? '#ff8a5c' : '#fff');
  seat(ctx, 0, () => say(ctx, String(Math.max(0, Math.ceil(left))), x, y, 20));
}

// ---- rounds and endings ----
export const byScore = (s) => (s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
// The game is decided, but both may look at the last move for a moment.
export const finish = (s, who) => { if (!s.end) s.end = { who, t: 1.2 }; };
export const ending = (s, dt) => {
  if (!s.end) return false;
  s.end.t -= dt;
  if (s.end.t <= 0) s.winner = s.end.who;
  return true;
};
// who wins this round ('draw' for nobody); the next round starts after a short break.
export function point(s, who, target) {
  if (s.again || s.end) return;
  if (who !== 'draw') s.score[who] += 1;
  s.again = { who, t: 1.1 };
  if (who !== 'draw' && s.score[who] >= target) { s.again = null; s.last = who; finish(s, who); }
}
export const blocked = (s) => Boolean(s.end || s.again);
export function verdict(ctx, s) {
  const who = s.end ? s.end.who : s.again?.who;
  if (who === undefined) return;
  [0, 1].forEach((side) => textFor(ctx, side, who === 'draw' ? 'Draw!' : who === side ? 'Yes! 🎉' : 'Oh no!', W / 2, side ? H / 2 - 70 : H / 2 + 70, 36, who === side ? '#ffd23f' : '#fff'));
}

// Both play at the same time, each in their own half, written from that player's seat (their half is y 320 to 640).
// g: { time, target, same, floor, setup(s), make(s, side), down/move/up(me, q, s, side), all(s, dt), step(me, dt, s, side), under(ctx, s), draw(ctx, me, s, side), over(ctx, s) }
export function lanes(g) {
  const deal = (s) => {
    g.setup?.(s);
    s.p = [0, 1].map((side) => g.make(s, side));
    if (g.same) s.p[1] = copy(s.p[0]);
  };
  const act = (kind) => (s, p) => { if (!blocked(s) && g[kind]) g[kind](s.p[p.side], local(p), s, p.side); };
  return {
    live: true, look: 480, ...g.info,
    create(starter = 0) { const s = fresh({ first: starter, left: g.time || 0, t: 0, all: 0 }); deal(s); return s; },
    down: act('down'), move: act('move'), up: act('up'),
    step(s, dt) {
      if (ending(s, dt)) return;
      if (s.again) { s.again.t -= dt; if (s.again.t <= 0) { s.again = null; s.first = 1 - s.first; s.t = 0; deal(s); } return; }
      s.t += dt;
      s.all += dt;
      g.all?.(s, dt);
      if (g.step) s.p.forEach((me, side) => g.step(me, dt, s, side));
      if (s.all > (g.max || 240) && !s.end) finish(s, byScore(s)); // no game goes on for ever
      if (g.time && !blocked(s)) { s.left -= dt; if (s.left <= 0) finish(s, byScore(s)); }
    },
    draw(ctx, s, names) {
      floor(ctx, g.floor);
      g.under?.(ctx, s, names);
      if (!g.noLine) midline(ctx);
      [0, 1].forEach((side) => seat(ctx, side, () => g.draw(ctx, s.p[side], s, side, names)));
      g.over?.(ctx, s, names);
      if (!g.noScore) scores(ctx, s, g.scoreAt); // scoreAt: how far from the middle, clockAt: { x, y }
      if (g.time) clockFace(ctx, s.left, g.clockAt);
      verdict(ctx, s);
    }
  };
}

// One shared table, in turns. p.side must be the side whose turn it is.
// faces: the table turns to the person who plays (or who looks), so text and buttons can be read.
// upright: on two phones each person sees the table with its top up, for games where things fall down.
// g: { faces, upright, make(s), tap(s, q), after(s), step(s, dt), draw(ctx, s, names, side), note(s, side) }
export function table(g) {
  const at = (p) => (g.faces || (g.upright && p.far) ? local(p) : p);
  return {
    live: false, shared: true, look: 320, ...g.info,
    create(starter = 0) { const s = fresh({ turn: starter, busy: 0 }); g.make(s); return s; },
    down(s, p) { if (!blocked(s) && !s.busy && p.side === s.turn) g.tap?.(s, at(p)); },
    move(s, p) { if (!blocked(s) && !s.busy && p.side === s.turn) g.move?.(s, at(p)); },
    up(s, p) { if (!blocked(s) && !s.busy && p.side === s.turn) g.up?.(s, at(p)); },
    step(s, dt) {
      if (ending(s, dt)) return;
      if (s.again) { s.again.t -= dt; if (s.again.t <= 0) { s.again = null; g.make(s); } return; }
      if (s.busy) { s.busy = Math.max(0, s.busy - dt); if (!s.busy) g.after?.(s); }
      g.step?.(s, dt);
    },
    draw(ctx, s, names) {
      floor(ctx, g.floor);
      if (g.faces) { const side = typeof ctx.viewer === 'number' ? ctx.viewer : s.turn; seat(ctx, side, () => g.draw(ctx, s, names, side)); } else {
        seat(ctx, g.upright && ctx.viewer === 1 ? 1 : 0, () => g.draw(ctx, s, names));
        turnText(ctx, s, names, g.note, g.edge);
      }
      verdict(ctx, s);
    }
  };
}
export function turnText(ctx, s, names, note, edge = 40) {
  const text = (side) => {
    const extra = note ? ` · ${note(s, side)}` : '';
    if (!canRead(ctx, side)) return `${names[side]}${extra}`;
    return `${s.turn === side ? 'Your turn' : `${names[1 - side]}'s turn`}${extra}`;
  };
  turnLines(ctx, [text(0), text(1)], s.turn, edge);
}
export const whoPlays = (ctx, s, names) => (typeof ctx.viewer !== 'number' || ctx.viewer === s.turn ? 'Your turn' : `${names[s.turn]} is playing`);

// ---- grids ----
export const grid = (cols, rows, size, y = H / 2) => ({ cols, rows, size, x: (W - cols * size) / 2, y: y - rows * size / 2 });
export function cellAt(g, q) {
  const c = Math.floor((q.x - g.x) / g.size);
  const r = Math.floor((q.y - g.y) / g.size);
  return c < 0 || r < 0 || c >= g.cols || r >= g.rows ? -1 : r * g.cols + c;
}
export const mid = (g, i) => ({ x: g.x + (i % g.cols + 0.5) * g.size, y: g.y + (Math.floor(i / g.cols) + 0.5) * g.size });
export function plate(ctx, g, color = '#fff', pad = 8) { box(ctx, g.x - pad, g.y - pad, g.cols * g.size + pad * 2, g.rows * g.size + pad * 2, 14, color); }
// n equal marks next to each other in any direction; returns the mark or null.
export function rowOf(board, cols, rows, n) {
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === null) continue;
    const c = i % cols;
    const r = Math.floor(i / cols);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const ec = c + dx * (n - 1);
      const er = r + dy * (n - 1);
      if (ec < 0 || ec >= cols || er >= rows) continue;
      let k = 1;
      while (k < n && board[i + k * (dy * cols + dx)] === board[i]) k += 1;
      if (k === n) return board[i];
    }
  }
  return null;
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export function die(ctx, n, x, y, size, held = false) {
  box(ctx, x - size / 2, y - size / 2, size, size, size * 0.24, held ? '#ffd23f' : '#fff');
  (PIPS[n] || []).forEach((k) => circle(ctx, x + (k % 3 - 1) * size * 0.27, y + (Math.floor(k / 3) - 1) * size * 0.27, size * 0.09, INK));
}

// ---- moving with one finger: put it down anywhere and pull ----
export function steer(me, q, kind) {
  if (kind === 'down') { me.grip = { x: q.x, y: q.y }; me.dir = null; } else if (kind === 'move' && me.grip) {
    const dx = q.x - me.grip.x;
    const dy = q.y - me.grip.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) me.dir = { x: dx / d, y: dy / d };
    if (d > 60) { me.grip.x = q.x - dx / d * 60; me.grip.y = q.y - dy / d * 60; }
  } else if (kind === 'up') { me.grip = null; me.dir = null; }
}
// Both run around in one arena. g as in lanes, but positions are on the real field; men have x, y, r.
export function arena(g) {
  const game = lanes({ noLine: true, ...g });
  ['down', 'move', 'up'].forEach((kind) => { game[kind] = (s, p) => { if (!blocked(s)) { steer(s.p[p.side], p, kind); g[kind]?.(s.p[p.side], p, s, p.side); } }; });
  game.look = 320;
  game.draw = (ctx, s, names) => {
    floor(ctx, g.floor);
    g.under?.(ctx, s, names);
    s.p.forEach((me, side) => g.draw(ctx, me, s, side, names));
    g.over?.(ctx, s, names);
    scores(ctx, s);
    if (g.time) clockFace(ctx, s.left);
    verdict(ctx, s);
  };
  return game;
}
export const homeSpot = (side, off = 110) => ({ x: W / 2, y: side ? off : H - off });
export function keepIn(o, pad = 0) { o.x = clamp(o.x, o.r + pad, W - o.r - pad); o.y = clamp(o.y, o.r + pad, H - o.r - pad); }
export function outOf(o, b) { // push a round thing out of a box { x, y, w, h }; true when they touch
  const nx = clamp(o.x, b.x, b.x + b.w);
  const ny = clamp(o.y, b.y, b.y + b.h);
  const d = Math.hypot(o.x - nx, o.y - ny);
  if (d >= o.r) return false;
  if (d < 0.01) { o.y = o.y < b.y + b.h / 2 ? b.y - o.r : b.y + b.h + o.r; return true; }
  o.x = nx + (o.x - nx) / d * o.r;
  o.y = ny + (o.y - ny) / d * o.r;
  return true;
}

// ---- round things that slide and knock, any weight ----
export function slide(list, dt, drag, walls = true, bounce = 0.85) {
  list.forEach((o) => {
    if (o.gone) return;
    roll(o, dt, drag);
    if (walls) {
      if (o.x < o.r || o.x > W - o.r) { o.x = clamp(o.x, o.r, W - o.r); o.vx *= -bounce; }
      if (o.y < o.r || o.y > H - o.r) { o.y = clamp(o.y, o.r, H - o.r); o.vy *= -bounce; }
    }
  });
  for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) if (!list[i].gone && !list[j].gone) knock(list[i], list[j], 0.9);
}
export function knock(a, b, bounce = 0.9) {
  const d = dist(a, b) || 0.01;
  const gap = a.r + b.r - d;
  if (gap <= 0) return 0;
  const nx = (b.x - a.x) / d;
  const ny = (b.y - a.y) / d;
  const ma = a.m || 1;
  const mb = b.m || 1;
  a.x -= nx * gap * mb / (ma + mb); a.y -= ny * gap * mb / (ma + mb);
  b.x += nx * gap * ma / (ma + mb); b.y += ny * gap * ma / (ma + mb);
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return 0;
  const j = closing * (1 + bounce) / (1 / ma + 1 / mb);
  a.vx -= j / ma * nx; a.vy -= j / ma * ny;
  b.vx += j / mb * nx; b.vy += j / mb * ny;
  return closing;
}
export function aimLine(ctx, from, aim, max) {
  if (!aim) return;
  const dx = aim.x0 - aim.x;
  const dy = aim.y0 - aim.y;
  const d = Math.hypot(dx, dy);
  if (d < 12) return;
  const k = Math.min(d, max) / d * 1.5;
  line(ctx, from.x, from.y, from.x + dx * k, from.y + dy * k, INK, 9);
  line(ctx, from.x, from.y, from.x + dx * k, from.y + dy * k, '#ffd23f', 4);
}
