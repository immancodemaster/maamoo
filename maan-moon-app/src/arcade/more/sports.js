// Flicked discs, balls with weight, and ball games over a net.
import { box, circle, clamp, COLORS, dist, H, INK, limitSpeed, line, pullShot, stick, still, toward, W } from '../core.js';
import { aimLine, between, critter, finish, homeSpot, knock, lanes, pic, point, range, rnd, say, seat, slide, table } from '../kit.js';

const best = (s) => (s.score[0] === s.score[1] ? 'draw' : s.score[0] > s.score[1] ? 0 : 1);
const puck = (x, y, r, side, m = 1) => ({ x, y, r, side, m, vx: 0, vy: 0, gone: false });
const moving = (list) => list.some((o) => !o.gone && !still(o));

// Flick games on one table: take hold of one of your discs, pull back, let go; the turn goes on when all is still.
// g: { setup(s), drag, pull, speed, walls, can(o, s), rules(s, dt), rest(s), draw(ctx, s), note }
function flick(g) {
  return table({
    info: { how: g.how }, floor: g.floor, note: g.note, edge: g.edge,
    make(s) { s.aim = null; s.rolling = false; g.setup(s); },
    tap(s, q) {
      if (s.rolling) return;
      const o = s.list.map((k, i) => ({ k, i, d: Math.hypot(k.x - q.x, k.y - q.y) })).filter((t) => !t.k.gone && g.can(t.k, s)).sort((a, b) => a.d - b.d)[0];
      if (o && o.d < (g.reach || 46)) s.aim = { i: o.i, x0: q.x, y0: q.y, x: q.x, y: q.y };
    },
    move(s, q) { if (s.aim) { s.aim.x = q.x; s.aim.y = q.y; } },
    up(s, q) {
      const a = s.aim;
      s.aim = null;
      if (!a || q.cancel || s.rolling) return;
      const shot = pullShot({ ...a, x: q.x, y: q.y }, 110, g.speed);
      if (!shot) return;
      s.list[a.i].vx = shot.vx;
      s.list[a.i].vy = shot.vy;
      s.rolling = true;
      s.hit = a.i;
    },
    step(s, dt) {
      if (!s.rolling) return;
      g.move?.(s, dt);
      slide(s.list, dt, g.drag, g.walls !== false);
      g.rules?.(s, dt);
      if (!moving(s.list)) { s.rolling = false; g.rest(s); }
    },
    draw(ctx, s) { g.draw(ctx, s); if (s.aim) aimLine(ctx, s.list[s.aim.i], s.aim, 110); }
  });
}

