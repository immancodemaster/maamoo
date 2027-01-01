import { addPoint, bigScore, circle, clamp, COLORS, dist, face, H, halves, limitSpeed, line, W, waiting } from '../core.js';

const GOAL = 66; // half the goal's width
const TARGET = 5;
const homes = [{ x: W / 2, y: H - 90 }, { x: W / 2, y: 90 }];

function reset(s, to) {
  s.puck = { x: W / 2, y: H / 2 + (to ? -50 : 50), r: 17, vx: 0, vy: 0 };
  s.mallets = homes.map((h) => ({ ...h, r: 28, vx: 0, vy: 0, tx: h.x, ty: h.y }));
}

export default {
  id: 'hockey', title: 'Air Hockey', emoji: '🏒', live: true,
  how: 'Drag your round mallet and hit the puck into the other goal. First to 5 wins.',
  create(starter = 0) {
    const s = { score: [0, 0], winner: null };
    reset(s, starter);
    return s;
  },
  down(s, p) { this.move(s, p); },
  move(s, p) {
    const m = s.mallets[p.side];
    m.tx = clamp(p.x, m.r, W - m.r);
    m.ty = p.side ? clamp(p.y, m.r, H / 2 - m.r) : clamp(p.y, H / 2 + m.r, H - m.r);
  },
  step(s, dt) {
    if (waiting(s, dt)) return;
    const { puck } = s;
    s.mallets.forEach((m) => {
      const d = Math.hypot(m.tx - m.x, m.ty - m.y);
      const v = Math.min(d / dt, 1300);
      m.vx = d ? (m.tx - m.x) / d * v : 0;
      m.vy = d ? (m.ty - m.y) / d * v : 0;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    });
    puck.vx *= 1 - 0.22 * dt;
    puck.vy *= 1 - 0.22 * dt;
    puck.x += puck.vx * dt;
    puck.y += puck.vy * dt;
    s.mallets.forEach((m) => {
      const d = dist(m, puck) || 0.01;
      if (d >= m.r + puck.r) return;
      const nx = (puck.x - m.x) / d;
      const ny = (puck.y - m.y) / d;
      puck.x = m.x + nx * (m.r + puck.r);
      puck.y = m.y + ny * (m.r + puck.r);
      const closing = (puck.vx - m.vx) * nx + (puck.vy - m.vy) * ny;
      if (closing < 0) { puck.vx -= 1.85 * closing * nx; puck.vy -= 1.85 * closing * ny; }
    });
    limitSpeed(puck, 820);
    if (puck.x < puck.r || puck.x > W - puck.r) { puck.x = clamp(puck.x, puck.r, W - puck.r); puck.vx *= -0.92; }
    const inGoal = Math.abs(puck.x - W / 2) < GOAL - puck.r * 0.4;
    if (!inGoal && (puck.y < puck.r || puck.y > H - puck.r)) { puck.y = clamp(puck.y, puck.r, H - puck.r); puck.vy *= -0.92; }
    // A puck squeezed against the wall pushes the mallet away instead of slipping inside it.
    s.mallets.forEach((m) => {
      const d = dist(m, puck) || 0.01;
      const gap = m.r + puck.r - d;
      if (gap > 0) { m.x += (m.x - puck.x) / d * gap; m.y += (m.y - puck.y) / d * gap; }
    });
    if (puck.y < -puck.r || puck.y > H + puck.r) {
      const winner = puck.y < 0 ? 0 : 1;
      addPoint(s, winner, TARGET);
      reset(s, 1 - winner);
    }
  },
  draw(ctx, s) {
    halves(ctx);
    bigScore(ctx, s);
    line(ctx, 0, H / 2, W, H / 2, 'rgba(43,35,64,.2)', 3);
    circle(ctx, W / 2, H / 2, 52, null, 'rgba(43,35,64,.2)', 3);
    line(ctx, W / 2 - GOAL, H - 3, W / 2 + GOAL, H - 3, COLORS[0], 8);
    line(ctx, W / 2 - GOAL, 3, W / 2 + GOAL, 3, COLORS[1], 8);
    circle(ctx, s.puck.x, s.puck.y, s.puck.r, '#ffd23f');
    face(ctx, s.puck.x, s.puck.y, 15, { up: s.puck.y > H / 2 ? 1 : -1, mood: Math.hypot(s.puck.vx, s.puck.vy) > 420 ? 'wow' : 'happy' });
    s.mallets.forEach((m, side) => {
      circle(ctx, m.x, m.y, m.r, COLORS[side]);
      circle(ctx, m.x, m.y, m.r - 10, side ? '#a9c5ff' : '#ffb0c8');
    });
  }
};
