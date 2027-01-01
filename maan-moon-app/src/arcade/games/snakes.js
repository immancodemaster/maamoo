import { addPoint, bigScore, box, circle, COLORS, face, H, halves, line, W, waiting } from '../core.js';

const CELL = 20;
export const COLS = W / CELL;
export const ROWS = H / CELL;
const TARGET = 3;
const TICK = 0.14;
const same = (a, b) => a.x === b.x && a.y === b.y;

function food(s) {
  const spot = { x: 1 + Math.floor(Math.random() * (COLS - 2)), y: 1 + Math.floor(Math.random() * (ROWS - 2)) };
  return s.snakes.some((k) => k.body.some((c) => same(c, spot))) ? food(s) : spot;
}
function reset(s) {
  s.snakes = [0, 1].map((side) => {
    const x = side ? 4 : COLS - 5;
    const back = side ? -1 : 1;
    const y = side ? 6 : ROWS - 7;
    return { body: [0, 1, 2, 3].map((i) => ({ x, y: y + i * back })), dir: { x: 0, y: -back }, next: [], grow: 0 };
  });
  s.food = [];
  for (let i = 0; i < 4; i += 1) s.food.push(food(s));
  s.clock = 0;
}

export default {
  id: 'snakes', title: 'Snakes', emoji: '🐍', live: true,
  how: 'Swipe on your side to turn your snake. Eat to grow. Hit a wall or a snake and you lose the round. First to 3 wins.',
  create() {
    const s = { score: [0, 0], winner: null, swipe: [null, null] };
    reset(s);
    return s;
  },
  down(s, p) { s.swipe[p.side] = { id: p.id, x: p.x, y: p.y }; },
  move(s, p) {
    const w = s.swipe[p.side];
    if (w?.id !== p.id) return;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    w.x = p.x; w.y = p.y;
    const k = s.snakes[p.side];
    const dir = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
    const last = k.next.at(-1) || k.dir;
    // No turning straight back into your own neck; two quick swipes are both kept.
    if (k.next.length < 2 && dir.x * last.x + dir.y * last.y === 0) k.next.push(dir);
  },
  step(s, dt) {
    if (waiting(s, dt)) return;
    s.clock += dt;
    if (s.clock < TICK) return;
    s.clock -= TICK;
    const before = s.snakes.map((k) => k.body[0]);
    s.snakes.forEach((k) => {
      if (k.next.length) k.dir = k.next.shift();
      k.body = [{ x: k.body[0].x + k.dir.x, y: k.body[0].y + k.dir.y }, ...k.body];
      const bite = s.food.findIndex((f) => same(f, k.body[0]));
      if (bite >= 0) { k.grow += 2; s.food[bite] = food(s); }
      if (k.grow) k.grow -= 1; else k.body.pop();
    });
    const heads = s.snakes.map((k) => k.body[0]);
    const swapped = same(heads[0], before[1]) && same(heads[1], before[0]);
    const dead = s.snakes.map((k, i) => {
      const h = heads[i];
      return swapped || h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS
        || k.body.slice(1).some((c) => same(c, h)) || s.snakes[1 - i].body.some((c) => same(c, h));
    });
    if (!dead[0] && !dead[1]) return;
    if (dead[0] && dead[1]) s.wait = 1;
    else addPoint(s, dead[0] ? 1 : 0, TARGET);
    if (s.winner === null) reset(s);
  },
  draw(ctx, s) {
    halves(ctx);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (let y = 0; y < ROWS; y += 1) for (let x = y % 2; x < COLS; x += 2) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    bigScore(ctx, s);
    s.food.forEach((f) => { circle(ctx, f.x * CELL + 10, f.y * CELL + 11, 8, '#ff5a4d'); line(ctx, f.x * CELL + 10, f.y * CELL + 4, f.x * CELL + 13, f.y * CELL, '#2f9c58', 4); });
    s.snakes.forEach((k, side) => {
      k.body.forEach((c, i) => {
        ctx.globalAlpha = i % 2 ? 0.82 : 1;
        box(ctx, c.x * CELL + 1, c.y * CELL + 1, CELL - 2, CELL - 2, i ? 6 : 9, COLORS[side]);
      });
      ctx.globalAlpha = 1;
      const h = k.body[0];
      circle(ctx, h.x * CELL + 10, h.y * CELL + 10, 13, COLORS[side]);
      face(ctx, h.x * CELL + 10, h.y * CELL + 10, 14, { up: side ? -1 : 1, look: k.dir });
    });
  }
};
