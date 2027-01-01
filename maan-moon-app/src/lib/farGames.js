// Pool, Mini Golf and Penalty Kicks when each person is on their own phone.
// Pool and Mini Golf: one shot is one move. The shot is worked out here, and the result is what both phones keep;
// the other phone gets the table from before the shot plus the shot itself, so it can show the balls rolling.
import minigolf, { HOLES } from '../arcade/games/minigolf.js';
import pool from '../arcade/games/pool.js';
import { DT } from '../arcade/core.js';

export const TABLES = { pool, minigolf };
const MAX_SPEED = { pool: 950, minigolf: 640 };
const copy = (v) => JSON.parse(JSON.stringify(v));

// Plays a shot on a copy of the table. Returns the new table, or null when it is not allowed.
export function playShot(type, table, side, move) {
  let shot = null;
  try { shot = JSON.parse(move); } catch { return null; }
  const { vx, vy } = shot || {};
  if (!Number.isFinite(vx) || !Number.isFinite(vy)) return null;
  const speed = Math.hypot(vx, vy);
  if (speed < 1 || speed > MAX_SPEED[type] + 1 || table.turn !== side || table.winner !== null) return null;
  const s = copy(table);
  TABLES[type].shoot(s, vx, vy);
  for (let i = 0; i < 60 / DT && s.winner === null && (s.rolling || s.wait); i += 1) TABLES[type].step(s, DT);
  return s;
}

export function botShot(type, table, side) {
  const aim = (from, to, v, wobble) => {
    const a = Math.atan2(to.y - from.y, to.x - from.x) + (Math.random() - 0.5) * wobble;
    return JSON.stringify({ vx: Math.cos(a) * v, vy: Math.sin(a) * v });
  };
  if (type === 'minigolf') {
    const ball = table.balls[side];
    const { cup } = HOLES[table.hole];
    return aim(ball, cup, Math.min(620, Math.sqrt(420 * Math.hypot(cup.x - ball.x, cup.y - ball.y)) * 1.15 + 30), 0.7);
  }
  const mine = table.balls.filter((b) => !b.in && b.kind === side);
  const goals = mine.length ? mine : table.balls.filter((b) => !b.in && b.kind === 'black');
  return aim(table.balls[0], goals[Math.floor(Math.random() * goals.length)], 450 + Math.random() * 450, 0.08);
}

// Penalty Kicks: each person picks 5 kicks and 5 dives (L, C or R) in one go, like 'LCRRL-CCLRL'.
export const PENALTY_MOVE = /^[LCR]{5}-[LCR]{5}$/;
export const SPOTS = ['L', 'C', 'R'];
export function penaltyKicks(kickerMove, keeperMove) {
  const kicks = kickerMove.split('-')[0];
  const dives = keeperMove.split('-')[1];
  return [...kicks].map((kick, i) => ({ kick, dive: dives[i], goal: kick !== dives[i] }));
}
export const penaltyGoals = (a, b) => penaltyKicks(a, b).filter((k) => k.goal).length;
export const randomPenalty = () => [5, 5].map((n) => Array.from({ length: n }, () => SPOTS[Math.floor(Math.random() * 3)]).join('')).join('-');