// ---- Carrom ----
const CX = 20;
const CY = 160;
const SIDE = 320;
const POCKET = [[CX + 16, CY + 16], [CX + SIDE - 16, CY + 16], [CX + 16, CY + SIDE - 16], [CX + SIDE - 16, CY + SIDE - 16]];
const baseY = (side) => (side ? CY + 52 : CY + SIDE - 52);
function striker(s) { s.list[0] = { ...puck(W / 2, baseY(s.turn), 14, 2, 2) }; s.sunk = []; let x = W / 2; for (let k = 1; k < 20 && s.list.some((o, i) => i && !o.gone && Math.hypot(o.x - x, o.y - baseY(s.turn)) < o.r + 15); k += 1) x = W / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 11; s.list[0].x = x; }
export const carrom = flick({
  how: 'Slide the striker on your line, then pull back from it and let go. Pocket your 6 coins. The red queen gives 3.', floor: 'wood',
  drag: 190, speed: 900, walls: false, reach: 34, edge: 110,
  setup(s) {
    const ring = range(12).map((i) => { const a = i * Math.PI / 6; const r = i % 2 ? 46 : 26; return puck(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r, 11, Math.floor(i / 2) % 2); });
    s.list = [puck(W / 2, 0, 14, 2, 2), ...ring, puck(W / 2, H / 2, 11, 3)];
    striker(s);
  },
  can: (o, s) => o === s.list[0],
  move(s) {
    s.list.forEach((o) => {
      if (o.gone) return;
      const [x0, x1, y0, y1] = [CX + o.r, CX + SIDE - o.r, CY + o.r, CY + SIDE - o.r];
      if (o.x < x0 || o.x > x1) { o.x = clamp(o.x, x0, x1); o.vx *= -0.85; }
      if (o.y < y0 || o.y > y1) { o.y = clamp(o.y, y0, y1); o.vy *= -0.85; }
    });
  },
  rules(s) { s.list.forEach((o) => { if (!o.gone && POCKET.some(([x, y]) => Math.hypot(o.x - x, o.y - y) < 16)) { o.gone = true; o.vx = o.vy = 0; s.sunk.push(o.side); } }); },
  rest(s) {
    const t = s.turn;
    s.sunk.forEach((k) => { if (k < 2) s.score[k] += 1; else if (k === 3) s.score[t] += 3; });
    const foul = s.sunk.includes(2);
    const mine = s.sunk.some((k) => k === t || k === 3);
    const clear = [0, 1].map((side) => !s.list.some((o) => o.side === side && !o.gone));
    if (foul) s.score[t] = Math.max(0, s.score[t] - 1);
    if (clear[0] || clear[1]) { finish(s, best(s)); return; }
    if (!mine || foul) s.turn = 1 - t;
    striker(s);
  },
  note: (s, side) => `points: ${s.score[side]}`,
  draw(ctx, s) {
    box(ctx, CX - 14, CY - 14, SIDE + 28, SIDE + 28, 18, '#8a4a2a');
    box(ctx, CX, CY, SIDE, SIDE, 6, '#ffe4bd');
    POCKET.forEach(([x, y]) => circle(ctx, x, y, 16, INK));
    [0, 1].forEach((side) => { const y = baseY(side); line(ctx, CX + 56, y - 15, CX + SIDE - 56, y - 15, '#c98a55', 2); line(ctx, CX + 56, y + 15, CX + SIDE - 56, y + 15, '#c98a55', 2); });
    circle(ctx, W / 2, H / 2, 58, null, '#c98a55', 3);
    s.list.forEach((o, i) => { if (o.gone) return; circle(ctx, o.x, o.y, o.r, i ? (o.side === 3 ? '#ff3b3b' : COLORS[o.side]) : '#fff'); circle(ctx, o.x, o.y, o.r - 6, null, i ? 'rgba(255,255,255,.75)' : COLORS[s.turn], 2); });
  }
});
// The striker may be moved along the line before the shot.
const aimCarrom = carrom.down;
carrom.down = (s, p) => {
  if (!s.end && !s.rolling && p.side === s.turn && Math.abs(p.y - baseY(s.turn)) < 22 && Math.abs(p.x - s.list[0].x) > 30) {
    const x = clamp(p.x, CX + 66, CX + SIDE - 66);
    if (!s.list.some((o, i) => i && !o.gone && Math.hypot(o.x - x, o.y - s.list[0].y) < o.r + 14)) s.list[0].x = x;
    return;
  }
  aimCarrom(s, p);
};

// ---- Soccer Pool ----
const GOAL = 62;
const TEAM = [[180, 590], [90, 520], [270, 520], [130, 430], [230, 430]];
const kickoff = (s) => { s.list = [puck(W / 2, H / 2, 13, 2, 0.5), ...[0, 1].flatMap((side) => TEAM.map(([x, y]) => puck(side ? W - x : x, side ? H - y : y, 21, side)))]; };
export const soccerpool = flick({
  how: 'Pull back one of your players and let go to hit the ball into the other goal. First to 3.', floor: 'grass',
  drag: 260, speed: 760, edge: 236, setup: kickoff,
  can: (o, s) => o.side === s.turn,
  rules(s) {
    const b = s.list[0];
    if (Math.abs(b.x - W / 2) < GOAL && (b.y < 15 || b.y > H - 15)) { const who = b.y < H / 2 ? 0 : 1; s.turn = 1 - who; s.rolling = false; b.vx = b.vy = 0; point(s, who, 3); }
  },
  rest(s) { s.turn = 1 - s.turn; s.n = (s.n || 0) + 1; if (s.n > 120) finish(s, best(s)); },
  note: (s, side) => `goals: ${s.score[side]}`,
  draw(ctx, s) {
    line(ctx, 0, H / 2, W, H / 2, '#fff', 4); circle(ctx, W / 2, H / 2, 54, null, '#fff', 4);
    [0, H].forEach((y) => { box(ctx, W / 2 - GOAL, y ? H - 18 : -10, GOAL * 2, 28, 4, '#fff'); });
    s.list.forEach((o, i) => { if (!i) { circle(ctx, o.x, o.y, o.r, '#fff'); circle(ctx, o.x, o.y, 4, INK); } else critter(ctx, o.x, o.y, o.r, COLORS[o.side], { ears: 'none', up: o.side ? -1 : 1 }); });
  }
});

