// Run, dodge and balance. Both meet the same things in their own lane, and the last one standing wins the round.
import { box, circle, clamp, COLORS, H, INK, line, SOFT, stick, toward, W } from '../core.js';
import { between, critter, finish, int, lanes, pic, point, range, rnd, say, shuffle } from '../kit.js';

// A side view world that moves left. s.things is shared, so it is fair.
function scroller({ how, floor, make, tap, hold, add, move, hits, draw, speed = (t) => 170 + t * 7, under }) {
  return lanes({
    info: { how }, floor,
    setup(s) { s.things = []; s.gap = 1.2; },
    make: () => ({ x: 80, r: 17, out: false, ...make() }),
    all(s, dt) {
      const v = speed(s.t);
      s.gap -= dt;
      if (s.gap <= 0) s.gap = add(s, v);
      s.things.forEach((o) => { o.x -= (v + (o.v || 0)) * dt; });
      s.things = s.things.filter((o) => o.x > -70);
    },
    down(me, q, s) { if (!me.out) { me.hold = true; tap?.(me, q, s); } },
    up(me) { me.hold = false; if (hold) hold(me); },
    step(me, dt, s) {
      if (me.out) return;
      move(me, dt, s);
      if (!s.things.some((o) => hits(me, o))) return;
      me.out = true;
      s.fell = s.t;
    },
    under,
    draw(ctx, me, s, side) {
      s.things.forEach((o) => draw(ctx, o, s));
      if (me.out) pic(ctx, '💫', me.x, me.y - 30, 30);
      critter(ctx, me.x, me.y, me.r, me.out ? '#cfc8e0' : COLORS[side], { mood: me.out ? 'wow' : 'happy', ears: me.ears || 'bear' });
    }
  });
}
// When one is out, the other only has to last a blink longer.
const lastStands = (game) => {
  const step = game.step;
  game.step = (s, dt) => {
    step(s, dt);
    const out = s.p.map((m) => m.out);
    if (!s.again && !s.end && (out[0] || out[1]) && s.t - s.fell > 0.15) point(s, out[0] && out[1] ? 'draw' : out[0] ? 1 : 0, 3);
  };
  return game;
};
const GROUND = 606;
const ground = (ctx, color) => [0, 1].forEach((side) => { ctx.fillStyle = color; ctx.fillRect(0, side ? 0 : GROUND, W, H - GROUND); line(ctx, 0, side ? H - GROUND : GROUND, W, side ? H - GROUND : GROUND, INK, 4); });

