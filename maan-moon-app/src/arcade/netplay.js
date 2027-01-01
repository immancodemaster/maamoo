// Live play on two phones. The player who invited (side 0) runs the real game and sends it out 20 times a second.
// The other phone runs the same game a little ahead to hide the delay, and is corrected by every update.
// No screen or network code here: time comes in as seconds, messages go out through send().
import { DT } from './core.js';

const SEND_STATE = 1 / 20;
const SEND_MOVE = 1 / 25;
const MAX_LEAD = 0.5; // round trips up to this long stay fair for both
const copy = (v) => JSON.parse(JSON.stringify(v));
const short = (key, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v);
const KINDS = { d: 'down', m: 'move', u: 'up' };
const play = (engine, s, kind, p) => { if (s.winner === null) engine[KINDS[kind]]?.(s, p); };

export class Host {
  constructor(engine, send) {
    Object.assign(this, { engine, send, side: 0, s: engine.create(0), phase: 'wait', count: 0, owed: 0, since: 0, ack: 0 });
  }
  // both = the other person is connected and looking at the game
  ready(both) {
    if (this.s.winner !== null) { this.push(); return; }
    if (both && this.phase === 'wait') { this.phase = 'count'; this.count = 3; }
    if (!both) { this.phase = 'wait'; }
    this.push();
  }
  input(kind, p) { if (this.phase === 'play') play(this.engine, this.s, kind, { ...p, side: 0, far: true }); }
  receive(msg) {
    if (msg.t !== 'i' || !KINDS[msg.k]) return;
    this.ack = Math.max(this.ack, Number(msg.q) || 0);
    if (this.phase !== 'play' || !Number.isFinite(msg.x) || !Number.isFinite(msg.y)) return;
    play(this.engine, this.s, msg.k, { id: 1, side: 1, far: true, x: msg.x, y: msg.y, cancel: Boolean(msg.c) });
  }
  push(always = true) {
    this.since = 0;
    const text = JSON.stringify({ t: 's', ph: this.phase, c: Math.ceil(this.count), a: this.ack, s: this.s }, short);
    // Board games stand still most of the time: then once a second is enough.
    this.quiet = text === this.lastText ? this.quiet + SEND_STATE : 0;
    if (!always && this.quiet && this.quiet < 1) return;
    this.lastText = text;
    this.quiet = 0;
    this.send(JSON.parse(text));
  }
  frame(dt) {
    if (this.phase === 'count') { this.count -= dt / 0.8; if (this.count <= 0) { this.count = 0; this.phase = 'play'; } }
    if (this.phase === 'play') {
      this.owed = Math.min(this.owed + dt, 0.1);
      while (this.owed >= DT && this.s.winner === null) { this.engine.step(this.s, DT); this.owed -= DT; }
      if (this.s.winner !== null) { this.phase = 'over'; this.push(); }
    }
    this.since += dt;
    if (this.phase !== 'over' && this.phase !== 'wait' && this.since >= SEND_STATE) this.push(false);
  }
  get view() { return this.s; }
}

export class Guest {
  constructor(engine, send) {
    Object.assign(this, { engine, send, side: 1, s: engine.create(0), phase: 'wait', count: 0, owed: 0, now: 0, q: 0, sent: [], held: null, lastSent: -1, rtt: 0.1, truth: null });
  }
  ready(both) { if (!both) this.phase = 'wait'; }
  input(kind, p) {
    if (this.phase !== 'play') return;
    const mine = { k: kind, p: { ...p, id: 1, side: 1, far: true }, at: this.now };
    play(this.engine, this.s, kind, mine.p);
    if (kind === 'm') { this.held = mine; this.flush(false); return; }
    this.flush(true);
    this.post(mine);
  }
  // Finger moves come faster than they need to go out, so only the newest one is sent.
  flush(force) {
    if (!this.held || (!force && this.now - this.lastSent < SEND_MOVE)) return;
    this.post(this.held);
    this.held = null;
    this.lastSent = this.now;
  }
  post(one) {
    this.q += 1;
    this.sent.push({ ...one, q: this.q });
    this.send({ t: 'i', q: this.q, k: one.k, x: Math.round(one.p.x * 10) / 10, y: Math.round(one.p.y * 10) / 10, ...(one.p.cancel ? { c: 1 } : {}) });
  }
  receive(msg) {
    if (msg.t !== 's' || !msg.s) return;
    this.phase = msg.ph;
    this.count = msg.c;
    this.truth = msg.s;
    this.sent = this.sent.filter((i) => i.q > msg.a);
    const s = copy(msg.s);
    this.s = s;
    if (msg.ph !== 'play') { this.sent = []; this.held = null; return; }
    // Run forward over the delay, with my moves that the other phone has not seen yet.
    const todo = [...this.sent, ...(this.held ? [this.held] : [])];
    const steps = Math.round(Math.min(this.rtt, MAX_LEAD) / DT);
    for (let i = steps; i > 0 && s.winner === null; i -= 1) {
      while (todo.length && todo[0].at <= this.now - i * DT) { const one = todo.shift(); play(this.engine, s, one.k, one.p); }
      this.engine.step(s, DT);
    }
    todo.forEach((one) => play(this.engine, s, one.k, one.p));
    this.owed = 0;
  }
  frame(dt) {
    this.now += dt;
    this.flush(false);
    if (this.phase !== 'play') return;
    this.owed = Math.min(this.owed + dt, 0.1);
    while (this.owed >= DT && this.s.winner === null) { this.engine.step(this.s, DT); this.owed -= DT; }
  }
  // Points and the winner are shown only when the real game says so, never from my guess.
  get view() { return this.truth ? { ...this.s, score: this.truth.score, winner: this.truth.winner } : this.s; }
}
