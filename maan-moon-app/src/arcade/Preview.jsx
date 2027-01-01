import { useEffect, useRef } from 'react';
import { DT, H, W } from './core.js';

// What each tile shows: the height to look at, and how to pose the game for the picture.
// Plays a few taps first, so the board isn't empty: [side, x, y].
const after = (...taps) => (s, game) => taps.forEach(([side, x, y]) => {
  const at = { id: side + 1, side, x, y };
  game.down?.(s, at);
  game.move?.(s, at);
  game.up?.(s, at);
  for (let i = 0; i < 0.8 / DT; i += 1) game.step(s, DT);
});
const wait = (sec) => (s, game) => { for (let i = 0; i < sec / DT; i += 1) game.step(s, DT); };
const POSES = {
  pingpong: { y: 515, set: (s) => { s.ball.x = 245; s.ball.y = 475; s.x[0] = 200; } },
  hockey: { y: 520, set: (s) => { s.puck.x = 235; s.puck.y = 470; s.mallets[0].x = 180; s.mallets[0].y = 535; } },
  pool: { y: 215, set: (s) => { s.balls[0].y = 300; } },
  penalty: { y: 150, set: (s) => { s.ball.x = 255; s.ball.y = 190; s.keeper = 160; } },
  sumo: { set: (s) => { s.men[0].y = 358; s.men[1].y = 288; s.hold = [1, 2]; } },
  spinner: { set: (s) => { Object.assign(s.tops[0], { x: 150, y: 345 }); Object.assign(s.tops[1], { x: 200, y: 300 }); } },
  snakes: { set: (s) => {
    s.snakes[0].body = [[7, 17], [6, 17], [5, 17], [5, 18], [4, 18], [3, 18]].map(([x, y]) => ({ x, y }));
    s.snakes[0].dir = { x: 1, y: 0 };
    s.snakes[1].body = [[11, 14], [12, 14], [13, 14], [13, 13], [14, 13]].map(([x, y]) => ({ x, y }));
    s.snakes[1].dir = { x: -1, y: 0 };
    s.food = [{ x: 9, y: 17 }];
  } },
  racing: { y: 420, set: (s) => { s.cars[1].d = 40; } },
  swords: { set: (s) => { s.men[0].x = 205; s.men[1].x = 160; } },
  minigolf: { y: 170, set: (s) => { Object.assign(s.balls[0], { x: 245, y: 225 }); Object.assign(s.balls[1], { x: 110, y: 200 }); } },
  chess: { y: 440 },
  tictactoe: { set: (s) => { s.board = ['X', null, 'O', 'O', 'X', null, null, 'O', 'X']; } },
  fourrow: { set: after([0, 180, 300], [1, 130, 300], [0, 130, 300], [1, 230, 300], [0, 230, 300], [1, 80, 300]), y: 370 },
  colorwars: { set: after([0, 155, 270], [1, 260, 380], [0, 205, 325], [1, 260, 325]) },
  fruitmerge: { y: 520, set: after([0, 110, 450], [0, 180, 450], [0, 240, 450], [0, 140, 450], [0, 210, 450], [0, 90, 450]) },
  flappy: { y: 500, set: wait(0.25) },
  brokentiles: { y: 500, set: wait(0.3) },
  gravityrun: { y: 500 },
  bowling: { y: 130 },
  cornhole: { y: 200 },
  brickblast: { y: 360 },
  yazyclassic: { y: 200 },
  yazy: { y: 160 },
  crashit: { y: 520 }, robots: { y: 520 }, dung: { y: 520 }, stampede: { y: 520 }, piranha: { y: 520 }, bamboo: { y: 520 }, swordthrow: { y: 520 }, cannons: { y: 520 }, ships: { y: 520 }, animalstack: { y: 520 }, sillystack: { y: 520 }, chickenjump: { y: 520 }
};

// The tile picture is the game itself.
export default function Preview({ game, names }) {
  const ref = useRef(null);
  const label = names.join('|');
  // There are over a hundred games, so each picture is drawn only when it scrolls into view.
  useEffect(() => {
    const paint = () => {
      const ctx = ref.current.getContext('2d');
      const s = game.create(0);
      const { y = game.look || H / 2, set } = POSES[game.id] || {};
      if (set) set(s, game); else if (game.live) for (let i = 0; i < 1.6 / DT && s.winner === null; i += 1) game.step(s, DT);
      ctx.setTransform(300 / W, 0, 0, 300 / W, 0, -y * 300 / W + 100);
      game.draw(ctx, s, label.split('|'));
    };
    const seen = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) { seen.disconnect(); paint(); } }, { rootMargin: '200px' });
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, [game, label]);
  return <canvas ref={ref} width="300" height="200" aria-hidden="true" />;
}
