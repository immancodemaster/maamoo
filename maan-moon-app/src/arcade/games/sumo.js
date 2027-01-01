import { addPoint, bigScore, box, bump, circle, COLORS, face, H, halves, INK, line, upFor, W, waiting } from '../core.js';

const C = { x: W / 2, y: H / 2 };
const TARGET = 3;

function reset(s) {
  s.ring = 150;
  s.time = 0;
  s.men = [1, -1].map((dir) => ({ x: C.x, y: C.y + dir * 80, r: 29, vx: 0, vy: 0, a: dir > 0 ? -Math.PI / 2 : Math.PI / 2, turn: 1 }));
}

export default {
  id: 'sumo', title: 'Sumo', emoji: '🤼', live: true,
  how: 'Your fighter turns by itself. Hold your side to run straight and push the other one out. First to 3 wins.',
  create() {
    const s = { score: [0, 0], winner: null, hold: [null, null] };
    reset(s);
    return s;
  },
  down(s, p) { s.hold[p.side] = p.id; },
  up(s, p) { if (s.hold[p.side] === p.id) { s.hold[p.side] = null; s.men[p.side].turn *= -1; } },
  step(s, dt) {
    if (waiting(s, dt)) return;
    s.time += dt;
    if (s.time > 8) s.ring = Math.max(70, s.ring - 5 * dt); // no endless rounds
    s.men.forEach((m, side) => {
      if (s.hold[side] !== null) { m.vx += Math.cos(m.a) * 620 * dt; m.vy += Math.sin(m.a) * 620 * dt; }
      else m.a += m.turn * 2.9 * dt;
      m.vx *= 1 - 2.6 * dt;
      m.vy *= 1 - 2.6 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    });
    bump(s.men[0], s.men[1], 0.9);
    const out = s.men.map((m) => Math.hypot(m.x - C.x, m.y - C.y) > s.ring);
    if (!out[0] && !out[1]) return;
    if (out[0] && out[1]) s.wait = 1;
    else addPoint(s, out[0] ? 1 : 0, TARGET);
    if (s.winner === null) reset(s);
  },
  draw(ctx, s) {
    halves(ctx);
    bigScore(ctx, s, 235);
    circle(ctx, C.x, C.y, s.ring + 9, '#c98f4a');
    circle(ctx, C.x, C.y, s.ring, '#fbe8b0');
    line(ctx, C.x - 22, C.y - 16, C.x + 22, C.y - 16, 'rgba(43,35,64,.15)', 5);
    line(ctx, C.x - 22, C.y + 16, C.x + 22, C.y + 16, 'rgba(43,35,64,.15)', 5);
    s.men.forEach((m, side) => {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.a);
      // arrow: where a hold would send them
      ctx.beginPath();
      ctx.moveTo(m.r + 17, 0);
      ctx.lineTo(m.r + 5, -8);
      ctx.lineTo(m.r + 5, 8);
      ctx.fillStyle = s.hold[side] !== null ? COLORS[side] : 'rgba(43,35,64,.4)';
      ctx.fill();
      circle(ctx, 14, -m.r + 3, 10, '#ffdcc2');
      circle(ctx, 14, m.r - 3, 10, '#ffdcc2');
      ctx.restore();
      const up = upFor(ctx, side);
      circle(ctx, m.x, m.y - up * (m.r + 1), 9, INK); // top knot
      circle(ctx, m.x, m.y, m.r, '#ffdcc2');
      ctx.save();
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r - 1.5, 0, Math.PI * 2);
      ctx.clip();
      box(ctx, m.x - 40, m.y + up * 17 - (up < 0 ? 20 : 0), 80, 20, 0, COLORS[side]);
      ctx.restore();
      face(ctx, m.x, m.y - up * 2, 22, { up, look: { x: Math.cos(m.a), y: Math.sin(m.a) }, mood: s.hold[side] !== null ? 'angry' : 'happy' });
    });
  }
};
