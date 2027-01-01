// Board games on one shared table, played in turns.
import { box, circle, COLORS, INK, line, SOFT, stick, W } from '../core.js';
import { cellAt, critter, finish, grid, mid, pic, plate, pick, range, rowOf, say, shuffle, table } from '../kit.js';
import { ticTacToeWinner } from '../../lib/games.js';
import { legalPits, newBoard, settle, sow } from '../../lib/pallanguzhi.js';

const disc = (ctx, { x, y }, r, side) => circle(ctx, x, y, r, COLORS[side]);
const countOf = (board, side) => board.filter((v) => v === side).length;

const FOUR = grid(7, 6, 48);
export const fourrow = table({
  upright: true,
  info: { how: 'Tap a column to drop your coin. Four in a row wins.' },
  make(s) { s.board = Array(42).fill(null); s.last = -1; },
  tap(s, q) {
    const c = Math.floor((q.x - FOUR.x) / FOUR.size);
    if (c < 0 || c > 6) return;
    for (let r = 5; r >= 0; r -= 1) {
      if (s.board[r * 7 + c] !== null) continue;
      s.last = r * 7 + c;
      s.board[s.last] = s.turn;
      if (rowOf(s.board, 7, 6, 4) !== null) finish(s, s.turn);
      else if (!s.board.includes(null)) finish(s, 'draw');
      s.turn = 1 - s.turn;
      return;
    }
  },
  draw(ctx, s) {
    plate(ctx, FOUR, '#ffd23f', 10);
    s.board.forEach((v, i) => { const m = mid(FOUR, i); circle(ctx, m.x, m.y, 19, v === null ? '#fff3c4' : COLORS[v]); if (i === s.last) circle(ctx, m.x, m.y, 8, '#fff', INK, 2); });
  }
});

const FIVE = grid(11, 11, 31);
export const fiverow = table({
  info: { how: 'Take turns to put a stone. Five in a row wins.' },
  make(s) { s.board = Array(121).fill(null); s.last = -1; },
  tap(s, q) {
    const i = cellAt(FIVE, q);
    if (i < 0 || s.board[i] !== null) return;
    s.board[i] = s.turn;
    s.last = i;
    if (rowOf(s.board, 11, 11, 5) !== null) finish(s, s.turn);
    else if (!s.board.includes(null)) finish(s, 'draw');
    s.turn = 1 - s.turn;
  },
  draw(ctx, s) {
    plate(ctx, FIVE, '#f1c389', 6);
    range(11).forEach((i) => {
      const a = FIVE.x + (i + 0.5) * 31;
      const b = FIVE.y + (i + 0.5) * 31;
      line(ctx, a, FIVE.y + 15, a, FIVE.y + 325, 'rgba(37,27,59,.35)', 1.5);
      line(ctx, FIVE.x + 15, b, FIVE.x + 325, b, 'rgba(37,27,59,.35)', 1.5);
    });
    s.board.forEach((v, i) => { if (v !== null) { disc(ctx, mid(FIVE, i), 12, v); if (i === s.last) circle(ctx, mid(FIVE, i).x, mid(FIVE, i).y, 4, '#fff'); } });
  }
});

