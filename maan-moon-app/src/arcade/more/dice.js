// Dice games and games with hidden or written numbers.
import { box, circle, COLORS, INK, line, SOFT, stick, W } from '../core.js';
import { button, cellAt, critter, die, finish, grid, inBox, int, mid, pic, plate, range, say, shuffle, table, whoPlays } from '../kit.js';

const sum = (list) => list.reduce((a, b) => a + b, 0);
const d6 = (s) => 1 + int(s, 6);
const better = (s) => (s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
const seenBy = (ctx, s) => typeof ctx.viewer !== 'number' || ctx.viewer === s.turn;

// ---- Sea Battle ----
const SEA = grid(8, 8, 38, 250);
const OWN = grid(8, 8, 17, 520);
function fleet(s) {
  const cells = [];
  [4, 3, 3, 2].forEach((len, ship) => {
    for (;;) {
      const flat = int(s, 2);
      const c = int(s, flat ? 9 - len : 8);
      const r = int(s, flat ? 8 : 9 - len);
      const at = range(len).map((k) => (r + (flat ? 0 : k)) * 8 + c + (flat ? k : 0));
      if (at.some((i) => cells.some((o) => o.i === i))) continue;
      at.forEach((i) => cells.push({ i, ship }));
      return;
    }
  });
  return cells;
}
export const seabattle = table({
  info: { how: 'Your ships hide by themselves. Tap the sea to shoot. A hit lets you shoot again. Sink all 4 ships.' },
  floor: 'water', faces: true,
  make(s) { s.ships = [fleet(s), fleet(s)]; s.shots = [[], []]; s.say = ''; },
  tap(s, q) {
    const i = cellAt(SEA, q);
    const mine = s.shots[s.turn];
    if (i < 0 || mine.includes(i)) return;
    mine.push(i);
    const target = s.ships[1 - s.turn];
    const hit = target.find((c) => c.i === i);
    s.hit = Boolean(hit);
    const sunk = hit && target.filter((c) => c.ship === hit.ship).every((c) => mine.includes(c.i));
    s.say = sunk ? 'Ship down! 💥' : hit ? 'Hit! Shoot again' : 'Splash!';
    if (sunk) s.score[s.turn] += 1;
    if (target.every((c) => mine.includes(c.i))) finish(s, s.turn);
    else s.busy = hit ? 0.5 : 1;
  },
  after(s) { s.say = ''; if (!s.hit) s.turn = 1 - s.turn; },
  draw(ctx, s, names, side) {
    say(ctx, s.say || (side === s.turn ? 'Your turn: shoot!' : `${names[s.turn]} is aiming…`), W / 2, 66, 24, '#fff');
    plate(ctx, SEA, '#fff', 5);
    const enemy = s.ships[1 - side];
    range(64).forEach((i) => {
      const m = mid(SEA, i);
      const shot = s.shots[side].includes(i);
      const ship = enemy.find((c) => c.i === i);
      box(ctx, m.x - 17, m.y - 17, 34, 34, 8, shot ? (ship ? '#ff8a5c' : '#bfe9ff') : '#3aa6dd');
      if (shot) { if (ship) pic(ctx, '💥', m.x, m.y, 24); else circle(ctx, m.x, m.y, 5, '#fff'); }
    });
    say(ctx, `${names[1 - side]}'s sea · ships down: ${s.score[side]} of 4`, W / 2, 420, 16);
    plate(ctx, OWN, SOFT[side], 5);
    range(64).forEach((i) => {
      const m = mid(OWN, i);
      // On one shared phone your own ships stay hidden, so the other one cannot peek.
      const ship = typeof ctx.viewer === 'number' && s.ships[side].some((c) => c.i === i);
      const shot = s.shots[1 - side].includes(i);
      const hit = shot && s.ships[side].some((c) => c.i === i);
      box(ctx, m.x - 7.5, m.y - 7.5, 15, 15, 4, hit ? '#ff5a3c' : ship ? COLORS[side] : shot ? '#fff' : '#3aa6dd');
    });
    say(ctx, 'Your sea', W / 2, 606, 16);
  }
});

// ---- Snakes and Ladders ----
const HUNDRED = grid(10, 10, 34);
const JUMPS = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92, 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 };
const square = (n) => { const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10; return mid(HUNDRED, (9 - r) * 10 + (r % 2 ? 9 - c : c)); };
export const ladders = table({
  upright: true,
  info: { how: 'Tap to roll. Ladders take you up, snakes bring you down. First to 100 wins.' },
  make(s) { s.men = [1, 1]; s.roll = 0; s.todo = 0; },
  tap(s) { s.roll = d6(s); s.todo = s.men[s.turn] + s.roll > 100 ? 0 : s.roll; s.busy = 0.5; },
  after(s) {
    const t = s.turn;
    if (s.todo > 0) { s.men[t] += 1; s.todo -= 1; s.busy = s.todo ? 0.14 : 0.3; if (!s.todo) s.todo = -1; return; }
    if (s.todo === -1 && JUMPS[s.men[t]]) { s.men[t] = JUMPS[s.men[t]]; s.todo = -2; s.busy = 0.5; return; }
    s.todo = 0;
    s.score[t] = s.men[t];
    if (s.men[t] === 100) { finish(s, t); return; }
    if (s.roll !== 6) s.turn = 1 - t;
  },
  note: (s, side) => `on ${s.men[side]}`,
  draw(ctx, s) {
    plate(ctx, HUNDRED, INK, 4);
    range(100).forEach((k) => { const m = square(k + 1); ctx.fillStyle = ['#fff6cf', '#d5f5df', '#dcebff', '#ffe0ea'][(k + Math.floor(k / 10)) % 4]; ctx.fillRect(m.x - 17, m.y - 17, 34, 34); say(ctx, String(k + 1), m.x - 7, m.y - 10, 9); });
    Object.entries(JUMPS).forEach(([a, b]) => {
      const p = square(Number(a));
      const q = square(b);
      if (b > a) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        const nx = -(q.y - p.y) / d * 6;
        const ny = (q.x - p.x) / d * 6;
        [1, -1].forEach((k) => stick(ctx, p.x + nx * k, p.y + ny * k, q.x + nx * k, q.y + ny * k, '#ffb347', 2.5));
        for (let t = 0.12; t < 0.95; t += 14 / d) { const x = p.x + (q.x - p.x) * t; const y = p.y + (q.y - p.y) * t; line(ctx, x + nx, y + ny, x - nx, y - ny, INK, 2.5); }
      } else {
        [[INK, 11], ['#4fd68f', 7]].forEach(([color, w]) => { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.bezierCurveTo(p.x + 30, p.y + (q.y - p.y) * 0.3, q.x - 34, p.y + (q.y - p.y) * 0.6, q.x, q.y); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); });
        critter(ctx, p.x, p.y, 8, '#4fd68f', { ears: 'none' });
      }
    });
    s.men.forEach((n, side) => critter(ctx, square(n).x + (side ? 6 : -6), square(n).y, 10, COLORS[side], { up: side ? -1 : 1 }));
    if (s.roll) [0, 1].forEach((side) => die(ctx, s.roll, side ? 40 : W - 40, side ? 95 : 545, 46));
    else [0, 1].forEach((side) => pic(ctx, '🎲', side ? 40 : W - 40, side ? 95 : 545, 40));
  },
  edge: 36
});