export const chickenjump = lastStands(scroller({
  how: 'Tap to jump over the logs. Hold for a higher jump. Last chicken standing wins the round. First to 3.',
  floor: 'sky', under: (ctx) => ground(ctx, '#7dd373'),
  make: () => ({ y: GROUND - 17, vy: 0, ears: 'bird' }),
  tap(me) { if (me.y >= GROUND - 18) me.vy = -470; },
  hold(me) { if (me.vy < -200) me.vy = -200; },
  add(s, v) { s.things.push({ x: W + 30, h: 22 + int(s, 3) * 13, v: 0 }); return between(s, 0.9, 1.9) * 200 / v + 0.25; },
  move(me, dt) { me.vy += 1150 * dt; me.y = Math.min(GROUND - 17, me.y + me.vy * dt); if (me.y >= GROUND - 17) me.vy = 0; },
  hits: (me, o) => Math.abs(o.x - me.x) < 24 && me.y + 15 > GROUND - o.h,
  draw: (ctx, o) => { box(ctx, o.x - 11, GROUND - o.h, 22, o.h, 7, '#c98a55'); }
}));
export const flappy = lastStands(scroller({
  how: 'Tap to flap. Fly through the gaps. Last one in the air wins the round. First to 3.',
  floor: 'sky', make: () => ({ y: 470, vy: 0, r: 14, ears: 'bird' }),
  tap(me) { me.vy = -250; },
  add(s) { s.things.push({ x: W + 40, y: between(s, 405, 560), g: Math.max(50, 62 - s.t * 0.4) }); return Math.max(1, 1.5 - s.t * 0.01); },
  move(me, dt) { me.vy += 760 * dt; me.y += me.vy * dt; if (me.y < 340) { me.y = 340; me.vy = 0; } },
  hits: (me, o) => me.y > 632 || (Math.abs(o.x - me.x) < 31 && Math.abs(me.y - o.y) > o.g - 12),
  draw(ctx, o) { box(ctx, o.x - 21, 322, 42, o.y - o.g - 322, 6, '#4fd68f'); box(ctx, o.x - 21, o.y + o.g, 42, 640 - o.y - o.g, 6, '#4fd68f'); }
}));
export const gravityrun = lastStands(scroller({
  how: 'Tap to turn gravity around and run on the ceiling. Keep off the spikes. First to 3.',
  floor: 'night', make: () => ({ y: 608, up: false }),
  tap(me) { me.up = !me.up; },
  add(s, v) { s.things.push({ x: W + 30, up: rnd(s) < 0.5, w: 20 + int(s, 3) * 14 }); return between(s, 0.5, 1.1) * 220 / v + 0.25; },
  move(me, dt) { me.y = toward(me.y, me.up ? 352 : 608, 900 * dt); },
  hits: (me, o) => Math.abs(o.x - me.x) < o.w + 8 && (o.up ? me.y < 382 : me.y > 578),
  draw(ctx, o) { for (let x = o.x - o.w; x < o.x + o.w; x += 14) { const y = o.up ? 332 : 628; const t = o.up ? 362 : 598; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y); ctx.lineTo(x + 7, t); ctx.closePath(); ctx.fillStyle = '#ff5a7a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); } }
}));

// ---- lanes seen from above: tap left or right to change lane ----
const laneX = (l, n) => W / 2 + (l - (n - 1) / 2) * (300 / n);
function dodge({ how, floor, n, things, goal, man, size = 44, speed }) {
  return lanes({
    info: { how }, floor, 
    setup(s) { s.things = []; s.gap = 0.8; s.id = 0; },
    make: () => ({ l: 1, x: laneX(1, n), hurt: 0, ate: [], life: 3, d: 0 }),
    all(s, dt) {
      const v = speed(s.t);
      s.gap -= dt;
      if (s.gap <= 0) {
        s.gap = 120 / v * between(s, 0.9, 1.3);
        const spots = shuffle(s, range(n));
        const many = 1 + int(s, n - 1);
        spots.slice(0, many).forEach((l) => { const good = rnd(s) < things.chance; s.id += 1; s.things.push({ id: s.id, l, y: 320, good, e: good ? things.good : things.bad[int(s, things.bad.length)] }); });
      }
      s.things.forEach((o) => { o.y += v * dt; });
      s.things = s.things.filter((o) => o.y < 680);
      if (s.t > 90 && !s.end) finish(s, s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
    },
    down(me, q) { me.l = clamp(me.l + (q.x < me.x ? -1 : 1), 0, n - 1); },
    step(me, dt, s, side) {
      me.x = toward(me.x, laneX(me.l, n), 700 * dt);
      me.hurt = Math.max(0, me.hurt - dt);
      s.things.forEach((o) => {
        if (me.ate.includes(o.id) || Math.abs(o.y - 585) > 26 || Math.abs(laneX(o.l, n) - me.x) > 30) return;
        me.ate = [...me.ate, o.id].slice(-8);
        if (o.good) { s.score[side] += 1; if (goal && s.score[side] >= goal) finish(s, side); return; }
        if (me.hurt) return;
        me.hurt = 1;
        if (goal) { s.score[side] = Math.max(0, s.score[side] - 2); return; }
        me.life -= 1;
        if (!me.life) finish(s, 1 - side);
      });
      if (!goal) s.score[side] = me.life;
    },
    draw(ctx, me, s, side) {
      for (let l = 1; l < n; l += 1) line(ctx, laneX(l - 0.5, n), 330, laneX(l - 0.5, n), 640, 'rgba(255,255,255,.6)', 4, [16, 18]);
      s.things.forEach((o) => { if (o.y > 325 && !me.ate.includes(o.id)) pic(ctx, o.e, laneX(o.l, n), o.y, size); });
      if (me.hurt && Math.floor(me.hurt * 10) % 2) return;
      man(ctx, me.x, 585, side);
    }
  });
}
const car = (ctx, x, y, side) => { [[-20, -16], [14, -16], [-20, 10], [14, 10]].forEach(([a, b]) => box(ctx, x + a, y + b, 7, 13, 3, INK)); box(ctx, x - 16, y - 26, 32, 54, 11, COLORS[side]); box(ctx, x - 11, y - 13, 22, 13, 4, '#dff5ff'); };
export const roaddodge = dodge({ how: 'Tap left or right of your car to change lane. Three crashes and you are out.', floor: 'road', n: 4, things: { chance: 0, bad: ['🚧', '🛢️', '🪨', '🐄'] }, speed: (t) => 210 + t * 5, man: car });
export const taxirace = dodge({ how: 'Tap left or right to change lane. Pick up 15 people first. A crash costs 2.', floor: 'road', n: 3, things: { chance: 0.5, good: '🙋', bad: ['🚧', '🪨', '🚌'] }, goal: 15, speed: (t) => 200 + t * 3, man(ctx, x, y, side) { car(ctx, x, y, side); box(ctx, x - 12, y + 3, 24, 11, 3, '#ffd23f'); } });
export const ballrun = dodge({ how: 'Roll your ball left and right. Collect 20 gems first. Rocks cost 2.', floor: 'ice', n: 3, things: { chance: 0.6, good: '💎', bad: ['🪨', '🧊'] }, goal: 20, speed: (t) => 230 + t * 4, man(ctx, x, y, side) { circle(ctx, x, y, 22, COLORS[side]); circle(ctx, x - 7, y - 8, 6, 'rgba(255,255,255,.8)'); } });

// ---- Stampede: bulls run everywhere, move freely ----
export const stampede = lanes({
  info: { how: 'Bulls! Slide your finger to run away from them. Three hits and you are out.' },
  floor: 'sand', noLine: false,
  setup(s) { s.bulls = []; s.gap = 0.8; },
  make: () => ({ x: W / 2, y: 520, tx: W / 2, ty: 520, life: 3, hurt: 0 }),
  all(s, dt) {
    s.gap -= dt;
    if (s.gap <= 0) { s.gap = Math.max(0.3, 1 - s.t * 0.014); const from = int(s, 3); const v = 130 + s.t * 3 + rnd(s) * 60; s.bulls.push(from ? { x: from === 1 ? -30 : W + 30, y: between(s, 370, 610), vx: from === 1 ? v : -v, vy: 0 } : { x: between(s, 30, 330), y: 325, vx: between(s, -40, 40), vy: v }); }
    s.bulls.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; });
    s.bulls = s.bulls.filter((b) => b.x > -40 && b.x < W + 40 && b.y < 670);
  },
  down(me, q) { me.grab = { dx: me.tx - q.x, dy: me.ty - q.y }; },
  move(me, q) { if (me.grab) { me.tx = clamp(q.x + me.grab.dx, 20, W - 20); me.ty = clamp(q.y + me.grab.dy, 350, 618); } },
  up(me) { me.grab = null; },
  step(me, dt, s, side) {
    const d = Math.hypot(me.tx - me.x, me.ty - me.y);
    const k = Math.min(1, 300 * dt / (d || 1));
    me.x += (me.tx - me.x) * k;
    me.y += (me.ty - me.y) * k;
    me.hurt = Math.max(0, me.hurt - dt);
    if (!me.hurt && s.bulls.some((b) => Math.hypot(b.x - me.x, b.y - me.y) < 33)) { me.life -= 1; me.hurt = 1.3; if (!me.life) finish(s, 1 - side); }
    s.score[side] = me.life;
  },
  draw(ctx, me, s, side) {
    s.bulls.forEach((b) => { if (b.y > 330) pic(ctx, '🐂', b.x, b.y, 48); });
    if (!me.hurt || Math.floor(me.hurt * 10) % 2 === 0) critter(ctx, me.x, me.y, 17, COLORS[side], { mood: 'wow' });
  }
});

