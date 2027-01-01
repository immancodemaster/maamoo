// Quick hands: tapping, catching and grabbing.
import { box, circle, clamp, COLORS, H, INK, line, SOFT, stick, toward, W } from '../core.js';
import { between, cellAt, critter, finish, grid, inBox, int, lanes, mid, pic, point, range, rnd, say, seat } from '../kit.js';

// ---- Hand Slap ----
export const handslap = lanes({
  info: { how: 'One slaps, one pulls away. Slapper: tap to slap. The other: tap to pull your hand away in time. Pull too early 3 times and you lose a point. First to 5.' },
  noLine: true, floor: 'sand',
  setup(s) { s.hitter ??= s.first; s.slap = 0; s.safe = 0; s.early = 0; s.rest = 0.6; },
  make: () => ({}),
  down(me, q, s, side) {
    if (s.rest > 0) return;
    if (side === s.hitter) { if (!s.slap) s.slap = 0.001; return; }
    if (s.safe) return;
    s.safe = 0.5;
    if (!s.slap) { s.early += 1; if (s.early === 3) point(s, s.hitter, 5); }
  },
  all(s, dt) {
    s.rest = Math.max(0, s.rest - dt);
    s.safe = Math.max(0, s.safe - dt);
    if (!s.slap) { if (s.t > 12) { s.hitter = 1 - s.hitter; point(s, 'draw', 5); } return; }
    s.slap += dt;
    if (s.slap < 0.34) return;
    if (s.safe) { s.hitter = 1 - s.hitter; point(s, 'draw', 5); } else point(s, s.hitter, 5);
  },
  draw(ctx, me, s, side) {
    const hits = side === s.hitter;
    const reach = hits ? Math.min(1, s.slap / 0.34) * 120 : s.safe ? -90 : 30;
    const y = 470 - reach;
    stick(ctx, W / 2, 640, W / 2, y + 30, COLORS[side], 34);
    pic(ctx, hits ? '🖐️' : '✋', W / 2, y, 92);
    say(ctx, hits ? 'Tap to slap!' : `Tap to pull away${s.early ? ` · too early: ${s.early}` : ''}`, W / 2, 610, 17, '#fff');
  }
});

// ---- Hot Potato ----
export const hotpotato = lanes({
  info: { how: 'The potato will blow up! Tap it 4 times to throw it over. Do not hold it at the end. First to 3.' },
  floor: 'grass',
  setup(s) { s.at = s.first; s.taps = 0; s.fly = 0; s.fuse = between(s, 5, 11); },
  make: () => ({}),
  down(me, q, s, side) {
    if (side !== s.at || s.fly || Math.hypot(q.x - W / 2, q.y - 480) > 80) return;
    s.taps += 1;
    if (s.taps === 4) { s.taps = 0; s.at = 1 - s.at; s.fly = 0.4; }
  },
  all(s, dt) { s.fly = Math.max(0, s.fly - dt); s.fuse -= dt; if (s.fuse <= 0) point(s, 1 - s.at, 3); },
  draw(ctx, me, s, side) { critter(ctx, W / 2, 585, 30, COLORS[side], { mood: s.at === side ? 'wow' : 'happy' }); if (s.at === side) say(ctx, `Tap ${4 - s.taps} times!`, W / 2, 400, 22, '#fff'); },
  over(ctx, s) {
    const k = s.fly / 0.4;
    const y = (s.at ? 160 : 480) + (s.at ? 320 : -320) * k;
    const big = 1 + Math.sin(s.t * (s.fuse < 2.5 ? 26 : 12)) * 0.07 + Math.sin(k * Math.PI) * 0.5;
    if (s.again || s.end) pic(ctx, '💥', W / 2, y, 130); else { pic(ctx, '🥔', W / 2, y, 84 * big); pic(ctx, '🔥', W / 2 + 26, y - 34, 34 * big); }
  }
});