// ---- Frozen Beaks ----
const ICE = 150;
const colony = (s) => { s.list = [0, 1].flatMap((side) => [-62, 0, 62].map((dx) => { const y = 82; return puck(W / 2 + dx, side ? H / 2 - y : H / 2 + y, 21, side); })); };
export const beaks = flick({
  how: 'Pull a penguin back and let go to push the others off the ice. Last team on the ice wins the round. First to 2.', floor: 'water',
  drag: 170, speed: 560, walls: false, setup: colony,
  can: (o, s) => o.side === s.turn,
  rules(s) { s.list.forEach((o) => { if (!o.gone && Math.hypot(o.x - W / 2, o.y - H / 2) > ICE + 6) { o.gone = true; o.vx = o.vy = 0; } }); },
  rest(s) {
    const n = [0, 1].map((side) => s.list.filter((o) => o.side === side && !o.gone).length);
    s.turn = 1 - s.turn;
    if (!n[0] || !n[1]) point(s, n[0] ? 0 : n[1] ? 1 : 'draw', 2);
  },
  note: (s, side) => `rounds: ${s.score[side]}`,
  draw(ctx, s) {
    circle(ctx, W / 2, H / 2 + 7, ICE + 8, '#3aa6dd', INK, 4); circle(ctx, W / 2, H / 2, ICE + 8, '#f2fbff', INK, 4);
    s.list.forEach((o) => { if (o.gone) return; const up = o.side ? -1 : 1; circle(ctx, o.x, o.y, o.r, '#4a4466'); critter(ctx, o.x, o.y + 3 * up, 15, '#fff', { ears: 'bird', up }); line(ctx, o.x - 15, o.y - 15 * up, o.x + 15, o.y - 15 * up, COLORS[o.side], 7); });
  }
});

// ---- Golf Football ----
const HOLE = { x: W / 2, y: H / 2 };
const field = (s) => { s.list = [puck(between(s, 80, 280), H - 70, 14, 0), puck(0, 70, 14, 1), ...range(5).map((i) => puck(70 + i * 55, H / 2 + (i % 2 ? 62 : -62) * (rnd(s) < 0.5 ? 1 : -1), 18, 2, 30))]; s.list[1].x = W - s.list[0].x; s.kicks = 0; };
export const golffootball = flick({
  how: 'Kick your football into the hole in the middle, past the players. First in wins the round. First to 3.', floor: 'grass',
  drag: 240, speed: 720, setup: field,
  can: (o, s) => o.side === s.turn,
  rules(s) { [0, 1].forEach((side) => { const b = s.list[side]; if (!s.again && Math.hypot(b.x - HOLE.x, b.y - HOLE.y) < 20 && Math.hypot(b.vx, b.vy) < 420) { b.gone = true; b.vx = b.vy = 0; s.rolling = false; s.turn = 1 - side; point(s, side, 3); } }); },
  rest(s) { s.turn = 1 - s.turn; s.kicks += 1; if (s.kicks > 40) point(s, 'draw', 3); },
  note: (s, side) => `rounds: ${s.score[side]}`,
  draw(ctx, s) {
    circle(ctx, HOLE.x, HOLE.y, 44, '#a5ec9a', INK, 2); circle(ctx, HOLE.x, HOLE.y, 20, INK); pic(ctx, '🚩', HOLE.x + 8, HOLE.y - 18, 34);
    s.list.forEach((o, i) => { if (o.gone) return; if (i < 2) { circle(ctx, o.x, o.y, o.r, '#fff', COLORS[i], 5); circle(ctx, o.x, o.y, 5, INK); } else critter(ctx, o.x, o.y, o.r, '#b79bff', { mood: 'angry' }); });
  }
});

