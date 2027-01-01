// Aim and throw.
import { box, circle, clamp, COLORS, H, INK, line, SOFT, stick, W } from '../core.js';
import { between, critter, finish, int, lanes, mid, grid, pic, point, range, rnd, say, table, aimLine } from '../kit.js';

const byBest = (s) => (s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
const bull = (ctx, x, y, r) => ['#fff', '#5fd0ff', '#ff5a3c', '#ffd23f'].forEach((c, i) => circle(ctx, x, y, r * (1 - i * 0.24), c, INK, 2.5));

// ---- Archery Master: both shoot at one moving target in the middle ----
export const archery = lanes({
  info: { how: 'Slide to aim, let go to shoot. The middle gives 4. 8 arrows each.' },
  floor: 'grass', noLine: true,
  make: () => ({ x: W / 2, left: 8, y: null, ax: 0, stuck: [], pull: false }),
  setup(s) { s.tx = W / 2; },
  all(s) { s.tx = W / 2 + Math.sin(s.t * 1.3) * 100; if (s.t > 60 || s.p.every((m) => !m.left && m.y === null)) finish(s, byBest(s)); },
  down(me, q) { me.pull = true; me.x = clamp(q.x, 20, W - 20); },
  move(me, q) { if (me.pull) me.x = clamp(q.x, 20, W - 20); },
  up(me) { if (me.pull && me.left && me.y === null) { me.y = 540; me.ax = me.x; me.left -= 1; } me.pull = false; },
  step(me, dt, s, side) {
    if (me.y === null) return;
    me.y -= 620 * dt;
    if (me.y > 372) return;
    const off = me.ax - (side ? W - s.tx : s.tx);
    const n = Math.max(0, 4 - Math.floor(Math.abs(off) / 12));
    s.score[side] += n;
    if (n) me.stuck = [...me.stuck, off].slice(-4);
    me.y = null;
    me.say = n ? `+${n}` : 'Miss';
  },
  draw(ctx, me, s, side) {
    const tx = side ? W - s.tx : s.tx;
    me.stuck.forEach((o) => line(ctx, tx + o, 342, tx + o, 372, COLORS[side], 5));
    if (me.y !== null) pic(ctx, '🏹', me.ax, me.y, 36, -Math.PI / 4);
    critter(ctx, me.x, 590, 24, COLORS[side]);
    pic(ctx, '🏹', me.x, 548, 50, -Math.PI / 4);
    range(me.left).forEach((i) => line(ctx, 20 + i * 9, 612, 20 + i * 9, 630, INK, 4));
    if (me.say) say(ctx, me.say, W - 50, 612, 22, '#fff');
  },
  over(ctx, s) { bull(ctx, s.tx, H / 2, 48); }
});

// ---- Knife Thrower: one turning log for both ----
export const knives = lanes({
  info: { how: 'Tap to throw a knife into the log. Do not hit another knife! First to 9 knives.' },
  floor: 'wood', noLine: true,
  setup(s) { s.a = 0; s.in = []; },
  make: () => ({ y: null, wait: 0, bad: 0 }),
  all(s, dt) { s.a += Math.sin(s.t * 0.7) * 1.6 * dt + 1.3 * dt; if (s.t > 90) finish(s, byBest(s)); },
  down(me) { if (me.y === null && !me.wait) me.y = 560; },
  step(me, dt, s, side) {
    me.wait = Math.max(0, me.wait - dt);
    if (me.y === null) return;
    me.y -= 1300 * dt;
    if (me.y > 430) return;
    me.y = null;
    const at = (side ? -Math.PI / 2 : Math.PI / 2) - s.a;
    const near = s.in.some((k) => Math.abs(Math.atan2(Math.sin(k.a - at), Math.cos(k.a - at))) < 0.17);
    if (near) { me.wait = 1; me.bad = 1; s.score[side] = Math.max(0, s.score[side] - 1); return; }
    me.wait = 0.12;
    me.bad = 0;
    s.in = [...s.in, { a: at, side }].slice(-22);
    s.score[side] += 1;
    if (s.score[side] >= 9) finish(s, side);
  },
  draw(ctx, me) { pic(ctx, me.wait > 0.2 ? '💢' : '🗡️', W / 2, me.y ?? 575, 54, 2.36 + Math.PI); },
  under(ctx, s) {
    s.in.forEach((k) => { const a = k.a + s.a; const [c, n] = [Math.cos(a), Math.sin(a)]; stick(ctx, W / 2 + c * 60, H / 2 + n * 60, W / 2 + c * 96, H / 2 + n * 96, '#e8ecf5', 5); stick(ctx, W / 2 + c * 98, H / 2 + n * 98, W / 2 + c * 118, H / 2 + n * 118, COLORS[k.side], 9); });
    circle(ctx, W / 2, H / 2, 78, '#c98a55'); circle(ctx, W / 2, H / 2, 56, '#e8b67c', INK, 2); circle(ctx, W / 2, H / 2, 30, '#c98a55', INK, 2);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(s.a); ctx.seat = 0; pic(ctx, '🐿️', 0, 0, 38); ctx.restore();
  }
});

// ---- Darts ----
export const darts = lanes({
  info: { how: 'The aim moves around the board. Tap to throw. 9 darts each, 50 in the middle. Most points wins.' },
  floor: 'night',
  make: (s) => ({ f: between(s, 0, 6), left: 9, in: [], say: '' }),
  down(me, q, s, side) {
    if (!me.left) return;
    const a = aimAt(me, s);
    me.left -= 1;
    const d = Math.hypot(a.x - W / 2, a.y - 478);
    const n = d < 9 ? 50 : d < 24 ? 25 : d < 50 ? 15 : d < 76 ? 10 : d < 104 ? 5 : 0;
    me.in.push({ x: a.x + between(s, -3, 3), y: a.y + between(s, -3, 3) });
    me.say = `+${n}`;
    s.score[side] += n;
  },
  all(s) { if (s.t > 60 || s.p.every((m) => !m.left)) finish(s, byBest(s)); },
  draw(ctx, me, s, side) {
    [[104, '#251b3b'], [76, '#fff6cf'], [50, '#4fd68f'], [24, '#fff6cf'], [9, '#ff5a3c']].forEach(([r, c]) => circle(ctx, W / 2, 478, r, c, INK, 3));
    me.in.forEach((d) => { pic(ctx, '📍', d.x, d.y - 9, 24); });
    if (me.left) { const a = aimAt(me, s); circle(ctx, a.x, a.y, 15, null, COLORS[side], 5); line(ctx, a.x - 22, a.y, a.x + 22, a.y, COLORS[side], 2.5); line(ctx, a.x, a.y - 22, a.x, a.y + 22, COLORS[side], 2.5); }
    say(ctx, `${me.left} left  ${me.say}`, W / 2, 612, 18, '#fff');
  }
});
const aimAt = (me, s) => ({ x: W / 2 + Math.sin(s.t * 2.3 + me.f) * 95, y: 478 + Math.sin(s.t * 3.1 + me.f * 2) * 95 });

// ---- Shuriken Bamboo ----
export const bamboo = lanes({
  info: { how: 'Bamboo passes in the middle. Slide and let go to throw a star and cut it first. Gold gives 3. Most cuts wins.' },
  time: 45, floor: 'grass', noLine: true,
  setup(s) { s.list = []; s.gap = 0; },
  make: () => ({ x: W / 2, stars: [], wait: 0 }),
  all(s, dt) {
    s.gap -= dt;
    if (s.gap <= 0) { s.gap = between(s, 0.5, 1.1); const left = rnd(s) < 0.5; s.list.push({ x: left ? -20 : W + 20, v: (left ? 1 : -1) * between(s, 70, 170), gold: rnd(s) < 0.15, cut: 0 }); }
    s.list.forEach((b) => { b.x += b.v * dt; if (b.cut) b.cut += dt; });
    s.list = s.list.filter((b) => b.x > -30 && b.x < W + 30 && b.cut < 0.5);
  },
  down(me, q) { me.x = clamp(q.x, 20, W - 20); },
  move(me, q) { me.x = clamp(q.x, 20, W - 20); },
  up(me) { if (!me.wait) { me.stars.push({ x: me.x, y: 560 }); me.wait = 0.3; } },
  step(me, dt, s, side) {
    me.wait = Math.max(0, me.wait - dt);
    me.stars = me.stars.filter((k) => {
      k.y -= 560 * dt;
      if (k.y < 320) return false;
      const x = side ? W - k.x : k.x;
      const b = k.y < 378 && s.list.find((o) => !o.cut && Math.abs(o.x - x) < 20);
      if (!b) return true;
      b.cut = 0.01;
      s.score[side] += b.gold ? 3 : 1;
      return false;
    });
  },
  draw(ctx, me, s, side) { me.stars.forEach((k) => { ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.y / 14); range(4).forEach((i) => { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fillStyle = i % 2 ? '#8b8fa3' : '#e8ecf5'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }); ctx.restore(); }); critter(ctx, me.x, 590, 24, side ? '#4a5ba8' : '#a84a6a', { ears: 'none', mood: 'angry' }); line(ctx, me.x - 24, 578, me.x + 24, 578, COLORS[side], 7); },
  over(ctx, s) { s.list.forEach((b) => { const c = b.gold ? '#ffd23f' : '#4fb56a'; const o = b.cut * 60; stick(ctx, b.x - o, H / 2 - 46, b.x - o, H / 2 - 3, c, 13); stick(ctx, b.x + o, H / 2 + 3, b.x + o, H / 2 + 46, c, 13); }); }
});

