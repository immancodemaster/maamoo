// Two fighters in one arena. Put your finger down anywhere on your side and pull to walk.
import { box, circle, clamp, COLORS, dist, H, INK, line, SOFT, stick, toward, W } from '../core.js';
import { arena, between, cellAt, critter, finish, grid, homeSpot, keepIn, knock, lanes, mid, outOf, pic, point, range, say, shuffle } from '../kit.js';

const best = (s) => (s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
const walk = (me, v, dt) => { me.vx = (me.dir?.x || 0) * v; me.vy = (me.dir?.y || 0) * v; me.x += me.vx * dt; me.y += me.vy * dt; if (me.dir) me.face = me.dir; };
const man = (side, r = 18) => ({ ...homeSpot(side), r, vx: 0, vy: 0, dir: null, grip: null, face: { x: 0, y: side ? 1 : -1 } });
const hearts = (ctx, me, n) => range(n).forEach((i) => circle(ctx, me.x + (i - (n - 1) / 2) * 11, me.y - me.r - 13, 4, i < me.hp ? '#ff3b5c' : '#fff', INK, 2));
const wall = (ctx, b, color = '#c98a55') => box(ctx, b.x, b.y, b.w, b.h, 8, color);

// ---- Tanks ----
const BLOCKS = [{ x: 60, y: 200, w: 70, h: 34 }, { x: 230, y: 406, w: 70, h: 34 }, { x: 150, y: 300, w: 60, h: 40 }, { x: 20, y: 330, w: 50, h: 30 }, { x: 290, y: 280, w: 50, h: 30 }];
const tank = (ctx, x, y, a, color) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); box(ctx, -20, -19, 40, 10, 4, INK); box(ctx, -20, 9, 40, 10, 4, INK); box(ctx, -17, -13, 34, 26, 7, color); stick(ctx, 4, 0, 27, 0, '#cfd3de', 6); circle(ctx, 0, 0, 9, '#fff'); ctx.restore(); };
export const tanks = arena({
  info: { how: 'Pull to drive. Your tank shoots by itself, straight ahead. Shots bounce once. Three hits win the round. First to 3.' },
  floor: 'sand',
  setup(s) { s.shots = []; },
  make: (s, side) => ({ ...man(side, 17), hp: 3, load: 1 }),
  step(me, dt, s, side) {
    walk(me, 105, dt);
    BLOCKS.forEach((b) => outOf(me, b));
    keepIn(me);
    me.load -= dt;
    if (me.load <= 0) { me.load = 1.1; s.shots.push({ x: me.x + me.face.x * 28, y: me.y + me.face.y * 28, vx: me.face.x * 290, vy: me.face.y * 290, r: 6, side, n: 1 }); }
  },
  all(s, dt) {
    knock(...s.p);
    s.shots = s.shots.filter((k) => {
      const ox = k.x;
      const oy = k.y;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      let hit = false;
      if (k.x < 6 || k.x > W - 6) { k.vx *= -1; hit = true; }
      if (k.y < 6 || k.y > H - 6) { k.vy *= -1; hit = true; }
      BLOCKS.forEach((b) => { if (k.x > b.x - 5 && k.x < b.x + b.w + 5 && k.y > b.y - 5 && k.y < b.y + b.h + 5) { if (ox <= b.x - 5 || ox >= b.x + b.w + 5) k.vx *= -1; else k.vy *= -1; k.x = ox; k.y = oy; hit = true; } });
      if (hit) { k.n -= 1; if (k.n < 0) return false; }
      const i = s.p.findIndex((m, side) => side !== k.side && dist(m, k) < m.r + 6);
      if (i < 0) return true;
      s.p[i].hp -= 1;
      if (!s.p[i].hp) point(s, 1 - i, 3);
      return false;
    });
    if (s.t > 45) point(s, s.p[0].hp === s.p[1].hp ? 'draw' : s.p[0].hp > s.p[1].hp ? 0 : 1, 3);
  },
  under(ctx, s) { BLOCKS.forEach((b) => wall(ctx, b)); s.shots.forEach((k) => circle(ctx, k.x, k.y, 6, INK)); },
  draw(ctx, me, s, side) { tank(ctx, me.x, me.y, Math.atan2(me.face.y, me.face.x), COLORS[side]); hearts(ctx, me, 3); }
});

