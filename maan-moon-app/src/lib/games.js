// Pure two-player game logic. Players are partner slots: 'partnerA' | 'partnerB'.
// A game object lives inside a proposal or a casual game session in the couple document.

import { LIVE_GAMES } from '../arcade/list.js';
import { chessEnd, chessMove, START } from './chess.js';
import { penaltyGoals, PENALTY_MOVE, playShot, TABLES } from './farGames.js';
import { legalPits, newBoard, ownerOf, settle, sow } from './pallanguzhi.js';

// Games played in turns; the others are one move each.
export const TURN_GAMES = ['tictactoe', 'pallanguzhi', 'chess', 'pool', 'minigolf'];

export const gameCatalog = [
  { type: 'rps', title: 'Stone Paper Scissors', emoji: '✊', choices: ['rock', 'paper', 'scissors'], mode: 'choice', blurb: 'Classic. Rock beats scissors.' },
  { type: 'tictactoe', title: 'Tic Tac Toe', emoji: '❌', choices: [], mode: 'board', blurb: 'Three in a row. Take turns.' },
  { type: 'memory', title: 'Memory Pair Duel', emoji: '🧠', choices: ['heart', 'ring', 'coffee', 'star'], mode: 'choice', blurb: 'Find the secret pair.' },
  { type: 'pallanguzhi', title: 'Pallanguzhi', emoji: '🐚', choices: [], mode: 'pallanguzhi', blurb: 'The old shell game. Drop shells, win shells.' },
  { type: 'chess', title: 'Chess', emoji: '♟️', choices: [], mode: 'chess', blurb: 'Take your time. Play a move whenever you are free.' },
  { type: 'pool', title: 'Pool', emoji: '🎱', choices: [], mode: 'table', blurb: 'Pocket your 4 balls, then the black one.' },
  { type: 'minigolf', title: 'Mini Golf', emoji: '⛳', choices: [], mode: 'table', blurb: '3 holes. Fewer hits wins.' },
  { type: 'penalty', title: 'Penalty Kicks', emoji: '⚽', choices: [], mode: 'penalty', blurb: 'Pick 5 kicks and 5 saves. Then watch.' },
  ...LIVE_GAMES.map((g) => ({ type: g.type, title: g.title, emoji: g.emoji, kind: g.kind, choices: [], mode: 'live', blurb: 'Live: both of you play at the same time.' }))
];

// Every game can settle a case.
export const PROPOSAL_GAMES = gameCatalog.map((g) => g.type);

// False for a saved game that the app no longer has.
export const isKnownGame = (type) => gameCatalog.some((g) => g.type === type);
export const isLiveGame = (type) => gameCatalog.some((g) => g.type === type && g.mode === 'live');
const LIVE_INVITE_MS = 3 * 3600000;
// A live invite that nobody came to for three hours is over.
export const inviteExpired = (game) => Boolean(game && !game.finished && !game.forCase && game.startedAt && Date.now() - game.startedAt > LIVE_INVITE_MS);

