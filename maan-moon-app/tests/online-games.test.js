import { describe, expect, it } from 'vitest';
import { liveType } from '../src/arcade/list.js';
import { ARCADE, engineOf } from '../src/arcade/index.js';
import { DT, H, W } from '../src/arcade/core.js';
import { Guest, Host } from '../src/arcade/netplay.js';
import { applyGameMove, canPlayGame, createGame, gameCatalog, inviteExpired } from '../src/lib/games.js';
import { cleanPlayCode, isPlayCode, newPlayCode, playCodeIn, playText } from '../src/lib/invite.js';
import { PlayRoom } from '../src/lib/playRoom.js';
import { botShot, penaltyKicks, randomPenalty } from '../src/lib/farGames.js';

const A = 'partnerA';
const B = 'partnerB';
const players = [B, A];
const nested = (v) => (Array.isArray(v) ? v.some((x) => Array.isArray(x) || nested(x)) : v && typeof v === 'object' ? Object.values(v).some(nested) : false);

describe('pool and mini golf on two phones', () => {
  it.each(['pool', 'minigolf'])('%s: two bots finish a game, only the one whose turn it is can shoot', (type) => {
    let g = createGame(type, B);
    expect(applyGameMove(g, A, '{"vx":0,"vy":-300}', players)).toBe(g);
    ['nope', 'null', '{"vx":1e9,"vy":0}', '{"vx":null,"vy":5}', '{"vx":0,"vy":0}'].forEach((bad) => expect(applyGameMove(g, B, bad, players)).toBe(g));
    let shots = 0;
    while (!g.finished && shots < 400) {
      const who = g.turn;
      const next = applyGameMove(g, who, botShot(type, g.table, players.indexOf(who)), players);
      expect(next).not.toBe(g);
      expect(next.before).toEqual(g.table);
      g = next;
      shots += 1;
    }
    expect(g.finished).toBe(true);
    expect(g.shot.n).toBe(shots);
    expect(g.draw || players.includes(g.winner)).toBe(true);
    expect(nested(g)).toBe(false); // Firestore cannot store a list inside a list
    expect(JSON.stringify(g).length).toBeLessThan(6000);
  });
});

describe('penalty kicks on two phones', () => {
  it('counts a goal when the keeper jumps the other way', () => {
    expect(penaltyKicks('LLLLL-CCCCC', 'RRRRR-LLLCR').map((k) => k.goal)).toEqual([false, false, false, true, true]);
    let g = createGame('penalty', B);
    expect(applyGameMove(g, B, 'LLLL-CCCCC', players)).toBe(g);
    g = applyGameMove(g, B, 'LLLLL-CCCCC', players);
    expect([canPlayGame(g, B), canPlayGame(g, A)]).toEqual([false, true]);
    g = applyGameMove(g, A, 'CCCCC-LLLCR', players); // B scores 2, A scores 0
    expect([g.winner, g.finished]).toEqual([B, true]);
    expect(randomPenalty()).toMatch(/^[LCR]{5}-[LCR]{5}$/);
  });
});