const ULT = grid(9, 9, 37);
const small = (i) => ({ big: Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3), spot: Math.floor(i / 9) % 3 * 3 + i % 3 });
export const ultimate = table({
  info: { how: 'Your box decides which board the other one plays in next. Win three small boards in a row.' },
  make(s) { s.board = Array(81).fill(null); s.big = Array(9).fill(null); s.next = -1; },
  tap(s, q) {
    const i = cellAt(ULT, q);
    if (i < 0) return;
    const { big, spot } = small(i);
    if (s.board[i] !== null || s.big[big] !== null || (s.next >= 0 && s.next !== big)) return;
    s.board[i] = s.turn;
    const mini = range(9).map((k) => s.board[Math.floor(big / 3) * 27 + big % 3 * 3 + Math.floor(k / 3) * 9 + k % 3]);
    const won = ticTacToeWinner(mini.map((v) => (v === null ? null : v + 1)));
    if (won) s.big[big] = won - 1; else if (!mini.includes(null)) s.big[big] = 2;
    const all = ticTacToeWinner(s.big.map((v) => (v === 0 || v === 1 ? v + 1 : null)));
    if (all) finish(s, all - 1); else if (!s.big.includes(null)) finish(s, 'draw');
    s.next = s.big[spot] === null ? spot : -1;
    s.turn = 1 - s.turn;
  },
  draw(ctx, s) {
    plate(ctx, ULT, INK, 4);
    range(81).forEach((i) => {
      const m = mid(ULT, i);
      const { big } = small(i);
      box(ctx, m.x - 17, m.y - 17, 34, 34, 7, s.big[big] === null && (s.next < 0 || s.next === big) ? '#fff6cf' : '#cfc8e0');
      const v = s.board[i];
      if (v === 0) { stick(ctx, m.x - 7, m.y - 7, m.x + 7, m.y + 7, COLORS[0], 4); stick(ctx, m.x + 7, m.y - 7, m.x - 7, m.y + 7, COLORS[0], 4); }
      if (v === 1) circle(ctx, m.x, m.y, 8, null, COLORS[1], 5);
    });
    s.big.forEach((v, b) => {
      const x = ULT.x + (b % 3 + 0.5) * 111;
      const y = ULT.y + (Math.floor(b / 3) + 0.5) * 111;
      if (b % 3) line(ctx, x - 55.5, y - 50, x - 55.5, y + 50, INK, 5);
      if (b > 2) line(ctx, x - 50, y - 55.5, x + 50, y - 55.5, INK, 5);
      if (v === 0) { stick(ctx, x - 32, y - 32, x + 32, y + 32, COLORS[0], 15); stick(ctx, x + 32, y - 32, x - 32, y + 32, COLORS[0], 15); }
      if (v === 1) { circle(ctx, x, y, 35, null, INK, 20); circle(ctx, x, y, 35, null, COLORS[1], 14); }
    });
  }
});