// ---- Robot Arena ----
export const robots = arena({
  info: { how: 'Pull to walk. The saw on your robot goes around it: touch the other robot with your saw. 5 hits win the round. First to 2.' },
  floor: 'road',
  make: (s, side) => ({ ...man(side, 21), hp: 5, a: side * Math.PI, safe: 0 }),
  step(me, dt) { walk(me, 150, dt); keepIn(me); me.a += 3.4 * dt; me.safe = Math.max(0, me.safe - dt); },
  all(s) {
    knock(...s.p);
    s.p.forEach((m, side) => {
      const o = s.p[1 - side];
      const saw = { x: m.x + Math.cos(m.a) * 40, y: m.y + Math.sin(m.a) * 40 };
      if (o.safe || dist(saw, o) > o.r + 12 || s.again || s.end) return;
      o.hp -= 1;
      o.safe = 0.8;
      if (!o.hp) point(s, side, 2);
    });
    if (s.t > 60) point(s, s.p[0].hp === s.p[1].hp ? 'draw' : s.p[0].hp > s.p[1].hp ? 0 : 1, 2);
  },
  draw(ctx, me, s, side) {
    const x = me.x + Math.cos(me.a) * 40;
    const y = me.y + Math.sin(me.a) * 40;
    stick(ctx, me.x, me.y, x, y, '#8b8fa3', 7);
    range(8).forEach((i) => { const a = me.a * 5 + i * Math.PI / 4; stick(ctx, x, y, x + Math.cos(a) * 12, y + Math.sin(a) * 12, '#e8ecf5', 4); });
    circle(ctx, x, y, 8, '#e8ecf5');
    if (me.safe && Math.floor(me.safe * 12) % 2) return;
    box(ctx, me.x - 21, me.y - 21, 42, 42, 10, COLORS[side]);
    box(ctx, me.x - 14, me.y - 10, 28, 16, 6, INK);
    [-6, 6].forEach((d) => circle(ctx, me.x + d, me.y - 2, 4, '#4fd68f'));
    hearts(ctx, me, 5);
  }
});

// ---- Crash It ----
export const crashit = arena({
  info: { how: 'Pull to drive your bumper car. Hit the side of the other car with your front. First to 7.' },
  floor: 'night',
  make: (s, side) => ({ ...man(side, 22), safe: 0 }),
  setup(s) { s.boom = null; },
  step(me, dt) {
    const k = Math.min(1, 2.6 * dt);
    me.vx += ((me.dir?.x || 0) * 290 - me.vx) * k;
    me.vy += ((me.dir?.y || 0) * 290 - me.vy) * k;
    if (Math.hypot(me.vx, me.vy) > 30) { const a = Math.atan2(me.face.y, me.face.x); const b = Math.atan2(me.vy, me.vx); const n = a + clamp(Math.atan2(Math.sin(b - a), Math.cos(b - a)), -6 * dt, 6 * dt); me.face = { x: Math.cos(n), y: Math.sin(n) }; }
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    if (me.x < me.r || me.x > W - me.r) me.vx *= -0.6;
    if (me.y < me.r || me.y > H - me.r) me.vy *= -0.6;
    keepIn(me);
    me.safe = Math.max(0, me.safe - dt);
  },
  all(s, dt) {
    if (s.boom) { s.boom.t -= dt; if (s.boom.t <= 0) s.boom = null; }
    const [a, b] = s.p;
    const d = dist(a, b) || 1;
    const n = { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
    const front = [a.face.x * n.x + a.face.y * n.y, -(b.face.x * n.x + b.face.y * n.y)];
    const hard = knock(a, b, 1.3);
    if (hard > 90 && !a.safe && !b.safe) {
      const who = front[0] > 0.75 && front[1] < 0.6 ? 0 : front[1] > 0.75 && front[0] < 0.6 ? 1 : -1;
      a.safe = b.safe = 0.6;
      if (who >= 0) { s.score[who] += 1; s.boom = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0.4 }; if (s.score[who] >= 7) finish(s, who); }
    }
    if (s.t > 75) finish(s, best(s));
  },
  draw(ctx, me, s, side) { ctx.save(); ctx.translate(me.x, me.y); ctx.rotate(Math.atan2(me.face.y, me.face.x)); box(ctx, -26, -19, 52, 38, 15, INK); box(ctx, -21, -15, 42, 30, 11, COLORS[side]); box(ctx, 4, -10, 9, 20, 4, '#dff5ff'); circle(ctx, -7, 0, 8, '#fff'); ctx.restore(); },
  over(ctx, s) { if (s.boom) pic(ctx, '💥', s.boom.x, s.boom.y, 62); }
});