describe('live games', () => {
  it('only the first player reports the result; old invites end', () => {
    const g = createGame('pingpong', B);
    expect([canPlayGame(g, B), canPlayGame(g, A)]).toEqual([false, true]);
    expect(applyGameMove(g, A, '{"s":[0,5],"w":1}', players)).toBe(g);
    expect(applyGameMove(g, B, '{"s":[5,0],"w":7}', players)).toBe(g);
    expect(applyGameMove(g, B, 'x', players)).toBe(g);
    expect(applyGameMove(g, B, '{"s":[3,5],"w":1}', players)).toMatchObject({ winner: A, finished: true, score: [3, 5] });
    const old = { ...g, startedAt: Date.now() - 25 * 3600000 };
    expect([inviteExpired(old), canPlayGame(old, A)]).toEqual([true, false]);
    gameCatalog.filter((c) => c.mode === 'live').forEach((c) => expect(engineOf(c.type)?.mode).toBe('live'));
  });

  // Two phones with a delay between them (seconds one way), random fingers on both.
  function match(engine, delay, fingers) {
    let time = 0;
    const mail = [];
    const link = (to) => (m) => mail.push({ to, at: time + delay * (0.8 + Math.random() * 0.4), m: JSON.stringify(m) });
    const host = new Host(engine, link('guest'));
    const guest = new Guest(engine, link('host'));
    guest.rtt = delay * 2;
    host.ready(true);
    const sizes = [];
    for (let i = 0; i < 400 * 60 && !(host.phase === 'over' && guest.phase === 'over'); i += 1) {
      time += 1 / 60;
      for (let k = 0; k < mail.length;) {
        if (mail[k].at > time) { k += 1; continue; }
        const { to, m } = mail.splice(k, 1)[0];
        sizes.push(m.length);
        (to === 'host' ? host : guest).receive(JSON.parse(m));
      }
      fingers(host, guest, i);
      host.frame(1 / 60);
      guest.frame(1 / 60);
    }
    return { host, guest, sizes, time };
  }
  const poke = (net, side, engine) => {
    if (Math.random() > (engine.shared ? 0.9 : 0.15)) return;
    const p = { id: 1, x: Math.random() * W, y: engine.shared ? Math.random() * H : (side ? 0 : H / 2) + Math.random() * H / 2 };
    net.held1 = !net.held1;
    net.input(net.held1 ? 'd' : 'u', p);
    if (net.held1) net.input('m', { ...p, x: p.x + 40 });
  };
  it.each(ARCADE.map((g) => liveType(g.id)))('%s: both phones show the same, with a 90 ms delay', (type) => {
    const engine = engineOf(type);
    const { host, guest, sizes, time } = match(engine, 0.09, (h, g) => { poke(h, 0, engine); poke(g, 1, engine); });
    if (!engine.shared && type !== 'chess') expect(host.phase).toBe('over'); // random taps can take very long in a board game
    if (host.phase === 'over') { expect(guest.view.score).toEqual(host.view.score); expect(guest.view.winner).toBe(host.view.winner); }
    expect(host.s.seed === undefined || host.ack > 0).toBe(true); // the far player's fingers arrive
    expect(Math.max(...sizes)).toBeLessThan(7000);
    if (!engine.shared) expect(sizes.length / time).toBeLessThan(70); // messages a second, both ways
  });

  it('ping pong: a careful far player returns the ball at 90 ms each way', () => {
    const engine = ARCADE.find((e) => e.id === 'pingpong');
    let returns = 0;
    let was = 0;
    const { host } = match(engine, 0.09, (h, g, i) => {
      const follow = (net, side) => { if (i % 2) net.input(i === 1 ? 'd' : 'm', { id: 1, x: net.view.ball.x, y: side ? 62 : H - 62 }); };
      if (h.phase === 'play' && i < 300 * 60) follow(g, 1); // the host never moves
      if (was < 0 && h.s.ball.vy > 0) returns += 1;
      was = h.s.ball.vy;
    });
    expect(returns).toBeGreaterThan(0);
    expect(host.s.winner).toBe(1);
    expect(host.s.score[0]).toBeLessThanOrEqual(1);
  });

  it('waits when the other one leaves, and goes on with a new countdown', () => {
    const engine = ARCADE.find((e) => e.id === 'sumo');
    const out = [];
    const host = new Host(engine, (m) => out.push(m));
    host.ready(true);
    for (let i = 0; i < 400; i += 1) host.frame(1 / 60);
    expect(host.phase).toBe('play');
    host.ready(false);
    const t = host.s.time;
    host.frame(1);
    expect([host.phase, host.s.time, out.at(-1).ph]).toEqual(['wait', t, 'wait']);
    host.ready(true);
    expect([host.phase, host.count]).toEqual(['count', 3]);
    host.receive({ t: 'i', q: 1, k: 'constructor', x: 1, y: 1 });
    host.receive({ t: 'i', q: 2, k: 'd', x: 'a', y: null });
    expect(DT).toBeGreaterThan(0);
  });

  it('the first to tap wins on slow internet too: both sides get about half (200 ms each way)', () => {
    const engine = ARCADE.find((g) => g.id === 'mathquiz');
    const DELAY = 0.2;
    const total = [0, 0];
    for (let n = 0; n < 12; n += 1) {
      let time = 0;
      const mail = [];
      const to = (who) => (m) => mail.push({ who, at: time + DELAY, text: JSON.stringify(m) });
      const host = new Host(engine, to(1));
      const guest = new Guest(engine, to(0));
      const both = [host, guest];
      guest.rtt = DELAY * 2;
      host.ready(true);
      const plan = [{}, {}];
      for (let i = 0; i < 60 * 120 && host.phase !== 'over'; i += 1) {
        time += 1 / 60;
        while (mail.length && mail[0].at <= time) { const m = mail.shift(); both[m.who].receive(JSON.parse(m.text)); }
        both.forEach((net, side) => {
          const s = net.view;
          if (net.phase !== 'play' || s.again || s.end) return;
          const mine = s.p[side];
          const key = `${mine.text}${s.score}`;
          if (plan[side].key !== key) plan[side] = { key, at: time + 0.6 + Math.random() * 0.2 };
          if (plan[side].done || time < plan[side].at) return;
          plan[side].done = true;
          const x = 66 + mine.list.indexOf(mine.ans) * 114;
          net.input('d', { id: 1, x: side ? W - x : x, y: side ? H - 540 : 540 });
        });
        both.forEach((net) => net.frame(1 / 60));
      }
      host.s.score.forEach((v, side) => { total[side] += v; });
    }
    const share = total[0] / (total[0] + total[1]);
    expect(share).toBeGreaterThan(0.3);
    expect(share).toBeLessThan(0.7);
  }, 30000);
});