const EIGHT = grid(8, 8, 42);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function flips(board, i, side) {
  if (board[i] !== null) return [];
  return DIRS.flatMap(([dx, dy]) => {
    const run = [];
    let c = i % 8 + dx;
    let r = Math.floor(i / 8) + dy;
    while (c >= 0 && r >= 0 && c < 8 && r < 8 && board[r * 8 + c] === 1 - side) { run.push(r * 8 + c); c += dx; r += dy; }
    return c >= 0 && r >= 0 && c < 8 && r < 8 && board[r * 8 + c] === side ? run : [];
  });
}
const canFlip = (b, side) => b.some((_, i) => flips(b, i, side).length);
export const reversi = table({
  info: { how: 'Trap the other colour between two of yours to flip it. Most stones at the end wins.' },
  make(s) { s.board = Array(64).fill(null); s.board[27] = s.board[36] = 1; s.board[28] = s.board[35] = 0; },
  tap(s, q) {
    const i = cellAt(EIGHT, q);
    const hit = i < 0 ? [] : flips(s.board, i, s.turn);
    if (!hit.length) return;
    [i, ...hit].forEach((k) => { s.board[k] = s.turn; });
    s.score = [countOf(s.board, 0), countOf(s.board, 1)];
    if (canFlip(s.board, 1 - s.turn)) s.turn = 1 - s.turn;
    else if (!canFlip(s.board, s.turn)) finish(s, s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
  },
  note: (s, side) => String(countOf(s.board, side)),
  draw(ctx, s) {
    plate(ctx, EIGHT, '#2fae77');
    s.board.forEach((v, i) => {
      const m = mid(EIGHT, i);
      box(ctx, m.x - 20, m.y - 20, 40, 40, 6, 'rgba(255,255,255,.18)');
      if (v !== null) disc(ctx, m, 16, v); else if (flips(s.board, i, s.turn).length) circle(ctx, m.x, m.y, 5, 'rgba(255,255,255,.8)');
    });
  }
});

// Checkers: value = side for a man, side + 2 for a king. Side 0 walks up. Taking is a must.
function steps(board, i, onlyTakes) {
  const v = board[i];
  const side = v % 2;
  const c = i % 8;
  const r = Math.floor(i / 8);
  const out = [];
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([dx, dy]) => {
    if (v < 2 && dy !== (side ? 1 : -1)) return;
    const at = (k) => (c + dx * k < 0 || c + dx * k > 7 || r + dy * k < 0 || r + dy * k > 7 ? undefined : (r + dy * k) * 8 + c + dx * k);
    const one = at(1);
    const two = at(2);
    if (one === undefined) return;
    if (board[one] === null) { if (!onlyTakes) out.push({ to: one }); } else if (board[one] % 2 !== side && two !== undefined && board[two] === null) out.push({ to: two, take: one });
  });
  return out.some((m) => m.take !== undefined) ? out.filter((m) => m.take !== undefined) : out;
}
export function checkerMoves(s) {
  const mine = range(64).filter((i) => s.board[i] !== null && s.board[i] % 2 === s.turn && (s.chain === null || s.chain === i));
  const all = mine.flatMap((from) => steps(s.board, from, s.chain !== null).map((m) => ({ from, ...m })));
  return all.some((m) => m.take !== undefined) ? all.filter((m) => m.take !== undefined) : all;
}
export const checkers = table({
  info: { how: 'Tap your piece, then where it goes. Jump over pieces to take them. You must take when you can.' },
  make(s) { s.board = range(64).map((i) => { const r = Math.floor(i / 8); return (i + r) % 2 ? (r < 3 ? 1 : r > 4 ? 0 : null) : null; }); s.sel = null; s.chain = null; s.quiet = 0; },
  tap(s, q) {
    const i = cellAt(EIGHT, q);
    const moves = checkerMoves(s);
    const m = moves.find((k) => k.from === s.sel && k.to === i);
    if (!m) { s.sel = moves.some((k) => k.from === i) ? i : s.chain; return; }
    s.board[i] = s.board[m.from];
    s.board[m.from] = null;
    s.quiet = m.take === undefined ? s.quiet + 1 : 0;
    const row = Math.floor(i / 8);
    const crowned = s.board[i] < 2 && row === (s.turn ? 7 : 0);
    if (crowned) s.board[i] += 2;
    s.sel = s.chain = null;
    if (m.take !== undefined) {
      s.board[m.take] = null;
      s.score[s.turn] += 1;
      if (!crowned && steps(s.board, i, true).some((k) => k.take !== undefined)) { s.sel = s.chain = i; return; }
    }
    s.turn = 1 - s.turn;
    if (!checkerMoves(s).length) finish(s, 1 - s.turn); else if (s.quiet > 50) finish(s, 'draw');
  },
  note: (s, side) => `took ${s.score[side]}`,
  draw(ctx, s) {
    plate(ctx, EIGHT, INK, 5);
    const moves = checkerMoves(s);
    s.board.forEach((v, i) => {
      const m = mid(EIGHT, i);
      ctx.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#c98a55' : '#ffe9c9';
      ctx.fillRect(m.x - 21, m.y - 21, 42, 42);
      if (s.sel === i) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(m.x - 21, m.y - 21, 42, 42); }
      if (v !== null) { disc(ctx, m, 16, v % 2); if (v > 1) pic(ctx, '👑', m.x, m.y, 18); else circle(ctx, m.x, m.y, 9, null, 'rgba(255,255,255,.7)', 2); }
      if (moves.some((k) => k.from === s.sel && k.to === i)) circle(ctx, m.x, m.y, 7, '#fff', INK, 2);
    });
  }
});

