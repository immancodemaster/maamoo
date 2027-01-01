// Puzzle races: both get the same puzzle in their own half. Faster one wins.
import { box, circle, COLORS, INK, line, SOFT, W } from '../core.js';
import { cellAt, finish, grid, inBox, int, lanes, mid, pic, pick, plate, point, range, say, shape, shuffle } from '../kit.js';

const swipe = (me, q) => { // -1 until the finger has moved far enough, then 0 right, 1 left, 2 down, 3 up
  const dx = q.x - me.from.x;
  const dy = q.y - me.from.y;
  if (Math.hypot(dx, dy) < 18) return -1;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3;
};
const frozen = (ctx, me) => { if (me.stop > 0) { box(ctx, 70, 440, 220, 60, 16, '#ff8a5c'); say(ctx, 'Wrong! Wait…', W / 2, 470, 24, '#fff'); } };
const thaw = (me, dt) => { if (me.stop > 0) me.stop = Math.max(0, me.stop - dt); };

// ---- Sliding Puzzle ----
const NINE = grid(3, 3, 90, 486);
const beside = (a, b) => (Math.abs(a - b) === 3) || (Math.abs(a - b) === 1 && Math.floor(a / 3) === Math.floor(b / 3));
export const sliding = lanes({
  info: { how: 'Tap a tile next to the hole to slide it. Put 1 to 8 in order before the other one.' },
  time: 240, same: true, floor: 'wood',
  make(s) {
    const t = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    let hole = 8;
    let old = -1;
    for (let i = 0; i < 40; i += 1) { const k = pick(s, range(9).filter((j) => beside(j, hole) && j !== old)); t[hole] = t[k]; t[k] = 0; old = hole; hole = k; }
    return { t };
  },
  down(me, q, s, side) {
    const i = cellAt(NINE, q);
    const hole = me.t.indexOf(0);
    if (i < 0 || !beside(i, hole)) return;
    me.t[hole] = me.t[i];
    me.t[i] = 0;
    s.score[side] = me.t.filter((v, k) => v === k + 1).length;
    if (s.score[side] === 8) finish(s, side);
  },
  draw(ctx, me) {
    plate(ctx, NINE, '#7a5cc9');
    me.t.forEach((v, i) => { if (!v) return; const m = mid(NINE, i); box(ctx, m.x - 42, m.y - 42, 84, 84, 16, v === i + 1 ? '#4fd68f' : '#ffd23f'); say(ctx, String(v), m.x, m.y, 42, '#fff'); });
  }
});

