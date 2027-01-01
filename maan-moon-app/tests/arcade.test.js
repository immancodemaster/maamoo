import { describe, expect, it } from 'vitest';
import { ARCADE } from '../src/arcade/index.js';
import { DT, H, W } from '../src/arcade/core.js';
import { decided } from '../src/arcade/games/penalty.js';
import minigolf, { FIELD, HOLES } from '../src/arcade/games/minigolf.js';
import pool from '../src/arcade/games/pool.js';
import racing, { risk, TRACK } from '../src/arcade/games/racing.js';
import snakes from '../src/arcade/games/snakes.js';
import swords from '../src/arcade/games/swords.js';
import { allMoves, chessEnd, chessMove, START } from '../src/lib/chess.js';
import { applyGameMove, createGame, PROPOSAL_GAMES } from '../src/lib/games.js';

const game = (id) => ARCADE.find((g) => g.id === id);
const run = (g, s, seconds) => { for (let i = 0; i < seconds / DT && s.winner === null; i += 1) g.step(s, DT); return s; };
const numbersOk = (v) => (typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(numbersOk) : true);
// Swallows every canvas call, so draw() runs for real without a screen.
const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.Path2D ||= class {};

describe('same-phone games', () => {
  // Two random players poke at every game. It must stay sane, draw, and reach an end.
  it.each(ARCADE.map((g) => [g.id, g]))('%s: random play ends with a winner', (id, g) => {
    const ends = new Set();
    for (let match = 0; match < 4; match += 1) {
      const s = g.create(match % 2);
      const held = [null, null];
      for (let i = 0; i < 900 / DT && s.winner === null; i += 1) {
        [0, 1].forEach((side) => {
          if (Math.random() > 0.06) return;
          const at = { id: side + 1, side, x: Math.random() * W, y: (side ? 0 : H / 2) + Math.random() * H / 2 };
          if (id === 'chess' || id === 'tictactoe') { g.down(s, { ...at, y: Math.random() * H }); return; }
          if (!held[side]) { held[side] = at; g.down?.(s, at); } else if (Math.random() < 0.5) g.move?.(s, at);
          else { held[side] = null; g.up?.(s, at); }
        });
        g.step(s, DT);
        if (i % 2000 === 0) { expect(numbersOk(s)).toBe(true); g.draw(ctx, s, ['A', 'B']); }
        if (id === 'chess' && i > 40000) break; // random chess can go on for long
      }
      g.draw(ctx, s, ['A', 'B']);
      expect(numbersOk(s)).toBe(true);
      if (id !== 'chess') expect([0, 1, 'draw']).toContain(s.winner);
      ends.add(s.winner);
    }
  }, 60000);

  it('ping pong: the ball comes back off the bat and a miss is a point for the other side', () => {
    const g = game('pingpong');
    const s = g.create(0);
    while (s.ball.vy > 0) { s.x[0] = s.ball.x; g.step(s, DT); if (s.score[1]) break; }
    expect(s.score).toEqual([0, 0]);
    s.x[1] = s.ball.x > W / 2 ? 50 : W - 50;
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
});
