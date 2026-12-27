// Keeps one phone's player on the shared play state. No Firebase in here, so it can be
// tested with a fake player and a fake clock.
//
// A player has: ready, state() ('playing' | 'paused' | 'buffering' | 'ended' | 'idle'),
// time(), duration(), play(), pause(), seek(s), setRate(r), and canNudge
// (true when it can run a few % faster/slower to close a small gap without a jump).
import { targetAt } from './movies.js';

const JUMP = 1.5;          // seconds apart before we jump
const NUDGE = 0.2;         // seconds apart before we speed up / slow down a little
const SETTLE_MS = 3000;    // let a seek or play finish before correcting again
const OWN_EVENT_MS = 1200; // player events this soon after our own command are ours
const ODD_PAUSE_MS = 900;  // the player paused by itself: wait this long to hear if the person did it

export class SyncEngine {
  // send(next) saves a new play state and resolves to the saved patch, or false.
  constructor({ player, now, send, onError = () => {}, isHidden = () => false }) {
    Object.assign(this, { player, now, send, onError, isHidden });
    this.play = null;
    this.mine = null;      // my latest command, shown at once while it is being saved
    this.queued = null;
    this.sending = false;
    this.settleUntil = 0;
    this.commandedAt = -Infinity;
    this.rate = 1;
    this.wasPlaying = false;
    this.oddPauseAt = 0;
  }

  get desired() { return this.mine || this.play; }
  target() { return targetAt(this.desired, this.now()); }

  setPlay(play) {
    const changed = play?.seq !== this.play?.seq;
    this.play = play || null;
    if (this.mine && !this.sending && !this.queued) this.mine = null;
    if (changed) this.tick(true);
  }

  // ---------- my buttons ----------
  command(patch) {
    const t = this.target();
    if (!this.desired || !t.started) return;
    let pos = t.pos;
    // Pausing: freeze on the frame I actually see, if I'm in sync.
    if (this.player.ready && Math.abs(this.player.time() - t.pos) < JUMP) pos = this.player.time();
    const end = this.player.ready ? this.player.duration() : 0;
    const next = { playing: t.playing, rate: t.rate, pos, ...patch, at: this.now() };
    next.pos = Math.max(0, end ? Math.min(next.pos, end - 0.5) : next.pos);
    this.mine = next;
    this.queued = next;
    this.tick(true);
    this.flush();
  }

  // One save at a time; quick taps in between collapse into the newest one.
  async flush() {
    if (this.sending) return;
    this.sending = true;
    while (this.queued) {
      const next = this.queued;
      this.queued = null;
      try {
        const saved = await this.send(next);
        if (saved?.play && saved.play.seq > (this.play?.seq || 0)) this.play = saved.play;
      } catch (error) {
        this.onError(error);
      }
    }
    this.sending = false;
    this.mine = null;
    this.tick(true);
  }

  // ---------- keep up ----------
  act(fn, settle = SETTLE_MS) {
    this.commandedAt = this.now();
    this.settleUntil = this.commandedAt + settle;
    fn();
  }

  setRate(rate) {
    if (Math.abs(rate - this.rate) < 0.001) return;
    this.rate = rate;
    this.player.setRate(rate);
  }

  tick(force = false) {
    const p = this.player;
    if (!p.ready) return;
    const now = this.now();
    const state = p.state();
    if (state === 'playing') this.wasPlaying = true;
    if (!force && now < this.settleUntil) return;
    const t = this.target();
    const gap = t.pos - p.time(); // + = I'm behind
    if (state !== 'paused') this.oddPauseAt = 0;

    if (!t.playing) {
      this.wasPlaying = false;
      this.setRate(t.rate);
      if (state === 'playing' || state === 'buffering') this.act(() => p.pause(), 500);
      if (Math.abs(gap) > 0.4) this.act(() => p.seek(t.pos), 1000);
      return;
    }
    const end = p.duration();
    if (end && t.pos >= end - 0.3) return; // film is over
    // Don't press play over someone who just paused in the player itself; onPlayerState will tell.
    if (state === 'paused' && this.wasPlaying && !force) {
      this.oddPauseAt ||= now;
      if (now - this.oddPauseAt < ODD_PAUSE_MS) return;
    }
    if (state !== 'playing' && state !== 'buffering') {
      this.wasPlaying = false;
      this.setRate(t.rate);
      this.act(() => { if (Math.abs(gap) > 0.4) p.seek(t.pos); p.play(); });
      return;
    }
    if (state === 'buffering' && !force) return;
    if (Math.abs(gap) > (force ? 0.6 : JUMP)) {
      this.setRate(t.rate);
      this.act(() => p.seek(t.pos));
    } else if (p.canNudge && Math.abs(gap) > NUDGE) {
      this.setRate(t.rate * (gap > 0 ? 1.06 : 0.94));
    } else if (!p.canNudge || Math.abs(gap) < NUDGE / 2 || Math.sign(gap) !== Math.sign(this.rate - t.rate)) {
      this.setRate(t.rate);
    }
  }

  // ---------- the person used the player itself (YouTube's own tap, headset button) ----------
  onPlayerState(state) {
    if (state !== 'paused' && state !== 'playing') return;
    if (this.now() - this.commandedAt < OWN_EVENT_MS || this.isHidden()) return;
    const t = this.target();
    if (!t.started) { this.tick(true); return; }
    const end = this.player.duration();
    if (end && t.pos >= end - 1) return;
    if (state === 'paused' && t.playing) this.command({ playing: false });
    else if (state === 'playing' && !t.playing) this.command({ playing: true });
  }
}