// ---- Water Game and Nuts and Bolts: sort the colours ----
const DYES = ['#ff5a7a', '#3f8cff', '#ffc933', '#35c27f'];
// Each colour has its own mark too, for people who cannot tell red from green.
function mark(ctx, c, x, y) {
  if (c === 0) circle(ctx, x, y, 6, INK);
  else if (c === 1) shape(ctx, [[x - 6, y - 6], [x + 6, y - 6], [x + 6, y + 6], [x - 6, y + 6]], '#fff', 2.5);
  else if (c === 2) shape(ctx, [[x, y - 8], [x + 8, y + 6], [x - 8, y + 6]], INK, 0);
  else { line(ctx, x - 6, y, x + 6, y, '#fff', 5); line(ctx, x, y - 6, x, y + 6, '#fff', 5); }
}
function sorter(how, one) {
  const X = (k) => 42 + k * 55;
  return lanes({
    info: { how }, time: 240, same: true, floor: one ? 'sand' : 'sky',
    make(s) { const mix = shuffle(s, range(16).map((i) => i % 4)); return { t: [...range(4).map((k) => mix.slice(k * 4, k * 4 + 4).join('')), '', ''], sel: -1, start: mix.join('') }; },
    down(me, q, s, side) {
      if (q.y > 590 && Math.abs(q.x - W / 2) < 60) { me.t = [...range(4).map((k) => me.start.slice(k * 4, k * 4 + 4)), '', '']; me.sel = -1; return; }
      const k = Math.round((q.x - 42) / 55);
      if (k < 0 || k > 5 || q.y < 370) return;
      if (me.sel < 0) { if (me.t[k]) me.sel = k; return; }
      const from = me.t[me.sel];
      const top = from.at(-1);
      const to = me.t[k];
      if (k !== me.sel && to.length < 4 && (!to || to.at(-1) === top)) {
        let n = 1;
        while (!one && n < 4 - to.length && from.at(-1 - n) === top) n += 1;
        me.t[me.sel] = from.slice(0, -n);
        me.t[k] = to + top.repeat(n);
      }
      me.sel = -1;
      s.score[side] = me.t.filter((v) => v.length === 4 && new Set(v).size === 1).length;
      if (s.score[side] === 4) finish(s, side);
    },
    draw(ctx, me) {
      me.t.forEach((v, k) => {
        const y = me.sel === k ? -14 : 0;
        if (one) { line(ctx, X(k), 400, X(k), 570, INK, 14); line(ctx, X(k), 400, X(k), 570, '#cfd3de', 8); box(ctx, X(k) - 23, 562, 46, 16, 5, '#8b8fa3'); } else box(ctx, X(k) - 21, 392 + y, 42, 182, 18, '#ffffff');
        [...v].forEach((c, i) => {
          const last = i === v.length - 1;
          if (one) { box(ctx, X(k) - 22, 528 - i * 34 + (last ? y : 0), 44, 30, 9, DYES[c]); mark(ctx, Number(c), X(k), 543 - i * 34 + (last ? y : 0)); } else { box(ctx, X(k) - 17, 530 - i * 40 + y, 34, 40, i ? 4 : 13, DYES[c]); mark(ctx, Number(c), X(k), 550 - i * 40 + y); }
        });
      });
      box(ctx, W / 2 - 50, 594, 100, 32, 12, '#fff');
      say(ctx, 'Start again', W / 2, 610, 15);
    }
  });
}
export const water = sorter('Tap a glass, then another to pour. Get one colour in each glass.', false);
export const bolts = sorter('Tap a bolt, then another to move one nut. Get one colour on each bolt.', true);

// ---- Maze Paint ----
const ROOM = grid(7, 6, 46, 482);
const PUSH = [1, -1, 7, -7];
export function rollTo(walls, at, d) {
  const path = [at];
  for (;;) {
    const n = at + PUSH[d];
    if (n < 0 || n > 41 || (d < 2 && Math.floor(n / 7) !== Math.floor(at / 7)) || walls.includes(n)) return path;
    at = n;
    path.push(at);
  }
}
// A maze is fair when every floor can be painted and you can never get stuck.
export function fairMaze(walls, start) {
  const visit = (from) => { const seen = new Set([from]); const paint = new Set(); const todo = [from]; while (todo.length) { const i = todo.pop(); range(4).forEach((d) => { const p = rollTo(walls, i, d); p.forEach((c) => paint.add(c)); const e = p.at(-1); if (!seen.has(e)) { seen.add(e); todo.push(e); } }); } return { seen, paint }; };
  const { seen, paint } = visit(start);
  return paint.size === 42 - walls.length && seen.size > 7 && [...seen].every((i) => visit(i).seen.has(start));
}
export const mazepaint = lanes({
  info: { how: 'Swipe to roll the ball. It stops at a wall. Paint the whole floor first.' },
  time: 180, same: true, floor: 'night',
  make(s) {
    for (let k = 0; k < 4000; k += 1) { const walls = shuffle(s, range(42)).slice(0, 9 + int(s, 6)); const at = range(42).find((i) => !walls.includes(i)); if (fairMaze(walls, at)) return { walls, at, done: [at] }; }
    return { walls: [], at: 0, done: [0] };
  },
  down(me, q) { me.from = { x: q.x, y: q.y }; },
  move(me, q, s, side) {
    if (!me.from) return;
    const d = swipe(me, q);
    if (d < 0) return;
    me.from = null;
    const path = rollTo(me.walls, me.at, d);
    me.at = path.at(-1);
    me.done = [...new Set([...me.done, ...path])];
    s.score[side] = me.done.length;
    if (me.done.length === 42 - me.walls.length) finish(s, side);
  },
  up(me) { me.from = null; },
  draw(ctx, me, s, side) {
    plate(ctx, ROOM, INK, 5);
    range(42).forEach((i) => { const m = mid(ROOM, i); ctx.fillStyle = me.walls.includes(i) ? '#6a5aa8' : me.done.includes(i) ? (side ? '#8fb4ff' : '#ff9cbb') : '#fff'; ctx.fillRect(m.x - 23, m.y - 23, 46, 46); });
    circle(ctx, mid(ROOM, me.at).x, mid(ROOM, me.at).y, 17, COLORS[side]);
  }
});