// ---- Light Fingers ----
export const lightfingers = lanes({
  info: { how: 'Hold your side to steal coins while the guard sleeps. Let go before he wakes, or you lose 15! First to 60.' },
  noLine: true, floor: 'night',
  setup(s) { s.wake = between(s, 2, 5); s.look = 0; },
  make: () => ({ hold: false, got: 0, caught: 0 }),
  down(me) { me.hold = true; },
  up(me) { me.hold = false; },
  all(s, dt) {
    s.wake -= dt;
    if (s.look > 0) { s.look = Math.max(0, s.look - dt); if (!s.look) s.wake = between(s, 1.2, 4.5); } else if (s.wake <= 0) s.look = between(s, 0.8, 1.8);
  },
  step(me, dt, s, side) {
    me.caught = Math.max(0, me.caught - dt);
    if (!me.hold || me.caught) return;
    if (s.look > 0) { me.got = Math.max(0, me.got - 15); me.caught = 1.2; } else me.got += 7 * dt;
    s.score[side] = Math.floor(me.got);
    if (me.got >= 60) finish(s, side);
  },
  draw(ctx, me, s, side) {
    stick(ctx, W / 2, 640, W / 2, me.hold && !me.caught ? 430 : 560, COLORS[side], 30);
    pic(ctx, me.caught ? '😱' : '🫳', W / 2, me.hold && !me.caught ? 410 : 540, 64);
    box(ctx, 30, 606, 300, 18, 9, '#fff');
    if (me.got > 2) box(ctx, 30, 606, 300 * Math.min(1, me.got / 60), 18, 9, '#ffd23f');
  },
  over(ctx, s) {
    const soon = !s.look && s.wake < 0.45;
    pic(ctx, '💰', W / 2 - 82, H / 2, 54);
    pic(ctx, '💰', W / 2 + 82, H / 2, 54);
    seat(ctx, 0, () => pic(ctx, s.look ? '😡' : soon ? '😪' : '😴', W / 2, H / 2, 86));
    if (s.look) pic(ctx, '🔦', W / 2, H / 2 + 52, 30);
  }
});

// ---- Money Grabber ----
export const money = lanes({
  info: { how: 'Money comes along the middle. Tap your side to grab it first. Do not grab the bomb! First to 12.' },
  floor: 'grass', noLine: true,
  setup(s) { s.item = null; s.gap = 1; },
  make: () => ({ hand: 0 }),
  all(s, dt) {
    if (s.item) { s.item.x += s.item.v * dt; if (s.item.x > W + 40) { s.item = null; s.gap = between(s, 0.3, 1.2); } return; }
    s.gap -= dt;
    if (s.gap <= 0) { const k = rnd(s); s.item = { x: -40, v: between(s, 240, 460), k: k < 0.3 ? 'bomb' : k < 0.45 ? 'bag' : 'note' }; }
  },
  step(me, dt) { me.hand = Math.max(0, me.hand - dt); },
  down(me, q, s, side) {
    if (me.hand) return;
    me.hand = 0.45;
    if (!s.item || Math.abs(s.item.x - W / 2) > 62) return;
    s.score[side] = Math.max(0, s.score[side] + { bomb: -3, bag: 3, note: 1 }[s.item.k]);
    s.boom = s.item.k === 'bomb' ? side : null;
    s.item = null;
    s.gap = between(s, 0.4, 1.3);
    if (s.score[side] >= 12) finish(s, side);
  },
  draw(ctx, me, s, side) { const y = me.hand ? 375 : 520; stick(ctx, W / 2, 640, W / 2, y + 24, COLORS[side], 32); pic(ctx, me.hand && s.boom === side ? '💥' : me.hand ? '✊' : '🖐️', W / 2, y, 70); },
  over(ctx, s) {
    box(ctx, -10, H / 2 - 44, W + 20, 88, 4, '#8d86a6');
    for (let x = (s.t * 200) % 40 - 40; x < W; x += 40) line(ctx, x, H / 2 - 36, x, H / 2 + 36, 'rgba(37,27,59,.25)', 4);
    box(ctx, W / 2 - 46, H / 2 - 50, 92, 100, 18, 'rgba(255,210,63,.5)');
    if (s.item) pic(ctx, { bomb: '💣', bag: '💰', note: '💵' }[s.item.k], s.item.x, H / 2, 56);
  }
});

// ---- Rock Paper Scissors on one phone ----
const HANDS = ['✊', '✋', '✌️'];
export const rps = lanes({
  info: { how: 'Pick your hand. It stays hidden until both are ready. First to 3.' },
  make: () => ({ pick: -1 }),
  down(me, q, s) {
    if (me.pick >= 0) return;
    const k = range(3).find((i) => inBox(q, 70 + i * 110, 560, 100, 100));
    if (k === undefined) return;
    me.pick = k;
    const [a, b] = s.p.map((p) => p.pick);
    if (a >= 0 && b >= 0) point(s, a === b ? 'draw' : (a - b + 3) % 3 === 1 ? 0 : 1, 3);
  },
  draw(ctx, me, s) {
    const both = s.p.every((p) => p.pick >= 0);
    if (me.pick >= 0) pic(ctx, both ? HANDS[me.pick] : '❔', W / 2, 420, 84);
    range(3).forEach((k) => { circle(ctx, 70 + k * 110, 560, 44, me.pick < 0 ? '#fff6cf' : '#cfc8e0'); pic(ctx, HANDS[k], 70 + k * 110, 560, 48); });
  }
});