describe('a room with a code', () => {
  // Two rooms joined by a line that can be cut.
  const pair = () => {
    const ends = [];
    const line = (me) => (h) => { ends[me] = h; h.state('joining'); return { send: (m) => { if (line.up) ends[1 - me]?.message(JSON.parse(JSON.stringify(m))); }, close: () => {} }; };
    line.up = false;
    const host = new PlayRoom({ host: true, name: 'Kutty', open: line(0), changed: () => {} });
    const guest = new PlayRoom({ host: false, name: 'Ravi', open: line(1), changed: () => {} });
    const join = () => { line.up = true; ends.forEach((h) => h.state('open')); ends.forEach((h) => h.room([true, true])); };
    const cut = () => { line.up = false; ends[1].state('lost'); ends[0].room([true, false]); };
    return { host, guest, join, cut };
  };
  const seat = (room) => { const got = { here: null, mail: [] }; const link = room.connect({ state: () => {}, room: (on) => { got.here = on[0] && on[1]; }, message: (m) => got.mail.push(m) }); return Object.assign(got, { link }); };

  it('the guest follows the host from game to game, and late messages stay out of the next game', () => {
    const { host, guest, join, cut } = pair();
    join();
    expect([host.both, host.rival, guest.rival]).toEqual([true, 'Ravi', 'Kutty']);
    host.pick('chess');
    expect(guest.game).toMatchObject({ id: 'chess', n: 1 });
    const a = seat(host);
    expect(a.here).toBe(false);
    const b = seat(guest);
    expect([a.here, b.here]).toEqual([true, true]);
    a.link.send({ t: 's', v: 1 });
    expect(b.mail.at(-1)).toMatchObject({ t: 's', v: 1 });
    cut();
    expect(a.here).toBe(false);
    join();
    expect([a.here, b.here, guest.game.n]).toEqual([true, true, 1]);
    a.link.close();
    expect(b.here).toBe(false);
    host.pick('rps');
    b.link.close();
    const c = seat(guest);
    a.link.send({ t: 's', v: 2 });
    expect(c.mail).toEqual([]);
    seat(host);
    expect(c.here).toBe(true);
    host.pick(null);
    expect(guest.game).toBe(null);
    guest.leave();
    expect(host.closed).toBe(true);
  });
  it('codes: easy letters, found again in a link', () => {
    const code = newPlayCode();
    expect(isPlayCode(code)).toBe(true);
    expect(playCodeIn(playText(code))).toBe(code);
    expect([cleanPlayCode(' abc-23 4x'), isPlayCode('ABC10O'), playCodeIn('see #play=abc')]).toEqual(['ABC234', false, '']);
  });
});
