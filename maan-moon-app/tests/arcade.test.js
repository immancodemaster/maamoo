import { describe, expect, it } from 'vitest';
import { ARCADE } from '../src/arcade/index.js';
import { local } from '../src/arcade/kit.js';
import { DT, H, W } from '../src/arcade/core.js';
import { decided } from '../src/arcade/games/penalty.js';
import minigolf, { FIELD, HOLES } from '../src/arcade/games/minigolf.js';
import pool from '../src/arcade/games/pool.js';
import racing, { risk, TRACK } from '../src/arcade/games/racing.js';
import snakes from '../src/arcade/games/snakes.js';
import swords from '../src/arcade/games/swords.js';
import { allMoves, chessEnd, chessMove, START } from '../src/lib/chess.js';
import { barrierSteps, checkerMoves, flips, sowMancala } from '../src/arcade/more/boards.js';
import { bgMoves, bgXY, canMake, ludoCell, yazyValue } from '../src/arcade/more/dice.js';
import { fairMaze, JAMS, rollTo } from '../src/arcade/more/puzzles.js';
import { applyGameMove, createGame, PROPOSAL_GAMES } from '../src/lib/games.js';

const game = (id) => ARCADE.find((g) => g.id === id);
const run = (g, s, seconds) => { for (let i = 0; i < seconds / DT && s.winner === null; i += 1) g.step(s, DT); return s; };
const numbersOk = (v) => (typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(numbersOk) : true);
const plain = (v) => v === null || ['number', 'string', 'boolean'].includes(typeof v) || (typeof v === 'object' && [Object.prototype, Array.prototype].includes(Object.getPrototypeOf(v)) && Object.values(v).every(plain));
// Swallows every canvas call, so draw() runs for real without a screen.
const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.Path2D ||= class {};

// Random taps hardly ever find a legal move in these two, so pick one of the legal ones.
const smart = (id, s) => {
  if (id === 'checkers') {
    const m = s.sel === null ? checkerMoves(s) : checkerMoves(s).filter((k) => k.from === s.sel);
    const i = s.sel === null ? m[Math.floor(Math.random() * m.length)]?.from : m[Math.floor(Math.random() * m.length)]?.to;
    return i === undefined ? null : { x: 12 + (i % 8 + 0.5) * 42, y: 152 + (Math.floor(i / 8) + 0.5) * 42 };
  }
  if (id === 'backgammon' && s.dice.length) {
    const m = s.sel === null ? bgMoves(s) : bgMoves(s).filter((k) => k.from === s.sel);
    const one = m[Math.floor(Math.random() * m.length)];
    const to = one && (s.sel === null ? one.from : one.to);
    return to === undefined ? null : to === 'off' ? { x: 180, y: 520 } : to === 24 ? { x: 180, y: 320 } : { x: bgXY(to).x, y: bgXY(to).top ? 200 : 440 };
  }
  if (id === 'sudoku') {
    if (s.sel < 0) { const i = s.open[0]; return local({ side: s.turn, x: 13.5 + (i % 9 + 0.5) * 37, y: 101.5 + (Math.floor(i / 9) + 0.5) * 37 }); }
    return local({ side: s.turn, x: 31.5 + Math.floor(Math.random() * 9) * 37.2, y: 488 });
  }
  return null;
};