// ---- Memory Pair Duel: one hidden card, both guess ----
const PAIRS = ['💗', '💍', '☕', '⭐'];
const cardAt = (k) => ({ x: 48 + k * 88, y: 560 });
export const memory = lanes({
  info: { how: 'One of the four cards is hidden in the middle. Both pick in secret. A right guess is a point. First to 3.' },
  setup(s) { s.hidden = int(s, 4); },
  make: () => ({ pick: -1 }),
  down(me, q, s) {
    if (me.pick >= 0) return;
    const k = range(4).find((i) => inBox(q, cardAt(i).x, cardAt(i).y, 82, 110));
    if (k === undefined) return;
    me.pick = k;
    const right = s.p.map((p) => p.pick === s.hidden);
    if (s.p.every((p) => p.pick >= 0)) point(s, right[0] === right[1] ? 'draw' : right[0] ? 0 : 1, 3);
  },
  draw(ctx, me, s) {
    const both = s.p.every((p) => p.pick >= 0);
    box(ctx, W / 2 - 34, 366, 68, 90, 14, both ? '#fff' : '#b79bff');
    if (both) pic(ctx, PAIRS[s.hidden], W / 2, 411, 44); else say(ctx, me.pick < 0 ? '?' : '…', W / 2, 411, 44, '#fff');
    range(4).forEach((k) => {
      const c = cardAt(k);
      const mine = both && me.pick === k;
      box(ctx, c.x - 37, c.y - 48 - (mine ? 14 : 0), 74, 96, 14, mine ? '#ffd23f' : me.pick < 0 ? '#fff' : '#cfc8e0');
      pic(ctx, PAIRS[k], c.x, c.y - (mine ? 14 : 0), 42);
    });
  }
});

// ---- Pull the Rope ----
export const pullrope = lanes({
  info: { how: 'Tap your side as fast as you can to pull the rope over your line.' },
  noLine: true, noScore: true, floor: 'grass',
  setup(s) { s.at = 0; s.v = 0; },
  make: () => ({ pull: 0, n: 0 }),
  down(me, q, s, side) { me.pull = 0.12; me.n += 1; s.v += (side ? -1 : 1) * 42; },
  all(s, dt) {
    s.v *= 1 - 4 * dt;
    s.at += s.v * dt;
    if (Math.abs(s.at) > 130) { const w = s.at > 0 ? 0 : 1; s.score[w] = 1; finish(s, w); } else if (s.t > 45) finish(s, Math.abs(s.at) < 4 ? 'draw' : s.at > 0 ? 0 : 1);
  },
  step(me, dt) { me.pull = Math.max(0, me.pull - dt); },
  draw(ctx, me, s, side) {
    line(ctx, 40, 450, W - 40, 450, '#fff', 6, [14, 12]);
    const shift = side ? -s.at : s.at;
    [0, 1].forEach((k) => critter(ctx, W / 2 + (k ? 26 : -26), 500 + shift * 0.5 + k * 52 + (me.pull ? 9 : 0), 27, COLORS[side], { mood: me.pull ? 'angry' : 'happy' }));
  },
  under(ctx) { box(ctx, 0, H / 2 - 46, W, 92, 2, '#8a5a3a'); },
  over(ctx, s) { stick(ctx, W / 2, 110 + s.at * 0.5, W / 2, 530 + s.at * 0.5, '#ffe0a0', 9); box(ctx, W / 2 - 17, H / 2 - 12 + s.at, 34, 24, 6, '#ff5a3c'); }
});