// ---- Ludo: two tokens each ----
const LUDO = grid(15, 15, 23);
const QUARTER = [[6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6]];
const RING = range(4).flatMap((k) => QUARTER.map(([x, y]) => { for (let j = 0; j < k; j += 1) [x, y] = [14 - y, x]; return [x, y]; }));
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
export function ludoCell(side, at, token) {
  const turnBy = ([x, y]) => (side ? [14 - x, 14 - y] : [x, y]);
  if (at < 0) return turnBy([token ? 3.5 : 1.5, 11.5]);
  if (at > 50) return turnBy([7, 64 - at]);
  return RING[(at + side * 26) % 52];
}
const ludoCan = (at, n) => (at < 0 ? n === 6 : at + n <= 56);
export const ludo = table({
  info: { how: 'Tap to roll. A 6 brings a token out and gives one more roll. Land on the other one to send them home. Bring both tokens home.' },
  make(s) { s.men = [[-1, -1], [-1, -1]]; s.roll = 0; s.todo = null; },
  tap(s, q) {
    const mine = s.men[s.turn];
    if (!s.roll) {
      s.roll = d6(s);
      const can = [0, 1].filter((k) => ludoCan(mine[k], s.roll));
      if (can.length === 1 || (can.length && mine[0] === mine[1])) { s.todo = can[0]; s.busy = 0.6; } else if (!can.length) { s.todo = -1; s.busy = 0.8; }
      return;
    }
    const c = (q.x - LUDO.x) / 23 - 0.5;
    const r = (q.y - LUDO.y) / 23 - 0.5;
    const near = [0, 1].map((k) => { const [x, y] = ludoCell(s.turn, mine[k], k); return { k, d: Math.hypot(x - c, y - r) }; }).filter((t) => ludoCan(mine[t.k], s.roll)).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 2.2) { s.todo = near.k; s.busy = 0.05; }
  },
  after(s) {
    const t = s.turn;
    let more = s.roll === 6;
    if (s.todo >= 0 && s.todo !== null) {
      const at = s.men[t][s.todo] < 0 ? 0 : s.men[t][s.todo] + s.roll;
      s.men[t][s.todo] = at;
      if (at <= 50) {
        const cell = (at + t * 26) % 52;
        if (!SAFE.includes(cell)) s.men[1 - t] = s.men[1 - t].map((o) => { if (o < 0 || o > 50 || (o + (1 - t) * 26) % 52 !== cell) return o; more = true; return -1; });
      }
      if (at === 56) { s.score[t] += 1; more = true; }
      if (s.score[t] === 2) { finish(s, t); return; }
    }
    s.todo = null;
    s.roll = 0;
    if (!more) s.turn = 1 - t;
  },
  note: (s, side) => `${s.score[side]} home`,
  draw(ctx, s) {
    plate(ctx, LUDO, '#fff', 4);
    const at = (x, y) => ({ x: LUDO.x + (x + 0.5) * 23, y: LUDO.y + (y + 0.5) * 23 });
    [[0, 9, COLORS[0]], [9, 0, COLORS[1]], [0, 0, '#4fd68f'], [9, 9, '#ffd23f']].forEach(([x, y, c]) => { box(ctx, LUDO.x + x * 23, LUDO.y + y * 23, 138, 138, 18, c); box(ctx, LUDO.x + x * 23 + 20, LUDO.y + y * 23 + 20, 98, 98, 14, '#fff'); });
    RING.forEach(([x, y], i) => { const m = at(x, y); box(ctx, m.x - 11, m.y - 11, 22, 22, 4, i === 0 ? SOFT[0] : i === 26 ? SOFT[1] : '#fffaf0'); if (SAFE.includes(i)) pic(ctx, '⭐', m.x, m.y, 13); });
    [0, 1].forEach((side) => range(5).forEach((k) => { const m = at(...ludoCell(side, 51 + k, 0)); box(ctx, m.x - 11, m.y - 11, 22, 22, 4, COLORS[side]); }));
    pic(ctx, '🏠', at(7, 7).x, at(7, 7).y, 44);
    s.men.forEach((two, side) => two.forEach((p, k) => {
      const m = at(...ludoCell(side, p, k));
      const off = two[0] === two[1] && p >= 0 ? (k ? 4 : -4) : 0;
      if (s.turn === side && s.roll && ludoCan(p, s.roll) && !s.busy) circle(ctx, m.x + off, m.y, 16, null, '#ffd23f', 4);
      critter(ctx, m.x + off, m.y, p < 0 ? 16 : 10, side ? '#8fb4ff' : '#ff8fb3', { up: side ? -1 : 1 });
    }));
    [0, 1].forEach((side) => { if (s.turn !== side) return; if (s.roll) die(ctx, s.roll, W / 2, side ? 88 : 552, 48); else pic(ctx, '🎲', W / 2, side ? 88 : 552, 46); });
  },
  edge: 36
});