// ---- Basket Ball ----
export const basket = lanes({
  info: { how: 'Flick the ball up into your basket. It keeps moving! Most baskets wins.' },
  time: 45, floor: 'wood',
  make: () => ({ x: W / 2, y: 580, vx: 0, vy: 0, fly: false, got: 0, t: 0, from: null }),
  down(me, q) { if (!me.fly) me.from = { x: q.x, y: q.y }; },
  up(me, q) {
    if (!me.from || me.fly) return;
    const dx = q.x - me.from.x;
    const dy = q.y - me.from.y;
    me.from = null;
    if (dy > -20) return;
    me.fly = true;
    me.got = 0;
    me.t = 0;
    me.vx = clamp(dx / -dy, -1.2, 1.2) * 430;
    me.vy = -690;
  },
  step(me, dt, s, side) {
    if (!me.fly) return;
    me.t += dt;
    const old = me.y;
    me.vy += 1050 * dt;
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    if (me.x < 18 || me.x > W - 18) { me.x = clamp(me.x, 18, W - 18); me.vx *= -0.8; }
    const hx = hoop(s);
    if (me.vy > 0 && old < 420 && me.y >= 420 && Math.abs(me.x - hx) < 31) { s.score[side] += 1; me.got = 1; me.vx = 0; me.x = hx; }
    if (me.y > 625) Object.assign(me, { x: W / 2, y: 580, vx: 0, vy: 0, fly: false });
  },
  draw(ctx, me, s, side) {
    const hx = hoop(s);
    box(ctx, hx - 46, 340, 92, 62, 8, '#fff');
    box(ctx, hx - 18, 364, 36, 28, 4, SOFT[side]);
    if (me.vy < 0 || me.y < 420) ball(ctx, me);
    line(ctx, hx - 34, 420, hx + 34, 420, INK, 11);
    line(ctx, hx - 34, 420, hx + 34, 420, '#ff5a3c', 6);
    range(5).forEach((i) => line(ctx, hx - 28 + i * 14, 424, hx - 16 + i * 8, 458, '#fff', 3));
    if (!(me.vy < 0 || me.y < 420)) ball(ctx, me);
    if (me.got) say(ctx, 'Basket!', W / 2, 510, 26, '#ffd23f');
  }
});
const hoop = (s) => W / 2 + Math.sin(s.t * 0.9) * 90;
const ball = (ctx, o) => { circle(ctx, o.x, o.y, 20, '#ff9d2e'); line(ctx, o.x - 18, o.y, o.x + 18, o.y, INK, 2); line(ctx, o.x, o.y - 18, o.x, o.y + 18, INK, 2); };

