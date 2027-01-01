import { box, canRead, circle, clamp, COLORS, dist, face, H, halves, INK, line, pullShot, roll, stick, still, turnLines, upFor, W } from '../core.js';

export const FIELD = { l: 24, r: W - 24, t: 56, b: H - 56 };
// Walls are [x, y, width, height].
export const HOLES = [
  { start: { x: 180, y: 520 }, cup: { x: 180, y: 120 }, walls: [[110, 300, 140, 22]] },
  { start: { x: 80, y: 520 }, cup: { x: 80, y: 120 }, walls: [[24, 310, 210, 22]] },
  { start: { x: 290, y: 530 }, cup: { x: 70, y: 110 }, walls: [[130, 410, 206, 20], [24, 230, 206, 20], [170, 310, 24, 40]] }
];
const BR = 9;
const CUP = 14;
const MAX_STROKES = 8;
const MAX_PULL = 130;

function startHole(s) {
  const { start } = HOLES[s.hole];
  s.balls = [0, 1].map(() => ({ ...start, r: BR, vx: 0, vy: 0, done: false, strokes: 0 }));
  s.turn = (s.first + s.hole) % 2;
}

function afterShot(s) {
  const b = s.balls[s.turn];
  s.rolling = false;
  if (!b.done && b.strokes >= MAX_STROKES) b.done = true;
  if (!s.balls[1 - s.turn].done) s.turn = 1 - s.turn;
  if (!s.balls.every((x) => x.done)) return;
  if (s.hole < HOLES.length - 1) { s.wait = 1.2; return; }
  s.winner = s.score[0] === s.score[1] ? 'draw' : s.score[0] < s.score[1] ? 0 : 1;
}

export default {
  id: 'minigolf', title: 'Mini Golf', emoji: '⛳', live: false, lowWins: true,
  how: 'Pull back anywhere and let go to hit your ball. 3 holes. Fewer hits wins.',
  create(starter = 0) {
    const s = { score: [0, 0], winner: null, hole: 0, first: starter, aim: null, rolling: false, wait: 0 };
    startHole(s);
    return s;
  },
  down(s, p) { if (!s.rolling && !s.aim && !s.wait) s.aim = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y }; },
  move(s, p) { if (s.aim?.id === p.id) { s.aim.x = p.x; s.aim.y = p.y; } },
  up(s, p) {
    if (s.aim?.id !== p.id) return;
    const shot = p.cancel ? null : pullShot(s.aim, MAX_PULL, 640);
    s.aim = null;
    if (!shot || s.rolling) return;
    this.shoot(s, shot.vx, shot.vy);
  },
  shoot(s, vx, vy) {
    const b = s.balls[s.turn];
    b.vx = vx;
    b.vy = vy;
    b.strokes += 1;
    s.score[s.turn] += 1;
    s.rolling = true;
  },
  step(s, dt) {
    if (s.wait) {
      s.wait = Math.max(0, s.wait - dt);
      if (!s.wait) { s.hole += 1; startHole(s); }
      return;
    }
    if (!s.rolling) return;
    const b = s.balls[s.turn];
    const { cup, walls } = HOLES[s.hole];
    roll(b, dt, 210);
    if (b.x < FIELD.l + BR) { b.x = FIELD.l + BR; b.vx = Math.abs(b.vx) * 0.8; }
    if (b.x > FIELD.r - BR) { b.x = FIELD.r - BR; b.vx = -Math.abs(b.vx) * 0.8; }
    if (b.y < FIELD.t + BR) { b.y = FIELD.t + BR; b.vy = Math.abs(b.vy) * 0.8; }
    if (b.y > FIELD.b - BR) { b.y = FIELD.b - BR; b.vy = -Math.abs(b.vy) * 0.8; }
    walls.forEach(([x, y, w, h]) => {
      const near = { x: clamp(b.x, x, x + w), y: clamp(b.y, y, y + h) };
      const d = dist(near, b);
      if (d >= BR || d === 0) return;
      const nx = (b.x - near.x) / d;
      const ny = (b.y - near.y) / d;
      b.x = near.x + nx * BR;
      b.y = near.y + ny * BR;
      const v = b.vx * nx + b.vy * ny;
      if (v < 0) { b.vx -= 1.8 * v * nx; b.vy -= 1.8 * v * ny; }
    });
    if (dist(b, cup) < CUP && Math.hypot(b.vx, b.vy) < 380) { Object.assign(b, cup, { vx: 0, vy: 0, done: true }); }
    if (still(b)) afterShot(s);
  },
  draw(ctx, s, names) {
    const { cup, walls } = HOLES[s.hole];
    halves(ctx);
    box(ctx, FIELD.l - 12, FIELD.t - 12, FIELD.r - FIELD.l + 24, FIELD.b - FIELD.t + 24, 22, '#c98f4a');
    box(ctx, FIELD.l, FIELD.t, FIELD.r - FIELD.l, FIELD.b - FIELD.t, 12, '#7fdb7a');
    walls.forEach(([x, y, w, h]) => box(ctx, x, y, w, h, 3, '#a56a35'));
    circle(ctx, cup.x, cup.y, CUP, INK);
    stick(ctx, cup.x, cup.y, cup.x, cup.y - 42, '#fff', 3);
    ctx.beginPath();
    ctx.moveTo(cup.x, cup.y - 42);
    ctx.lineTo(cup.x + 24, cup.y - 34);
    ctx.lineTo(cup.x, cup.y - 26);
    ctx.fillStyle = COLORS[0];
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    [1 - s.turn, s.turn].forEach((side) => {
      const b = s.balls[side];
      if (b.done) return;
      ctx.globalAlpha = side === s.turn ? 1 : 0.55;
      circle(ctx, b.x, b.y, BR + 1, COLORS[side]);
      face(ctx, b.x, b.y, 10, { up: upFor(ctx, side) });
      ctx.globalAlpha = 1;
    });
    const b = s.balls[s.turn];
    if (s.aim) {
      const shot = pullShot(s.aim, MAX_PULL, 1);
      if (shot) {
        const ux = shot.vx / shot.power;
        const uy = shot.vy / shot.power;
        line(ctx, b.x + ux * 14, b.y + uy * 14, b.x + ux * (30 + 110 * shot.power), b.y + uy * (30 + 110 * shot.power), '#fff', 4, [2, 9]);
      }
    } else if (!s.rolling && !b.done) circle(ctx, b.x, b.y, BR + 6, null, COLORS[s.turn], 3);
    const text = (side) => `Hole ${s.hole + 1} of ${HOLES.length} · ${s.turn === side && !s.wait && canRead(ctx, side) ? 'Your hit' : names[side]} · hits: ${s.score[side]}`;
    turnLines(ctx, [text(0), text(1)], s.wait ? null : s.turn, 21);
  }
};