const DOT = grid(5, 5, 62);
const edgesOf = (b) => { const r = Math.floor(b / 5); const c = b % 5; return [`h${r}${c}`, `h${r + 1}${c}`, `v${r}${c}`, `v${r}${c + 1}`]; };
export const dots = table({
  info: { how: 'Tap between two dots to draw a line. Close a box to keep it and play again. Most boxes wins.' },
  make(s) { s.lines = {}; s.boxes = Array(25).fill(null); s.last = ''; },
  tap(s, q) {
    const x = (q.x - DOT.x) / 62;
    const y = (q.y - DOT.y) / 62;
    const dv = Math.abs(x - Math.round(x));
    const dh = Math.abs(y - Math.round(y));
    const key = dh < dv ? `h${Math.round(y)}${Math.floor(x)}` : `v${Math.floor(y)}${Math.round(x)}`;
    if (!/^(h[0-5][0-4]|v[0-4][0-5])$/.test(key) || Math.min(dv, dh) > 0.36 || s.lines[key] !== undefined) return;
    s.lines[key] = s.turn;
    s.last = key;
    const closed = range(25).filter((b) => s.boxes[b] === null && edgesOf(b).every((e) => s.lines[e] !== undefined));
    closed.forEach((b) => { s.boxes[b] = s.turn; s.score[s.turn] += 1; });
    if (!s.boxes.includes(null)) finish(s, s.score[0] > s.score[1] ? 0 : 1);
    else if (!closed.length) s.turn = 1 - s.turn;
  },
  note: (s, side) => `boxes: ${s.score[side]}`,
  draw(ctx, s) {
    plate(ctx, DOT, '#fff', 18);
    s.boxes.forEach((v, i) => { if (v !== null) { const m = mid(DOT, i); box(ctx, m.x - 27, m.y - 27, 54, 54, 8, SOFT[v]); critter(ctx, m.x, m.y + 2, 15, COLORS[v]); } });
    range(6).forEach((r) => range(6).forEach((c) => {
      const x = DOT.x + c * 62;
      const y = DOT.y + r * 62;
      [[`h${r}${c}`, 62, 0, c < 5], [`v${r}${c}`, 0, 62, r < 5]].forEach(([k, dx, dy, ok]) => {
        if (!ok) return;
        if (s.lines[k] === undefined) line(ctx, x + dx * 0.2, y + dy * 0.2, x + dx * 0.8, y + dy * 0.8, '#ddd6ea', 4);
        else line(ctx, x, y, x + dx, y + dy, k === s.last ? INK : COLORS[s.lines[k]], 7);
      });
    }));
    range(36).forEach((i) => circle(ctx, DOT.x + i % 6 * 62, DOT.y + Math.floor(i / 6) * 62, 7, INK));
  }
});