// ---- Sword Thrower ----
export const swordthrow = lanes({
  info: { how: 'You walk from side to side by yourself. Tap to throw your sword at the other one. Swords knock each other down. First to 5.' },
  floor: 'sand',
  setup(s) { s.list = []; },
  make: (s) => ({ f: between(s, 0, 6), wait: 0, hurt: 0, x: W / 2, dir: 1 }),
  down(me, q, s, side) { if (me.wait) return; me.wait = 0.9; me.dir *= -1; s.list.push({ x: side ? W - me.x : me.x, y: side ? 100 : H - 100, side }); },
  all(s, dt) {
    s.list.forEach((k) => { k.y += (k.side ? 430 : -430) * dt; });
    s.list = s.list.filter((k) => !s.list.some((o) => o.side !== k.side && Math.abs(o.y - k.y) < 26 && Math.abs(o.x - k.x) < 20) && k.y > -30 && k.y < H + 30);
    s.p.forEach((m, side) => {
      const at = side ? { x: W - m.x, y: 60 } : { x: m.x, y: H - 60 };
      const k = s.list.find((o) => o.side !== side && Math.hypot(o.x - at.x, o.y - at.y) < 32);
      if (k) { m.hurt = 1; point(s, 1 - side, 5); }
    });
    if (s.t > 40) point(s, 'draw', 5);
  },
  step(me, dt) { me.wait = Math.max(0, me.wait - dt); me.x += me.dir * 165 * dt; if (me.x < 30 || me.x > W - 30) { me.x = clamp(me.x, 30, W - 30); me.dir *= -1; } },
  draw(ctx, me, s, side) { critter(ctx, me.x, 580, 27, COLORS[side], { mood: me.hurt ? 'wow' : 'angry' }); if (!me.wait) pic(ctx, '🗡️', me.x + 30, 562, 36, 2.36 + Math.PI); },
  over(ctx, s) { s.list.forEach((k) => { const d = k.side ? 1 : -1; stick(ctx, k.x, k.y - d * 18, k.x, k.y + d * 18, '#e8ecf5', 6); stick(ctx, k.x - 10, k.y - d * 18, k.x + 10, k.y - d * 18, COLORS[k.side], 5); }); }
});