// ---- Hammer Hit ----
export const hammer = lanes({
  info: { how: 'Tap when the arrow is in the green part. The best hit wins the round. First to 3.' },
  noLine: true, floor: 'sand',
  setup(s) { s.speed = between(s, 2.4, 4.4); },
  make: () => ({ hit: null, t: 0 }),
  down(me, q, s) { if (me.hit === null) { me.hit = Math.round(100 - Math.abs(Math.sin(s.t * s.speed)) * 100); me.t = 0; } },
  step(me, dt) { if (me.hit !== null) me.t += dt; },
  all(s) {
    if (s.t > 8) s.p.forEach((m) => { if (m.hit === null) { m.hit = 0; m.t = 0; } });
    if (s.p.every((m) => m.hit !== null && m.t > 0.9)) { const [a, b] = s.p.map((m) => m.hit); point(s, a === b ? 'draw' : a > b ? 0 : 1, 3); }
  },
  draw(ctx, me, s, side) {
    range(10).forEach((i) => { ctx.fillStyle = ['#ff5a3c', '#ff8a5c', '#ffd23f', '#b9e36b', '#4fd68f', '#4fd68f', '#b9e36b', '#ffd23f', '#ff8a5c', '#ff5a3c'][i]; ctx.fillRect(30 + i * 30, 590, 30, 26); });
    const at = me.hit === null ? Math.sin(s.t * s.speed) : (1 - me.hit / 100);
    line(ctx, 180 + at * 148, 580, 180 + at * 148, 626, INK, 8);
    box(ctx, 250, 350, 34, 210, 12, '#fff');
    const up = me.hit === null ? 0 : Math.min(1, me.t * 2) * me.hit / 100;
    box(ctx, 250, 560 - Math.max(12, 210 * up), 34, Math.max(12, 210 * up), 12, COLORS[side]);
    pic(ctx, '🔔', 267, 345, 38);
    pic(ctx, '🔨', 120, me.hit === null ? 440 : 510, 100, me.hit === null ? 0.3 : -0.9);
    if (me.hit !== null && me.t > 0.4) say(ctx, String(me.hit), 120, 346, 44, '#fff');
  }
});

// ---- Lumber Jack ----
const branch = (me) => { me.r = (me.r * 1103 + 377) % 9973; return me.r % 5 < 2 ? 0 : me.r % 2 ? 1 : -1; };
export const lumber = lanes({
  info: { how: 'Tap left or right of the tree to chop from there. Stay away from the branches! First to 40 logs.' },
  same: true, floor: 'grass',
  make(s) { const me = { r: 1 + int(s, 9000), at: -1, tree: [0, 0], stop: 0, chop: 0 }; while (me.tree.length < 7) me.tree.push(me.tree.at(-1) ? 0 : branch(me)); return me; },
  down(me, q, s, side) {
    if (me.stop) return;
    me.at = q.x < W / 2 ? -1 : 1;
    me.chop = 0.1;
    if (me.tree[0] === me.at) { me.stop = 1.2; me.tree[0] = 0; return; }
    me.tree.shift();
    me.tree.push(me.tree.at(-1) ? 0 : branch(me));
    s.score[side] += 1;
    if (s.score[side] >= 40) { finish(s, side); return; }
    if (me.tree[0] === me.at) { me.stop = 1.2; me.tree[0] = 0; }
  },
  step(me, dt) { me.stop = Math.max(0, me.stop - dt); me.chop = Math.max(0, me.chop - dt); },
  draw(ctx, me, s, side) {
    me.tree.forEach((b, i) => { const y = 566 - i * 38; if (y < 335) return; if (b) { stick(ctx, W / 2, y + 17, W / 2 + b * 84, y + 7, '#a8673a', 11); pic(ctx, '🌿', W / 2 + b * 84, y + 4, 28); } box(ctx, W / 2 - 25, y, 50, 36, 4, i % 2 ? '#c98a55' : '#d9955b'); });
    box(ctx, W / 2 - 32, 604, 64, 30, 6, '#a8673a');
    critter(ctx, W / 2 + me.at * 74, 590, 25, me.stop ? '#cfc8e0' : COLORS[side], { mood: me.stop ? 'wow' : 'happy' });
    pic(ctx, me.stop ? '💫' : '🪓', W / 2 + me.at * (me.chop ? 40 : 84), me.stop ? 550 : 566, 34, me.at * (me.chop ? -1 : 0.3));
  }
});