// ---- Frogs Fight ----
const PADS = grid(4, 6, 84);
const beside = (a, b) => Math.abs(a % 4 - b % 4) + Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) === 1;
export const frogs = lanes({
  info: { how: 'Swipe to jump to the next leaf. Jump on the other frog to win the round. Leaves sink if you sit too long! First to 5.' },
  floor: 'water', noLine: true,
  setup(s) { s.pads = range(24).map(() => 0); },
  make: (s, side) => ({ i: side ? 1 : 22, x: 0, y: 0, air: 0, sit: 0, side }),
  down(me, q) { me.from = { x: q.x, y: q.y }; },
  up(me) { me.from = null; },
  move(me, q, s, side) {
    if (!me.from || me.air) return;
    let dx = q.x - me.from.x;
    let dy = q.y - me.from.y;
    if (Math.hypot(dx, dy) < 20) return;
    me.from = null;
    if (side) { dx = -dx; dy = -dy; }
    const to = me.i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * 4);
    if (to < 0 || to > 23 || !beside(me.i, to) || s.pads[to] > 0) return;
    s.pads[me.i] = 2.4;
    me.i = to;
    me.air = 0.28;
    me.sit = 0;
  },
  all(s, dt) { s.pads = s.pads.map((v) => Math.max(0, v - dt)); if (s.t > 50) point(s, 'draw', 5); },
  step(me, dt, s, side) {
    const at = mid(PADS, me.i);
    if (!me.x) { me.x = at.x; me.y = at.y; }
    me.x = toward(me.x, at.x, 330 * dt);
    me.y = toward(me.y, at.y, 330 * dt);
    const was = me.air;
    me.air = Math.max(0, me.air - dt);
    const other = s.p[1 - side];
    if (was && !me.air && other.i === me.i && !other.air) { point(s, side, 5); return; }
    if (!me.air) me.sit += dt;
    if (me.sit > 2.6) { s.pads[me.i] = 3; point(s, 1 - side, 5); }
  },
  draw() {},
  over(ctx, s) {
    range(24).forEach((i) => { if (s.pads[i] > 0.4) return; const m = mid(PADS, i); const sink = s.p.some((p) => p.i === i && p.sit > 1.5); circle(ctx, m.x, m.y, sink ? 30 : 35, sink ? '#ffb347' : '#4fb56a'); line(ctx, m.x, m.y, m.x + 24, m.y - 22, INK, 3); });
    s.p.forEach((p, side) => { const at = p.x ? p : mid(PADS, p.i); critter(ctx, at.x, at.y, 20 + Math.sin(p.air / 0.28 * Math.PI) * 9, side ? '#7fb0ff' : '#ff8fb3', { ears: 'frog', up: side ? -1 : 1, mood: p.air ? 'angry' : p.sit > 1.5 ? 'wow' : 'happy' }); });
  }
});

// ---- Broken Tiles ----
const TILES = grid(7, 11, 50);
export const brokentiles = arena({
  info: { how: 'Pull to run. Tiles you step on break. Do not fall! Last one standing wins the round. First to 3.' },
  floor: 'water',
  setup(s) { s.tiles = Array(77).fill(0); },
  make: (s, side) => man(side, 15),
  step(me, dt, s) { walk(me, 165, dt); keepIn(me, 4); const i = cellAt(TILES, me); if (i >= 0 && !s.tiles[i]) s.tiles[i] = 0.01; },
  all(s, dt) {
    knock(...s.p);
    s.tiles = s.tiles.map((v) => (v ? Math.min(2, v + dt) : 0));
    const out = s.p.map((m) => { const i = cellAt(TILES, m); return i < 0 || s.tiles[i] > 0.75; });
    if (out[0] || out[1]) point(s, out[0] && out[1] ? 'draw' : out[0] ? 1 : 0, 3);
  },
  under(ctx, s) { s.tiles.forEach((v, i) => { if (v > 0.75) return; const m = mid(TILES, i); box(ctx, m.x - 23, m.y - 23, 46, 46, 9, v ? '#ff8a5c' : (i + Math.floor(i / 7)) % 2 ? '#fff6cf' : '#ffe0a0'); if (v) { line(ctx, m.x - 12, m.y - 10, m.x + 4, m.y + 2, INK, 3); line(ctx, m.x + 4, m.y + 2, m.x - 2, m.y + 15, INK, 3); } }); },
  draw: (ctx, me, s, side) => critter(ctx, me.x, me.y, 15, COLORS[side], { up: side ? -1 : 1, mood: 'wow' })
});