// ---- Traffic Jam: every car is h or v, then its line, place and length. The first car must reach the right edge. ----
export const JAMS = ['h202 h032 v322 v522 h113 h413 h512 v542 h142 h012', 'h202 v212 h442 v522 h322 v002 v142 v302 h422 h142', 'h202 v513 h012 v342 v402 h303 h512 v432 v212 h542', 'h202 h002 h423 v402 v422 v322 v142 h302 v532 v502', 'h212 h342 h313 v503 v023 h412 v312 h012 h102 h532', 'h212 h023 v412 h122 v523 v502 h422 h532 v322 v133', 'h202 h413 v522 v212 v423 h503 v502 v402 v032 v313', 'h202 v323 h003 v513 h312 h132 h412 v212 h532 v042', 'h202 h142 v322 h033 v222 h342 h433 v032 v102 h523', 'h212 h012 v413 v322 h532 v032 v513 v012 h433 v133', 'h202 h322 h102 v442 h412 v522 v303 v212 h302 v412', 'h202 v332 h002 v033 h412 v302 h142 v213 h512 h342'];
const LOT = grid(6, 6, 46, 484);
const carCells = (c) => range(c.n).map((j) => (c.h ? c.f * 6 + c.p + j : (c.p + j) * 6 + c.f));
export const traffic = lanes({
  info: { how: 'Drag the cars out of the way and bring your car to the exit on the right.' },
  time: 240, same: true, floor: 'grass',
  make: (s) => ({ cars: pick(s, JAMS).split(' ').map((k) => ({ h: k[0] === 'h', f: Number(k[1]), p: Number(k[2]), n: Number(k[3]) })), moves: 0 }),
  down(me, q) { const i = cellAt(LOT, q); me.car = i < 0 ? -1 : me.cars.findIndex((c) => carCells(c).includes(i)); me.from = { x: q.x, y: q.y }; },
  move(me, q, s, side) {
    const c = me.cars[me.car];
    if (!c || !me.from) return;
    const key = c.h ? 'x' : 'y';
    const d = q[key] - me.from[key];
    if (Math.abs(d) < 26) return;
    const dir = Math.sign(d);
    const e = dir > 0 ? c.p + c.n : c.p - 1;
    me.from[key] += dir * 46;
    if (e < 0 || e > 5 || me.cars.some((o) => o !== c && carCells(o).includes(c.h ? c.f * 6 + e : e * 6 + c.f))) return;
    c.p += dir;
    s.score[side] = me.cars[0].p;
    if (me.cars[0].p === 4) finish(s, side);
  },
  up(me) { me.car = -1; },
  draw(ctx, me, s, side) {
    plate(ctx, LOT, '#8d86a6');
    range(36).forEach((i) => { const m = mid(LOT, i); circle(ctx, m.x, m.y, 2.5, 'rgba(255,255,255,.5)'); });
    say(ctx, '➡', LOT.x + 300, mid(LOT, 12).y, 30, '#ffd23f');
    me.cars.forEach((c, k) => {
      const a = mid(LOT, carCells(c)[0]);
      const len = c.n * 46 - 8;
      const color = k ? ['#ffd23f', '#5fd0ff', '#4fd68f', '#b79bff', '#ff8a5c'][k % 5] : COLORS[side];
      box(ctx, a.x - 19, a.y - 19, c.h ? len : 38, c.h ? 38 : len, 11, color);
      if (c.h) box(ctx, a.x - 6, a.y - 12, 12, 24, 4, '#dff5ff'); else box(ctx, a.x - 12, a.y - 6, 24, 12, 4, '#dff5ff');
    });
  }
});