export function getGameMeta(type) {
  return gameCatalog.find((item) => item.type === type) || { type, title: 'Old game', emoji: '🎮', choices: [], mode: 'gone', blurb: '' };
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// forCase: a case waits for its game as long as it takes, so the invite never runs out.
export function createGame(gameType, startedBy, { forCase = false } = {}) {
  const meta = getGameMeta(gameType);
  return {
    type: meta.type,
    title: meta.title,
    startedBy,
    // Live games have no moves here, only the end result. The one who invites is ready from the start.
    moves: meta.mode === 'live' ? { [startedBy]: 'ready' } : {},
    revealed: {},
    board: Array(9).fill(null),
    turn: startedBy,
    winner: null,
    finished: false,
    draw: false,
    targetPair: meta.type === 'memory' ? pick(meta.choices) : null,
    ...(meta.type === 'pallanguzhi' ? { ...newBoard(), lastPit: null } : {}),
    ...(meta.mode === 'live' ? { startedAt: Date.now() } : {}),
    ...(forCase ? { forCase } : {}),
    // White is whoever starts.
    ...(meta.type === 'chess' ? { chess: START, white: startedBy, lastMove: null, endedBy: null } : {}),
    // Side 0 of the table is the first player, who also starts.
    ...(TABLES[meta.type] ? { table: TABLES[meta.type].create(0), before: null, shot: null } : {})
  };
}

// The one who chose the game for a case may choose another: when this one is gone from the app, or when nobody
// has played yet. Not in the middle of a game, or losing would never count.
const untouched = (g) => (isLiveGame(g.type) ? !g.begun || Date.now() - g.startedAt > LIVE_INVITE_MS
  : !Object.keys(g.moves || {}).length && !(g.board || []).some(Boolean) && !g.lastMove && !g.shot && !Number.isInteger(g.lastPit));
export const canChangeGame = (p, me) => Boolean(p.status === 'game' && p.proposedFor === me && p.game && !p.game.finished && !p.claim
  && (!isKnownGame(p.game.type) || untouched(p.game)));

export function canPlayGame(game, me) {
  if (!game || game.finished || inviteExpired(game) || !isKnownGame(game.type)) return false;
  if (TURN_GAMES.includes(game.type)) return game.turn === me;
  return !game.moves?.[me];
}

// Returns the next game state. `players` = [first, second].
export function applyGameMove(game, actor, move, players) {
  const [first, second] = players;
  if (!game || game.finished || !players.includes(actor)) return game;
  if (game.type === 'tictactoe') return applyBoardMove(game, actor, move, first, second);
  if (game.type === 'pallanguzhi') return applySozhi(game, actor, move, first, second);
  if (game.type === 'chess') return applyChess(game, actor, move, first, second);
  if (isLiveGame(game.type)) return applyLiveResult(game, actor, move, players);
  if (TABLES[game.type]) return applyShot(game, actor, move, players);
  if (game.moves?.[actor]) return game;
  if (game.type === 'penalty' && !PENALTY_MOVE.test(move)) return game;

  if (!isKnownGame(game.type)) return game;
  const value = game.type === 'memory' ? (move === game.targetPair ? 2 : 1) : move;
  const moves = { ...game.moves, [actor]: move };
  const revealed = { ...(game.revealed || {}), [actor]: value };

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

// The result of a live game, as JSON: {"s": [5, 3], "w": 0}. Only the phone that ran the game (the first player's) reports it.
// 'begin' marks that the two of them have started.
function applyLiveResult(game, actor, move, players) {
  if (move === 'begin') return actor === players[0] && !game.begun ? { ...game, begun: true } : game;
  let end = null;
  try { end = JSON.parse(move); } catch { return game; }
  if (actor !== players[0] || ![0, 1, 'draw'].includes(end?.w) || !Array.isArray(end.s)) return game;
  return { ...game, score: [Number(end.s[0]) || 0, Number(end.s[1]) || 0], winner: end.w === 'draw' ? null : players[end.w], draw: end.w === 'draw', finished: true, finishedAt: Date.now() };
}

// A move is the speed of the ball, as JSON: {"vx": 10, "vy": -300}.
function applyShot(game, actor, move, players) {
  const side = players.indexOf(actor);
  const table = game.turn === actor ? playShot(game.type, game.table, side, move) : null;
  if (!table) return game;
  const { vx, vy } = JSON.parse(move);
  const over = table.winner !== null;
  const draw = table.winner === 'draw';
  return {
    ...game, table, before: game.table, shot: { side, vx, vy, n: (game.shot?.n || 0) + 1 },
    turn: players[table.turn], winner: over && !draw ? players[table.winner] : null, finished: over, draw, finishedAt: over ? Date.now() : null
  };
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

function getWinner(game, a, b, first, second) {
  if (game.type === 'rps') {
    if (a === b) return null;
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    return beats[a] === b ? first : second;
  }
  if (game.type === 'penalty') {
    const ga = penaltyGoals(a, b);
    const gb = penaltyGoals(b, a);
    return ga === gb ? null : ga > gb ? first : second;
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
  if (game?.type === 'memory') return value === 2 ? 'Correct ✓' : 'Missed ✗';
  return String(value);
}