// ---- Dung Battle ----
export const dung = arena({
  info: { how: 'Pull to walk. Your mud ball grows while you roll it. Hit the other beetle with a bigger ball. First to 5.' },
  floor: 'grass',
  make: (s, side) => ({ ...man(side, 15), b: 9 }),
  step(me, dt) { walk(me, 170 - me.b * 1.7, dt); keepIn(me); if (me.dir) me.b = Math.min(42, me.b + 4.4 * dt); },
  all(s) {
    const balls = s.p.map(mud);
    const [a, b] = balls;
    if (dist(a, b) < a.r + b.r) { // balls meet: the bigger one eats some of the smaller one
      const big = a.r >= b.r ? 0 : 1;
      if (Math.abs(a.r - b.r) > 1) { s.p[1 - big].b = Math.max(6, s.p[1 - big].b - 0.3); }
      const d = dist(s.p[0], s.p[1]) || 1;
      [0, 1].forEach((i) => { const o = s.p[i]; const e = s.p[1 - i]; o.x += (o.x - e.x) / d * 1.5; o.y += (o.y - e.y) / d * 1.5; keepIn(o); });
    }
    const hit = [0, 1].map((i) => dist(balls[i], s.p[1 - i]) < balls[i].r + 14 && balls[i].r > balls[1 - i].r - 2);
    if (hit[0] || hit[1]) point(s, hit[0] && hit[1] ? 'draw' : hit[0] ? 0 : 1, 5);
    if (s.t > 45) point(s, 'draw', 5);
  },
  draw(ctx, me, s, side) { const b = mud(me); circle(ctx, b.x, b.y, b.r, '#a8673a'); circle(ctx, b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, '#c98a55', INK, 1); [-1, 1].forEach((i) => line(ctx, me.x - me.face.y * i * 10, me.y + me.face.x * i * 10, me.x - me.face.y * i * 23, me.y + me.face.x * i * 23, INK, 5)); critter(ctx, me.x, me.y, 15, COLORS[side], { ears: 'none', up: side ? -1 : 1 }); }
});
const mud = (m) => ({ x: m.x + m.face.x * (15 + m.b), y: m.y + m.face.y * (15 + m.b), r: m.b });

// ---- Explosive Festival ----
const PILLARS = [[90, 200], [270, 200], [180, 320], [90, 440], [270, 440]].map(([x, y]) => ({ x: x - 20, y: y - 20, w: 40, h: 40 }));
export const festival = arena({
  info: { how: 'Pull to run, lift your finger to leave a firework. It goes off after 1.5 seconds. Catch the other one in it! First to 3.' },
  floor: 'night',
  setup(s) { s.bombs = []; },
  make: (s, side) => ({ ...man(side, 16), load: 0 }),
  up(me, p, s, side) { if (me.load > 0) return; me.load = 1; s.bombs.push({ x: me.x, y: me.y, t: 1.5, side }); },
  step(me, dt) { me.load = Math.max(0, me.load - dt); walk(me, 155, dt); PILLARS.forEach((b) => outOf(me, b)); keepIn(me); },
  all(s, dt) {
    knock(...s.p);
    s.bombs = s.bombs.filter((b) => { b.t -= dt; return b.t > -0.4; });
    const hit = s.p.map((m) => s.bombs.some((b) => b.t <= 0 && b.t > -0.25 && dist(b, m) < 66 && !PILLARS.some((w) => hides(w, b, m))));
    if (hit[0] || hit[1]) point(s, hit[0] && hit[1] ? 'draw' : hit[0] ? 1 : 0, 3);
    if (s.t > 50) point(s, 'draw', 3);
  },
  under(ctx, s) { PILLARS.forEach((b) => wall(ctx, b, '#b79bff')); s.bombs.forEach((b) => { if (b.t > 0) { circle(ctx, b.x, b.y, 62, null, 'rgba(255,255,255,.35)', 2); pic(ctx, '🧨', b.x, b.y, 30 + Math.sin(b.t * 14) * 4); } else { range(10).forEach((i) => { const a = i * Math.PI / 5; const d = 62 * Math.min(1, -b.t * 6); circle(ctx, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 8, ['#ffd23f', '#ff5a7a', '#5fd0ff'][i % 3]); }); pic(ctx, '💥', b.x, b.y, 80); } }); },
  draw: (ctx, me, s, side) => critter(ctx, me.x, me.y, 16, COLORS[side], { up: side ? -1 : 1 })
});
const hides = (w, a, b) => range(9).some((i) => { const t = (i + 1) / 10; const x = a.x + (b.x - a.x) * t; const y = a.y + (b.y - a.y) * t; return x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h; });