describe('same-phone games', () => {
  // Two random players poke at every game. It must stay sane, draw, and reach an end.
  it.each(ARCADE.map((g) => [g.id, g]))('%s: random play ends with a winner', (id, g) => {
    for (let match = 0; match < 2; match += 1) {
      const s = g.create(match);
      const held = [null, null];
      const board = g.shared || id === 'chess' || id === 'tictactoe';
      for (let i = 0; i < 1500 / DT && s.winner === null; i += 1) {
        (board ? [s.turn] : [0, 1]).forEach((side) => {
          if (Math.random() > (board ? 0.3 : 0.06)) return;
          const good = smart(id, s);
          if (good) { g.down(s, { id: 1, side, ...good }); return; }
          const at = { id: side + 1, side, x: Math.random() * W, y: board ? Math.random() * H : (side ? 0 : H / 2) + Math.random() * H / 2 };
          if (!held[side]) { held[side] = at; g.down?.(s, at); } else if (Math.random() < 0.5) g.move?.(s, at);
          else { held[side] = null; g.up?.(s, at); }
        });
        g.step(s, DT);
        if (i % 2000 === 0) { expect(numbersOk(s)).toBe(true); g.draw(ctx, s, ['A', 'B']); }
        if (i % 20000 === 0) expect(plain(s)).toBe(true); // can travel to the other phone
        if (id === 'chess' && i > 40000) break; // random chess can go on for long
      }
      g.draw(ctx, s, ['A', 'B']);
      expect(numbersOk(s)).toBe(true);
      if (id !== 'chess') expect([0, 1, 'draw']).toContain(s.winner);
    }
  }, 60000);

  it('ping pong: the ball comes back off the bat and a miss is a point for the other side', () => {
    const g = game('pingpong');
    const s = g.create(0);
    while (s.ball.vy > 0) { s.x[0] = s.tx[0] = s.ball.x; g.step(s, DT); if (s.score[1]) break; }
    expect(s.score).toEqual([0, 0]);
    s.x[1] = s.tx[1] = s.ball.x > W / 2 ? 50 : W - 50;
    s.ball.vx = 0;
    run(g, s, 0.1);
    while (!s.score[0]) g.step(s, DT);
    expect(s.score).toEqual([1, 0]);
  });

  it('pool: black too early loses, black after all your balls wins, white in the pocket passes the turn', () => {
    const shoot = (setup) => {
      const s = pool.create(0);
      s.balls.forEach((b) => { if (b.kind !== 'cue') b.in = true; });
      setup(s);
      s.rolling = true;
      return run(pool, s, 20);
    };
    const black = (s) => s.balls.find((b) => b.kind === 'black');
    const drop = (b) => Object.assign(b, { in: false, x: 60, y: 100, vx: -300, vy: -300 });
    expect(shoot((s) => { drop(black(s)); s.balls.find((b) => b.kind === 0).in = false; }).winner).toBe(1);
    expect(shoot((s) => drop(black(s))).winner).toBe(0);
    const foul = shoot((s) => { black(s).in = false; drop(s.balls[0]); });
    expect([foul.winner, foul.turn, foul.balls[0].in]).toEqual([null, 1, false]);
    const good = shoot((s) => { black(s).in = false; drop(s.balls.find((b) => b.kind === 0)); });
    expect(good.turn).toBe(0);
  });

  it('penalty: ends as soon as it is decided, and goes on after 5 each', () => {
    expect(decided([3, 0], [3, 3])).toBe(0);
    expect(decided([2, 0], [3, 3])).toBe(null);
    expect(decided([4, 4], [5, 5])).toBe(null);
    expect(decided([5, 4], [6, 5])).toBe(null);
    expect(decided([5, 4], [6, 6])).toBe(0);
  });

  it('mini golf: every hole can be finished, and starts clear of walls', () => {
    HOLES.forEach((hole, n) => {
      expect(hole.walls.every(([x, y, w, h]) => hole.start.x + 9 < x || hole.start.x - 9 > x + w || hole.start.y + 9 < y || hole.start.y - 9 > y + h)).toBe(true);
      expect(hole.cup.x > FIELD.l && hole.cup.x < FIELD.r).toBe(true);
      let best = 99;
      for (let t = 0; t < 400 && best > 3; t += 1) {
        const s = minigolf.create(0);
        s.hole = n;
        s.balls.forEach((b) => Object.assign(b, hole.start));
        s.balls[1].done = true;
        s.turn = 0;
        while (!s.balls[0].done && s.balls[0].strokes < 8) {
          s.wait = 0;
          minigolf.down(s, { id: 1, side: 0, x: 180, y: 400 });
          const end = { id: 1, side: 0, x: 180 + (Math.random() - 0.5) * 260, y: 400 + Math.random() * 130 };
          minigolf.move(s, end);
          minigolf.up(s, end);
          while (s.rolling) minigolf.step(s, DT);
        }
        if (Math.hypot(s.balls[0].x - hole.cup.x, s.balls[0].y - hole.cup.y) < 1) best = Math.min(best, s.balls[0].strokes);
      }
      expect(best).toBeLessThanOrEqual(6);
    });
  });

  it('car race: full speed all the way flies off, careful driving does not, and both lanes are equal', () => {
    const s = racing.create();
    racing.down(s, { id: 1, side: 0 });
    let crashes = 0;
    let flat = 0;
    for (let i = 0; i < 60 / DT && s.winner === null; i += 1) {
      const car = s.cars[1];
      // brake when a bend ahead is too sharp for this speed
      const ahead = Array.from({ length: 30 }, (_, k) => risk({ v: Math.max(0, car.v - k * 2), d: car.d + k * 6 }));
      s.hold[1] = Math.max(...ahead) < 0.8 ? 2 : null;
      const was = s.cars.map((c) => c.out);
      racing.step(s, DT);
      if (!was[0] && s.cars[0].out) flat += 1;
      if (!was[1] && car.out) crashes += 1;
    }
    expect(flat).toBeGreaterThan(3);
    expect(crashes).toBe(0);
    expect(s.winner).toBe(1);
    expect(TRACK.every((p) => p.x > 25 && p.x < W - 25 && p.y > 90 && p.y < H - 90)).toBe(true);
  });

  it('snakes: cannot turn back into itself, and a wall ends the round', () => {
    const s = snakes.create();
    const swipe = (dx, dy) => { snakes.down(s, { id: 1, side: 0, x: 100, y: 500 }); snakes.move(s, { id: 1, side: 0, x: 100 + dx, y: 500 + dy }); };
    swipe(0, 40);
    expect(s.snakes[0].next).toEqual([]);
    swipe(40, 0);
    expect(s.snakes[0].next).toEqual([{ x: 1, y: 0 }]);
    for (let i = 0; i < 2 / DT && !s.score[1]; i += 1) snakes.step(s, DT);
    expect(s.score).toEqual([0, 1]);
  });

  it('sword fight: a stab lands only when they face each other', () => {
    const stab = (x) => {
      const s = swords.create();
      s.men.forEach((m) => { m.v = 0; m.x = 180; });
      s.men[1].x = x;
      swords.down(s, { id: 1, side: 0 });
      for (let i = 0; i < 0.3 / DT; i += 1) swords.step(s, DT);
      return s.score[0];
    };
    expect(stab(180)).toBe(1);
    expect(stab(260)).toBe(0);
  });
});

