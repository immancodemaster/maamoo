// The games themselves, in the order of list.js.
import chess from './games/chess.js';
import hockey from './games/hockey.js';
import minigolf from './games/minigolf.js';
import penalty from './games/penalty.js';
import pingpong from './games/pingpong.js';
import pool from './games/pool.js';
import racing from './games/racing.js';
import snakes from './games/snakes.js';
import spinner from './games/spinner.js';
import sumo from './games/sumo.js';
import swords from './games/swords.js';
import tictactoe from './games/tictactoe.js';
import { GAMES, liveType } from './list.js';
import * as battles from './more/battles.js';
import * as boards from './more/boards.js';
import * as diceGames from './more/dice.js';
import * as puzzles from './more/puzzles.js';
import * as quick from './more/quick.js';
import * as runners from './more/runners.js';
import * as sports from './more/sports.js';
import * as throws from './more/throws.js';

const engines = {
  pingpong, hockey, pool, penalty, sumo, spinner, snakes, racing, swords, minigolf, chess, tictactoe,
  ...battles, ...boards, ...diceGames, ...puzzles, ...quick, ...runners, ...sports, ...throws
};
export const ARCADE = GAMES.map((g) => ({ ...engines[g.id], ...g }));
// The engine behind a saved two-phone game.
export const engineOf = (type) => ARCADE.find((g) => g.mode === 'live' && liveType(g.id) === type) || ARCADE.find((g) => g.mode === 'own' && g.id === type);
