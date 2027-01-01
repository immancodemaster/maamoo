// Chess rules, pure. Used by the two-phone game (lib/games.js) and the same-phone game (arcade/games/chess.js).
// State is flat so Firestore can store it: { b: 64 characters from a8 to h1 ('.' is empty, capitals are white),
// t: 'w' | 'b', c: castling rights, e: en passant square or -1, h: half-moves since a pawn move or capture }.
// Pawns always become a queen. Not checked: the same position three times.
export const START = { b: 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR', t: 'w', c: 'KQkq', e: -1, h: 0 };

const STEPS = {
  n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]],
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]]
};
STEPS.q = STEPS.k = [...STEPS.b, ...STEPS.r];

export const colorOf = (p) => (p === '.' || !p ? null : p === p.toUpperCase() ? 'w' : 'b');
const other = (t) => (t === 'w' ? 'b' : 'w');
const at = (x, y) => (x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1);

function attacked(b, sq, by) {
  const x = sq % 8;
  const y = sq >> 3;
  const is = (i, kind) => i >= 0 && b[i] === (by === 'w' ? kind.toUpperCase() : kind);
  const pawnRow = by === 'w' ? y + 1 : y - 1;
  if (is(at(x - 1, pawnRow), 'p') || is(at(x + 1, pawnRow), 'p')) return true;
  if (STEPS.n.some(([dx, dy]) => is(at(x + dx, y + dy), 'n'))) return true;
  if (STEPS.k.some(([dx, dy]) => is(at(x + dx, y + dy), 'k'))) return true;
  return ['b', 'r'].some((line) => STEPS[line].some(([dx, dy]) => {
    for (let n = 1; n < 8; n += 1) {
      const i = at(x + dx * n, y + dy * n);
      if (i < 0) return false;
      if (b[i] !== '.') return is(i, line) || is(i, 'q');
    }
    return false;
  }));
}

export const inCheck = (s, color = s.t) => attacked(s.b, s.b.indexOf(color === 'w' ? 'K' : 'k'), other(color));

function rawMoves(s, from) {
  const { b, t } = s;
  const p = b[from];
  const kind = p.toLowerCase();
  const x = from % 8;
  const y = from >> 3;
  const out = [];
  if (kind === 'p') {
    const dir = t === 'w' ? -1 : 1;
    const one = at(x, y + dir);
    if (one >= 0 && b[one] === '.') {
      out.push(one);
      const two = at(x, y + 2 * dir);
      if (y === (t === 'w' ? 6 : 1) && b[two] === '.') out.push(two);
    }
    [x - 1, x + 1].forEach((nx) => {
      const i = at(nx, y + dir);
      if (i >= 0 && (colorOf(b[i]) === other(t) || i === s.e)) out.push(i);
    });
    return out;
  }
  const reach = kind === 'n' || kind === 'k' ? 1 : 7;
  STEPS[kind].forEach(([dx, dy]) => {
    for (let n = 1; n <= reach; n += 1) {
      const i = at(x + dx * n, y + dy * n);
      if (i < 0 || colorOf(b[i]) === t) break;
      out.push(i);
      if (b[i] !== '.') break;
    }
  });
  if (kind === 'k') {
    const home = t === 'w' ? 60 : 4;
    const safe = (i) => !attacked(b, i, other(t));
    const has = (side) => s.c.includes(t === 'w' ? side.toUpperCase() : side);
    if (from === home && safe(home)) {
      if (has('k') && b[home + 1] === '.' && b[home + 2] === '.' && safe(home + 1)) out.push(home + 2);
      if (has('q') && b[home - 1] === '.' && b[home - 2] === '.' && b[home - 3] === '.' && safe(home - 1)) out.push(home - 2);
    }
  }
  return out;
}

const LOSES = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };

// Plays a move without checking that it is legal.
function play(s, from, to) {
  const b = [...s.b];
  const p = b[from];
  const kind = p.toLowerCase();
  const capture = b[to] !== '.';
  b[to] = p;
  b[from] = '.';
  if (kind === 'p') {
    if (to === s.e) b[to + (s.t === 'w' ? 8 : -8)] = '.';
    if (to < 8) b[to] = 'Q';
    if (to > 55) b[to] = 'q';
  }
  if (kind === 'k' && Math.abs(to - from) === 2) {
    const [rookFrom, rookTo] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
    b[rookTo] = b[rookFrom];
    b[rookFrom] = '.';
  }
  const lost = (LOSES[from] || '') + (LOSES[to] || '');
  return {
    b: b.join(''),
    t: other(s.t),
    c: [...s.c].filter((r) => !lost.includes(r)).join(''),
    e: kind === 'p' && Math.abs(to - from) === 16 ? (from + to) / 2 : -1,
    h: kind === 'p' || capture ? 0 : s.h + 1
  };
}

export function legalFrom(s, from) {
  if (colorOf(s.b[from]) !== s.t) return [];
  return rawMoves(s, from).filter((to) => !inCheck(play(s, from, to), s.t));
}

export const allMoves = (s) => [...s.b].flatMap((_, from) => legalFrom(s, from).map((to) => [from, to]));

// The next state, or null when the move is not legal.
export const chessMove = (s, from, to) => (legalFrom(s, from).includes(to) ? play(s, from, to) : null);

// null while the game goes on, else { winner: 'w' | 'b' | null, why }.
export function chessEnd(s) {
  if (!allMoves(s).length) return inCheck(s) ? { winner: other(s.t), why: 'Checkmate' } : { winner: null, why: 'No legal move' };
  if (s.h >= 100) return { winner: null, why: '50 moves with no capture' };
  const left = s.b.replace(/[.kK]/g, '');
  if (!left || /^[bBnN]$/.test(left)) return { winner: null, why: 'Not enough pieces to win' };
  return null;
}

// Our own piece shapes on a 24 x 24 grid, as SVG paths.
const BASE = 'M5 21v-2.2h14V21z';
export const PIECE_PATHS = {
  p: `${BASE}M8 18c1-2 2.2-3.6 2.4-6.2H8.8V10h1.3a3.6 3.6 0 1 1 3.8 0h1.3v1.8h-1.6c.2 2.6 1.4 4.2 2.4 6.2z`,
  r: `${BASE}M7.5 18l.8-8.5H6.5V4h2.6v2h1.7V4h2.4v2h1.7V4h2.6v5.5h-1.8l.8 8.5z`,
  n: `${BASE}M7.5 18c0-3.4 3.2-4.6 3.6-7.2-1.4 1-2.6 1.3-3.8 2.4L5 11.400c.9-2.600 2-5 4.200-6.400L9 2.800l2.600 1.400c4.400.3 6.400 4 6.100 8.300-.1 2-.7 3.700-.7 5.500z`,
  b: `${BASE}M8 18c.6-1.200 1.400-2 1.600-3.200C7.600 13.500 7 12 7 10.400c0-2.400 2-4.400 3.700-5.900a1.700 1.700 0 1 1 2.600 0C15 6 17 8 17 10.400c0 1.600-.6 3.100-2.600 4.400.2 1.200 1 2 1.600 3.200z`,
  q: `${BASE}M7.300 18L4.500 7.500l4 3.500L9.300 5l2.700 5 2.700-5 .8 6 4-3.500L16.700 18z`,
  k: `${BASE}M8 18L5.500 11.500C5 9 8.500 7.300 11 9.200V6.800H9V5h2V3h2v2h2v1.800h-2v2.400c2.500-1.900 6-.2 5.500 2.300L16 18z`
};
export const PIECE_NAMES = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };
