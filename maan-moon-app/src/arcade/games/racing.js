import { box, circle, COLORS, H, INK, line, SOFT, textFor, W } from '../core.js';

export const LAPS = 5;
const LANE = 13;
const TOP = 430;
const GRIP = 2100; // speed² × bend allowed before the car flies off

// A closed smooth line through these points, cut into equal steps, with how much it bends at each step.
const POINTS = [[300, 400], [300, 220], [280, 125], [200, 120], [180, 200], [140, 250], [70, 190], [55, 300], [60, 430], [80, 515], [160, 520], [180, 440], [220, 390], [245, 500], [290, 500]];
export const TRACK = (() => {
  const raw = [];
  const n = POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => POINTS[(i + k + n) % n]);
    for (let j = 0; j < 40; j += 1) {
      const t = j / 40;
      const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      raw.push({ x: f(0), y: f(1) });
    }
  }
  const pts = [];
  let carry = 0;
  raw.forEach((p, i) => {
    const q = raw[(i + 1) % raw.length];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    let at = carry;
    for (; at < len; at += 4) pts.push({ x: p.x + (q.x - p.x) * at / len, y: p.y + (q.y - p.y) * at / len });
    carry = at - len;
  });
  const m = pts.length;
  return pts.map((p, i) => {
    const q = pts[(i + 5) % m];
    const o = pts[(i - 5 + m) % m];
    const a = Math.atan2(q.y - o.y, q.x - o.x);
    const a1 = Math.atan2(p.y - o.y, p.x - o.x);
    const a2 = Math.atan2(q.y - p.y, q.x - p.x);
    const turn = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)));
    return { ...p, a, bend: turn / 20 };
  });
})();
const LENGTH = TRACK.length * 4;
const here = (car) => TRACK[Math.floor((car.d % LENGTH) / 4) % TRACK.length];
export const risk = (car) => car.v * car.v * here(car).bend / GRIP;

export default {
  id: 'racing', title: 'Car Race', emoji: '🏎️', live: true,
  how: `Hold your side to speed up, let go to slow down. Too fast in a bend and you fly off. First to finish ${LAPS} laps wins.`,
  create() { return { score: [0, 0], winner: null, hold: [null, null], cars: [0, 1].map(() => ({ d: 0, v: 0, out: 0, spin: 0 })) }; },
  down(s, p) { s.hold[p.side] = p.id; },
  up(s, p) { if (s.hold[p.side] === p.id) s.hold[p.side] = null; },
  step(s, dt) {
    s.cars.forEach((car, side) => {
      if (car.out) { car.out = Math.max(0, car.out - dt); car.spin += 12 * dt; if (!car.out) car.spin = 0; return; }
      car.v = s.hold[side] !== null ? Math.min(TOP, car.v + 230 * dt) : Math.max(0, car.v - 330 * dt);
      car.d += car.v * dt;
      if (risk(car) > 1) { car.out = 1.3; car.v = 0; }
      s.score[side] = Math.min(LAPS, Math.floor(car.d / LENGTH));
    });
    const done = s.cars.map((c) => c.d >= LENGTH * LAPS);
    if (done[0] && done[1]) s.winner = 'draw';
    else if (done[0] || done[1]) s.winner = done[0] ? 0 : 1;
  },
  draw(ctx, s) {
    ctx.fillStyle = '#7fdb7a';
    ctx.fillRect(0, 0, W, H);
    const path = (off, color, width, dash = []) => {
      ctx.beginPath();
      TRACK.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x - Math.sin(p.a) * off, p.y + Math.cos(p.a) * off));
      ctx.closePath();
      ctx.setLineDash(dash);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    path(0, INK, 66);
    path(0, '#fff', 60);
    path(0, '#5b5470', 54);
    path(-LANE, 'rgba(249,219,229,.55)', 2);
    path(LANE, 'rgba(224,218,251,.6)', 2);
    const go = TRACK[0];
    line(ctx, go.x - Math.sin(go.a) * 26, go.y + Math.cos(go.a) * 26, go.x + Math.sin(go.a) * 26, go.y - Math.cos(go.a) * 26, '#fff', 6, [1, 9]);
    s.cars.forEach((car, side) => {
      const p = here(car);
      const off = (side ? LANE : -LANE) * (car.out ? 1 + (1.3 - car.out) * 1.6 : 1);
      ctx.save();
      ctx.translate(p.x - Math.sin(p.a) * off, p.y + Math.cos(p.a) * off);
      ctx.rotate(p.a + car.spin);
      [[-9, -9], [5, -9], [-9, 6], [5, 6]].forEach(([x, y]) => box(ctx, x, y, 7, 3, 1, INK));
      box(ctx, -13, -7, 26, 14, 5, COLORS[side]);
      box(ctx, -3, -5, 7, 10, 2, '#fff');
      ctx.restore();
      if (!car.out && risk(car) > 0.65) circle(ctx, p.x - Math.sin(p.a) * off, p.y + Math.cos(p.a) * off, 19, null, '#d6453d', 3);
      const y = side ? 42 : H - 42;
      box(ctx, 24, y - 28, W - 48, 56, 18, s.hold[side] !== null ? COLORS[side] : SOFT[side]);
      const text = car.out ? 'Off the track!' : `Hold to drive · lap ${Math.min(LAPS, s.score[side] + 1)} of ${LAPS}`;
      textFor(ctx, side, text, W / 2, y, 17, s.hold[side] !== null ? '#fff' : COLORS[side]);
    });
  }
};