// ---- Backgammon: points 0-23, side 0 walks down to 0, side 1 walks up to 23 ----
const START = { 23: [0, 2], 12: [0, 5], 7: [0, 3], 5: [0, 5], 0: [1, 2], 11: [1, 5], 16: [1, 3], 18: [1, 5] };
const BAR = 24;
export function bgMoves(s) {
  const t = s.turn;
  const n = (i) => (s.pts[i]?.o === t ? s.pts[i].n : 0);
  const home = !s.bar[t] && range(24).every((i) => !n(i) || (t ? i > 17 : i < 6));
  const from = s.bar[t] ? [BAR] : range(24).filter(n);
  return from.flatMap((f) => [...new Set(s.dice)].flatMap((d) => {
    const at = f === BAR ? (t ? -1 : 24) : f;
    const to = t ? at + d : at - d;
    if (to >= 0 && to < 24) return s.pts[to].n > 1 && s.pts[to].o !== t ? [] : [{ from: f, to, d }];
    if (!home) return [];
    const exact = to === -1 || to === 24;
    const behind = range(24).some((i) => n(i) && (t ? i < f : i > f));
    return exact || !behind ? [{ from: f, to: 'off', d }] : [];
  }));
}
export const bgXY = (i) => ({ x: i < 12 ? 338 - (i + (i > 5 ? 0.5 : 0)) * 27.4 : 9 + 13 + (i - 12 + (i > 17 ? 0.5 : 0)) * 27.4, top: i > 11 });
export const backgammon = table({
  info: { how: 'Tap to roll, tap a piece, then where it goes. Pink walks to the bottom right, blue to the top right. Take all pieces home and off the board.' },
  make(s) {
    s.pts = range(24).map((i) => (START[i] ? { o: START[i][0], n: START[i][1] } : { o: 0, n: 0 }));
    Object.assign(s, { bar: [0, 0], off: [0, 0], dice: [], sel: null, say: '' });
  },
  tap(s, q) {
    if (!s.dice.length) {
      const a = d6(s);
      const b = d6(s);
      s.dice = a === b ? [a, a, a, a] : [a, b];
      if (!bgMoves(s).length) { s.say = 'No move'; s.busy = 1.2; }
      return;
    }
    const moves = bgMoves(s);
    const off = q.x > 352 || q.y > 490 || q.y < 150;
    const hit = off ? 'off' : Math.abs(q.y - 320) < 26 ? BAR : range(24).find((i) => bgXY(i).top === q.y < 320 && Math.abs(bgXY(i).x - q.x) < 14);
    const m = moves.find((k) => k.from === s.sel && k.to === hit);
    if (!m) { s.sel = moves.some((k) => k.from === hit) ? hit : null; return; }
    const t = s.turn;
    if (m.from === BAR) s.bar[t] -= 1; else s.pts[m.from].n -= 1;
    if (m.to === 'off') { s.off[t] += 1; s.score[t] += 1; } else {
      const p = s.pts[m.to];
      if (p.n && p.o !== t) { s.bar[1 - t] += 1; p.n = 0; }
      p.o = t;
      p.n += 1;
    }
    s.dice.splice(s.dice.indexOf(m.d), 1);
    s.sel = null;
    if (s.off[t] === 15) finish(s, t);
    else if (!s.dice.length || !bgMoves(s).length) s.busy = 0.5;
  },
  after(s) { s.dice = []; s.say = ''; s.turn = 1 - s.turn; },
  note: (s, side) => `${s.off[side]} of 15 home`,
  draw(ctx, s) {
    box(ctx, 4, 150, 352, 340, 12, '#a8673a');
    box(ctx, 10, 158, 340, 324, 8, '#ffe4bd');
    const can = s.dice.length && !s.busy ? bgMoves(s) : [];
    s.pts.forEach((p, i) => {
      const { x, top } = bgXY(i);
      const y = top ? 160 : 480;
      const d = top ? 1 : -1;
      const goal = can.some((m) => m.from === s.sel && m.to === i);
      ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.lineTo(x, y + d * 130); ctx.closePath();
      ctx.fillStyle = goal ? '#ffd23f' : i % 2 ? '#ff9d6e' : '#8d7bd0'; ctx.fill();
      range(Math.min(p.n, 5)).forEach((k) => circle(ctx, x, y + d * (14 + k * 23), 11.5, COLORS[p.o], s.sel === i || (s.sel === null && k === Math.min(p.n, 5) - 1 && can.some((m) => m.from === i)) ? '#fff' : INK, 3));
      if (p.n > 5) say(ctx, String(p.n), x, y + d * 106, 14, '#fff');
    });
    s.bar.forEach((n, side) => range(n).forEach((k) => circle(ctx, W / 2 + (side ? -1 : 1) * (80 + k * 16), 320, 11.5, COLORS[side], s.sel === BAR && side === s.turn ? '#fff' : INK, 3)));
    if (s.dice.length) s.dice.forEach((n, k) => die(ctx, n, W / 2 + (k - (s.dice.length - 1) / 2) * 36, 320, 30)); else pic(ctx, '🎲', W / 2, 320, 36);
    if (s.say) say(ctx, s.say, W / 2, 270, 26, '#fff');
    if (can.some((m) => m.from === s.sel && m.to === 'off')) [130, 510].forEach((y) => say(ctx, 'Tap here to take it off', W / 2, y, 20, '#ffd23f'));
  },
  edge: 70
});

