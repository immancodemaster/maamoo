import { addPoint, bigScore, bump, circle, clamp, COLORS, face, halves, H, INK, limitSpeed, line, textFor, W, waiting } from '../core.js';

const R = 158;
const C = { x: W / 2, y: H / 2 };
const TARGET = 3;

function reset(s) {
  s.tops = [1, -1].map((dir) => ({ x: C.x, y: C.y + dir * 90, r: 26, vx: 0, vy: 0, spin: 100, a: 0 }));
  s.sparks = [];
}

export default {
  id: 'spinner', title: 'Spinner War', emoji: '🌀', live: true,
  how: 'Hold and drag to steer your top. Hit the other top out of the ring, or keep spinning longer. First to 3 wins.',
  create() {
    const s = { score: [0, 0], winner: null, stick: [null, null] };
    reset(s);
    return s;
  },
  down(s, p) { s.stick[p.side] = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y }; },
  move(s, p) { const st = s.stick[p.side]; if (st?.id === p.id) { st.x = p.x; st.y = p.y; } },
  up(s, p) { if (s.stick[p.side]?.id === p.id) s.stick[p.side] = null; },
  step(s, dt) {
    if (waiting(s, dt)) return;
    s.sparks = s.sparks.filter((k) => (k.t -= dt) > 0);
    s.tops.forEach((t, side) => {
      const st = s.stick[side];
      if (st) {
        const dx = st.x - st.x0;
        const dy = st.y - st.y0;
        const len = Math.hypot(dx, dy);
        if (len > 6) { const pull = Math.min(len, 50) / 50 * 560; t.vx += dx / len * pull * dt; t.vy += dy / len * pull * dt; }
      }
      // The bowl leans a little to the middle.
      t.vx += (C.x - t.x) * 0.9 * dt;
      t.vy += (C.y - t.y) * 0.9 * dt;
      t.vx *= 1 - 0.9 * dt;
      t.vy *= 1 - 0.9 * dt;
      limitSpeed(t, 420);
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.spin -= 2.2 * dt;
      t.a += (4 + t.spin * 0.16) * dt * (side ? -1 : 1);
    });
    const [a, b] = s.tops;
    const hit = bump(a, b, 1);
    if (hit) {
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = (b.x - a.x) / d;
      const ny = (b.y - a.y) / d;
      // A slow top is thrown further.
      const kick = (t) => 90 + (100 - t.spin) * 1.9;
      const ka = kick(a);
      const kb = kick(b);
      a.vx -= nx * ka; a.vy -= ny * ka;
      b.vx += nx * kb; b.vy += ny * kb;
      a.spin -= 2 + hit * 0.016;
      b.spin -= 2 + hit * 0.016;
      s.sparks.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0.25 });
    }
    const out = s.tops.map((t) => Math.hypot(t.x - C.x, t.y - C.y) > R || t.spin <= 0);
    if (!out[0] && !out[1]) return;
    if (out[0] && out[1]) s.wait = 1;
    else addPoint(s, out[0] ? 1 : 0, TARGET);
    if (s.winner === null) reset(s);
  },
  draw(ctx, s) {
    halves(ctx);
    bigScore(ctx, s, 245);
    circle(ctx, C.x, C.y, R + 8, INK);
    circle(ctx, C.x, C.y, R, '#fff8e3');
    circle(ctx, C.x, C.y, R * 0.55, null, 'rgba(43,35,64,.1)', 3);
    s.tops.forEach((t, side) => {
      circle(ctx, t.x, t.y, t.r, COLORS[side]);
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.a);
      for (let i = 0; i < 3; i += 1) { ctx.rotate(Math.PI * 2 / 3); line(ctx, 8, 0, t.r - 5, 0, 'rgba(255,255,255,.8)', 5); }
      ctx.restore();
      circle(ctx, t.x, t.y, 12, '#fff');
      face(ctx, t.x, t.y, 12, { up: side ? -1 : 1, mood: t.spin < 35 ? 'wow' : 'angry' });
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(t.spin, 0, 100) / 100);
      ctx.strokeStyle = '#3bb27a';
      ctx.lineWidth = 4;
      ctx.stroke();
      const st = s.stick[side];
      if (st) line(ctx, st.x0, st.y0, st.x, st.y, 'rgba(43,35,64,.3)', 6);
      textFor(ctx, side, 'Green ring = spin left', W / 2, side ? 18 : H - 18, 14, INK);
    });
    s.sparks.forEach((k) => circle(ctx, k.x, k.y, 30 - k.t * 80, null, '#f2c14e', 4));
  }
};