// ---- Fatal Siege ----
const KIND = [{ e: '🐭', hp: 1, v: 92, cost: 2 }, { e: '🐗', hp: 3, v: 52, cost: 4 }, { e: '🦏', hp: 7, v: 30, cost: 7 }];
export const siege = lanes({
  info: { how: 'Pick an animal below, then tap one of the 3 roads to send it. Break the other castle: 5 hits. Energy fills up by itself.' },
  floor: 'grass', noLine: true, noScore: true,
  setup(s) { s.men = []; s.score = [5, 5]; },
  make: () => ({ energy: 4, kind: 0 }),
  down(me, q, s, side) {
    if (q.y > 585) { me.kind = clamp(Math.floor((q.x - 90) / 60), 0, 2); return; }
    const k = KIND[me.kind];
    if (me.energy < k.cost) return;
    me.energy -= k.cost;
    const l = clamp(Math.floor(q.x / 120), 0, 2);
    s.men.push({ l: side ? 2 - l : l, y: side ? 110 : H - 110, side, k: me.kind, hp: k.hp });
  },
  step(me, dt) { me.energy = Math.min(10, me.energy + 1.1 * dt); },
  all(s, dt) {
    s.men.forEach((m) => {
      const foe = s.men.find((o) => o.side !== m.side && o.l === m.l && Math.abs(o.y - m.y) < 30);
      if (foe) { foe.hp -= 2.2 * dt; m.fight = true; return; }
      m.fight = false;
      m.y += (m.side ? 1 : -1) * KIND[m.k].v * dt;
    });
    s.men = s.men.filter((m) => {
      if (m.hp <= 0) return false;
      if (m.side ? m.y < H - 105 : m.y > 105) return true;
      s.score[1 - m.side] = Math.max(0, s.score[1 - m.side] - 1);
      if (!s.score[1 - m.side]) finish(s, m.side);
      return false;
    });
    if (s.t > 120) finish(s, best(s));
  },
  under(ctx) { [60, 180, 300].forEach((x) => box(ctx, x - 24, 96, 48, H - 192, 10, '#ffe0a0')); },
  draw(ctx, me, s, side) {
    box(ctx, 14, 548, W - 28, 34, 6, COLORS[side]);
    range(6).forEach((i) => box(ctx, 20 + i * 57, 534, 34, 20, 4, COLORS[side]));
    say(ctx, '❤️'.repeat(s.score[side]), W / 2, 565, 17);
    KIND.forEach((k, i) => { box(ctx, 92 + i * 60, 588, 54, 44, 10, me.kind === i ? '#ffd23f' : me.energy >= k.cost ? '#fff' : '#cfc8e0'); pic(ctx, k.e, 112 + i * 60, 610, 28); say(ctx, String(k.cost), 136 + i * 60, 622, 14); });
    box(ctx, 14, 596, 66, 28, 9, '#fff'); box(ctx, 16, 598, Math.max(11, 6.2 * me.energy), 24, 8, '#4fd68f'); say(ctx, `⚡${Math.floor(me.energy)}`, 47, 610, 15);
  },
  over(ctx, s) { s.men.forEach((m) => { circle(ctx, 60 + m.l * 120, m.y, 21, SOFT[m.side], COLORS[m.side], 4); pic(ctx, KIND[m.k].e, 60 + m.l * 120, m.y, 30); if (m.fight) pic(ctx, '💢', 60 + m.l * 120 + 16, m.y - 16, 18); }); }
});