// ---- Spike Attacks ----
export const spikes = lanes({
  info: { how: 'Red boxes will shoot up spikes. Tap a safe box to jump there. Last one standing wins the round. First to 3.' },
  floor: 'night',
  setup(s) { s.warn = []; s.up = 0; s.next = 1; },
  make: () => ({ i: 5, x: laneX(1, 4), y: 490, out: false }),
  down(me, q) { const c = clamp(Math.floor((q.x - 30) / 75), 0, 3); const r = clamp(Math.floor((q.y - 365) / 84), 0, 2); me.i = r * 4 + c; },
  all(s, dt) {
    s.next -= dt;
    if (s.up > 0) { s.up -= dt; if (s.up <= 0) s.warn = []; }
    if (s.next > 0) return;
    if (s.warn.length && s.up <= 0) { s.up = 0.5; s.next = 0.75; const hit = s.p.map((m) => s.warn.includes(m.i)); s.p.forEach((m, k) => { m.out = hit[k]; }); if (hit[0] || hit[1]) point(s, hit[0] && hit[1] ? 'draw' : hit[0] ? 1 : 0, 3); } else { s.warn = shuffle(s, range(12)).slice(0, Math.min(11, 4 + Math.floor(s.t / 2.2))); s.next = Math.max(0.42, 1.15 - s.t * 0.03); }
  },
  step(me, dt) { me.x = toward(me.x, laneX(me.i % 4, 4), 1100 * dt); me.y = toward(me.y, 407 + Math.floor(me.i / 4) * 84, 1100 * dt); },
  draw(ctx, me, s, side) {
    range(12).forEach((i) => { const x = laneX(i % 4, 4); const y = 407 + Math.floor(i / 4) * 84; const w = s.warn.includes(i); box(ctx, x - 34, y - 38, 68, 76, 12, w ? '#ff5a3c' : '#8d7bd0'); if (w && s.up > 0) [-16, 0, 16].forEach((k) => pic(ctx, '🔺', x + k, y, 26)); });
    critter(ctx, me.x, me.y, 22, me.out ? '#cfc8e0' : COLORS[side], { mood: s.warn.includes(me.i) ? 'wow' : 'happy' });
  }
});

