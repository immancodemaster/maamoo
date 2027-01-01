// Shared parts of the same-phone games. Each game is a plain object with pure logic on its own state:
//   { id, title, emoji, how, live, create(starter), step(s, dt), down(s, p), move(s, p), up(s, p), draw(ctx, s, names) }
// Every game is drawn and played on a 360 x 640 field. Player 0 sits at the bottom, player 1 at the top.
// Pointers come as { id, x, y, side }, where side is the half the finger first touched.
// A game ends when s.winner is 0, 1 or 'draw'.
export const W = 360;
export const H = 640;
export const DT = 1 / 120;
export const COLORS = ['#ff4f87', '#4f86ff'];
export const SOFT = ['#ffd0de', '#cbdcff'];
export const INK = '#251b3b';

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const toward = (v, goal, step) => (Math.abs(goal - v) <= step ? goal : v + Math.sign(goal - v) * step);

export function limitSpeed(o, max) {
  const v = Math.hypot(o.vx, o.vy);
  if (v > max) { o.vx *= max / v; o.vy *= max / v; }
}

// Two equal round bodies bounce off each other. Returns how hard they hit, or 0.
export function bump(a, b, bounce = 1) {
  const d = dist(a, b) || 0.01;
  const gap = a.r + b.r - d;
  if (gap <= 0) return 0;
  const nx = (b.x - a.x) / d;
  const ny = (b.y - a.y) / d;
  a.x -= nx * gap / 2; a.y -= ny * gap / 2;
  b.x += nx * gap / 2; b.y += ny * gap / 2;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return 0;
  const push = closing * (1 + bounce) / 2;
  a.vx -= push * nx; a.vy -= push * ny;
  b.vx += push * nx; b.vy += push * ny;
  return closing;
}

// Rolling balls lose a fixed speed each second, so they really stop.
export function roll(o, dt, drag) {
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  const v = Math.hypot(o.vx, o.vy);
  const k = v <= drag * dt ? 0 : (v - drag * dt) / v;
  o.vx *= k; o.vy *= k;
}
export const still = (o) => !o.vx && !o.vy;

export function addPoint(s, side, target, pause = 1) {
  s.score[side] += 1;
  s.flash = { side, t: pause };
  if (s.score[side] >= target) s.winner = side;
  else s.wait = pause;
}
// True while the short break after a point runs.
export function waiting(s, dt) {
  if (s.flash) { s.flash.t -= dt; if (s.flash.t <= 0) s.flash = null; }
  if (!s.wait) return false;
  s.wait = Math.max(0, s.wait - dt);
  return true;
}

// Pull back and let go, used by pool and mini golf. Returns the shot speed, or null for a tiny pull.
export function pullShot(aim, maxPull, maxSpeed) {
  const dx = aim.x0 - aim.x;
  const dy = aim.y0 - aim.y;
  const pull = Math.hypot(dx, dy);
  if (pull < 12) return null;
  const v = Math.min(pull, maxPull) / maxPull * maxSpeed;
  return { vx: dx / pull * v, vy: dy / pull * v, power: Math.min(pull, maxPull) / maxPull };
}

// ---------- drawing: cartoon style, thick dark outlines on everything solid ----------
const solid = (fill) => typeof fill === 'string' && fill[0] === '#';

export function circle(ctx, x, y, r, fill, stroke, width = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  const outline = stroke || (solid(fill) && fill !== INK && r >= 8 ? INK : null);
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = stroke ? width : 3; ctx.stroke(); }
}
export function box(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (solid(fill) && fill !== INK && Math.min(w, h) >= 10) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
}
export function line(ctx, x1, y1, x2, y2, color, width = 2, dash = []) {
  ctx.beginPath();
  ctx.setLineDash(dash);
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.setLineDash([]);
}
// A bar with a dark outline, like a stick or a wall.
export function stick(ctx, x1, y1, x2, y2, color, width) {
  line(ctx, x1, y1, x2, y2, INK, width + 5);
  line(ctx, x1, y1, x2, y2, color, width);
}
// A small cartoon face. look is a direction (length up to 1), up is 1 or -1: which player sees it the right way round.
export function face(ctx, x, y, size, { look = { x: 0, y: 0 }, up = 1, mood = 'happy' } = {}) {
  ctx.save();
  const way = typeof ctx.viewer === 'number' ? (ctx.viewer === (ctx.seat === 1 ? 1 : 0) ? 1 : -1) : up;
  ctx.translate(x, y);
  ctx.scale(way, way);
  const lx = look.x * way;
  const ly = look.y * way;
  [-1, 1].forEach((i) => {
    ctx.beginPath();
    ctx.ellipse(i * size * 0.36, -size * 0.15, size * 0.27, size * 0.33, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, size * 0.09);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(i * size * 0.36 + lx * size * 0.12, -size * 0.13 + ly * size * 0.16, size * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    if (mood === 'angry') line(ctx, i * size * 0.66, -size * 0.66, i * size * 0.16, -size * 0.42, INK, size * 0.14);
  });
  ctx.beginPath();
  if (mood === 'wow') ctx.arc(0, size * 0.48, size * 0.17, 0, Math.PI * 2);
  else ctx.arc(0, size * 0.26, size * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, size * 0.13);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}
// On two phones one person looks at the whole table: ctx.viewer is their side. On one phone it is not set.
export const canRead = (ctx, side) => typeof ctx.viewer !== 'number' || ctx.viewer === side;
// 1 when things of this side stand upright on the field, -1 when they stand on their head.
export const upFor = (ctx, side) => ((typeof ctx.viewer === 'number' ? ctx.viewer : side) ? -1 : 1);
// Text that the given player can read from their end of the phone. Big text gets a fat outline.
export function textFor(ctx, side, str, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  if ((typeof ctx.viewer === 'number' ? ctx.viewer : side) === 1) ctx.rotate(Math.PI);
  ctx.font = `400 ${size}px 'Lilita One', 'Manrope Variable', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (size >= 24) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = size > 50 ? 9 : 6;
    ctx.lineJoin = 'round';
    ctx.strokeText(str, 0, 0);
    ctx.fillStyle = color;
  } else ctx.fillStyle = color === '#fff' ? color : INK;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}
// Both sides of the field, each with a cartoon sunburst.
const RAY = ['#ffbfd2', '#b9cfff'];
export function halves(ctx) {
  [0, 1].forEach((side) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, side ? 0 : H / 2, W, H / 2);
    ctx.clip();
    ctx.fillStyle = SOFT[side];
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = RAY[side];
    for (let i = 0; i < 24; i += 2) {
      ctx.beginPath();
      ctx.moveTo(W / 2, H / 2);
      ctx.arc(W / 2, H / 2, 420, i * Math.PI / 12, (i + 1) * Math.PI / 12);
      ctx.fill();
    }
    ctx.restore();
  });
}
export function bigScore(ctx, s, offset = 150) {
  [0, 1].forEach((side) => {
    ctx.globalAlpha = s.flash?.side === side ? 1 : 0.32;
    textFor(ctx, side, String(s.score[side]), W / 2, side ? H / 2 - offset : H / 2 + offset, 84, COLORS[side]);
    ctx.globalAlpha = 1;
  });
}
// One line at each end of the phone, for games played in turns.
export function turnLines(ctx, lines, active, y = 30) {
  [0, 1].forEach((side) => {
    ctx.globalAlpha = active === side ? 1 : 0.65;
    textFor(ctx, side, lines[side], W / 2, side ? y : H - y, active === side ? 19 : 16, active === side ? COLORS[side] : INK);
    ctx.globalAlpha = 1;
  });
}