// ---- Cannon Duel ----
export const cannons = lanes({
  info: { how: 'Your cannon swings by itself. Hold to build up power, let go to shoot. Hit the other castle 5 times. Barrels are in the way.' },
  floor: 'grass', noLine: true, noScore: true,
  setup(s) { s.score = [5, 5]; s.balls = []; s.barrels = range(3).map((i) => ({ x: 60 + i * 120, y: 280 + i * 40, v: (i % 2 ? -1 : 1) * 70 })); },
  make: () => ({ a: 0, pow: null, shake: 0 }),
  down(me) { me.pow = 0.15; },
  up(me, q, s, side) {
    if (me.pow === null) return;
    const v = 240 + me.pow * 330;
    const d = side ? -1 : 1;
    if (!q.cancel) s.balls.push({ x: W / 2 + d * Math.sin(me.a) * 40, y: side ? 100 : H - 100, vx: d * Math.sin(me.a) * v, vy: -d * Math.cos(me.a) * v, t: 0.35 + me.pow * 1.1, side });
    me.pow = null;
  },
  step(me, dt, s) { me.shake = Math.max(0, me.shake - dt); if (me.pow === null) me.a = Math.sin(s.t * 1.5) * 0.62; else me.pow = Math.min(1, me.pow + 0.9 * dt); },
  all(s, dt) {
    s.barrels.forEach((b) => { b.x += b.v * dt; if (b.x < 24 || b.x > W - 24) { b.x = clamp(b.x, 24, W - 24); b.v *= -1; } });
    s.balls = s.balls.filter((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.t -= dt;
      if (b.x < 10 || b.x > W - 10) b.vx *= -1;
      if (s.barrels.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < 28)) return false;
      const foe = 1 - b.side;
      if (Math.abs(b.x - W / 2) < 92 && (foe ? b.y < 84 : b.y > H - 84)) { s.score[foe] -= 1; s.p[foe].shake = 0.4; if (s.score[foe] <= 0) finish(s, b.side); return false; }
      return b.t > 0 && b.y > -10 && b.y < H + 10;
    });
    if (s.t > 100) finish(s, best(s));
  },
  draw(ctx, me, s, side) {
    const w = me.shake ? Math.sin(me.shake * 60) * 5 : 0;
    box(ctx, W / 2 - 92 + w, 574, 184, 62, 8, COLORS[side]);
    range(5).forEach((i) => box(ctx, W / 2 - 92 + w + i * 39, 558, 26, 22, 4, COLORS[side]));
    say(ctx, '❤️'.repeat(Math.max(0, s.score[side])), W / 2, 610, 19);
    stick(ctx, W / 2, 566, W / 2 + Math.sin(me.a) * 46, 566 - Math.cos(me.a) * 46, '#5b5470', 20);
    circle(ctx, W / 2, 566, 17, '#8b8fa3');
    if (me.pow !== null) { box(ctx, 20, 604, 60, 18, 8, '#fff'); box(ctx, 20, 604, Math.max(11, 60 * me.pow), 18, 8, '#ff5a3c'); }
  },
  over(ctx, s) { s.barrels.forEach((b) => pic(ctx, '🛢️', b.x, b.y, 50)); s.balls.forEach((b) => circle(ctx, b.x, b.y, 10, INK)); }
});

// ---- Ship Battle ----
export const ships = lanes({
  info: { how: 'Slide to move your ship. It shoots by itself. Mines block shots. Hit the other ship 6 times.' },
  floor: 'water', noLine: true, noScore: true,
  setup(s) { s.score = [6, 6]; s.shots = []; s.mines = range(4).map((i) => ({ x: 45 + i * 90, y: 300 + (i % 2) * 40, v: i % 2 ? 48 : -48 })); },
  make: () => ({ x: W / 2, want: W / 2, load: 0.6, hurt: 0 }),
  down(me, q) { me.want = clamp(q.x, 36, W - 36); },
  move(me, q) { me.want = clamp(q.x, 36, W - 36); },
  step(me, dt, s, side) {
    me.x = toward(me.x, me.want, 210 * dt);
    me.hurt = Math.max(0, me.hurt - dt);
    me.load -= dt;
    if (me.load <= 0) { me.load = 0.75; s.shots.push({ x: side ? W - me.x : me.x, y: side ? 100 : H - 100, side }); }
  },
  all(s, dt) {
    s.mines.forEach((m) => { m.x += m.v * dt; if (m.x < 20 || m.x > W - 20) { m.x = clamp(m.x, 20, W - 20); m.v *= -1; } });
    s.shots = s.shots.filter((k) => {
      k.y += (k.side ? 255 : -255) * dt;
      if (s.mines.some((m) => Math.hypot(m.x - k.x, m.y - k.y) < 24)) return false;
      const foe = 1 - k.side;
      const x = foe ? W - s.p[1].x : s.p[0].x;
      if (Math.abs(k.y - (foe ? 62 : H - 62)) < 20 && Math.abs(k.x - x) < 34) { s.score[foe] -= 1; s.p[foe].hurt = 0.5; if (s.score[foe] <= 0) finish(s, k.side); return false; }
      return k.y > -10 && k.y < H + 10;
    });
    if (s.t > 90) finish(s, best(s));
  },
  draw(ctx, me, s, side) {
    ctx.beginPath(); ctx.moveTo(me.x - 40, 566); ctx.lineTo(me.x + 40, 566); ctx.lineTo(me.x + 25, 594); ctx.lineTo(me.x - 25, 594); ctx.closePath(); ctx.fillStyle = COLORS[side]; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    box(ctx, me.x - 17, 546, 34, 21, 5, '#fff'); stick(ctx, me.x, 546, me.x, 532, '#5b5470', 7);
    if (me.hurt) pic(ctx, '💥', me.x, 565, 50);
    say(ctx, '❤️'.repeat(Math.max(0, s.score[side])), W / 2, 618, 17);
  },
  over(ctx, s) { s.mines.forEach((m) => { range(8).forEach((i) => line(ctx, m.x, m.y, m.x + Math.cos(i * Math.PI / 4) * 23, m.y + Math.sin(i * Math.PI / 4) * 23, INK, 5)); circle(ctx, m.x, m.y, 16, '#5b5470'); }); s.shots.forEach((k) => circle(ctx, k.x, k.y, 7, COLORS[k.side])); }
});