// ---- Wheelie ----
export const wheelie = lanes({
  info: { how: 'Hold to lift the front wheel, let go to bring it down. You only move while it is up. Do not fall back! First to 200 metres.' },
  floor: 'sky', noScore: true,
  make: () => ({ a: 0, va: 0, d: 0, hold: false, fall: 0 }),
  down(me) { me.hold = true; },
  up(me) { me.hold = false; },
  step(me, dt, s, side) {
    if (me.fall) { me.fall = Math.max(0, me.fall - dt); if (!me.fall) { me.a = 0; me.va = 0; } return; }
    me.va += (me.hold ? 2.6 : -2.9) * dt + me.a * 0.9 * dt;
    me.a = Math.max(0, me.a + me.va * dt);
    if (!me.a) me.va = Math.max(0, me.va);
    if (me.a > 1.45) { me.fall = 1.3; me.d = Math.max(0, me.d - 10); }
    if (me.a > 0.12) me.d += (4 + me.a * 9) * dt;
    s.score[side] = Math.floor(me.d);
    if (me.d >= 200) finish(s, side); else if (s.t > 90 && !s.end) finish(s, s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
  },
  under: (ctx) => ground(ctx, '#8d86a6'),
  draw(ctx, me, s, side) {
    for (let x = -(me.d * 30 % 60); x < W; x += 60) line(ctx, x, 622, x + 26, 622, '#fff', 4);
    ctx.save();
    ctx.translate(140, 588);
    ctx.rotate(me.fall ? -1.7 : -me.a);
    [0, 84].forEach((x) => { circle(ctx, x, 0, 18, '#fff', INK, 6); });
    stick(ctx, 0, 0, 34, -26, COLORS[side], 8); stick(ctx, 34, -26, 74, -28, COLORS[side], 8); stick(ctx, 84, 0, 70, -42, '#cfd3de', 6);
    critter(ctx, 30, -58, 20, COLORS[side], { mood: me.fall || me.a > 1.1 ? 'wow' : 'happy' });
    stick(ctx, 38, -42, 66, -42, COLORS[side], 6);
    ctx.restore();
    say(ctx, `${Math.floor(me.d)} m`, 290, 370, 26, '#fff');
  }
});

// ---- Stacks ----
function stacker(how, art, cuts) {
  return lanes({
    info: { how }, floor: 'sky',
    setup(s) { s.fell = 0; },
    make: () => ({ pile: [{ x: W / 2, w: cuts ? 120 : 84 }], y: null, x: W / 2, out: false }),
    down(me) { if (me.y === null && !me.out) me.y = 372; },
    step(me, dt, s, side) {
      if (me.out) return;
      const top = me.pile.at(-1);
      if (me.y === null) { me.x = W / 2 + Math.sin(s.t * (1.7 + me.pile.length * 0.09) + side) * 118; return; }
      me.y += 620 * dt;
      if (me.y < 586 - Math.min(4, me.pile.length) * 40) return;
      me.y = null;
      const off = me.x - top.x;
      if (Math.abs(off) > (cuts ? top.w - 8 : top.w * 0.55)) { me.out = true; s.fell = s.t; return; }
      me.pile.push(cuts ? { x: top.x + off / 2, w: top.w - Math.abs(off) } : { x: me.x, w: top.w });
      if (me.pile.length > 9) me.pile.shift();
      s.score[side] += 1;
      if (s.score[side] >= 20) finish(s, side);
    },
    all(s) {
      const out = s.p.map((m) => m.out);
      const high = s.score[0] - s.score[1];
      if (out[0] && out[1]) finish(s, high ? (high > 0 ? 0 : 1) : 'draw');
      else if ((out[0] && high < 0) || (out[1] && high > 0)) finish(s, out[0] ? 1 : 0);
      else if (s.t > 120) finish(s, high ? (high > 0 ? 0 : 1) : 'draw');
    },
    draw(ctx, me, s, side) {
      const shown = me.pile.slice(-5);
      shown.forEach((p, i) => art(ctx, p.x, 606 - i * 40, p.w, s.score[side] - shown.length + 1 + i, side));
      if (me.out) { pic(ctx, '💥', me.x, 560, 60); return; }
      line(ctx, W / 2, 330, me.x, 350, INK, 3);
      art(ctx, me.x, me.y ?? 372, me.pile.at(-1).w, s.score[side] + 1, side);
    }
  });
}
const ZOO = ['🐘', '🦛', '🐷', '🐼', '🐮', '🐻', '🐯', '🐶', '🐑', '🐰'];
export const animalstack = stacker('Tap to drop the animal on the pile. Miss it and you are out. Highest pile wins.', (ctx, x, y, w, n) => { box(ctx, x - w / 2, y - 18, w, 37, 15, ['#ffd0de', '#cbdcff', '#fff6cf', '#d5f5df'][(n + 40) % 4]); pic(ctx, ZOO[(n + 40) % 10], x, y, 34); }, false);
export const sillystack = stacker('Tap to drop the silly block. What hangs over is cut off. Highest pile wins.', (ctx, x, y, w, n, side) => { box(ctx, x - w / 2, y - 18, w, 37, 7, ['#ffd23f', '#4fd68f', '#ff8a5c', '#b79bff', '#5fd0ff'][(n + 40) % 5]); if (w > 30) critter(ctx, x, y + 2, 12, SOFT[side], { ears: 'none', mood: ['happy', 'wow', 'angry'][(n + 40) % 3] }); }, true);