const WARS = grid(6, 6, 56);
const nextTo = (i) => [i % 6 ? i - 1 : -1, i % 6 < 5 ? i + 1 : -1, i - 6, i + 6].filter((k) => k >= 0 && k < 36);
export const colorwars = table({
  info: { how: 'Tap your own box to add a dot. At 4 dots it bursts and takes the boxes around it. Take them all.' },
  make(s) { s.cells = range(36).map(() => ({ n: 0, o: null })); s.moves = 0; },
  tap(s, q) {
    const i = cellAt(WARS, q);
    if (i < 0) return;
    const c = s.cells[i];
    if (s.moves < 2 ? c.o !== null : c.o !== s.turn) return;
    c.o = s.turn;
    c.n += s.moves < 2 ? 3 : 1;
    s.moves += 1;
    s.busy = 0.25;
  },
  after(s) {
    const full = range(36).filter((i) => s.cells[i].n >= 4);
    full.forEach((i) => { s.cells[i].n -= 4; if (!s.cells[i].n) s.cells[i].o = null; nextTo(i).forEach((k) => { s.cells[k].n += 1; s.cells[k].o = s.turn; }); });
    s.score = [0, 1].map((side) => s.cells.filter((c) => c.o === side).length);
    if (s.moves > 1 && !s.score[1 - s.turn]) { finish(s, s.turn); return; }
    if (full.length) { s.busy = 0.22; return; }
    s.turn = 1 - s.turn;
    if (s.moves > 300) finish(s, s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
  },
  note: (s, side) => `boxes: ${s.score[side]}`,
  draw(ctx, s) {
    plate(ctx, WARS, INK, 5);
    s.cells.forEach((c, i) => {
      const m = mid(WARS, i);
      box(ctx, m.x - 25, m.y - 25, 50, 50, 12, c.o === null ? '#fff' : SOFT[c.o]);
      if (c.o === null) return;
      circle(ctx, m.x, m.y, 19, COLORS[c.o]);
      const at = [[], [[0, 0]], [[-6, 0], [6, 0]], [[0, -6], [-6, 5], [6, 5]], [[-6, -6], [6, -6], [-6, 6], [6, 6]]][Math.min(4, c.n)];
      at.forEach(([x, y]) => circle(ctx, m.x + x, m.y + y, 4, '#fff'));
    });
  }
});

const CARD = grid(4, 6, 74);
const ANIMALS = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵', '🦁', '🐷', '🐥', '🦄'];
export const pairs = table({
  info: { how: 'Turn two cards. A pair is yours and you play again. Most pairs wins.' },
  make(s) { s.cards = shuffle(s, [...ANIMALS, ...ANIMALS]); s.owner = Array(24).fill(null); s.open = []; },
  tap(s, q) {
    const i = cellAt(CARD, q);
    if (i < 0 || s.owner[i] !== null || s.open.includes(i)) return;
    s.open.push(i);
    if (s.open.length === 2) s.busy = 0.9;
  },
  after(s) {
    const [a, b] = s.open;
    s.open = [];
    if (s.cards[a] !== s.cards[b]) { s.turn = 1 - s.turn; return; }
    s.owner[a] = s.owner[b] = s.turn;
    s.score[s.turn] += 1;
    if (!s.owner.includes(null)) finish(s, s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
  },
  note: (s, side) => `pairs: ${s.score[side]}`,
  draw(ctx, s) {
    s.cards.forEach((c, i) => {
      const m = mid(CARD, i);
      const shown = s.open.includes(i) || s.owner[i] !== null;
      box(ctx, m.x - 32, m.y - 32, 64, 64, 13, s.owner[i] !== null ? SOFT[s.owner[i]] : shown ? '#fff' : '#b79bff');
      if (shown) pic(ctx, c, m.x, m.y, 38); else say(ctx, '?', m.x, m.y, 30, '#fff');
    });
  }
});

// Mancala: pits 0-5 side 0 (left to right), 6 store 0, 7-12 side 1 (right to left), 13 store 1.
const pitAt = (i) => (i === 6 ? { x: 318, y: 320 } : i === 13 ? { x: 42, y: 320 } : i < 6 ? { x: 92 + i * 35.5, y: 372 } : { x: 92 + (12 - i) * 35.5, y: 268 });
export function sowMancala(pits, from, side) {
  const p = [...pits];
  let hand = p[from];
  let at = from;
  p[from] = 0;
  while (hand) { at = (at + 1) % 14; if (at === (side ? 6 : 13)) continue; p[at] += 1; hand -= 1; }
  const own = side ? at > 6 && at < 13 : at < 6;
  if (own && p[at] === 1 && p[12 - at]) { p[side ? 13 : 6] += 1 + p[12 - at]; p[at] = 0; p[12 - at] = 0; }
  return { pits: p, again: at === (side ? 13 : 6) };
}
export const mancala = table({
  info: { how: 'Tap one of your bowls to drop its seeds one by one. End in your big bowl to play again. Most seeds wins.' },
  make(s) { s.pits = range(14).map((i) => (i % 7 === 6 ? 0 : 4)); s.last = -1; },
  tap(s, q) {
    const i = range(14).find((k) => k % 7 !== 6 && Math.hypot(pitAt(k).x - q.x, pitAt(k).y - q.y) < 30 && Math.floor(k / 7) === s.turn && s.pits[k]);
    if (i === undefined) return;
    const next = sowMancala(s.pits, i, s.turn);
    s.pits = next.pits;
    s.last = i;
    if (!next.again) s.turn = 1 - s.turn;
    const left = [0, 1].map((k) => s.pits.slice(k * 7, k * 7 + 6).reduce((a, b) => a + b, 0));
    if (!left[0] || !left[1]) {
      [0, 1].forEach((k) => { for (let j = k * 7; j < k * 7 + 6; j += 1) s.pits[j] = 0; s.pits[k * 7 + 6] += left[k]; });
      finish(s, s.pits[6] === s.pits[13] ? 'draw' : s.pits[6] > s.pits[13] ? 0 : 1);
    }
    s.score = [s.pits[6], s.pits[13]];
  },
  edge: 130,
  note: (s, side) => `seeds: ${s.score[side]}`,
  draw(ctx, s) {
    box(ctx, 8, 222, 344, 196, 50, '#d9955b');
    s.pits.forEach((n, i) => {
      const m = pitAt(i);
      const store = i % 7 === 6;
      if (store) box(ctx, m.x - 24, m.y - 70, 48, 140, 24, '#a8673a'); else circle(ctx, m.x, m.y, 17, '#a8673a');
      if (!store && Math.floor(i / 7) === s.turn && n) circle(ctx, m.x, m.y, 20, null, COLORS[s.turn], 4);
      for (let k = 0; k < Math.min(n, store ? 20 : 7); k += 1) circle(ctx, m.x + Math.cos(k * 2.4) * (store ? 13 : 9) * (k ? 1 : 0), m.y + Math.sin(k * 2.4) * (store ? 4 + k * 2.4 : 9) * (k ? 1 : 0), 4.5, ['#ffd23f', '#ff8a5c', '#4fd68f', '#5fd0ff'][k % 4], INK, 1.5);
      say(ctx, String(n), m.x, store ? m.y : m.y + (i < 6 ? 36 : -36), store ? 26 : 19, '#fff');
    });
  }
});

// Pallanguzhi: pits 0 to 6 are the near row, 7 to 13 the far row, sown in a circle.
const shellAt = (i) => (i < 7 ? { x: 36 + i * 48, y: 362 } : { x: 36 + (13 - i) * 48, y: 278 });
export const pallanguzhi = table({
  info: { how: 'Tap a pit on your side to drop its shells one by one. If the pit after the last shell is empty, you win the shells after it. A pit with exactly 4 goes to its owner.' },
  make(s) { Object.assign(s, newBoard(), { last: -1 }); },
  tap(s, q) {
    const i = legalPits(s, s.turn).find((k) => Math.hypot(shellAt(k).x - q.x, shellAt(k).y - q.y) < 32);
    if (i === undefined) return;
    const { pits, won, over } = settle(sow(s, i), 1 - s.turn);
    Object.assign(s, { pits, won, last: i, score: [...won], turn: 1 - s.turn, n: (s.n || 0) + 1 });
    if (over || s.n > 300) finish(s, won[0] === won[1] ? 'draw' : won[0] > won[1] ? 0 : 1);
  },
  edge: 130,
  note: (s, side) => `won: ${s.won[side]}`,
  draw(ctx, s) {
    box(ctx, 6, 226, 348, 188, 40, '#c98444');
    s.pits.forEach((n, i) => {
      const m = shellAt(i);
      circle(ctx, m.x, m.y, 21, '#7c4a24');
      if (i === s.last) circle(ctx, m.x, m.y, 24, null, '#ffd23f', 4); else if (n && Math.floor(i / 7) === s.turn) circle(ctx, m.x, m.y, 24, null, COLORS[s.turn], 4);
      for (let k = 0; k < Math.min(n, 9); k += 1) { const a = k * 2.4; const d = k ? 6 + k : 0; circle(ctx, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 4.5, '#fff6e0', INK, 1.5); }
      say(ctx, String(n), m.x, m.y + (i < 7 ? 36 : -36), 18, '#fff');
    });
  }
});

// Barrier: walk to the far side; walls make the way longer but may never close it.
const BAR = grid(7, 7, 48);
const wallCuts = (w) => (w.d === 'h' ? [[w.i, w.i + 7], [w.i + 1, w.i + 8]] : [[w.i, w.i + 1], [w.i + 7, w.i + 8]]);
const isCut = (walls, a, b) => walls.some((w) => wallCuts(w).some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
const around = (walls, i) => [i % 7 ? i - 1 : -1, i % 7 < 6 ? i + 1 : -1, i - 7, i + 7].filter((k) => k >= 0 && k < 49 && !isCut(walls, i, k));
function wayOut(walls, from, side) {
  const seen = new Set([from]);
  const line1 = [from];
  while (line1.length) { const i = line1.shift(); if (Math.floor(i / 7) === (side ? 6 : 0)) return true; around(walls, i).forEach((k) => { if (!seen.has(k)) { seen.add(k); line1.push(k); } }); }
  return false;
}
export function barrierSteps(s, side = s.turn) {
  const [me, other] = [s.men[side], s.men[1 - side]];
  return around(s.walls, me).flatMap((k) => (k === other ? around(s.walls, other).filter((j) => j !== me) : [k]));
}
export const barrier = table({
  info: { how: 'Walk to the other side first. Tap a box to walk, or tap a gap between boxes to build a wall. 6 walls each.' },
  make(s) { s.men = [45, 3]; s.walls = []; s.left = [6, 6]; s.turns = 0; },
  tap(s, q) {
    const fx = (q.x - BAR.x) / 48;
    const fy = (q.y - BAR.y) / 48;
    const i = cellAt(BAR, q);
    if (i < 0) return;
    const near = (v) => Math.abs(v - Math.round(v));
    if (Math.min(near(fx), near(fy)) > 0.17 || !s.left[s.turn]) {
      if (!barrierSteps(s).includes(i)) return;
      s.men[s.turn] = i;
      if (Math.floor(i / 7) === (s.turn ? 6 : 0)) { finish(s, s.turn); return; }
    } else {
      const d = near(fy) < near(fx) ? 'h' : 'v';
      const c = d === 'h' ? Math.min(5, Math.floor(fx)) : Math.round(fx) - 1;
      const r = d === 'h' ? Math.round(fy) - 1 : Math.min(5, Math.floor(fy));
      if (c < 0 || r < 0 || c > 5 || r > 5) return;
      const w = { d, i: r * 7 + c, side: s.turn };
      const clash = s.walls.some((o) => o.i === w.i || (o.d === d && Math.abs(o.i - w.i) === (d === 'h' ? 1 : 7) && (d === 'v' || Math.floor(o.i / 7) === r)));
      const walls = [...s.walls, w];
      if (clash || !wayOut(walls, s.men[0], 0) || !wayOut(walls, s.men[1], 1)) return;
      s.walls = walls;
      s.left[s.turn] -= 1;
    }
    s.turn = 1 - s.turn;
    s.turns += 1;
    if (s.turns > 400) finish(s, 'draw');
  },
  note: (s, side) => `walls: ${s.left[side]}`,
  draw(ctx, s) {
    plate(ctx, BAR, '#7a5cc9');
    const go = barrierSteps(s);
    range(49).forEach((i) => { const m = mid(BAR, i); box(ctx, m.x - 20, m.y - 20, 40, 40, 9, i < 7 ? SOFT[0] : i > 41 ? SOFT[1] : '#fff'); if (go.includes(i)) circle(ctx, m.x, m.y, 7, COLORS[s.turn]); });
    s.walls.forEach((w) => { const x = BAR.x + (w.i % 7 + 1) * 48; const y = BAR.y + (Math.floor(w.i / 7) + 1) * 48; stick(ctx, w.d === 'h' ? x - 42 : x, w.d === 'h' ? y : y - 42, w.d === 'h' ? x + 42 : x, w.d === 'h' ? y : y + 42, '#ffd23f', 6); });
    s.men.forEach((i, side) => critter(ctx, mid(BAR, i).x, mid(BAR, i).y + 2, 15, COLORS[side], { up: side ? -1 : 1 }));
  }
});

// Pop it: pop as many bubbles as you like in ONE row. Whoever pops the last bubble loses.
const POP = grid(6, 6, 52, 300);
export const popit = table({
  info: { how: 'Pop any bubbles in one row, then press Done. Do not pop the last bubble!' },
  faces: true,
  make(s) { s.board = Array(36).fill(null); s.row = -1; },
  tap(s, q) {
    if (s.row >= 0 && q.y > 490) { s.turn = 1 - s.turn; s.row = -1; return; }
    const i = cellAt(POP, q);
    const r = Math.floor(i / 6);
    if (i < 0 || s.board[i] !== null || (s.row >= 0 && s.row !== r)) return;
    s.board[i] = s.turn;
    s.row = r;
    if (!s.board.includes(null)) finish(s, 1 - s.turn);
  },
  draw(ctx, s, names) {
    plate(ctx, POP, '#fff', 12);
    const RAIN = ['#ff6b6b', '#ff9f43', '#ffd23f', '#4fd68f', '#5fb4ff', '#b79bff'];
    s.board.forEach((v, i) => { const m = mid(POP, i); circle(ctx, m.x, m.y, 21, RAIN[Math.floor(i / 6)]); if (v === null) circle(ctx, m.x - 6, m.y - 7, 6, 'rgba(255,255,255,.75)'); else circle(ctx, m.x, m.y, 14, 'rgba(37,27,59,.28)'); });
    const mine = typeof ctx.viewer !== 'number' || ctx.viewer === s.turn;
    say(ctx, mine ? (s.row < 0 ? 'Your turn: pick a row' : 'More in this row?') : `${names[s.turn]} is popping…`, W / 2, 90, 22, '#fff');
    if (mine && s.row >= 0) { box(ctx, W / 2 - 80, 504, 160, 54, 16, '#4fd68f'); say(ctx, 'Done', W / 2, 531, 24, '#fff'); }
  }
});

// Guess the person: everyone in the crowd can be described by these yes/no marks.
const ASK = [['glasses', 'Glasses?'], ['hat', 'Hat?'], ['beard', 'Beard?'], ['dark', 'Dark hair?'], ['bow', 'Bow tie?'], ['smile', 'Smiling?']];
const CROWD = grid(4, 4, 76, 268);
export const person = table({
  info: { how: 'Who is hiding? Ask about the looks, then tap the face you think it is. Wrong guess: you lose your turn.' },
  faces: true,
  make(s) {
    s.crowd = shuffle(s, range(64)).slice(0, 16);
    s.secret = [pick(s, range(16)), pick(s, range(16))];
    s.down = [[], []];
    s.asked = [[], []];
    s.say = '';
  },
  tap(s, q) {
    const i = cellAt(CROWD, q);
    const secret = s.secret[s.turn];
    if (i >= 0) {
      if (s.down[s.turn].includes(i)) return;
      if (i === secret) { finish(s, s.turn); return; }
      s.down[s.turn].push(i);
      s.say = 'Not this one!';
    } else {
      const k = Math.floor((q.x - 18) / 108) + Math.floor((q.y - 440) / 52) * 3;
      if (q.y < 440 || q.y > 544 || k < 0 || k > 5 || s.asked[s.turn].includes(k)) return;
      s.asked[s.turn].push(k);
      const yes = s.crowd[secret] >> k & 1;
      s.say = `${ASK[k][1]} ${yes ? 'Yes!' : 'No!'}`;
      s.crowd.forEach((c, j) => { if ((c >> k & 1) !== yes && !s.down[s.turn].includes(j)) s.down[s.turn].push(j); });
    }
    s.busy = 1.5;
  },
  after(s) { s.turn = 1 - s.turn; s.say = ''; },
  draw(ctx, s, names, side) {
    const mine = side === s.turn;
    say(ctx, s.say && mine ? s.say : mine ? 'Who is it? Ask or tap a face' : `${names[s.turn]} is asking… ${s.say}`, W / 2, 84, 20, '#fff');
    s.crowd.forEach((c, i) => {
      const m = mid(CROWD, i);
      const off = s.down[side].includes(i);
      box(ctx, m.x - 34, m.y - 34, 68, 68, 12, off ? '#a79fc0' : '#fff');
      if (off) { say(ctx, '✕', m.x, m.y, 30, '#fff'); return; }
      const has = (k) => c >> k & 1;
      const hair = has(3) ? '#4a2c1a' : '#ffc94d';
      circle(ctx, m.x, m.y - 3, 23, hair);
      circle(ctx, m.x, m.y + 4, 19, ['#ffdcc2', '#c98a5e', '#8a5a3a'][c % 3]);
      if (has(2)) box(ctx, m.x - 12, m.y + 11, 24, 12, 6, hair);
      [-7, 7].forEach((x) => circle(ctx, m.x + x, m.y, 2.5, INK));
      if (has(0)) { [-7, 7].forEach((x) => circle(ctx, m.x + x, m.y, 6.5, null, INK, 2)); line(ctx, m.x - 1, m.y, m.x + 1, m.y, INK, 2); }
      if (has(5)) { ctx.beginPath(); ctx.arc(m.x, m.y + 8, 6, 0, Math.PI); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); } else line(ctx, m.x - 4, m.y + 12, m.x + 4, m.y + 12, INK, 2.5);
      if (has(1)) { box(ctx, m.x - 15, m.y - 32, 30, 15, 4, '#7a5cc9'); stick(ctx, m.x - 22, m.y - 16, m.x + 22, m.y - 16, '#7a5cc9', 3); }
      if (has(4)) pic(ctx, '🎀', m.x, m.y + 28, 17);
    });
    ASK.forEach(([, text], k) => { const used = s.asked[side].includes(k); box(ctx, 20 + k % 3 * 108, 444 + Math.floor(k / 3) * 52, 104, 44, 12, used ? '#d9d4e6' : '#ffd23f'); say(ctx, text, 72 + k % 3 * 108, 466 + Math.floor(k / 3) * 52, 16); });
    say(ctx, `${16 - s.down[side].length} left for you · ${16 - s.down[1 - side].length} for ${names[1 - side]}`, W / 2, 578, 16);
  }
});