// ---- Guard and Thief ----
const SHELVES = [{ x: 70, y: 180, w: 90, h: 26 }, { x: 200, y: 180, w: 90, h: 26 }, { x: 40, y: 306, w: 80, h: 28 }, { x: 240, y: 306, w: 80, h: 28 }, { x: 70, y: 434, w: 90, h: 26 }, { x: 200, y: 434, w: 90, h: 26 }];
export const guardthief = arena({
  info: { how: 'One is the thief: take all 5 gems. The other is the guard: catch the thief. Then you change. First to 3.' },
  floor: 'wood',
  setup(s) { s.thief = s.first; const spots = [[40, 130], [320, 130], [180, 250], [40, 390], [320, 390], [180, 400], [180, 130], [40, 520], [320, 520]]; s.gems = shuffle(s, spots).slice(0, 5).map(([x, y]) => ({ x, y })); },
  make: (s, side) => man(side, 16),
  step(me, dt, s, side) { walk(me, side === s.thief ? 168 : 152, dt); SHELVES.forEach((b) => outOf(me, b)); keepIn(me); },
  all(s) {
    const t = s.p[s.thief];
    s.gems = s.gems.filter((g) => dist(g, t) > 28);
    if (dist(...s.p) < 31) point(s, 1 - s.thief, 3);
    else if (!s.gems.length) point(s, s.thief, 3);
    else if (s.t > 30) point(s, 1 - s.thief, 3);
  },
  under(ctx, s) { SHELVES.forEach((b) => wall(ctx, b, '#a8673a')); s.gems.forEach((g) => pic(ctx, '💎', g.x, g.y, 30)); },
  draw(ctx, me, s, side) { const up = side ? -1 : 1; critter(ctx, me.x, me.y, 16, COLORS[side], { ears: side === s.thief ? 'cat' : 'bear', up, mood: side === s.thief ? 'happy' : 'angry' }); pic(ctx, side === s.thief ? '💰' : '👮', me.x + 20, me.y - 16, 22); },
  over(ctx, s) { box(ctx, W / 2 - 24, 4, 48, 24, 9, '#fff'); say(ctx, String(Math.ceil(Math.max(0, 30 - s.t))), W / 2, 17, 16); }
});

// ---- Wrestle ----
export const wrestle = lanes({
  info: { how: 'A light runs along your bar. Tap when it is in the green part to push. Miss and you slip. Push the other one down to win the round. First to 3.' },
  floor: 'sand', noLine: true,
  setup(s) { s.lean = 0; s.push = 0; },
  make: (s) => ({ zone: between(s, 90, 270), slip: 0, f: between(s, 0, 6) }),
  down(me, q, s, side) {
    if (me.slip) return;
    const d = side ? -1 : 1;
    if (Math.abs(runner(me, s) - me.zone) < 30) { s.push += d * 0.95; me.zone = between(s, 80, 280); } else { me.slip = 0.8; s.push -= d * 0.3; }
  },
  step(me, dt) { me.slip = Math.max(0, me.slip - dt); },
  all(s, dt) { s.lean += s.push * dt; s.push *= 1 - 3.2 * dt; s.lean *= 1 - 0.05 * dt; if (Math.abs(s.lean) > 1) point(s, s.lean > 0 ? 0 : 1, 3); else if (s.t > 40) point(s, Math.abs(s.lean) < 0.05 ? 'draw' : s.lean > 0 ? 0 : 1, 3); },
  under(ctx, s) {
    circle(ctx, W / 2, H / 2, 140, '#ffe9c9', '#ff5a3c', 9);
    const y = H / 2 - s.lean * 78;
    [0, 1].forEach((side) => { const up = side ? -1 : 1; const losing = (side ? -1 : 1) * s.lean < 0; [-1, 1].forEach((i) => stick(ctx, W / 2 + i * 32, y + up * 34, W / 2 + i * 24, y - up * 4, COLORS[side], 13)); critter(ctx, W / 2, y + up * 44, 33 - (losing ? Math.abs(s.lean) * 7 : 0), COLORS[side], { up, mood: losing ? 'wow' : 'angry' }); });
  },
  draw(ctx, me, s, side) {
    box(ctx, 40, 560, 280, 36, 14, '#fff');
    box(ctx, me.zone - 30, 563, 60, 30, 8, '#4fd68f');
    const x = runner(me, s);
    stick(ctx, x, 554, x, 602, me.slip ? '#8b8fa3' : COLORS[side], 6);
    if (me.slip) say(ctx, 'Slipped!', W / 2, 530, 20, '#fff');
  }
});
const runner = (me, s) => W / 2 + Math.sin(s.t * 2.6 + me.f) * 132;