// ---- Shut the Box ----
const tileAt = (k) => ({ x: 54 + k % 5 * 63, y: 220 + Math.floor(k / 5) * 84 });
export function canMake(open, total) { return total === 0 || open.some((n, i) => n <= total && canMake(open.slice(i + 1), total - n)); }
export const shutbox = table({
  info: { how: 'Roll, then shut tiles that add up to the dice. Stuck? Your open tiles are added up. Two goes each, the smaller number wins.' },
  floor: 'wood', faces: true,
  make(s) { Object.assign(s, { open: range(9).map((k) => k + 1), picked: [], dice: [], left: [0, 0], goes: 0, say: '' }); },
  tap(s, q) {
    if (!s.dice.length) {
      s.dice = sum(s.open) <= 6 ? [d6(s)] : [d6(s), d6(s)];
      if (!canMake(s.open, sum(s.dice))) { s.say = `No move. ${sum(s.open)} left`; s.stuck = true; s.busy = 1.6; }
      return;
    }
    const k = range(9).find((i) => inBox(q, tileAt(i).x, tileAt(i).y, 62, 82));
    if (k === undefined || !s.open.includes(k + 1)) return;
    const n = k + 1;
    s.picked = s.picked.includes(n) ? s.picked.filter((x) => x !== n) : [...s.picked, n];
    if (sum(s.picked) > sum(s.dice)) s.picked = [n];
    if (sum(s.picked) !== sum(s.dice)) return;
    s.open = s.open.filter((x) => !s.picked.includes(x));
    s.picked = [];
    s.dice = [];
    if (!s.open.length) { s.say = 'Box shut! 0 left'; s.stuck = true; s.busy = 1.6; }
  },
  after(s) {
    s.left[s.turn] += sum(s.open);
    Object.assign(s, { open: range(9).map((k) => k + 1), picked: [], dice: [], say: '', stuck: false });
    s.goes += 1;
    s.turn = 1 - s.turn;
    if (s.goes === 4) { s.score = [s.left[1], s.left[0]]; finish(s, better(s)); }
  },
  draw(ctx, s, names, side) {
    say(ctx, s.say || (seenBy(ctx, s) ? (s.dice.length ? `Make ${sum(s.dice)}` : 'Tap to roll') : whoPlays(ctx, s, names)), W / 2, 120, 26, '#fff');
    range(9).forEach((k) => {
      const m = tileAt(k);
      const open = s.open.includes(k + 1);
      box(ctx, m.x - 27, m.y - 36 + (open ? 0 : 50), 54, open ? 72 : 22, 9, !open ? '#a8673a' : s.picked.includes(k + 1) ? '#ffd23f' : '#fff');
      if (open) say(ctx, String(k + 1), m.x, m.y, 34);
    });
    s.dice.forEach((n, i) => die(ctx, n, W / 2 + (i - (s.dice.length - 1) / 2) * 76, 430, 60));
    if (!s.dice.length) pic(ctx, '🎲', W / 2, 430, 64);
    say(ctx, `You: ${s.left[side]} · ${names[1 - side]}: ${s.left[1 - side]} (less is better)`, W / 2, 540, 17);
  }
});