// ---- Matching Numbers ----
const PAIRS = grid(6, 5, 52, 484);
export const matchnumbers = lanes({
  info: { how: 'Tap two numbers that are the same or make 10. Clear them all first.' },
  time: 120, same: true, floor: 'sky',
  make: (s) => ({ n: shuffle(s, range(15).flatMap(() => { const a = 1 + int(s, 9); return [a, int(s, 2) ? a : 10 - a]; })), sel: -1, stop: 0 }),
  step: thaw,
  down(me, q, s, side) {
    const i = cellAt(PAIRS, q);
    if (i < 0 || !me.n[i] || me.stop) return;
    if (me.sel < 0 || me.sel === i) { me.sel = me.sel === i ? -1 : i; return; }
    const [a, b] = [me.n[i], me.n[me.sel]];
    if (a === b || a + b === 10) { me.n[i] = me.n[me.sel] = 0; s.score[side] += 2; if (!me.n.some(Boolean)) finish(s, side); } else me.stop = 0.8;
    me.sel = -1;
  },
  draw(ctx, me) {
    me.n.forEach((v, i) => { if (!v) return; const m = mid(PAIRS, i); box(ctx, m.x - 23, m.y - 23, 46, 46, 12, me.sel === i ? '#ffd23f' : '#fff'); say(ctx, String(v), m.x, m.y, 28); });
    frozen(ctx, me);
  }
});

// ---- Triple: take three of a kind. Tiles lie in two layers. ----
const HEAP = grid(6, 4, 54, 452);
const SWEETS = ['🍓', '🍋', '🍇', '🍑', '🥝', '🍒', '🍩', '🧁'];
export const triple = lanes({
  info: { how: 'Tap tiles to put them in your tray. Three of the same go away. A full tray spills back!' },
  time: 180, same: true, floor: 'wood',
  make: (s) => ({ heap: (() => { const all = shuffle(s, range(48).map((i) => i % 8)); return range(24).map((i) => [all[i], all[i + 24]]); })(), tray: [], stop: 0 }),
  step: thaw,
  down(me, q, s, side) {
    const i = cellAt(HEAP, q);
    if (i < 0 || !me.heap[i].length || me.stop) return;
    me.tray.push({ v: me.heap[i].pop(), i });
    const same = me.tray.filter((t) => t.v === me.tray.at(-1).v);
    if (same.length === 3) { me.tray = me.tray.filter((t) => !same.includes(t)); s.score[side] += 1; if (s.score[side] === 16) finish(s, side); } else if (me.tray.length === 7) { me.tray.reverse().forEach((t) => me.heap[t.i].push(t.v)); me.tray = []; me.stop = 2; }
  },
  draw(ctx, me) {
    me.heap.forEach((h, i) => { if (!h.length) return; const m = mid(HEAP, i); if (h.length > 1) box(ctx, m.x - 19, m.y - 19, 46, 46, 10, '#d9c6a5'); box(ctx, m.x - 24, m.y - 24, 46, 46, 10, '#fffaf0'); pic(ctx, SWEETS[h.at(-1)], m.x - 1, m.y - 1, 30); });
    box(ctx, 12, 572, 336, 54, 14, '#7a5cc9');
    range(7).forEach((k) => { box(ctx, 18 + k * 47, 578, 42, 42, 9, '#fffaf0'); if (me.tray[k]) pic(ctx, SWEETS[me.tray[k].v], 39 + k * 47, 599, 28); });
    frozen(ctx, me);
  }
});

