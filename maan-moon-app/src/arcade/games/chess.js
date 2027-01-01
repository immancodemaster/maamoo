import { chessEnd, chessMove, colorOf, inCheck, legalFrom, PIECE_PATHS, START } from '../../lib/chess.js';
import { box, canRead, circle, COLORS, H, halves, INK, turnLines, upFor, W } from '../core.js';

const CELL = 44;
const X0 = (W - CELL * 8) / 2;
const Y0 = (H - CELL * 8) / 2;
let shapes = null;

// White is whoever starts. The board stays turned to the player at the bottom.
export default {
  id: 'chess', title: 'Chess', emoji: '♟️', live: false,
  how: 'Tap a piece, then tap where it goes. Take the king to win. A pawn that reaches the end becomes a queen.',
  create(starter = 0) { return { score: [0, 0], winner: null, white: starter, pos: START, pick: null, last: null, note: '' }; },
  turn: (s) => (s.pos.t === 'w' ? s.white : 1 - s.white),
  square(s, x, y) { const i = y * 8 + x; return s.white ? 63 - i : i; },
  down(s, p) {
    const x = Math.floor((p.x - X0) / CELL);
    const y = Math.floor((p.y - Y0) / CELL);
    if (x < 0 || x > 7 || y < 0 || y > 7) { s.pick = null; return; }
    const sq = this.square(s, x, y);
    const next = s.pick === null ? null : chessMove(s.pos, s.pick, sq);
    if (!next) { s.pick = colorOf(s.pos.b[sq]) === s.pos.t && s.pick !== sq ? sq : null; return; }
    s.last = [s.pick, sq];
    s.pick = null;
    s.pos = next;
    const end = chessEnd(next);
    if (!end) return;
    s.note = end.why;
    s.winner = end.winner ? (end.winner === 'w' ? s.white : 1 - s.white) : 'draw';
  },
  step() {},
  draw(ctx, s, names) {
    shapes ||= Object.fromEntries(Object.entries(PIECE_PATHS).map(([k, d]) => [k, new Path2D(d)]));
    halves(ctx);
    box(ctx, X0 - 2, Y0 - 6, CELL * 8 + 4, CELL * 8 + 12, 8, '#ffd23f');
    const targets = s.pick === null ? [] : legalFrom(s.pos, s.pick);
    const check = inCheck(s.pos);
    for (let i = 0; i < 64; i += 1) {
      const col = i % 8;
      const row = i >> 3;
      const x = X0 + col * CELL;
      const y = Y0 + row * CELL;
      const sq = this.square(s, col, row);
      const p = s.pos.b[sq];
      ctx.fillStyle = (col + row) % 2 ? '#a98bea' : '#fff6dc';
      ctx.fillRect(x, y, CELL, CELL);
      if (sq === s.pick || s.last?.includes(sq)) { ctx.fillStyle = 'rgba(242,193,78,.55)'; ctx.fillRect(x, y, CELL, CELL); }
      if (check && p.toLowerCase() === 'k' && colorOf(p) === s.pos.t) { ctx.fillStyle = 'rgba(214,69,61,.6)'; ctx.fillRect(x, y, CELL, CELL); }
      if (p !== '.') {
        const side = colorOf(p) === 'w' ? s.white : 1 - s.white;
        ctx.save();
        ctx.translate(x + CELL / 2, y + CELL / 2);
        if (upFor(ctx, side) < 0) ctx.rotate(Math.PI);
        ctx.scale(1.65, 1.65);
        ctx.translate(-12, -12);
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = INK;
        ctx.stroke(shapes[p.toLowerCase()]);
        ctx.fillStyle = COLORS[side];
        ctx.fill(shapes[p.toLowerCase()]);
        ctx.restore();
      }
      if (targets.includes(sq)) circle(ctx, x + CELL / 2, y + CELL / 2, p === '.' ? 7 : 19, p === '.' ? 'rgba(43,35,64,.4)' : null, p === '.' ? null : 'rgba(43,35,64,.5)', 4);
    }
    const turn = this.turn(s);
    const say = (side) => (!canRead(ctx, side) ? names[side] : turn === side ? (check ? 'Check! Save your king' : 'Your turn') : `${names[turn]} is thinking…`);
    turnLines(ctx, [say(0), say(1)], turn, 100);
  }
};