// ---- Yazy ----
const same = (dice, n) => range(6).some((v) => dice.filter((d) => d === v + 1).length >= n);
const straight = (dice, n) => { const has = range(6).map((v) => dice.includes(v + 1)); return range(7 - n).some((a) => has.slice(a, a + n).every(Boolean)); };
const LINES = {
  1: ['Ones'], 2: ['Twos'], 3: ['Threes'], 4: ['Fours'], 5: ['Fives'], 6: ['Sixes'],
  three: ['3 same', (d) => (same(d, 3) ? sum(d) : 0)], four: ['4 same', (d) => (same(d, 4) ? sum(d) : 0)],
  full: ['3 + 2', (d) => (new Set(d).size === 2 && !same(d, 4) ? 25 : 0)],
  low: ['4 in order', (d) => (straight(d, 4) ? 30 : 0)], high: ['5 in order', (d) => (straight(d, 5) ? 40 : 0)],
  yazy: ['All 5 same', (d) => (same(d, 5) ? 50 : 0)], any: ['Any', sum]
};
export const yazyValue = (key, dice) => (LINES[key][1] ? LINES[key][1](dice) : dice.filter((d) => d === Number(key)).length * Number(key));
function yazyGame(keys, how) {
  const row = (k) => ({ x: k < Math.ceil(keys.length / 2) ? 94 : 266, y: 90 + (k % Math.ceil(keys.length / 2)) * 46 });
  const total = (s, side) => { const up = sum(['1', '2', '3', '4', '5', '6'].map((k) => s.card[side][k] || 0)); return sum(Object.values(s.card[side])) + (keys.length > 8 && up >= 63 ? 35 : 0); };
  return table({
    info: { how }, faces: true,
    make(s) { s.card = [{}, {}]; s.dice = []; s.hold = []; s.rolls = 3; },
    tap(s, q) {
      if (q.y > 540 && s.rolls) {
        s.dice = range(5).map((i) => (s.dice.length && s.hold.includes(i) ? s.dice[i] : d6(s)));
        s.rolls -= 1;
        return;
      }
      if (!s.dice.length) return;
      if (q.y > 455 && q.y < 530) { const i = Math.floor((q.x - 15) / 66); if (i >= 0 && i < 5) s.hold = s.hold.includes(i) ? s.hold.filter((x) => x !== i) : [...s.hold, i]; return; }
      const k = keys.findIndex((_, i) => inBox(q, row(i).x, row(i).y, 164, 44));
      if (k < 0 || s.card[s.turn][keys[k]] !== undefined) return;
      s.card[s.turn][keys[k]] = yazyValue(keys[k], s.dice);
      s.score = [total(s, 0), total(s, 1)];
      s.busy = 0.7;
    },
    after(s) {
      Object.assign(s, { dice: [], hold: [], rolls: 3, turn: 1 - s.turn });
      if ([0, 1].every((side) => Object.keys(s.card[side]).length === keys.length)) finish(s, better(s));
    },
    draw(ctx, s, names, side) {
      const mine = side === s.turn;
      say(ctx, `${mine ? 'Your turn' : whoPlays(ctx, s, names)} · You ${s.score[side]} : ${s.score[1 - side]} ${names[1 - side]}`, W / 2, 42, 17);
      keys.forEach((key, i) => {
        const m = row(i);
        const got = s.card[side][key];
        box(ctx, m.x - 81, m.y - 20, 162, 40, 10, got !== undefined ? SOFT[side] : '#fff');
        say(ctx, LINES[key][0], m.x - 30, m.y, 16);
        if (got !== undefined) say(ctx, String(got), m.x + 36, m.y, 21); else if (mine && s.dice.length) { ctx.globalAlpha = 0.45; say(ctx, String(yazyValue(key, s.dice)), m.x + 36, m.y, 19); ctx.globalAlpha = 1; }
        ctx.globalAlpha = 0.6; say(ctx, String(s.card[1 - side][key] ?? '·'), m.x + 66, m.y, 13); ctx.globalAlpha = 1;
      });
      range(5).forEach((i) => die(ctx, s.dice[i] || 0, 48 + i * 66, 492, 52, s.hold.includes(i)));
      button(ctx, s.rolls ? `Roll (${s.rolls} left)${s.dice.length ? ' · tap dice to keep' : ''}` : 'Pick a line above', W / 2, 578, 320, 50, mine && s.rolls > 0);
    }
  });
}
export const yazy = yazyGame(['1', '3', '6', 'three', 'full', 'low', 'yazy', 'any'], 'The short one, 8 rounds. Roll up to 3 times, tap dice to keep them, then pick a line.');
export const yazyclassic = yazyGame(Object.keys(LINES), 'The full one, 13 rounds. Roll up to 3 times, tap dice to keep them, then pick a line. 63 in the numbers gives 35 more.');