// ---- Solitaire: one pile, go one up or one down ----
const FACE = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const card = (ctx, c, x, y) => { box(ctx, x - 21, y - 29, 42, 58, 8, '#fff'); if (c === null) { box(ctx, x - 16, y - 24, 32, 48, 5, '#b79bff'); return; } say(ctx, FACE[c % 13], x - 6, y - 15, 18); pic(ctx, ['♥️', '♠️', '♦️', '♣️'][Math.floor(c / 13)], x + 4, y + 10, 18); };
export const solitaire = lanes({
  info: { how: 'Tap a card that is one higher or one lower than your pile (Ace goes next to King). Stuck? Tap the closed pile. Clear the most cards.' },
  time: 120, same: true, floor: 'grass',
  make: (s) => { const d = shuffle(s, range(52)); return { cols: range(7).map((k) => d.slice(k * 4, k * 4 + 4)), pile: d[28], stock: d.slice(29) }; },
  down(me, q, s, side) {
    if (q.y > 565) { if (me.stock.length) me.pile = me.stock.pop(); } else {
      const c = me.cols[Math.floor((q.x - 8) / 49)];
      if (!c?.length || q.y < 360) return;
      const gap = Math.abs(c.at(-1) % 13 - me.pile % 13);
      if (gap !== 1 && gap !== 12) return;
      me.pile = c.pop();
      s.score[side] += 1;
      if (s.score[side] === 28) { finish(s, side); return; }
    }
    const stuck = (p) => !p.stock.length && !p.cols.some((c) => c.length && [1, 12].includes(Math.abs(c.at(-1) % 13 - p.pile % 13)));
    if (s.p.every(stuck)) s.left = Math.min(s.left, 0.01);
  },
  draw(ctx, me) {
    me.cols.forEach((c, k) => c.forEach((v, i) => card(ctx, v, 33 + k * 49, 396 + i * 36)));
    card(ctx, me.pile, W / 2 + 30, 600);
    if (me.stock.length) { card(ctx, null, W / 2 - 30, 600); say(ctx, String(me.stock.length), W / 2 - 30, 600, 20, '#fff'); }
  }
});

// ---- Pizza Memory ----
const TOPS = ['🍅', '🍄', '🫒', '🌶️', '🧀'];
const slice = (k) => { const a = (k + 0.5) * Math.PI / 3 - Math.PI / 2; return { x: 130 + Math.cos(a) * 62, y: 486 + Math.sin(a) * 62 }; };
export const pizza = lanes({
  info: { how: 'Look at the pizza for 3 seconds. Then make the same one: tap a topping, tap a slice. First to 3.' },
  same: true, floor: 'wood',
  make: (s) => ({ want: range(6).map(() => int(s, 5)), got: Array(6).fill(-1), top: 0, stop: 0 }),
  step: thaw,
  down(me, q, s, side) {
    if (s.t < 3 || me.stop) return;
    if (q.x > 262) { const k = Math.floor((q.y - 366) / 48); if (k >= 0 && k < 5) me.top = k; return; }
    const k = range(6).find((i) => Math.hypot(slice(i).x - q.x, slice(i).y - q.y) < 32);
    if (k === undefined) return;
    me.got[k] = me.top;
    if (me.got.includes(-1)) return;
    if (me.got.every((v, i) => v === me.want[i])) point(s, side, 3); else { me.got = me.got.map((v, i) => (v === me.want[i] ? v : -1)); me.stop = 1.2; }
  },
  all(s) { if (s.t > 60) point(s, 'draw', 3); },
  draw(ctx, me, s) {
    circle(ctx, 130, 486, 112, '#e59a4b', INK, 4);
    circle(ctx, 130, 486, 96, '#ffdd7a', '#e0603f', 6);
    range(3).forEach((k) => { const a = k * Math.PI / 3 - Math.PI / 2; line(ctx, 130 - Math.cos(a) * 110, 486 - Math.sin(a) * 110, 130 + Math.cos(a) * 110, 486 + Math.sin(a) * 110, INK, 3); });
    const look = s.t < 3;
    range(6).forEach((k) => { const v = look ? me.want[k] : me.got[k]; if (v >= 0) pic(ctx, TOPS[v], slice(k).x, slice(k).y, 38); });
    if (look) say(ctx, `Look! ${Math.ceil(3 - s.t)}`, 300, 486, 26, '#fff');
    else TOPS.forEach((t, k) => { box(ctx, 276, 368 + k * 48, 60, 43, 11, me.top === k ? '#ffd23f' : '#fff'); pic(ctx, t, 306, 389 + k * 48, 28); });
    frozen(ctx, me);
  }
});