// ---- Whack a Mole ----
const HOLES = grid(3, 3, 96, 488);
export const whack = lanes({
  info: { how: 'Tap the moles when they pop up. Do not hit the bunny, it costs 2 points.' },
  time: 40, floor: 'grass',
  make: () => ({ up: [], gap: 0.5, hit: null }),
  step(me, dt, s) {
    me.up = me.up.filter((m) => { m.t -= dt; return m.t > 0; });
    if (me.hit) { me.hit.t -= dt; if (me.hit.t <= 0) me.hit = null; }
    me.gap -= dt;
    if (me.gap > 0) return;
    me.gap = between(s, 0.35, 0.9) * (s.left < 15 ? 0.6 : 1);
    const i = int(s, 9);
    if (!me.up.some((m) => m.i === i)) me.up.push({ i, t: between(s, 0.8, 1.5), bad: rnd(s) < 0.2 });
  },
  down(me, q, s, side) {
    const i = cellAt(HOLES, q);
    const m = me.up.find((k) => k.i === i);
    if (!m) return;
    me.up = me.up.filter((k) => k !== m);
    me.hit = { i, t: 0.25 };
    s.score[side] = Math.max(0, s.score[side] + (m.bad ? -2 : 1));
  },
  draw(ctx, me) {
    range(9).forEach((i) => {
      const c = mid(HOLES, i);
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 22, 38, 15, 0, 0, Math.PI * 2); ctx.fillStyle = '#6b4226'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      const m = me.up.find((k) => k.i === i);
      if (m?.bad) pic(ctx, '🐰', c.x, c.y - 4, 52); else if (m) critter(ctx, c.x, c.y - 2, 25, '#b07a4f', { mood: 'wow' });
      if (me.hit?.i === i) pic(ctx, '💥', c.x, c.y, 58);
    });
  }
});

// ---- Piranha Rush ----
export const piranha = lanes({
  info: { how: 'Piranhas swim to your duck. Tap them away! Three bites and you are out.' },
  floor: 'water',
  make: () => ({ fish: [], gap: 1, life: 3, hurt: 0 }),
  step(me, dt, s, side) {
    me.hurt = Math.max(0, me.hurt - dt);
    me.gap -= dt;
    if (me.gap <= 0) { me.gap = Math.max(0.28, 1.15 - s.t * 0.018) * between(s, 0.7, 1.3); me.fish.push({ x: between(s, 25, W - 25), y: 335, v: 55 + s.t * 2.2 + rnd(s) * 40 }); }
    me.fish = me.fish.filter((f) => {
      const dx = W / 2 - f.x;
      const dy = 600 - f.y;
      const d = Math.hypot(dx, dy);
      f.x += dx / d * f.v * dt;
      f.y += dy / d * f.v * dt;
      if (d > 34) return true;
      me.life -= 1;
      me.hurt = 0.5;
      s.score[side] = me.life;
      if (!me.life) finish(s, 1 - side);
      return false;
    });
  },
  down(me, q) { const f = me.fish.map((k) => ({ k, d: Math.hypot(k.x - q.x, k.y - q.y) })).sort((a, b) => a.d - b.d)[0]; if (f && f.d < 42) me.fish = me.fish.filter((k) => k !== f.k); },
  noScore: true,
  draw(ctx, me) {
    pic(ctx, me.hurt ? '😵' : '🦆', W / 2, 600, 58);
    range(3).forEach((i) => pic(ctx, i < me.life ? '❤️' : '🖤', 30 + i * 28, 618, 24));
    me.fish.forEach((f) => { pic(ctx, '🐟', f.x, f.y, 40, f.x < W / 2 ? 2.4 : 0.6); });
  }
});