// ---- Throw: paper balls into the bin ----
export const paper = lanes({
  info: { how: 'Flick paper into the bin. The fan blows, so look at the arrow. First to 7.' },
  floor: 'sky',
  setup(s) { s.wind = between(s, -90, 90); s.bin = between(s, 70, W - 70); },
  make: () => ({ z: null, x: 0, y: 0, from: null, say: '' }),
  down(me, q) { if (me.z === null) me.from = { x: q.x, y: q.y }; },
  up(me, q) {
    if (!me.from) return;
    const dx = q.x - me.from.x;
    const dy = q.y - me.from.y;
    me.from = null;
    if (dy > -15) return;
    const d = clamp(Math.hypot(dx, dy), 30, 220) / 220 * 330;
    const a = Math.atan2(dy, dx);
    Object.assign(me, { z: 0, x: W / 2, y: 595, tx: W / 2 + Math.cos(a) * d, ty: 595 + Math.sin(a) * d });
  },
  step(me, dt, s, side) {
    if (me.z === null) return;
    me.z += dt / 0.8;
    me.x = W / 2 + (me.tx - W / 2) * me.z + (side ? -1 : 1) * s.wind * me.z * me.z;
    me.y = 595 + (me.ty - 595) * me.z;
    if (me.z < 1) return;
    me.z = null;
    const ok = Math.abs(me.x - s.bin) < 34 && Math.abs(me.y - 410) < 38;
    me.say = ok ? 'In!' : 'Missed';
    if (ok) { s.score[side] += 1; if (s.score[side] >= 7) finish(s, side); }
  },
  all(s) { if (s.t - (s.moved || 0) > 9) { s.moved = s.t; s.wind = between(s, -90, 90); s.bin = between(s, 70, W - 70); } if (s.t > 90) finish(s, byBest(s)); },
  draw(ctx, me, s, side) {
    pic(ctx, '🗑️', s.bin, 410, 72);
    const w = (side ? -1 : 1) * s.wind;
    say(ctx, `Wind ${w > 0 ? '→' : '←'} ${Math.round(Math.abs(w) / 10)}`, W / 2, 346, 18);
    const up = me.z === null ? 0 : Math.sin(me.z * Math.PI);
    circle(ctx, me.z === null ? W / 2 : me.x, me.z === null ? 595 : me.y - up * 50, 15 + up * 9, '#fff');
    if (me.say) say(ctx, me.say, 60, 600, 20, '#fff');
  }
});

