import { addPoint, bigScore, box, circle, COLORS, face, H, halves, line, stick, textFor, W, waiting } from '../core.js';

const TARGET = 5;
const HOME = [H / 2 + 88, H / 2 - 88];
const BODY = 23;
const BLADE = 62;
const REACH = 100;
const OUT = 0.13; // seconds to stab
const BACK = 0.5; // seconds to come back; you can be hit then
const speed = () => 95 + Math.random() * 95;

function reset(s) {
  s.men = [0, 1].map((side) => ({ x: side ? 110 : W - 110, dir: side ? 1 : -1, v: speed(), stab: 0, y: HOME[side] }));
}
const stabbing = (m) => m.stab > BACK;

export default {
  id: 'swords', title: 'Sword Fight', emoji: '⚔️', live: true,
  how: 'Your fighter walks left and right. Tap to stab when the other one is in front of you. A miss leaves you open. First to 5 wins.',
  create() {
    const s = { score: [0, 0], winner: null, clash: null };
    reset(s);
    return s;
  },
  down(s, p) { const m = s.men[p.side]; if (!s.wait && !m.stab) m.stab = OUT + BACK; },
  step(s, dt) {
    if (s.clash && (s.clash.t -= dt) <= 0) s.clash = null;
    if (waiting(s, dt)) return;
    s.men.forEach((m, side) => {
      if (m.stab) m.stab = Math.max(0, m.stab - dt);
      else {
        m.x += m.dir * m.v * dt;
        if (m.x < 50 || m.x > W - 50) { m.x = m.x < 50 ? 50 : W - 50; m.dir *= -1; m.v = speed(); }
      }
      const out = m.stab ? (stabbing(m) ? 1 - (m.stab - BACK) / OUT : m.stab / BACK) : 0;
      m.y = HOME[side] + (side ? 1 : -1) * REACH * out;
    });
    const [a, b] = s.men;
    if (Math.abs(a.x - b.x) > BODY + 5) return;
    if (stabbing(a) && stabbing(b)) {
      s.clash = { x: (a.x + b.x) / 2, y: H / 2, t: 0.3 };
      a.stab = BACK; b.stab = BACK;
      a.dir = a.x < b.x ? -1 : 1;
      b.dir = -a.dir;
      return;
    }
    const hits = [0, 1].map((side) => stabbing(s.men[side]) && Math.abs(s.men[side].y - s.men[1 - side].y) < BODY + BLADE);
    const by = hits.indexOf(true);
    if (by < 0) return;
    addPoint(s, by, TARGET, 0.9);
    if (s.winner === null) reset(s);
  },
  draw(ctx, s) {
    halves(ctx);
    bigScore(ctx, s, 225);
    line(ctx, 30, H / 2, W - 30, H / 2, 'rgba(43,35,64,.15)', 3, [2, 10]);
    s.men.forEach((m, side) => {
      const f = side ? 1 : -1; // the way they face
      stick(ctx, m.x + 14, m.y + f * 14, m.x + 4, m.y + f * (BODY + BLADE), '#eef1ff', 6);
      stick(ctx, m.x + 3, m.y + f * 25, m.x + 23, m.y + f * 28, '#ffd23f', 5);
      circle(ctx, m.x, m.y, BODY, COLORS[side]);
      circle(ctx, m.x + 15, m.y + f * 15, 8, '#ffdcc2');
      box(ctx, m.x - 25, m.y + f * 9 - 5, 50, 10, 4, '#ffd23f'); // head band
      face(ctx, m.x, m.y - f * 2, 19, { up: -f, mood: stabbing(m) ? 'angry' : m.stab ? 'wow' : 'happy' });
      textFor(ctx, side, 'Tap to stab', W / 2, side ? 24 : H - 24, 16, COLORS[side]);
    });
    if (s.clash) textFor(ctx, 0, '💥', s.clash.x, s.clash.y, 40, '#000');
  }
};