// ---- Fruit Duel ----
const FRUIT = ['🍉', '🍊', '🍍', '🍎', '🥝', '🍌'];
export const fruitduel = lanes({
  info: { how: 'Swipe through the fruit to cut it. Keep away from the bombs, they cost 3.' },
  time: 45, floor: 'wood',
  make: () => ({ items: [], gap: 0.6, trail: [], bits: [] }),
  step(me, dt, s) {
    me.gap -= dt;
    if (me.gap <= 0) { me.gap = between(s, 0.35, 0.95); const x = between(s, 60, W - 60); me.items.push({ x, y: 660, vx: (W / 2 - x) * 0.5 + between(s, -40, 40), vy: -between(s, 500, 610), k: rnd(s) < 0.18 ? -1 : int(s, 6), a: 0 }); }
    [me.items, me.bits].forEach((list) => list.forEach((o) => { o.vy += 560 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += dt * 3; }));
    me.items = me.items.filter((o) => o.y < 690);
    me.bits = me.bits.filter((o) => o.y < 690).slice(-8);
    me.trail = me.trail.map((t) => ({ ...t, t: t.t - dt })).filter((t) => t.t > 0);
  },
  down(me, q) { me.from = { x: q.x, y: q.y }; },
  move(me, q, s, side) {
    if (!me.from) return;
    const a = me.from;
    const len = Math.hypot(q.x - a.x, q.y - a.y);
    if (len < 8) return;
    me.trail = [...me.trail, { x: q.x, y: q.y, t: 0.16 }].slice(-9);
    me.items = me.items.filter((o) => {
      const t = clamp(((o.x - a.x) * (q.x - a.x) + (o.y - a.y) * (q.y - a.y)) / (len * len), 0, 1);
      if (Math.hypot(a.x + (q.x - a.x) * t - o.x, a.y + (q.y - a.y) * t - o.y) > 30) return true;
      s.score[side] = Math.max(0, s.score[side] + (o.k < 0 ? -3 : 1));
      me.bits.push({ ...o, vx: -90, vy: -60 }, { ...o, vx: 90, vy: -60 });
      return false;
    });
    me.from = { x: q.x, y: q.y };
  },
  up(me) { me.from = null; },
  draw(ctx, me) {
    me.items.forEach((o) => { if (o.y > 335) pic(ctx, o.k < 0 ? '💣' : FRUIT[o.k], o.x, o.y, 54, o.a); });
    me.bits.forEach((o) => { if (o.y > 335) pic(ctx, o.k < 0 ? '💥' : FRUIT[o.k], o.x, o.y, 32, o.a); });
    me.trail.slice(1).forEach((t, i) => line(ctx, me.trail[i].x, me.trail[i].y, t.x, t.y, '#fff', 4 + i));
  }
});

// ---- Star Catcher ----
export const stars = lanes({
  info: { how: 'Slide your basket to catch the stars. The moon gives 5. Bombs cost 3.' },
  time: 45, floor: 'night', same: false,
  make: () => ({ x: W / 2, want: W / 2, items: [], gap: 0.5 }),
  down(me, q) { me.want = clamp(q.x, 36, W - 36); },
  move(me, q) { me.want = clamp(q.x, 36, W - 36); },
  step(me, dt, s, side) {
    me.x = toward(me.x, me.want, 900 * dt);
    me.gap -= dt;
    if (me.gap <= 0) { me.gap = between(s, 0.25, 0.7); const k = rnd(s); me.items.push({ x: between(s, 24, W - 24), y: 330, v: between(s, 130, 230) + s.t * 2, k: k < 0.2 ? '💣' : k < 0.26 ? '🌙' : '⭐' }); }
    me.items = me.items.filter((o) => {
      o.y += o.v * dt;
      if (o.y > 575 && o.y < 605 && Math.abs(o.x - me.x) < 42) { s.score[side] = Math.max(0, s.score[side] + { '💣': -3, '🌙': 5, '⭐': 1 }[o.k]); return false; }
      return o.y < 660;
    });
  },
  draw(ctx, me, s, side) { me.items.forEach((o) => pic(ctx, o.k, o.x, o.y, 34)); box(ctx, me.x - 38, 584, 76, 40, 16, COLORS[side]); box(ctx, me.x - 42, 578, 84, 13, 6, SOFT[side]); }
});

// ---- Happy Hippos ----
export const hippos = lanes({
  info: { how: 'Slide to move your hippo, tap to stretch its neck and eat the balls. Most balls wins.' },
  noLine: true, floor: 'sand',
  setup(s) { s.balls = range(21).map((i) => { const a = between(s, 0, Math.PI * 2); return { x: between(s, 60, 300), y: between(s, 240, 400), vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, c: i % 4 }; }); },
  make: () => ({ x: W / 2, want: W / 2, out: 0 }),
  down(me, q) { me.want = clamp(q.x, 40, W - 40); if (!me.out) me.out = 0.45; },
  move(me, q) { me.want = clamp(q.x, 40, W - 40); },
  all(s, dt) {
    s.balls.forEach((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 14 || b.x > W - 14) { b.x = clamp(b.x, 14, W - 14); b.vx *= -1; }
      if (b.y < 120 || b.y > H - 120) { b.y = clamp(b.y, 120, H - 120); b.vy *= -1; }
    });
    if (s.t > 60 && !s.end) finish(s, s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
  },
  step(me, dt, s, side) {
    me.x = toward(me.x, me.want, 700 * dt);
    me.out = Math.max(0, me.out - dt);
    const y = 560 - Math.sin(me.out / 0.45 * Math.PI) * 110;
    const at = side ? { x: W - me.x, y: H - y } : { x: me.x, y };
    if (me.out) s.balls = s.balls.filter((b) => { if (Math.hypot(b.x - at.x, b.y - at.y) > 34) return true; s.score[side] += 1; return false; });
    if (!s.balls.length) finish(s, s.score[0] > s.score[1] ? 0 : 1);
  },
  draw(ctx, me, s, side) {
    const y = 560 - Math.sin(me.out / 0.45 * Math.PI) * 110;
    stick(ctx, me.x, 640, me.x, y, COLORS[side], 42);
    critter(ctx, me.x, y, 33, COLORS[side], { mood: me.out ? 'wow' : 'happy' });
  },
  over(ctx, s) { s.balls.forEach((b) => circle(ctx, b.x, b.y, 11, ['#ffd23f', '#4fd68f', '#ff8a5c', '#fff'][b.c])); }
});