// ---- Golf: one long hit, closest to the flag ----
export const golf = lanes({
  info: { how: 'One hit each. Tap once for power when the bar is right for the distance. Closest to the flag wins. First to 3.' },
  floor: 'grass',
  setup(s) { s.flag = int(s, 61) + 35; s.pace = between(s, 1.1, 2); },
  make: () => ({ hit: null, t: 0 }),
  down(me, q, s) { if (me.hit === null) { me.hit = bar(s); me.t = 0; } },
  step(me, dt) { if (me.hit !== null) me.t += dt; },
  all(s) {
    if (s.t > 10) s.p.forEach((m) => { if (m.hit === null) { m.hit = 0; m.t = 0; } });
    if (!s.p.every((m) => m.hit !== null && m.t > 1.8)) return;
    const [a, b] = s.p.map((m) => Math.abs(m.hit - s.flag));
    point(s, a === b ? 'draw' : a < b ? 0 : 1, 3);
  },
  draw(ctx, me, s, side) {
    const X = (v) => 30 + v * 3;
    line(ctx, 20, 480, W - 20, 480, '#2fae77', 26);
    circle(ctx, X(s.flag), 480, 9, INK);
    pic(ctx, '⛳', X(s.flag) + 6, 458, 50);
    const k = me.hit === null ? 0 : Math.min(1, me.t / 1.3);
    circle(ctx, X((me.hit || 0) * k), 474 - Math.sin(k * Math.PI) * 110, 9, '#fff');
    critter(ctx, 30, 520, 19, COLORS[side]);
    say(ctx, `${s.flag} m`, W / 2, 352, 26, '#fff');
    box(ctx, 27, 566, 306, 34, 12, '#fff');
    const p = me.hit === null ? bar(s) : me.hit;
    if (p > 3) box(ctx, 30, 569, p * 3, 28, 10, '#ffd23f');
    range(9).forEach((i) => line(ctx, 60 + i * 30, 590, 60 + i * 30, 598, INK, 2));
    if (me.hit !== null && k === 1) say(ctx, `${Math.abs(Math.round(me.hit - s.flag))} m away`, W / 2, 620, 18, '#fff');
  }
});
const bar = (s) => 50 - Math.cos(s.t * s.pace * 2) * 50;

// ---- Cornhole and Cup Pong: flick in turns to a far board ----
function toss({ how, floor, after, target, draw, setup, note }) {
  return table({
    info: { how }, floor, faces: true,
    make(s) { s.fly = null; s.from = null; s.say = ''; setup(s); },
    tap(s, q) { if (!s.fly) s.from = { x: q.x, y: q.y }; },
    up(s, q) {
      if (!s.from || s.fly) return;
      const dx = q.x - s.from.x;
      const dy = q.y - s.from.y;
      s.from = null;
      if (dy > -20) return;
      const d = clamp(Math.hypot(dx, dy), 40, 300) * 1.9;
      const a = Math.atan2(dy, dx);
      s.fly = { k: 0, tx: W / 2 + Math.cos(a) * d + between(s, -6, 6), ty: 580 + Math.sin(a) * d + between(s, -6, 6) };
    },
    step(s, dt) { if (!s.fly || s.busy) return; s.fly.k += dt / 0.75; if (s.fly.k >= 1) { s.fly.k = 1; target(s, s.fly); s.busy = 0.9; } },
    after(s) { s.fly = null; s.say = ''; after(s); },
    draw(ctx, s, names, side) {
      draw(ctx, s, side);
      const f = s.fly;
      const up = f ? Math.sin(f.k * Math.PI) : 0;
      if (!f || f.k < 1) circle(ctx, f ? W / 2 + (f.tx - W / 2) * f.k : W / 2, (f ? 580 + (f.ty - 580) * f.k : 580) - up * 40, 15 + up * 12, COLORS[s.turn]);
      say(ctx, s.say || (side === s.turn ? 'Your turn: flick up' : `${names[s.turn]} is throwing`), W / 2, 470, 22, '#fff');
      say(ctx, note(s, side, names), W / 2, 622, 16);
    }
  });
}
export const cornhole = toss({
  how: 'Flick your bag to the board. In the hole: 3. On the board: 1. 5 bags each.', floor: 'grass',
  setup(s) { s.bags = []; s.n = 0; },
  target(s, f) { const hole = Math.hypot(f.tx - W / 2, f.ty - 150) < 26; const on = Math.abs(f.tx - W / 2) < 62 && f.ty > 105 && f.ty < 320; const n = hole ? 3 : on ? 1 : 0; s.score[s.turn] += n; s.say = n ? `+${n}` : 'Missed'; if (!hole) s.bags.push({ x: f.tx, y: f.ty, side: s.turn }); },
  after(s) { s.n += 1; s.turn = 1 - s.turn; if (s.n === 10) finish(s, byBest(s)); },
  note: (s, side, names) => `You ${s.score[side]} : ${s.score[1 - side]} ${names[1 - side]} · bag ${Math.min(5, Math.floor(s.n / 2) + 1)} of 5`,
  draw(ctx, s) { box(ctx, W / 2 - 62, 105, 124, 215, 12, '#e8b67c'); circle(ctx, W / 2, 150, 25, INK); s.bags.forEach((b) => box(ctx, b.x - 14, b.y - 14, 28, 28, 8, COLORS[b.side])); }
});
const CUPS = range(4).flatMap((r) => range(4 - r).map((c) => ({ x: W / 2 + (c - (3 - r) / 2) * 50, y: 110 + r * 46 })));
export const cuppong = toss({
  how: 'Flick the ball into the cups. A cup you hit goes away and you throw again. Clear all 10 first.', floor: 'wood',
  setup(s) { s.cups = [range(10), range(10)]; s.hit = false; },
  target(s, f) {
    const mine = s.cups[s.turn];
    const k = mine.find((i) => Math.hypot(CUPS[i].x - f.tx, CUPS[i].y - f.ty) < 24);
    s.hit = k !== undefined;
    s.say = s.hit ? 'Splash!' : 'Missed';
    if (!s.hit) return;
    s.cups[s.turn] = mine.filter((i) => i !== k);
    s.score[s.turn] += 1;
    if (s.score[s.turn] === 10) finish(s, s.turn);
  },
  after(s) { s.n = (s.n || 0) + 1; if (s.n >= 60) finish(s, byBest(s)); if (!s.hit) s.turn = 1 - s.turn; },
  note: (s, side, names) => `You ${s.score[side]} : ${s.score[1 - side]} ${names[1 - side]} · 10 cups`,
  draw(ctx, s) { s.cups[s.turn].forEach((i) => { const c = CUPS[i]; circle(ctx, c.x, c.y, 22, '#ff5a3c'); circle(ctx, c.x, c.y, 15, '#ffc933', INK, 2); }); }
});