// ---- Bowling ----
const rack = (s) => { s.list = [puck(W / 2, 560, 19, 2, 4), ...range(4).flatMap((r) => range(r + 1).map((c) => puck(W / 2 + (c - r / 2) * 42, 200 - r * 36, 11, 3)))]; s.home = s.list.map((o) => ({ x: o.x, y: o.y })); };
const ballBack = (s) => { Object.assign(s.list[0], { x: W / 2, y: 560, vx: 0, vy: 0, gone: false }); };
const roller = flick({
  how: 'Pull the ball back and let go. Two balls in each round, 4 rounds. All 10 with one ball gives 5 more.', floor: 'night',
  drag: 90, speed: 820, walls: false, reach: 60,
  setup(s) { rack(s); s.frame = 0; s.ball = 0; },
  can: (o, s) => o === s.list[0],
  rules(s) { s.list.forEach((o, i) => { if (o.gone) return; if (i && Math.hypot(o.x - s.home[i].x, o.y - s.home[i].y) > 9) o.hit = true; if (o.y < 40 || o.x < 66 || o.x > W - 66) { o.gone = true; o.vx = o.vy = 0; if (i) o.hit = true; } }); },
  rest(s) {
    const down = s.list.filter((o, i) => i && o.hit && !o.done);
    down.forEach((o) => { o.gone = true; o.done = true; });
    s.score[s.turn] += down.length;
    const all = s.list.every((o, i) => !i || o.done);
    if (all && !s.ball) s.score[s.turn] += 5;
    s.say = all ? (s.ball ? 'Spare!' : 'Strike! 🎉') : `${down.length} down`;
    s.ball += 1;
    if (s.ball < 2 && !all) { ballBack(s); return; }
    s.ball = 0;
    s.turn = 1 - s.turn;
    s.frame += 1;
    rack(s);
    if (s.frame === 8) finish(s, best(s));
  },
  draw() {}
});
// The lane turns to whoever bowls.
export const bowling = {
  ...roller,
  ...Object.fromEntries(['down', 'move', 'up'].map((k) => [k, (s, p) => roller[k](s, p.side ? { ...p, x: W - p.x, y: H - p.y } : p)])),
  draw(ctx, s, names) {
    ctx.fillStyle = '#4a3f86'; ctx.fillRect(0, 0, W, H);
    const side = typeof ctx.viewer === 'number' ? ctx.viewer : s.turn;
    seat(ctx, side, () => {
      box(ctx, 62, 20, W - 124, 610, 8, '#ffdfae');
      range(5).forEach((i) => line(ctx, 105 + i * 38, 26, 105 + i * 38, 624, 'rgba(168,103,58,.35)', 2));
      line(ctx, 66, 500, W - 66, 500, '#ff5a3c', 4);
      s.list.forEach((o, i) => { if (o.gone) return; if (!i) { circle(ctx, o.x, o.y, o.r, COLORS[s.turn]); [[-5, -6], [3, -8], [0, 0]].forEach(([x, y]) => circle(ctx, o.x + x, o.y + y, 2.6, INK)); } else if (o.hit) { stick(ctx, o.x - 12, o.y, o.x + 12, o.y, '#fff', 11); } else { circle(ctx, o.x, o.y, 12, '#fff'); circle(ctx, o.x, o.y, 6, '#fff', '#ff5a3c', 4); } });
      if (s.aim) aimLine(ctx, s.list[0], s.aim, 110);
      say(ctx, `${s.turn === side ? 'Your ball' : names[s.turn]}`, W / 2, 530, 18);
      say(ctx, s.say || '', W / 2, 300, 30, '#ffd23f');
      say(ctx, String(s.score[side]), 30, 600, 30, COLORS[side]); say(ctx, String(s.score[1 - side]), 30, 40, 30, COLORS[1 - side]);
      if (s.end) say(ctx, s.end.who === 'draw' ? 'Draw!' : s.end.who === side ? 'Yes! 🎉' : 'Oh no!', W / 2, 380, 40, '#ffd23f');
    });
  }
};

// ---- Sling Puck: live ----
const GAP = 34;
export const slingpuck = lanes({
  info: { how: 'Pull a puck back and let it go through the small gate. First to have none left on their side wins.' },
  floor: 'wood', noLine: true,
  setup(s) { s.list = [0, 1].flatMap((side) => range(5).map((i) => puck(60 + i * 60, side ? 90 : H - 90, 17, side))); },
  make: () => ({ aim: null, i: -1 }),
  down(me, q, s, side) {
    const at = side ? { x: W - q.x, y: H - q.y } : q;
    const o = s.list.map((k, i) => ({ i, d: dist(k, at), k })).filter((t) => (t.k.y < H / 2) === Boolean(side) && Math.hypot(t.k.vx, t.k.vy) < 120).sort((a, b) => a.d - b.d)[0];
    if (o && o.d < 40) { me.i = o.i; me.aim = { x0: q.x, y0: q.y, x: q.x, y: q.y }; }
  },
  move(me, q) { if (me.aim) { me.aim.x = q.x; me.aim.y = q.y; } },
  up(me, q, s, side) {
    const shot = me.aim && !q.cancel && pullShot({ ...me.aim, x: q.x, y: q.y }, 90, 760);
    if (shot) { const d = side ? -1 : 1; Object.assign(s.list[me.i], { vx: shot.vx * d, vy: shot.vy * d }); }
    me.aim = null;
  },
  all(s, dt) {
    const before = s.list.map((o) => o.y);
    slide(s.list, dt, 210);
    s.list.forEach((o, i) => {
      const up = before[i] < H / 2;
      const inGate = Math.abs(o.x - W / 2) < GAP - o.r + 4;
      const edge = up ? H / 2 - 7 - o.r : H / 2 + 7 + o.r;
      if (!inGate && (up ? o.y > edge : o.y < edge)) { o.y = edge; o.vy *= -0.8; }
    });
    const n = [0, 1].map((side) => s.list.filter((o) => (o.y < H / 2) === Boolean(side)).length);
    s.score = [n[0], n[1]];
    if (!n[0] || !n[1]) { s.score = n[0] ? [0, 1] : [1, 0]; finish(s, n[0] ? 1 : 0); } else if (s.t > 120) finish(s, n[0] === n[1] ? 'draw' : n[0] < n[1] ? 0 : 1);
  },
  draw(ctx, me, s, side) { if (!me.aim) return; const o = s.list[me.i]; aimLine(ctx, side ? { x: W - o.x, y: H - o.y } : o, me.aim, 90); },
  under(ctx) { box(ctx, -8, H / 2 - 7, W / 2 - GAP + 8, 14, 4, '#8a4a2a'); box(ctx, W / 2 + GAP, H / 2 - 7, W, 14, 4, '#8a4a2a'); },
  over(ctx, s) { s.list.forEach((o) => { circle(ctx, o.x, o.y, o.r, COLORS[o.side]); circle(ctx, o.x, o.y, o.r - 7, null, '#fff', 2.5); }); }
});