// ---- Sticky Tongues ----
export const tongues = lanes({
  info: { how: 'Tap a fly to shoot your tongue at it. Bees hurt! First to 12.' },
  noLine: true, floor: 'grass',
  setup(s) { s.flies = []; s.gap = 0; },
  make: () => ({ out: 0, to: null, ate: false }),
  all(s, dt) {
    s.gap -= dt;
    if (s.gap <= 0 && s.flies.length < 7) { s.gap = between(s, 0.4, 1); const left = rnd(s) < 0.5; s.flies.push({ x: left ? -20 : W + 20, y: between(s, 250, 390), v: (left ? 1 : -1) * between(s, 50, 130), w: rnd(s) * 6, bee: rnd(s) < 0.22 }); }
    s.flies.forEach((f) => { f.x += f.v * dt; f.w += dt * 5; f.y += Math.sin(f.w) * 40 * dt; });
    s.flies = s.flies.filter((f) => f.x > -30 && f.x < W + 30);
  },
  down(me, q) { if (!me.out && q.y < 560) { me.to = { x: q.x, y: Math.max(q.y, 190) }; me.out = 0.5; me.ate = false; } },
  step(me, dt, s, side) {
    if (!me.out) return;
    me.out = Math.max(0, me.out - dt);
    if (me.out > 0.25 && me.out < 0.36 && !me.ate) {
      const at = side ? { x: W - me.to.x, y: H - me.to.y } : me.to;
      const f = s.flies.find((k) => Math.hypot(k.x - at.x, k.y - at.y) < 34);
      if (!f) return;
      me.ate = true;
      s.flies = s.flies.filter((k) => k !== f);
      s.score[side] = Math.max(0, s.score[side] + (f.bee ? -2 : 1));
      if (s.score[side] >= 12) finish(s, side);
    }
  },
  under(ctx) { box(ctx, -10, 236, W + 20, 168, 4, '#62c9f5'); },
  draw(ctx, me, s, side) {
    if (me.out && me.to) { const k = Math.sin(me.out / 0.5 * Math.PI); const x = W / 2 + (me.to.x - W / 2) * k; const y = 585 + (me.to.y - 585) * k; stick(ctx, W / 2, 595, x, y, '#ff7a9a', 9); circle(ctx, x, y, 12, '#ff7a9a'); }
    critter(ctx, W / 2, 595, 38, side ? '#7fb0ff' : '#ff8fb3', { ears: 'frog', mood: me.out ? 'wow' : 'happy' });
  },
  over(ctx, s) { s.flies.forEach((f) => pic(ctx, f.bee ? '🐝' : '🪰', f.x, f.y, 34)); }
});