// ---- Happy Birds: sling birds at the pigs in the middle ----
const NEST = grid(5, 2, 62);
export const birds = lanes({
  info: { how: 'Pull your bird back and let go. Hit the pigs in the middle. First to 10 pigs.' },
  floor: 'sky', noLine: true, scoreAt: 92,
  setup(s) { s.pigs = range(10).map((i) => ({ i, up: 0 })); },
  make: () => ({ x: W / 2, y: 540, vx: 0, vy: 0, fly: 0, aim: null }),
  all(s, dt) { s.pigs.forEach((p) => { p.up = Math.max(0, p.up - dt); }); if (s.t > 90) finish(s, byBest(s)); },
  down(me, q) { if (!me.fly) me.aim = { x0: q.x, y0: q.y, x: q.x, y: q.y }; },
  move(me, q) { if (me.aim) { me.aim.x = q.x; me.aim.y = q.y; } },
  up(me, q) {
    const a = me.aim;
    me.aim = null;
    if (!a || q.cancel) return;
    const dx = a.x0 - q.x;
    const dy = a.y0 - q.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) return;
    const v = 260 + Math.min(d, 110) / 110 * 420;
    Object.assign(me, { vx: dx / d * v, vy: dy / d * v, fly: 1.6 });
  },
  step(me, dt, s, side) {
    if (!me.fly) return;
    me.fly = Math.max(0, me.fly - dt);
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    if (me.x < 15 || me.x > W - 15) { me.x = clamp(me.x, 15, W - 15); me.vx *= -0.9; }
    const at = side ? { x: W - me.x, y: H - me.y } : me;
    const hit = s.pigs.find((p) => !p.up && Math.hypot(mid(NEST, p.i).x - at.x, mid(NEST, p.i).y - at.y) < 34);
    if (hit) { hit.up = between(s, 2, 5); s.score[side] += 1; if (s.score[side] >= 10) finish(s, side); }
    if (hit || !me.fly || me.y < 200 || me.y > 680) Object.assign(me, { x: W / 2, y: 540, vx: 0, vy: 0, fly: 0 });
  },
  draw(ctx, me, s, side) {
    stick(ctx, W / 2 - 26, 600, W / 2 - 20, 545, '#a8673a', 9); stick(ctx, W / 2 + 26, 600, W / 2 + 20, 545, '#a8673a', 9);
    aimLine(ctx, { x: W / 2, y: 540 }, me.aim, 110);
    critter(ctx, me.x, me.y, 17, COLORS[side], { ears: 'bird', mood: 'angry' });
  },
  over(ctx, s) { s.pigs.forEach((p) => { const m = mid(NEST, p.i); box(ctx, m.x - 28, m.y - 27, 56, 54, 12, '#e8b67c'); pic(ctx, p.up ? '💨' : '🐷', m.x, m.y, 36); }); }
});