// ---- Ball over the net: the ball falls to whichever side it is on ----
function volley({ how, floor, jump, art, ballArt }) {
  const serve = (s) => { const d = s.first ? -1 : 1; s.ball = { x: W / 2 + between(s, -60, 60), y: H / 2 + d * 90, vx: between(s, -60, 60), vy: -d * 190, r: 20 }; s.hits = 0; s.last = null; };
  const game = lanes({
    info: { how }, floor, setup: serve,
    make: () => ({ x: W / 2, y: 590, tx: W / 2, ty: 590, vy: 0, vx: 0, r: 30 }),
    down(me, q) { me.tx = clamp(q.x, 30, W - 30); if (jump) { if (me.y > 588) me.vy = -430; } else me.ty = clamp(q.y, 385, 604); },
    move(me, q) { me.tx = clamp(q.x, 30, W - 30); if (!jump) me.ty = clamp(q.y, 385, 604); },
    step(me, dt) {
      const x = me.x;
      const y = me.y;
      me.x = toward(me.x, me.tx, (jump ? 420 : 620) * dt);
      if (jump) { me.vy += 1100 * dt; me.y = Math.min(590, me.y + me.vy * dt); } else me.y = toward(me.y, me.ty, 620 * dt);
      me.vx = (me.x - x) / dt;
      me.sy = (me.y - y) / dt;
    },
    all(s, dt) {
      const b = s.ball;
      const d = b.y > H / 2 ? 1 : -1;
      b.vy += d * 430 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < b.r || b.x > W - b.r) { b.x = clamp(b.x, b.r, W - b.r); b.vx *= -0.9; }
      s.p.forEach((m, side) => {
        const at = side ? { x: W - m.x, y: H - m.y } : m;
        const e = Math.hypot(b.x - at.x, b.y - at.y) || 1;
        if (e > b.r + m.r) return;
        const nx = (b.x - at.x) / e;
        const ny = (b.y - at.y) / e;
        b.x = at.x + nx * (b.r + m.r);
        b.y = at.y + ny * (b.r + m.r);
        const sign = side ? -1 : 1;
        const power = clamp(430 + Math.max(0, -(m.sy || 0)) * 0.3, 430, 620);
        b.vx = nx * power * 0.75 + (m.vx || 0) * sign * 0.12;
        b.vy = ny * power;
        if (b.vy * sign > -160) b.vy = -160 * sign;
      });
      limitSpeed(b, 660);
      if (b.y > H - b.r || b.y < b.r) point(s, b.y > H / 2 ? 1 : 0, 5);
    },
    draw: (ctx, me, s, side) => art(ctx, me, side, s),
    over(ctx, s) { for (let x = 0; x < W; x += 24) line(ctx, x, H / 2 - 9, x + 24, H / 2 + 9, '#fff', 2); stick(ctx, 0, H / 2, W, H / 2, '#fff', 4); ballArt(ctx, s.ball); }
  });
  return game;
}
export const beachball = volley({
  how: 'Slide your animal under the ball to send it over the net. Do not let it fall on your side. First to 5.', floor: 'sand',
  art: (ctx, me, side) => critter(ctx, me.x, me.y, 30, COLORS[side]),
  ballArt: (ctx, b) => { circle(ctx, b.x, b.y, b.r, '#fff'); ['#ff5a7a', '#ffd23f', '#5fb4ff'].forEach((c, i) => { ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.arc(b.x, b.y, b.r - 2, b.x / 30 + i * 2.1, b.x / 30 + i * 2.1 + 1.05); ctx.fillStyle = c; ctx.fill(); }); }
});
export const crabvolley = volley({
  how: 'Your crab walks to your finger and jumps with each tap. Send the coconut over the net. First to 5.', floor: 'water', jump: true,
  art: (ctx, me, side) => { [-1, 1].forEach((i) => { stick(ctx, me.x + i * 24, me.y + 6, me.x + i * 40, me.y - 12, COLORS[side], 7); circle(ctx, me.x + i * 42, me.y - 18, 11, COLORS[side]); line(ctx, me.x + i * 20, me.y + 22, me.x + i * 32, me.y + 34, INK, 5); }); critter(ctx, me.x, me.y, 27, COLORS[side], { ears: 'frog' }); },
  ballArt: (ctx, b) => { circle(ctx, b.x, b.y, b.r, '#a8673a'); [[-5, -5], [5, -5], [0, 4]].forEach(([x, y]) => circle(ctx, b.x + x, b.y + y, 3, INK)); }
});

