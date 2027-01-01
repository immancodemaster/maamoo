import { addPoint, bigScore, box, circle, clamp, COLORS, face, H, halves, line, toward, W, waiting } from '../core.js';

const PW = 84;
const TARGET = 5;
const paddleY = [H - 62, 62];

function serve(s, to) {
  const angle = (Math.random() - 0.5) * 0.9;
  s.ball = { x: W / 2, y: H / 2, r: 10, vx: Math.sin(angle) * 300, vy: (to ? -1 : 1) * Math.cos(angle) * 300 };
  s.speed = 300;
}

export default {
  id: 'pingpong', title: 'Ping Pong', emoji: '🏓', live: true,
  how: 'Slide your finger to move your bat. First to 5 points wins.',
  create(starter = 0) {
    const s = { score: [0, 0], winner: null, x: [W / 2, W / 2], tx: [W / 2, W / 2] };
    serve(s, starter);
    return s;
  },
  down(s, p) { this.move(s, p); },
  move(s, p) { s.tx[p.side] = clamp(p.x, PW / 2, W - PW / 2); },
  step(s, dt) {
    [0, 1].forEach((side) => { s.x[side] = toward(s.x[side], s.tx[side], 2600 * dt); });
    if (waiting(s, dt)) return;
    const b = s.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < b.r || b.x > W - b.r) { b.x = clamp(b.x, b.r, W - b.r); b.vx *= -1; }
    [0, 1].forEach((side) => {
      const dir = side ? -1 : 1; // the way this player's ball comes in
      const gap = (paddleY[side] - b.y) * dir;
      if (b.vy * dir > 0 && gap < b.r + 7 && gap > -7 && Math.abs(b.x - s.x[side]) < PW / 2 + b.r * 0.7) {
        s.speed = Math.min(s.speed * 1.07, 760);
        const angle = clamp((b.x - s.x[side]) / (PW / 2), -1, 1) * 0.95;
        b.vx = Math.sin(angle) * s.speed;
        b.vy = -dir * Math.cos(angle) * s.speed;
      }
    });
    if (b.y < -b.r || b.y > H + b.r) {
      const winner = b.y < 0 ? 0 : 1;
      addPoint(s, winner, TARGET);
      serve(s, 1 - winner);
    }
  },
  draw(ctx, s) {
    halves(ctx);
    bigScore(ctx, s);
    line(ctx, 10, H / 2, W - 10, H / 2, 'rgba(43,35,64,.25)', 3, [2, 10]);
    [0, 1].forEach((side) => box(ctx, s.x[side] - PW / 2, paddleY[side] - 7, PW, 14, 7, COLORS[side]));
    circle(ctx, s.ball.x, s.ball.y, s.ball.r + 3, '#ffd23f');
    face(ctx, s.ball.x, s.ball.y, 11, { up: s.ball.vy > 0 ? 1 : -1, mood: s.speed > 520 ? 'wow' : 'happy' });
  }
};