// ---- Racing Cars: steer on an open track ----
const MIDDLE = { a: 100, b: 200 }; // the middle of the road is an oval with these radiuses
const LAPS = 3;
export const racingcars = arena({
  info: { how: `Your car drives by itself. Pull to the way you want to go. Grass makes you slow. ${LAPS} laps, drive up on the right side.` },
  floor: 'grass',
  make: (s, side) => ({ x: side ? 300 : 265, y: 330, r: 11, h: -Math.PI / 2, v: 0, vx: 0, vy: 0, far: 0, q: 0, dir: null, grip: null }),
  step(me, dt, s, side) {
    if (me.dir) { const want = Math.atan2(me.dir.y, me.dir.x); me.h += clamp(Math.atan2(Math.sin(want - me.h), Math.cos(want - me.h)), -3.3 * dt, 3.3 * dt); }
    const e = Math.hypot((me.x - W / 2) / MIDDLE.a, (me.y - H / 2) / MIDDLE.b);
    const road = e > 0.62 && e < 1.4;
    me.v = toward(me.v, road ? 205 : 75, (road ? 130 : 420) * dt);
    me.x += Math.cos(me.h) * me.v * dt;
    me.y += Math.sin(me.h) * me.v * dt;
    keepIn(me);
    // how far around: small steps of the angle, only forward counts
    const a = Math.atan2(-(me.y - H / 2) / MIDDLE.b, (me.x - W / 2) / MIDDLE.a);
    const d = Math.atan2(Math.sin(a - me.q), Math.cos(a - me.q));
    me.q = a;
    if (Math.abs(d) < 0.5) me.far += d;
    s.score[side] = clamp(Math.floor((me.far + 0.02) / (Math.PI * 2)), 0, LAPS);
    if (s.score[side] >= LAPS) finish(s, side);
  },
  all(s) { const [a, b] = s.p; const [va, vb] = [a.v, b.v]; knock(a, b); a.vx = a.vy = b.vx = b.vy = 0; a.v = va; b.v = vb; if (s.t > 100) finish(s, a.far > b.far ? 0 : 1); },
  under(ctx) {
    [[MIDDLE.a * 1.4, MIDDLE.b * 1.4 > 300 ? 300 : MIDDLE.b * 1.4, '#8d86a6'], [MIDDLE.a * 0.62, MIDDLE.b * 0.62, '#8ade7f']].forEach(([a, b, c]) => { ctx.beginPath(); ctx.ellipse(W / 2, H / 2, a, b, 0, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); });
    range(7).forEach((i) => range(2).forEach((j) => { ctx.fillStyle = (i + j) % 2 ? '#fff' : INK; ctx.fillRect(243 + i * 11, 312 + j * 9, 11, 9); }));
    [[180, 250, '🌳'], [165, 380, '🌴'], [195, 320, '⛲']].forEach(([x, y, e]) => pic(ctx, e, x, y, 42));
  },
  draw(ctx, me, s, side) { ctx.save(); ctx.translate(me.x, me.y); ctx.rotate(me.h); [[-11, -11], [6, -11], [-11, 7], [6, 7]].forEach(([x, y]) => box(ctx, x, y, 8, 4, 1, INK)); box(ctx, -15, -8, 30, 16, 6, COLORS[side]); box(ctx, 0, -5, 7, 10, 2, '#dff5ff'); ctx.restore(); }
});