// ---- Ball Party: send all balls to the other half ----
export const ballparty = lanes({
  info: { how: 'Push the balls to the other side with your animal. After 40 seconds, fewer balls on your side wins.' },
  time: 40, floor: 'sky',
  setup(s) { s.balls = range(10).map((i) => ({ x: 40 + i % 5 * 70, y: i < 5 ? 250 : 390, r: 11 + i % 3 * 4, vx: 0, vy: 0, m: 0.5 + i % 3 * 0.4, c: i % 5 })); },
  make: (s, side) => ({ ...homeSpot(side), r: 28, vx: 0, vy: 0, tx: W / 2, ty: 530, m: 8 }),
  down(me, q) { me.tx = clamp(q.x, 28, W - 28); me.ty = clamp(q.y, 350, H - 28); },
  move(me, q) { me.tx = clamp(q.x, 28, W - 28); me.ty = clamp(q.y, 350, H - 28); },
  all(s, dt) {
    s.p.forEach((m, side) => {
      const gx = side ? W - m.tx : m.tx;
      const gy = side ? H - m.ty : m.ty;
      const d = Math.hypot(gx - m.x, gy - m.y);
      const v = Math.min(d / dt, 720);
      m.vx = d ? (gx - m.x) / d * v : 0;
      m.vy = d ? (gy - m.y) / d * v : 0;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    });
    slide(s.balls, dt, 55);
    s.balls.forEach((b) => { s.p.forEach((m) => { const was = [m.x, m.y]; knock(m, b, 0.9); [m.x, m.y] = was; }); limitSpeed(b, 640); });
    s.score = [0, 1].map((side) => s.balls.filter((b) => (b.y < H / 2) !== Boolean(side)).length);
    // Points count balls on the OTHER side, so more is better here too.
    s.score = [s.balls.length - s.score[0], s.balls.length - s.score[1]];
  },
  draw() {},
  over(ctx, s) { s.balls.forEach((b) => circle(ctx, b.x, b.y, b.r, ['#ffd23f', '#4fd68f', '#ff8a5c', '#b79bff', '#fff'][b.c])); s.p.forEach((m, side) => critter(ctx, m.x, m.y, m.r, COLORS[side], { up: side ? -1 : 1 })); }
});

