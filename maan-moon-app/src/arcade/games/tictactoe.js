import { ticTacToeWinner } from '../../lib/games.js';
import { box, canRead, circle, COLORS, H, halves, INK, stick, textFor, turnLines, W } from '../core.js';

const TARGET = 3;
const SIZE = 100;
const X0 = W / 2 - 1.5 * SIZE;
const Y0 = H / 2 - 1.5 * SIZE;

export default {
  id: 'tictactoe', title: 'Tic Tac Toe', emoji: '❌', live: false,
  how: 'Tap a box. Three in a row wins the round. First to 3 rounds wins.',
  create(starter = 0) { return { score: [0, 0], winner: null, board: Array(9).fill(null), turn: starter, first: starter, over: 0, note: null }; },
  down(s, p) {
    if (s.over) return;
    const col = Math.floor((p.x - X0) / SIZE);
    const row = Math.floor((p.y - Y0) / SIZE);
    if (col < 0 || col > 2 || row < 0 || row > 2 || s.board[row * 3 + col] !== null) return;
    s.board[row * 3 + col] = s.turn ? 'O' : 'X';
    s.turn = 1 - s.turn;
    const mark = ticTacToeWinner(s.board);
    if (!mark && !s.board.every(Boolean)) return;
    s.over = 1.4;
    s.note = mark ? (mark === 'X' ? 0 : 1) : 'draw';
    if (mark) { s.score[s.note] += 1; if (s.score[s.note] >= TARGET) s.winner = s.note; }
  },
  step(s, dt) {
    if (!s.over || s.winner !== null) return;
    s.over = Math.max(0, s.over - dt);
    if (s.over) return;
    s.first = 1 - s.first;
    Object.assign(s, { board: Array(9).fill(null), turn: s.first, note: null });
  },
  draw(ctx, s, names) {
    halves(ctx);
    for (let i = 0; i < 9; i += 1) {
      const x = X0 + (i % 3) * SIZE;
      const y = Y0 + Math.floor(i / 3) * SIZE;
      box(ctx, x + 4, y + 4, SIZE - 8, SIZE - 8, 18, '#fff');
      if (s.board[i] === 'X') {
        stick(ctx, x + 32, y + 32, x + SIZE - 32, y + SIZE - 32, COLORS[0], 13);
        stick(ctx, x + SIZE - 32, y + 32, x + 32, y + SIZE - 32, COLORS[0], 13);
      } else if (s.board[i] === 'O') { circle(ctx, x + SIZE / 2, y + SIZE / 2, 21, null, INK, 18); circle(ctx, x + SIZE / 2, y + SIZE / 2, 21, null, COLORS[1], 12); };
    }
    const line1 = (side) => (!canRead(ctx, side) ? names[side] : s.note === 'draw' ? 'Draw!' : s.note !== null ? (s.note === side ? 'You got this round!' : `${names[1 - side]} got this round`) : s.turn === side ? 'Your turn' : `${names[1 - side]} is thinking…`);
    turnLines(ctx, [line1(0), line1(1)], s.note === null ? s.turn : s.note, 110);
    [0, 1].filter((side) => canRead(ctx, side)).forEach((side) => textFor(ctx, side, `${s.score[side]} - ${s.score[1 - side]}`, W / 2, side ? 60 : H - 60, 34, COLORS[side]));
  }
};
