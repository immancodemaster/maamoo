import { box, canRead, circle, clamp, COLORS, face, H, INK, line, SOFT, stick, textFor, toward, W } from '../core.js';

// Everything is stored from the kicker's view: the goal is far (small y), the ball is near.
const GOAL = { l: 72, r: 288, y: 92 };
const SPOT = { x: W / 2, y: 430 };
const KICKS = 5;
const KEEP = { half: 30, y: 118, speed: 330 };
const flip = (p) => ({ x: W - p.x, y: H - p.y });

// Who has won, looking only at goals and kicks left. null while it is still open.
export function decided(goals, kicks) {
  if (kicks[0] >= KICKS && kicks[1] >= KICKS) return kicks[0] === kicks[1] && goals[0] !== goals[1] ? (goals[0] > goals[1] ? 0 : 1) : null;
  const best = [0, 1].map((i) => goals[i] + Math.max(0, KICKS - kicks[i]));
  if (goals[0] > best[1]) return 0;
  if (goals[1] > best[0]) return 1;
  return null;
}

function newKick(s) {
  s.ball = { ...SPOT, r: 12, vx: 0, vy: 0 };
  s.keeper = W / 2;
  s.want = W / 2;
  s.result = null;
  s.flick = null;
}

export default {
  id: 'penalty', title: 'Penalty Kicks', emoji: '⚽', live: true,
  how: 'Kicker: flick the ball to the goal. Keeper: slide your finger to block it. 5 kicks each, then next goal wins.',
  create(starter = 0) {
    const s = { score: [0, 0], kicks: [0, 0], winner: null, kicker: starter, history: [[], []] };
    newKick(s);
    return s;
  },
  down(s, p) {
    if (p.side === s.kicker) { if (!s.result && !s.ball.vy) s.flick = { id: p.id, x: p.x, y: p.y }; } else this.move(s, p);
  },
  move(s, p) {
    if (p.side === s.kicker) return;
    const q = s.kicker ? flip(p) : p;
    s.want = clamp(q.x, GOAL.l + KEEP.half, GOAL.r - KEEP.half);
  },
  up(s, p) {
    const f = s.flick;
    if (p.side !== s.kicker || f?.id !== p.id) return;
    s.flick = null;
    const sign = s.kicker ? -1 : 1;
    const dx = (p.x - f.x) * sign;
    const dy = (p.y - f.y) * sign;
    if (p.cancel || dy > -22) return; // too short, or not at the goal
    const len = Math.hypot(dx, dy);
    s.ball.vx = dx / len * 840;
    s.ball.vy = dy / len * 840;
  },
  step(s, dt) {
    const b = s.ball;
    if (!s.result) s.keeper = toward(s.keeper, s.want, KEEP.speed * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (s.result) {
      s.result.t -= dt;
      if (s.result.t > 0) return;
      s.winner = decided(s.score, s.kicks);
      if (s.winner === null) { s.kicker = 1 - s.kicker; newKick(s); }
      return;
    }
    const end = (text) => {
      const goal = text === 'GOAL!';
      s.result = { text, t: 1.2 };
      s.kicks[s.kicker] += 1;
      s.history[s.kicker].push(goal);
      if (goal) s.score[s.kicker] += 1;
    };
    if (b.vy < 0 && Math.abs(b.y - KEEP.y) < 12 && Math.abs(b.x - s.keeper) < KEEP.half + b.r) {
      b.vy = 260; b.vx = (b.x - s.keeper) * 6;
      end('SAVED!');
    } else if (b.y < GOAL.y - b.r) {
      const goal = b.x > GOAL.l + 4 && b.x < GOAL.r - 4;
      if (goal) { b.vx = 0; b.vy = 0; }
      end(goal ? 'GOAL!' : 'Missed!');
    } else if (b.x < -20 || b.x > W + 20) end('Missed!');
  },
  draw(ctx, s, names) {
    const k = s.kicker;
    ctx.save();
    if (k) { ctx.translate(W, H); ctx.rotate(Math.PI); }
    for (let i = 0; i < 8; i += 1) { ctx.fillStyle = i % 2 ? '#7fdb7a' : '#6fcf6c'; ctx.fillRect(0, i * 80, W, 80); }
    box(ctx, GOAL.l, GOAL.y - 48, GOAL.r - GOAL.l, 50, 4, 'rgba(255,255,255,.55)');
    for (let x = GOAL.l + 18; x < GOAL.r; x += 18) line(ctx, x, GOAL.y - 46, x, GOAL.y, 'rgba(43,35,64,.12)', 1);
    for (let y = GOAL.y - 36; y < GOAL.y; y += 12) line(ctx, GOAL.l, y, GOAL.r, y, 'rgba(43,35,64,.12)', 1);
    [[GOAL.l, GOAL.y, GOAL.l, GOAL.y - 50], [GOAL.r, GOAL.y, GOAL.r, GOAL.y - 50], [GOAL.l, GOAL.y - 50, GOAL.r, GOAL.y - 50]].forEach((c) => stick(ctx, ...c, '#fff', 6));
    line(ctx, 0, GOAL.y + 3, W, GOAL.y + 3, '#fff', 3);
    line(ctx, 36, GOAL.y + 3, 36, 250, '#fff', 3);
    line(ctx, W - 36, GOAL.y + 3, W - 36, 250, '#fff', 3);
    line(ctx, 36, 250, W - 36, 250, '#fff', 3);
    circle(ctx, SPOT.x, SPOT.y, 4, '#fff');
    box(ctx, s.keeper - KEEP.half, KEEP.y - 9, KEEP.half * 2, 18, 9, COLORS[1 - k]);
    circle(ctx, s.keeper - KEEP.half, KEEP.y, 8, '#f2c14e');
    circle(ctx, s.keeper + KEEP.half, KEEP.y, 8, '#f2c14e');
    circle(ctx, s.keeper, KEEP.y - 4, 17, '#ffdcc2');
    face(ctx, s.keeper, KEEP.y - 4, 16, { up: -1, mood: s.result?.text === 'GOAL!' ? 'wow' : 'happy' });
    circle(ctx, s.ball.x, s.ball.y, s.ball.r, '#fff');
    face(ctx, s.ball.x, s.ball.y, 11, { mood: s.ball.vy ? 'wow' : 'happy' });
    ctx.restore();
    [0, 1].forEach((side) => {
      const up = side ? -1 : 1;
      const y = side ? H / 2 - 40 : H / 2 + 40;
      const text = s.result ? s.result.text : !canRead(ctx, side) ? names[side] : side === k ? 'Flick to kick' : 'Slide to save';
      box(ctx, W / 2 - 105, y - 27, 210, 54, 16, SOFT[side]);
      textFor(ctx, side, text, W / 2, y - 10 * up, 17, COLORS[side]);
      const shown = s.history[side].slice(-KICKS);
      for (let i = 0; i < KICKS; i += 1) circle(ctx, W / 2 + (i - 2) * 20 * up, y + 12 * up, 6, shown[i] === undefined ? 'rgba(43,35,64,.15)' : shown[i] ? '#3bb27a' : '#d6453d');
      textFor(ctx, side, String(s.score[side]), W / 2 + 84 * up, y, 26, COLORS[side]);
    });
  }
};