// ---- Pinball ----
const BUMPS = [[180, 320, 26], [85, 262, 19], [275, 378, 19], [85, 378, 19], [275, 262, 19]];
const FLIP = [{ x: 92, d: 1 }, { x: 268, d: -1 }];
export const pinball = lanes({
  info: { how: 'Hold the left or right of your side to lift that flipper. Do not let the ball fall out on your end. First to 5.' },
  floor: 'night', noLine: true,
  setup(s) { s.ball = { x: W / 2 + 70, y: s.first ? 200 : 440, vx: between(s, -90, 90), vy: s.first ? -120 : 120, r: 12 }; s.lit = -1; s.glow = 0; },
  make: () => ({ up: [0, 0], ids: [null, null] }),
  down(me, q) { me.ids[q.x < W / 2 ? 0 : 1] = q.id; },
  up(me, q) { me.ids = me.ids.map((i) => (i === q.id ? null : i)); },
  step(me, dt) { me.up = me.up.map((v, i) => toward(v, me.ids[i] === null ? 0 : 1, 9 * dt)); },
  all(s, dt) {
    const b = s.ball;
    const d = b.y > H / 2 ? 1 : -1;
    b.vy += d * 300 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    s.glow = Math.max(0, s.glow - dt);
    if (b.x < b.r || b.x > W - b.r) { b.x = clamp(b.x, b.r, W - b.r); b.vx *= -0.9; }
    BUMPS.forEach(([x, y, r], i) => { const e = Math.hypot(b.x - x, b.y - y) || 1; if (e < r + b.r) { const nx = (b.x - x) / e; const ny = (b.y - y) / e; b.x = x + nx * (r + b.r); b.y = y + ny * (r + b.r); b.vx = nx * 330 + b.vx * 0.2; b.vy = ny * 330 + b.vy * 0.2; s.lit = i; s.glow = 0.2; } });
    // in the seat of the half the ball is on
    const side = d > 0 ? 0 : 1;
    const me = s.p[side];
    const o = side ? { x: W - b.x, y: H - b.y, vx: -b.vx, vy: -b.vy } : b;
    const put = () => { if (side) Object.assign(b, { x: W - o.x, y: H - o.y, vx: -o.vx, vy: -o.vy }); };
    // side ramps lead to the flippers
    const ramp = o.x < 92 ? 520 + (o.x / 92) * 38 : o.x > 268 ? 520 + ((W - o.x) / 92) * 38 : null;
    if (ramp !== null && o.y > ramp - b.r) { o.y = ramp - b.r; if (o.vy > 0) { o.vy *= -0.25; o.vx += (o.x < W / 2 ? 1 : -1) * 120; } put(); }
    FLIP.forEach((f, i) => {
      const along = (o.x - f.x) * f.d;
      if (along < -6 || along > 74) return;
      const y = 560 + along * (0.35 - me.up[i] * 0.85);
      if (o.y < y - b.r || o.y > y + 22 || o.vy < -60) return;
      o.y = y - b.r;
      const live = me.ids[i] !== null && me.up[i] < 1;
      if (live) { o.vy = -(330 + along * 4.4); o.vx = f.d * (110 - along * 3.2); } else { o.vy *= -0.3; o.vx += f.d * (me.up[i] > 0.5 ? -40 : 55); }
      put();
    });
    limitSpeed(b, 720);
    if (b.y > H + 14 || b.y < -14) point(s, b.y > H / 2 ? 1 : 0, 5);
  },
  draw(ctx, me, s, side) {
    [[0, 520, 92, 558], [W, 520, 268, 558]].forEach((c) => stick(ctx, ...c, '#b79bff', 9));
    FLIP.forEach((f, i) => stick(ctx, f.x, 560, f.x + f.d * 70, 560 + 70 * (0.35 - me.up[i] * 0.85), COLORS[side], 14));
  },
  over(ctx, s) { BUMPS.forEach(([x, y, r], i) => { circle(ctx, x, y, r, s.lit === i && s.glow ? '#fff' : ['#ffd23f', '#ff8a5c', '#4fd68f', '#5fd0ff', '#ff8fc0'][i]); circle(ctx, x, y, r * 0.5, null, INK, 2); }); circle(ctx, s.ball.x, s.ball.y, s.ball.r, '#e8ecf5'); }
});

// ---- Brick Blast ----
const COLS = 8;
const brick = (i) => ({ x: 4 + i % COLS * 44, y: H / 2 - 48 + Math.floor(i / COLS) * 24, w: 44, h: 24 });
export const brickblast = lanes({
  info: { how: 'Slide your bat and break the bricks in the middle with your ball. Each brick is a point. A lost ball costs 2.' },
  floor: 'night', noLine: true, time: 90, scoreAt: 78, clockAt: { x: 34, y: H / 2 + 78 },
  setup(s) { s.bricks = range(32).map(() => 1); s.balls = [0, 1].map((side) => ({ x: W / 2, y: side ? 150 : H - 150, vx: side ? -130 : 130, vy: side ? 290 : -290, r: 10, side })); },
  make: () => ({ x: W / 2, want: W / 2 }),
  down(me, q) { me.want = clamp(q.x, 42, W - 42); },
  move(me, q) { me.want = clamp(q.x, 42, W - 42); },
  step(me, dt) { me.x = toward(me.x, me.want, 900 * dt); },
  all(s, dt) {
    s.balls.forEach((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < b.r || b.x > W - b.r) { b.x = clamp(b.x, b.r, W - b.r); b.vx *= -1; }
      const i = s.bricks.findIndex((on, k) => { if (!on) return false; const r = brick(k); return b.x > r.x - b.r && b.x < r.x + r.w + b.r && b.y > r.y - b.r && b.y < r.y + r.h + b.r; });
      if (i >= 0) { s.bricks[i] = 0; s.score[b.side] += 1; const r = brick(i); if (b.x > r.x && b.x < r.x + r.w) b.vy *= -1; else b.vx *= -1; }
      [0, 1].forEach((side) => { const py = side ? 50 : H - 50; const px = side ? W - s.p[1].x : s.p[0].x; if (Math.abs(b.y - py) < 16 && Math.abs(b.x - px) < 48 && (side ? b.vy < 0 : b.vy > 0)) { b.vy *= -1; b.vx = clamp((b.x - px) * 6.5, -280, 280); b.side = side; } });
      if (b.y > H + 15 || b.y < -15) { const side = b.y < 0 ? 1 : 0; s.score[side] = Math.max(0, s.score[side] - 2); Object.assign(b, { x: W / 2, y: side ? 150 : H - 150, vx: between(s, -150, 150), vy: side ? 290 : -290, side }); }
    });
    if (!s.bricks.some(Boolean)) finish(s, best(s));
  },
  draw(ctx, me, s, side) { box(ctx, me.x - 40, 582, 80, 16, 8, COLORS[side]); },
  over(ctx, s) { s.bricks.forEach((on, i) => { if (on) { const r = brick(i); box(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 5, ['#ff5a7a', '#ffd23f', '#4fd68f', '#5fb4ff'][Math.floor(i / COLS)]); } }); s.balls.forEach((b) => circle(ctx, b.x, b.y, b.r, '#fff', COLORS[b.side], 5)); }
});

