import { box, bump, canRead, circle, COLORS, dist, H, halves, INK, line, pullShot, roll, stick, still, turnLines, W } from '../core.js';

export const TABLE = { l: 34, r: W - 34, t: 74, b: H - 74 };
const BR = 10.5;
const POCKET = 19;
const CUE = { x: W / 2, y: 452 };
const pockets = [TABLE.t, H / 2, TABLE.b].flatMap((y) => [TABLE.l, TABLE.r].map((x) => ({
  x: x + (y === H / 2 ? (x < W / 2 ? -6 : 6) : 0), y
})));
const MAX_PULL = 130;
const ball = (kind, x, y) => ({ kind, x, y, r: BR, vx: 0, vy: 0, in: false });
const left = (s, side) => s.balls.filter((b) => b.kind === side && !b.in).length;

// Is this spot free for the white ball?
function cueSpot(s) {
  for (let i = 0; i < 40; i += 1) {
    const spot = { x: CUE.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 6, y: CUE.y };
    if (s.balls.every((b) => b.kind === 'cue' || b.in || dist(b, spot) > BR * 2 + 1)) return spot;
  }
  return CUE;
}

function endShot(s) {
  const { turn, potted } = s;
  s.rolling = false;
  s.potted = [];
  const foul = potted.includes('cue');
  if (potted.includes('black')) {
    // The black ball wins only when your own balls were gone before it.
    const cleared = left(s, turn) === 0 && !potted.includes(turn);
    s.winner = cleared && !foul ? turn : 1 - turn;
    s.note = s.winner === turn ? 'Black ball in!' : foul ? 'White went in with the black' : 'Black went in too early';
    return;
  }
  if (foul) {
    const cue = s.balls[0];
    Object.assign(cue, cueSpot(s), { in: false, vx: 0, vy: 0 });
    s.turn = 1 - turn;
    s.note = 'White ball went in. Turn passes.';
    return;
  }
  if (potted.includes(turn)) { s.note = 'Nice! Go again.'; return; }
  s.turn = 1 - turn;
  s.note = '';
}

export default {
  id: 'pool', title: 'Pool', emoji: '🎱', live: false,
  how: 'Pull back anywhere and let go to shoot. Pocket all 4 balls of your colour, then the black one. Black too early and you lose.',
  create(starter = 0) {
    const s = { score: [0, 0], winner: null, turn: starter, aim: null, rolling: false, potted: [], note: '', balls: [ball('cue', CUE.x, CUE.y)] };
    const rack = [[starter], [1 - starter, starter], [starter, 'black', 1 - starter], [1 - starter, starter], [1 - starter]];
    rack.forEach((row, i) => row.forEach((kind, j) => {
      s.balls.push(ball(kind, W / 2 + (j - (row.length - 1) / 2) * (BR * 2 + 0.6), 235 - i * (BR * 1.76 + 0.6)));
    }));
    return s;
  },
  down(s, p) { if (!s.rolling && !s.aim) s.aim = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y }; },
  move(s, p) { if (s.aim?.id === p.id) { s.aim.x = p.x; s.aim.y = p.y; } },
  up(s, p) {
    if (s.aim?.id !== p.id) return;
    const shot = p.cancel ? null : pullShot(s.aim, MAX_PULL, 950);
    s.aim = null;
    if (!shot || s.rolling) return;
    this.shoot(s, shot.vx, shot.vy);
  },
  shoot(s, vx, vy) {
    s.balls[0].vx = vx;
    s.balls[0].vy = vy;
    s.rolling = true;
    s.note = '';
  },
  step(s, dt) {
    if (!s.rolling) return;
    const on = s.balls.filter((b) => !b.in);
    on.forEach((b) => {
      roll(b, dt, 190);
      if (pockets.some((k) => dist(k, b) < POCKET)) { b.in = true; b.vx = 0; b.vy = 0; s.potted.push(b.kind); return; }
      if (b.x < TABLE.l + BR) { b.x = TABLE.l + BR; b.vx = Math.abs(b.vx) * 0.85; }
      if (b.x > TABLE.r - BR) { b.x = TABLE.r - BR; b.vx = -Math.abs(b.vx) * 0.85; }
      if (b.y < TABLE.t + BR) { b.y = TABLE.t + BR; b.vy = Math.abs(b.vy) * 0.85; }
      if (b.y > TABLE.b - BR) { b.y = TABLE.b - BR; b.vy = -Math.abs(b.vy) * 0.85; }
    });
    for (let i = 0; i < on.length; i += 1) for (let j = i + 1; j < on.length; j += 1) if (!on[i].in && !on[j].in) bump(on[i], on[j], 0.94);
    if (s.balls.every((b) => b.in || still(b))) endShot(s);
  },
  draw(ctx, s, names) {
    halves(ctx);
    box(ctx, TABLE.l - 20, TABLE.t - 20, TABLE.r - TABLE.l + 40, TABLE.b - TABLE.t + 40, 24, '#b8692f');
    box(ctx, TABLE.l, TABLE.t, TABLE.r - TABLE.l, TABLE.b - TABLE.t, 6, '#2fbf8a');
    pockets.forEach((k) => circle(ctx, k.x, k.y, POCKET - 3, INK));
    const cue = s.balls[0];
    if (s.aim && !s.rolling) {
      const shot = pullShot(s.aim, MAX_PULL, 1);
      if (shot) {
        const ux = shot.vx / shot.power;
        const uy = shot.vy / shot.power;
        line(ctx, cue.x + ux * 16, cue.y + uy * 16, cue.x + ux * (40 + 130 * shot.power), cue.y + uy * (40 + 130 * shot.power), 'rgba(255,255,255,.9)', 3, [2, 8]);
        const gap = 14 + shot.power * 34;
        stick(ctx, cue.x - ux * gap, cue.y - uy * gap, cue.x - ux * (gap + 110), cue.y - uy * (gap + 110), '#ffd98a', 6);
      }
    }
    s.balls.filter((b) => !b.in).forEach((b) => {
      circle(ctx, b.x, b.y, b.r, b.kind === 'cue' ? '#fff' : b.kind === 'black' ? '#16101f' : COLORS[b.kind], INK, 2);
      circle(ctx, b.x - 3, b.y - 3, 2.6, 'rgba(255,255,255,.65)');
    });
    if (s.turn !== null && !s.rolling) circle(ctx, cue.x, cue.y, BR + 5, null, COLORS[s.turn], 3);
    turnLines(ctx, [0, 1].map((side) => {
      const n = left(s, side);
      const todo = n ? `${n} left` : 'now the black';
      if (s.turn !== side || s.winner !== null || !canRead(ctx, side)) return `${names[side]}: ${todo}`;
      return s.note && !s.rolling ? `${s.note} (${todo})` : `Your turn: ${todo}`;
    }), s.turn, 26);
  }
};