// ---- Unfair Fishing ----
export const fishing = lanes({
  info: { how: 'Hold to let the hook down, let go to pull it up. Bring fish home. The shark takes your fish! Most points wins.' },
  time: 60, floor: 'water', noLine: true,
  setup(s) { s.fish = range(7).map(() => swimmer(s)); s.shark = { x: -80, v: 120 }; },
  make: () => ({ y: 560, hold: false, got: null }),
  down(me) { me.hold = true; },
  up(me) { me.hold = false; },
  all(s, dt) {
    s.fish.forEach((f, i) => { f.x += f.v * dt; if (f.x < -40 || f.x > W + 40) s.fish[i] = swimmer(s); });
    s.shark.x += s.shark.v * dt;
    if (s.shark.x > W + 500 || s.shark.x < -500) s.shark.v *= -1;
  },
  step(me, dt, s, side) {
    me.y = clamp(me.y + (me.hold ? -230 : 210) * dt, 230, 560);
    const at = side ? H - me.y : me.y;
    if (me.got && Math.abs(s.shark.x - W / 2) < 46 && Math.abs(at - H / 2) < 30) { me.got = null; return; }
    if (me.got) { if (me.y >= 560) { s.score[side] += me.got.n; me.got = null; } return; }
    const i = s.fish.findIndex((f) => Math.hypot(f.x - W / 2, f.y - at) < 24);
    if (i >= 0) { me.got = s.fish[i]; s.fish[i] = swimmer(s); }
  },
  draw(ctx, me, s, side) {
    line(ctx, W / 2, 600, W / 2, me.y, INK, 2.5);
    box(ctx, W / 2 - 60, 598, 120, 32, 14, '#c98a55');
    critter(ctx, W / 2, 590, 24, COLORS[side], { mood: me.hold ? 'wow' : 'happy' });
    pic(ctx, me.got ? me.got.e : '🪝', W / 2, me.y, me.got ? 40 : 30);
  },
  over(ctx, s) { s.fish.forEach((f) => pic(ctx, f.e, f.x, f.y, 24 + f.n * 5)); pic(ctx, '🦈', s.shark.x, H / 2, 78); }
});
function swimmer(s) { const n = 1 + int(s, 3); const left = rnd(s) < 0.5; return { x: left ? -35 : W + 35, y: between(s, 215, 425), v: (left ? 1 : -1) * (40 + n * 26), n, e: ['🐟', '🐠', '🐡'][n - 1] }; }

// ---- Target Practice ----
export const targets = lanes({
  info: { how: 'Tap the targets before they get too small. The middle gives 3.' },
  time: 40, floor: 'sand',
  make: () => ({ list: [], gap: 0, marks: [] }),
  step(me, dt, s) {
    me.gap -= dt;
    if (me.gap <= 0) { me.gap = between(s, 0.4, 0.8); me.list.push({ x: between(s, 45, W - 45), y: between(s, 385, 590), t: 1.9 }); }
    me.list = me.list.filter((o) => { o.t -= dt; return o.t > 0; });
    me.marks = me.marks.filter((o) => { o.t -= dt; return o.t > 0; });
  },
  down(me, q, s, side) {
    const o = [...me.list].reverse().find((k) => Math.hypot(k.x - q.x, k.y - q.y) < 12 + k.t * 18);
    if (!o) { s.score[side] = Math.max(0, s.score[side] - 1); return; }
    const n = Math.hypot(o.x - q.x, o.y - q.y) < 10 ? 3 : 1;
    s.score[side] += n;
    me.list = me.list.filter((k) => k !== o);
    me.marks.push({ x: q.x, y: q.y, n, t: 0.5 });
  },
  draw(ctx, me) {
    me.list.forEach((o) => { const r = 10 + o.t * 18; circle(ctx, o.x, o.y, r, '#ff5a3c'); circle(ctx, o.x, o.y, r * 0.66, '#fff', INK, 2); circle(ctx, o.x, o.y, r * 0.33, '#ff5a3c', INK, 2); });
    me.marks.forEach((o) => say(ctx, `+${o.n}`, o.x, o.y - 30 + o.t * 30, 28, '#ffd23f'));
  }
});

// ---- Rat Race ----
export const ratrace = lanes({
  info: { how: 'Tap left, right, left, right to run to the cheese. The same foot twice and you trip.' },
  floor: 'wood', noScore: true,
  make: () => ({ d: 0, foot: 0, trip: 0 }),
  step(me, dt) { me.trip = Math.max(0, me.trip - dt); },
  down(me, q, s, side) {
    if (me.trip) return;
    const f = q.x < W / 2 ? 1 : 2;
    if (f === me.foot) { me.trip = 0.8; return; }
    me.foot = f;
    me.d += 1;
    s.score[side] = me.d;
    if (me.d === 60) finish(s, side);
  },
  draw(ctx, me, s, side) {
    line(ctx, 40, 400, W - 40, 400, 'rgba(37,27,59,.3)', 30);
    pic(ctx, '🧀', W - 30, 396, 44);
    pic(ctx, me.trip ? '😵' : '🐀', 34 + me.d * 4.5, 392, 44);
    [1, 2].forEach((f) => { const x = f === 1 ? 95 : W - 95; circle(ctx, x, 535, 58, me.foot === f ? '#d9d4e6' : COLORS[side]); pic(ctx, '🐾', x, 535, 56, f === 1 ? -0.3 : 0.3); });
  }
});