// ---- Fruit Merge ----
const SIZES = [11, 15, 20, 26, 33, 41, 50];
const FRUITS = ['🍒', '🍓', '🍇', '🍊', '🍎', '🍑', '🍉'];
export const fruitmerge = lanes({
  info: { how: 'Tap to drop fruit. Two of the same become a bigger one. Most points in 75 seconds. Do not fill up your box!' },
  time: 75, floor: 'sky', same: true,
  make: (s) => ({ list: [], x: W / 2, next: 0, wait: 0, r: 1 + Math.floor(rnd(s) * 9000), high: 0 }),
  down(me, q) { me.x = clamp(q.x, 60, W - 60); me.held = true; },
  move(me, q) { if (me.held) me.x = clamp(q.x, 60, W - 60); },
  up(me) {
    if (!me.held || me.wait) return;
    me.held = false;
    me.list.push({ x: me.x, y: 378, vy: 0, vx: 0, k: me.next, r: SIZES[me.next] });
    me.r = (me.r * 1103 + 377) % 9973;
    me.next = me.r % 3;
    me.wait = 0.4;
  },
  step(me, dt, s, side) {
    me.wait = Math.max(0, me.wait - dt);
    const L = me.list;
    L.forEach((o) => { o.vy += 900 * dt; o.vx *= 1 - 2 * dt; o.x += o.vx * dt; o.y += o.vy * dt; });
    for (let n = 0; n < 2; n += 1) {
      for (let i = 0; i < L.length; i += 1) for (let j = i + 1; j < L.length; j += 1) {
        const a = L[i];
        const b = L[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const gap = a.r + b.r - d;
        if (gap <= 0) continue;
        if (a.k === b.k && a.k < 6) { Object.assign(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, k: a.k + 1, r: SIZES[a.k + 1], vx: 0, vy: 0 }); L.splice(j, 1); s.score[side] += (a.k + 1) * 2; j -= 1; continue; }
        const t = b.r / (a.r + b.r);
        a.x -= dx / d * gap * t; a.y -= dy / d * gap * t;
        b.x += dx / d * gap * (1 - t); b.y += dy / d * gap * (1 - t);
      }
      L.forEach((o) => { o.x = clamp(o.x, 46 + o.r, W - 46 - o.r); if (o.y > 628 - o.r) o.y = 628 - o.r; });
    }
    // what was pushed cannot keep falling speed
    L.forEach((o) => { if (o.oy !== undefined) { o.vy = clamp((o.y - o.oy) / dt, -200, 700); o.vx = clamp((o.x - o.ox) / dt, -160, 160) * 0.9; } o.ox = o.x; o.oy = o.y; });
    me.high = L.some((o) => o.y - o.r < 388 && Math.abs(o.vy) < 40) && !me.wait ? me.high + dt : 0;
    if (me.high > 1.6) finish(s, 1 - side);
  },
  draw(ctx, me, s, side) {
    box(ctx, 42, 388, W - 84, 246, 8, 'rgba(255,255,255,.65)');
    stick(ctx, 42, 384, 42, 634, COLORS[side], 6); stick(ctx, W - 42, 384, W - 42, 634, COLORS[side], 6);
    line(ctx, 48, 388, W - 48, 388, me.high ? '#ff5a3c' : 'rgba(37,27,59,.3)', 3, [8, 8]);
    me.list.forEach((o) => { circle(ctx, o.x, o.y, o.r, ['#ff8fa3', '#ff6b81', '#b79bff', '#ffb347', '#ff5a5a', '#ffc9a3', '#7dd373'][o.k], INK, 2); pic(ctx, FRUITS[o.k], o.x, o.y, o.r * 1.6); });
    if (!me.wait) pic(ctx, FRUITS[me.next], me.x, 360, SIZES[me.next] * 2);
  }
});