// ---- Quick questions: Find Match, Math Quiz, Reflex Race ----
const THINGS = ['🍎', '🚗', '⚽', '🎈', '🌙', '🐟', '🎁', '🍦', '🚀', '🌵', '👑', '🔑', '🐝', '☂️', '🎸', '🍔'];
const spotOf = (k, half) => ({ x: (half ? 266 : 94) + (k % 2 ? 36 : -36), y: 412 + Math.floor(k / 2) * 66 });
export const findmatch = lanes({
  info: { how: 'One picture is on both cards. Tap it first. First to 5.' },
  same: true, floor: 'sky',
  make(s) { const a = shuffle(s, range(16)); return { cards: [shuffle(s, a.slice(0, 6)), shuffle(s, [a[0], ...a.slice(6, 11)])], twin: a[0], stop: 0 }; },
  step: thaw,
  down(me, q, s, side) {
    if (me.stop) return;
    const hit = [0, 1].flatMap((h) => range(6).map((k) => ({ ...spotOf(k, h), v: me.cards[h][k] }))).find((t) => Math.hypot(t.x - q.x, t.y - q.y) < 33);
    if (!hit) return;
    if (hit.v === me.twin) point(s, side, 5); else me.stop = 1.5;
  },
  draw(ctx, me) {
    [0, 1].forEach((h) => { box(ctx, h ? 188 : 16, 366, 156, 226, 24, '#fff'); me.cards[h].forEach((v, k) => pic(ctx, THINGS[v], spotOf(k, h).x, spotOf(k, h).y, 34 + (v * 7 + h * 5) % 16, (v % 5 - 2) * 0.25)); });
    frozen(ctx, me);
  }
});
export const mathquiz = lanes({
  info: { how: 'Tap the right answer first. A wrong one makes you wait. First to 7.' },
  same: true,
  make(s) {
    const kind = int(s, 3);
    const a = kind === 2 ? 2 + int(s, 8) : 5 + int(s, 30);
    const b = kind === 2 ? 2 + int(s, 8) : 2 + int(s, kind ? a - 2 : 20);
    const ans = kind === 2 ? a * b : kind ? a - b : a + b;
    const near = shuffle(s, [-10, -3, -2, -1, 1, 2, 3, 10]).map((d) => ans + d).filter((v) => v >= 0).slice(0, 2);
    return { text: `${a} ${'+−×'[kind]} ${b}`, ans, list: shuffle(s, [ans, ...near]), stop: 0 };
  },
  step: thaw,
  down(me, q, s, side) {
    const k = range(3).find((i) => inBox(q, 66 + i * 114, 540, 106, 90));
    if (k === undefined || me.stop) return;
    if (me.list[k] === me.ans) point(s, side, 7); else me.stop = 1.8;
  },
  draw(ctx, me, s, side) {
    box(ctx, 50, 380, 260, 90, 22, '#fff');
    say(ctx, me.text, W / 2, 426, 46);
    me.list.forEach((v, k) => { box(ctx, 16 + k * 114, 498, 100, 84, 18, SOFT[side]); say(ctx, String(v), 66 + k * 114, 541, 36); });
    frozen(ctx, me);
  }
});
const PAD = grid(4, 3, 78, 490);
export const reflexrace = lanes({
  info: { how: 'Tap the light as soon as it jumps. Each hit moves your runner. First to 25.' },
  same: true, floor: 'night',
  make: () => ({ lit: 5, n: 0, r: 7 }),
  down(me, q, s, side) {
    const i = cellAt(PAD, q);
    if (i < 0) return;
    if (i !== me.lit) { me.n = Math.max(0, me.n - 1); s.score[side] = me.n; return; }
    me.n += 1;
    me.r = (me.r * 1103 + 377) % 9973;
    me.lit = (i + 1 + me.r % 11) % 12;
    s.score[side] = me.n;
    if (me.n === 25) finish(s, side);
  },
  draw(ctx, me, s, side) {
    range(12).forEach((i) => { const m = mid(PAD, i); circle(ctx, m.x, m.y, 32, i === me.lit ? '#ffd23f' : '#5d50a0'); if (i === me.lit) pic(ctx, '⚡', m.x, m.y, 34); });
    line(ctx, 30, 352, 300, 352, '#fff', 5, [2, 9]);
    circle(ctx, 30 + me.n * 10.8, 352, 11, COLORS[side]);
  }
});