// ---- Sudoku together ----
const SUDO = grid(9, 9, 37, 268);
export const sudoku = table({
  info: { how: 'Tap an empty box, then a number. Right: 1 point. Wrong: no point. Then the other one plays. Most points wins.' },
  faces: true,
  make(s) {
    const digits = shuffle(s, range(9));
    const order = () => shuffle(s, range(3)).flatMap((b) => shuffle(s, range(3)).map((k) => b * 3 + k));
    const rows = order();
    const cols = order();
    s.sol = rows.flatMap((r) => cols.map((c) => digits[(r * 3 + Math.floor(r / 3) + c) % 9] + 1)).join('');
    s.open = shuffle(s, range(81)).slice(0, 31);
    s.by = {};
    s.sel = -1;
    s.say = '';
  },
  tap(s, q) {
    const i = cellAt(SUDO, q);
    if (i >= 0) { if (s.open.includes(i)) s.sel = i; return; }
    const n = Math.floor((q.x - 13) / 37.2) + 1;
    if (q.y < 455 || q.y > 535 || n < 1 || n > 9 || s.sel < 0) return;
    if (Number(s.sol[s.sel]) === n) { s.open = s.open.filter((k) => k !== s.sel); s.by[s.sel] = s.turn; s.score[s.turn] += 1; s.say = 'Right!'; } else s.say = `${n} is wrong here`;
    s.busy = 1;
  },
  after(s) { s.say = ''; s.sel = -1; s.turn = 1 - s.turn; if (!s.open.length) finish(s, better(s)); },
  draw(ctx, s, names, side) {
    say(ctx, s.say || (side === s.turn ? 'Your turn' : whoPlays(ctx, s, names)), W / 2, 62, 24, '#fff');
    plate(ctx, SUDO, INK, 4);
    range(81).forEach((i) => {
      const m = mid(SUDO, i);
      ctx.fillStyle = i === s.sel ? '#ffd23f' : s.by[i] !== undefined ? SOFT[s.by[i]] : (Math.floor(i / 27) + Math.floor(i % 9 / 3)) % 2 ? '#fff' : '#f0eaff';
      ctx.fillRect(m.x - 17.5, m.y - 17.5, 35, 35);
      if (!s.open.includes(i)) say(ctx, s.sol[i], m.x, m.y, 23);
    });
    range(9).forEach((n) => { box(ctx, 15 + n * 37.2, 462, 33, 52, 9, '#ffd23f'); say(ctx, String(n + 1), 31.5 + n * 37.2, 488, 25); });
    say(ctx, `You ${s.score[side]} : ${s.score[1 - side]} ${names[1 - side]} · ${s.open.length} open`, W / 2, 568, 18);
  }
});
