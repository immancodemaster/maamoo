// Pure two-player game logic. Players are partner slots: 'partnerA' | 'partnerB'.
// A game object lives inside a proposal or a casual game session in the couple document.

import { chessEnd, chessMove, START } from './chess.js';
import { legalPits, newBoard, ownerOf, settle, sow } from './pallanguzhi.js';

export const LUDO_FINISH = 20;
// Games played in turns; the others are one move each.
export const TURN_GAMES = ['tictactoe', 'ludo', 'pallanguzhi', 'chess'];

export const gameCatalog = [
  { type: 'rps', title: 'Stone Paper Scissors', emoji: '✊', choices: ['rock', 'paper', 'scissors'], mode: 'choice', blurb: 'Classic. Rock beats scissors.' },
  { type: 'dice', title: 'Lucky Dice', emoji: '🎲', choices: ['roll'], mode: 'roll', blurb: 'Higher roll wins.' },
  { type: 'cards', title: 'High Card', emoji: '🃏', choices: ['draw'], mode: 'draw', blurb: 'Higher card wins. King is boss.' },
  { type: 'number', title: 'Secret Number', emoji: '🔢', choices: ['1', '2', '3', '4', '5'], mode: 'choice', blurb: 'Closest to the secret number wins.' },
  { type: 'tictactoe', title: 'Tic Tac Toe', emoji: '❌', choices: [], mode: 'board', blurb: 'Three in a row. Take turns.' },
  { type: 'coin', title: 'Coin Toss Duel', emoji: '🪙', choices: ['heads', 'tails'], mode: 'choice', blurb: 'Call it right, win it.' },
  { type: 'quicktap', title: 'Quick Tap', emoji: '⚡', choices: ['tap'], mode: 'speed', blurb: 'First to tap wins. Be fast.' },
  { type: 'loveguess', title: 'Love Meter Guess', emoji: '💘', choices: ['25', '50', '75', '100'], mode: 'choice', blurb: 'Guess the love meter.' },
  { type: 'scramble', title: 'Word Scramble Race', emoji: '🔤', choices: ['cringe', 'cuddle', 'forever', 'silly'], mode: 'choice', blurb: 'Pick the hidden word.' },
  { type: 'memory', title: 'Memory Pair Duel', emoji: '🧠', choices: ['heart', 'ring', 'coffee', 'star'], mode: 'choice', blurb: 'Find the secret pair.' },
  { type: 'ludo', title: 'Ludo Race', emoji: '🏁', choices: ['roll'], mode: 'ludo', blurb: 'Race to square 20. Take turns.' },
  { type: 'pallanguzhi', title: 'Pallanguzhi', emoji: '🐚', choices: [], mode: 'pallanguzhi', blurb: 'The old shell game. Drop shells, win shells.' },
  { type: 'chess', title: 'Chess', emoji: '♟️', choices: [], mode: 'chess', blurb: 'Take your time. Play a move whenever you are free.' }
];

// Games allowed when fighting a proposal. Quick Tap is excluded: whoever starts it can tap first and always win.
// Pallanguzhi and Chess are excluded because one game takes long.
export const PROPOSAL_GAMES = gameCatalog.filter((g) => !['quicktap', 'pallanguzhi', 'chess'].includes(g.type)).map((g) => g.type);