describe('chess', () => {
  const perft = (s, n) => (n ? allMoves(s).reduce((sum, [a, b]) => sum + perft(chessMove(s, a, b), n - 1), 0) : 1);
  const fen = (rows, t = 'w', c = '', e = -1) => ({ b: rows.split('/').join('').replace(/\d/g, (n) => '.'.repeat(n)), t, c, e, h: 0 });
  it('finds the known number of moves', () => {
    expect(perft(START, 3)).toBe(8902);
    expect(perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', 'w', 'KQkq'), 2)).toBe(2039); // castling, en passant
    expect(perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8'), 3)).toBe(2812);
  });
  it('ends with checkmate, stalemate and too few pieces', () => {
    const mate = [[53, 45], [12, 28], [54, 38], [3, 39]].reduce((s, [a, b]) => chessMove(s, a, b), START);
    expect(chessEnd(mate)).toEqual({ winner: 'b', why: 'Checkmate' });
    expect(chessEnd(fen('k7/8/1Q6/8/8/8/8/K7', 'b')).winner).toBe(null);
    expect(chessEnd(fen('k7/8/8/8/8/8/8/KN6')).winner).toBe(null);
    expect(chessEnd(START)).toBe(null);
  });
  it('two phones: turns, illegal moves, a win, giving up, and no use in proposal fights', () => {
    const players = ['partnerB', 'partnerA'];
    let g = createGame('chess', 'partnerB');
    expect(applyGameMove(g, 'partnerA', '12-28', players)).toBe(g);
    expect(applyGameMove(g, 'partnerB', '52-20', players)).toBe(g);
    expect(applyGameMove(g, 'partnerB', 'x', players)).toBe(g);
    [['partnerB', '53-45'], ['partnerA', '12-28'], ['partnerB', '54-38'], ['partnerA', '3-39']].forEach(([who, mv]) => { g = applyGameMove(g, who, mv, players); });
    expect([g.winner, g.finished, g.draw, g.endedBy]).toEqual(['partnerA', true, false, 'Checkmate']);
    expect(applyGameMove(createGame('chess', 'partnerB'), 'partnerB', 'giveup', players).winner).toBe('partnerA');
    expect(JSON.stringify(createGame('chess', 'partnerB'))).not.toMatch(/\[\[/);
    expect(PROPOSAL_GAMES).not.toContain('chess');
  });

  const play = (id, taps) => { const g = game(id); const s = g.create(0); taps.forEach(([x, y]) => { g.down(s, { id: 1, side: s.turn, x, y }); run(g, s, 0); }); return { g, s }; };
  it('4 in a row, 5 in a row: a full line wins, a shorter one does not', () => {
    const col = (c) => [12 + (c + 0.5) * 48, 300];
    expect(play('fourrow', [0, 1, 0, 1, 0, 1].map(col)).s.end).toBeUndefined();
    expect(play('fourrow', [0, 1, 0, 1, 0, 1, 0].map(col)).s.end.who).toBe(0);
    const spot = (c, r) => [9.5 + (c + 0.5) * 31, 149.5 + (r + 0.5) * 31];
    const moves = [0, 1, 2, 3, 4].flatMap((k) => [spot(k, k), spot(k, 9)]);
    expect(play('fiverow', moves.slice(0, 8)).s.end).toBeUndefined();
    expect(play('fiverow', moves.slice(0, 9)).s.end.who).toBe(0);
  });
  it('reversi, mancala, checkers, barrier: the rules', () => {
    const b = game('reversi').create(0).board;
    expect(b.map((_, i) => i).filter((i) => flips(b, i, 0).length)).toHaveLength(4);
    expect(sowMancala([4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], 2, 0)).toEqual({ pits: [4, 4, 0, 5, 5, 5, 1, 4, 4, 4, 4, 4, 4, 0], again: true });
    // last seed in my own empty bowl takes the seeds across
    expect(sowMancala([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0], 0, 0).pits[6]).toBe(6);
    const c = game('checkers').create(0);
    expect(checkerMoves(c)).toHaveLength(7);
    c.board = Array(64).fill(null);
    c.board[44] = 0; c.board[35] = 1; c.board[40] = 0;
    expect(checkerMoves(c)).toEqual([{ from: 44, to: 26, take: 35 }]); // taking is a must
    const w = game('barrier').create(0);
    expect(barrierSteps(w).sort((x, y) => x - y)).toEqual([38, 44, 46]);
    w.walls = [{ d: 'h', i: 37, side: 1 }];
    expect(barrierSteps(w)).not.toContain(38);
  });
  it('dice games: Yazy lines, Shut the Box, Ludo and Backgammon', () => {
    expect([yazyValue('full', [2, 2, 3, 3, 3]), yazyValue('full', [2, 2, 2, 2, 3]), yazyValue('low', [1, 2, 3, 4, 6]), yazyValue('high', [1, 2, 3, 4, 6]), yazyValue('high', [2, 3, 4, 5, 6]), yazyValue('yazy', [4, 4, 4, 4, 4]), yazyValue('3', [3, 3, 1, 1, 3])]).toEqual([25, 0, 30, 0, 40, 50, 9]);
    expect([canMake([1, 2, 9], 3), canMake([4, 9], 5), canMake([2, 3, 4], 9)]).toEqual([true, false, true]);
    const road = (side) => Array.from({ length: 57 }, (_, k) => ludoCell(side, k, 0));
    [0, 1].forEach((side) => road(side).slice(1).forEach(([x, y], k) => { const [a, b] = road(side)[k]; expect(Math.max(Math.abs(x - a), Math.abs(y - b))).toBe(1); }));
    expect(road(0).at(-1)).toEqual([7, 8]);
    const s = game('backgammon').create(0);
    s.dice = [6, 5];
    expect(bgMoves(s).some((m) => m.from === 23 && m.to === 18)).toBe(false); // five blue pieces stand there
    expect(bgMoves(s).some((m) => m.from === 12 && m.to === 7)).toBe(true);
  });
  it('puzzles can always be solved', () => {
    for (let n = 0; n < 8; n += 1) { const q = game('mazepaint').create(0).p[0]; expect(fairMaze(q.walls, q.at)).toBe(true); }
    expect(rollTo([3], 0, 0)).toEqual([0, 1, 2]);
    JAMS.forEach((jam) => {
      const cars = jam.split(' ').map((k) => ({ h: k[0] === 'h', f: +k[1], n: +k[3] }));
      const first = jam.split(' ').map((k) => +k[2]);
      const seen = new Set([first.join('')]);
      const todo = [first];
      let out = false;
      while (todo.length && !out) {
        const p = todo.shift();
        const taken = new Set(cars.flatMap((c, i) => Array.from({ length: c.n }, (_, j) => (c.h ? c.f * 6 + p[i] + j : (p[i] + j) * 6 + c.f))));
        cars.forEach((c, i) => [-1, 1].forEach((d) => {
          const e = d > 0 ? p[i] + c.n : p[i] - 1;
          if (e < 0 || e > 5 || taken.has(c.h ? c.f * 6 + e : e * 6 + c.f)) return;
          const q = [...p]; q[i] += d;
          if (!seen.has(q.join(''))) { seen.add(q.join('')); todo.push(q); if (q[0] === 4) out = true; }
        }));
      }
      expect(out).toBe(true);
    });
  });
});