export function getGameMeta(type) {
  return gameCatalog.find((item) => item.type === type) || gameCatalog[0];
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function createGame(gameType, startedBy) {
  const meta = getGameMeta(gameType);
  return {
    type: meta.type,
    title: meta.title,
    startedBy,
    moves: {},
    revealed: {},
    board: Array(9).fill(null),
    turn: startedBy,
    winner: null,
    finished: false,
    draw: false,
    targetNumber: meta.type === 'loveguess' ? pick([25, 50, 75, 100]) : meta.type === 'number' ? Math.ceil(Math.random() * 5) : null,
    targetWord: meta.type === 'scramble' ? pick(meta.choices) : null,
    targetPair: meta.type === 'memory' ? pick(meta.choices) : null,
    positions: meta.type === 'ludo' ? { partnerA: 0, partnerB: 0 } : null,
    lastRoll: meta.type === 'ludo' ? {} : null,
    ...(meta.type === 'pallanguzhi' ? { ...newBoard(), lastPit: null } : {}),
    // White is whoever starts.
    ...(meta.type === 'chess' ? { chess: START, white: startedBy, lastMove: null, endedBy: null } : {})
  };
}

export function canPlayGame(game, me) {
  if (!game || game.finished) return false;
  if (TURN_GAMES.includes(game.type)) return game.turn === me;
  return !game.moves?.[me];
}

// Returns the next game state. `players` = [first, second].
export function applyGameMove(game, actor, move, players) {
  const [first, second] = players;
  if (!game || game.finished || !players.includes(actor)) return game;
  if (game.type === 'tictactoe') return applyBoardMove(game, actor, move, first, second);
  if (game.type === 'ludo') return applyLudoMove(game, actor, first, second);
  if (game.type === 'pallanguzhi') return applySozhi(game, actor, move, first, second);
  if (game.type === 'chess') return applyChess(game, actor, move, first, second);
  if (game.moves?.[actor]) return game;

  const value = resolveMoveValue(game, move);
  const moves = { ...game.moves, [actor]: move };
  const revealed = { ...(game.revealed || {}), [actor]: value };

  if (game.type === 'quicktap') {
    return { ...game, moves, revealed, winner: actor, finished: true, finishedAt: Date.now() };
  }
  if (!(moves[first] && moves[second])) return { ...game, moves, revealed };

  const winner = getWinner(game, revealed[first], revealed[second], first, second);
  return { ...game, moves, revealed, winner, finished: true, draw: !winner, finishedAt: Date.now() };
}

function applySozhi(game, actor, move, first, second) {
  const side = actor === first ? 0 : 1;
  const pit = Number(move);
  if (game.turn !== actor || ownerOf(pit) !== side || !legalPits(game, side).includes(pit)) return game;
  const { pits, won, over } = settle(sow(game, pit), 1 - side);
  const winner = over && won[0] !== won[1] ? (won[0] > won[1] ? first : second) : null;
  return { ...game, pits, won, lastPit: pit, turn: side ? first : second, winner, finished: over, draw: over && !winner, finishedAt: over ? Date.now() : null };
}

// A move is 'from-to' (squares 0 to 63), or 'giveup' on your own turn.
function applyChess(game, actor, move, first, second) {
  if (game.turn !== actor) return game;
  const rival = actor === first ? second : first;
  const finish = (winner, why) => ({ winner, endedBy: why, finished: true, draw: !winner, finishedAt: Date.now() });
  if (move === 'giveup') return { ...game, ...finish(rival, 'Gave up') };
  const [from, to] = String(move).split('-').map(Number);
  const chess = chessMove(game.chess, from, to);
  if (!chess) return game;
  const end = chessEnd(chess);
  return { ...game, chess, lastMove: [from, to], turn: rival, ...(end ? finish(end.winner ? actor : null, end.why) : {}) };
}

function applyLudoMove(game, actor, first, second) {
  if (game.turn !== actor) return game;
  const roll = Math.floor(Math.random() * 6) + 1;
  const positions = { ...game.positions, [actor]: Math.min((game.positions?.[actor] || 0) + roll, LUDO_FINISH) };
  const won = positions[actor] >= LUDO_FINISH;
  return {
    ...game,
    positions,
    lastRoll: { ...game.lastRoll, [actor]: roll },
    turn: won ? actor : actor === first ? second : first,
    winner: won ? actor : null,
    finished: won,
    finishedAt: won ? Date.now() : null
  };
}

function applyBoardMove(game, actor, move, first, second) {
  const index = Number(move);
  const board = [...(game.board || Array(9).fill(null))];
  if (!Number.isInteger(index) || index < 0 || index > 8 || board[index] || game.turn !== actor) return game;
  board[index] = actor === first ? 'X' : 'O';
  const mark = ticTacToeWinner(board);
  const winner = mark ? (mark === 'X' ? first : second) : null;
  const draw = !winner && board.every(Boolean);
  return { ...game, board, turn: actor === first ? second : first, winner, finished: Boolean(winner) || draw, draw, finishedAt: winner || draw ? Date.now() : null };
}

function resolveMoveValue(game, move) {
  if (game.type === 'dice') return Math.floor(Math.random() * 6) + 1;
  if (game.type === 'cards') return Math.floor(Math.random() * 13) + 1;
  if (game.type === 'coin') {
    const flip = Math.random() > 0.5 ? 'heads' : 'tails';
    return move === flip ? 2 : 1;
  }
  if (game.type === 'number' || game.type === 'loveguess') return Number(move);
  if (game.type === 'scramble') return move === game.targetWord ? 2 : 1;
  if (game.type === 'memory') return move === game.targetPair ? 2 : 1;
  return move;
}

function getWinner(game, a, b, first, second) {
  if (game.type === 'rps') {
    if (a === b) return null;
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    return beats[a] === b ? first : second;
  }
  if (game.type === 'number' || game.type === 'loveguess') {
    const da = Math.abs(game.targetNumber - a);
    const dbb = Math.abs(game.targetNumber - b);
    if (da === dbb) return null;
    return da < dbb ? first : second;
  }
  if (a === b) return null;
  return a > b ? first : second;
}

export function ticTacToeWinner(board) {
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const hit = lines.find(([x, y, z]) => board[x] && board[x] === board[y] && board[y] === board[z]);
  return hit ? board[hit[0]] : null;
}

export function displayGameValue(game, value) {
  if (value === undefined || value === null) return '…';
  if (game?.type === 'cards') return { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' }[value] || String(value);
  if (game?.type === 'coin' || game?.type === 'scramble' || game?.type === 'memory') return value === 2 ? 'Correct ✓' : 'Missed ✗';
  return String(value);
}
