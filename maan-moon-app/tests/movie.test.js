import { describe, expect, it } from 'vitest';
import { firstPlay, formatTime, parseTime, splitTimestamps, START_DELAY_MS, targetAt, youtubeId } from '../src/lib/movies.js';
import { remindersFor } from '../src/lib/movieReminders.js';
import { SyncEngine } from '../src/lib/movieSync.js';
import { STALL_MS, uploadLabel } from '../src/lib/movieUpload.js';

describe('movie helpers', () => {
  it('takes YouTube links only', () => {
    const id = 'dQw4w9WgXcQ';
    for (const ok of [`https://www.youtube.com/watch?v=${id}&t=5s`, `https://youtu.be/${id}?si=x`, `m.youtube.com/watch?v=${id}`, `https://youtube.com/live/${id}`, `https://www.youtube.com/shorts/${id}`]) expect(youtubeId(ok)).toBe(id);
    for (const bad of ['', id, `https://t.me/somechannel/${id}`, `https://youtube.com.evil.com/watch?v=${id}`, 'https://drive.google.com/file/d/abc', 'https://youtube.com/@channel']) expect(youtubeId(bad)).toBeNull();
  });

  it('reads and writes film times', () => {
    expect([formatTime(765), formatTime(3723), formatTime(5)]).toEqual(['12:45', '1:02:03', '0:05']);
    expect([parseTime('12:45'), parseTime('1:02:03'), parseTime('75:10'), parseTime('12:75'), parseTime('hi')]).toEqual([765, 3723, 4510, null, null]);
    expect(splitTimestamps('12:45 la paaru, apram 1:02:03!').filter((p) => p.time != null).map((p) => p.time)).toEqual([765, 3723]);
  });

  it('starts at the fixed time, or when both are ready', () => {
    const one = { partnerA: true, partnerB: false };
    const both = { partnerA: true, partnerB: true };
    expect(firstPlay(100000, one, 50000, 'partnerA').at).toBe(100000);
    expect(firstPlay(null, one, 50000, 'partnerA')).toBeNull();
    expect(firstPlay(null, both, 50000, 'partnerA').at).toBe(50000 + START_DELAY_MS);
    expect(firstPlay(100000, one, 200000, 'partnerA')).toBeNull(); // nobody was there in time
    expect(firstPlay(100000, both, 200000, 'partnerA').at).toBe(200000 + START_DELAY_MS);
    const play = firstPlay(100000, one, 50000, 'partnerA');
    expect(targetAt(play, 90000)).toMatchObject({ playing: false, startsIn: 10 });
    expect(targetAt({ ...play, rate: 1.5 }, 110000)).toMatchObject({ playing: true, pos: 15 });
  });

  it('reminds 10 minutes before and at the start, only for confirmed plans', () => {
    const now = 1e12;
    const m = { id: 'x', title: 'T', status: 'accepted', startAt: now + 3600000, play: null };
    expect(remindersFor([m], now).map((r) => r.at - now)).toEqual([3000000, 3600000]);
    expect(remindersFor([{ ...m, status: 'invited' }, { ...m, startAt: null }, { ...m, startAt: now - 1 }], now)).toEqual([]);
  });

  it('Watch together: reminders still come when the play time is set ahead, none once it runs', () => {
    const now = 1e12;
    const m = { id: 'x', title: 'T', status: 'accepted', startAt: now + 3600000, play: { playing: true, pos: 0, rate: 1, at: now + 3600000, seq: 1 } };
    expect(remindersFor([m], now).length).toBe(2);
    expect(remindersFor([{ ...m, play: { ...m.play, at: now - 1000 } }], now)).toEqual([]);
  });

  it('Watch together: the film runs from its start time even if nobody came', () => {
    const play = { playing: true, pos: 0, rate: 1, at: 1e12, seq: 1 };
    expect(targetAt(play, 1e12 - 60000)).toMatchObject({ started: false, startsIn: 60 });
    expect(targetAt(play, 1e12 + 20 * 60000)).toMatchObject({ started: true, playing: true, pos: 1200 });
  });
});

// Two phones with their own wrong-ish clocks, fake players, and a "server" with delay.
function world({ nudge = true, lag = 200 } = {}) {
  let time = 1e6;
  const jobs = [];
  const later = (ms, fn) => jobs.push({ at: time + ms, fn });
  const server = { play: { playing: true, pos: 0, rate: 1, at: 1e6 + 1000, by: 'a', seq: 1 } };
  const phones = ['a', 'b'].map((name, i) => {
    const s = { pos: 0, state: 'paused', rate: 1, stall: 0, seeks: 0 };
    const player = {
      ready: true, canNudge: nudge, state: () => s.state, time: () => s.pos, duration: () => 7200,
      play: () => { s.state = 'playing'; }, pause: () => { s.state = 'paused'; },
      seek: (x) => { s.pos = x; s.seeks += 1; }, setRate: (r) => { s.rate = r; }
    };
    const engine = new SyncEngine({
      player, now: () => time + (i ? 40 : -40),
      send: (next) => new Promise((resolve) => later(lag, () => {
        server.play = { ...next, by: name, seq: server.play.seq + 1 };
        phones.forEach((p) => later(lag / 2, () => p.engine.setPlay(server.play)));
        resolve({ play: server.play });
      }))
    });
    return { s, engine };
  });
  phones.forEach((p) => p.engine.setPlay(server.play));
  const run = async (seconds) => {
    for (let i = 0; i < seconds * 10; i += 1) {
      time += 100;
      for (const j of jobs.filter((x) => x.at <= time)) { jobs.splice(jobs.indexOf(j), 1); j.fn(); }
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
      phones.forEach(({ s, engine }) => {
        if (s.stall > 0) { s.stall -= 0.1; s.state = s.stall > 0 ? 'buffering' : 'playing'; } else if (s.state === 'playing') s.pos += 0.1 * s.rate;
        if (i % 5 === 0) engine.tick();
      });
    }
  };
  const [a, b] = phones;
  return { a, b, run, server, gap: () => Math.abs(a.s.pos - b.s.pos) };
}

describe('two phones stay together', () => {
  for (const nudge of [true, false]) {
    it(`start, pause, seek, speed (${nudge ? 'phone file' : 'YouTube'})`, async () => {
      const w = world({ nudge });
      await w.run(0.5);
      expect(w.a.s.state).toBe('paused');
      await w.run(20);
      expect([w.a.s.state, w.b.s.state]).toEqual(['playing', 'playing']);
      expect(w.gap()).toBeLessThan(nudge ? 0.4 : 1.6);

      w.b.engine.command({ playing: false });
      await w.run(2);
      expect([w.a.s.state, w.b.s.state]).toEqual(['paused', 'paused']);
      expect(w.gap()).toBeLessThan(0.5);
      w.a.engine.command({ playing: true });
      await w.run(5);
      expect([w.a.s.state, w.b.s.state]).toEqual(['playing', 'playing']);

      w.a.engine.command({ pos: 600 });
      await w.run(8);
      expect(w.b.s.pos).toBeGreaterThan(606);
      expect(w.gap()).toBeLessThan(nudge ? 0.4 : 1.6);
      w.b.engine.command({ rate: 1.5 });
      const before = w.a.s.pos;
      await w.run(20);
      expect(w.a.s.pos - before).toBeGreaterThan(27);
      expect(w.gap()).toBeLessThan(nudge ? 0.6 : 1.6);
    });
  }

  it('a phone with slow net catches up and does not disturb the other', async () => {
    const w = world();
    await w.run(10);
    w.b.s.stall = 6;
    const seq = w.server.play.seq;
    await w.run(15);
    expect(w.gap()).toBeLessThan(0.5);
    expect(w.a.s.seeks).toBe(0);
    expect(w.server.play.seq).toBe(seq);
  });

  it('three quick +10 taps add up to 30', async () => {
    const w = world();
    await w.run(11);
    const from = w.a.s.pos;
    for (let i = 0; i < 3; i += 1) w.a.engine.command({ pos: w.a.engine.target().pos + 10 });
    await w.run(5);
    expect(w.a.s.pos - from).toBeGreaterThan(34);
    expect(w.a.s.pos - from).toBeLessThan(36);
    expect(w.gap()).toBeLessThan(0.5);
  });

  it('hears a pause made just after the start', async () => {
    const w = world();
    await w.run(3.7);
    w.a.s.state = 'paused';
    await w.run(0.4);
    w.a.engine.onPlayerState('paused');
    await w.run(2);
    expect([w.a.s.state, w.b.s.state]).toEqual(['paused', 'paused']);
  });

  it('pausing with the player itself pauses both; our own pause is not echoed', async () => {
    const w = world();
    await w.run(10);
    w.a.s.state = 'paused';
    await w.run(0.6); // YouTube tells us a little late
    w.a.engine.onPlayerState('paused');
    await w.run(2);
    expect(w.b.s.state).toBe('paused');
    const seq = w.server.play.seq;
    w.b.engine.onPlayerState('paused');
    await w.run(2);
    expect(w.server.play.seq).toBe(seq);
  });

  it('a failed save goes back to what the other phone sees', async () => {
    const w = world();
    await w.run(10);
    let failed = 0;
    w.a.engine.onError = () => { failed += 1; };
    w.a.engine.send = () => Promise.reject(new Error('offline'));
    w.a.engine.command({ playing: false });
    await w.run(5);
    expect(failed).toBe(1);
    expect(w.a.s.state).toBe('playing');
    expect(w.gap()).toBeLessThan(0.5);
  });
});

describe('upload progress label', () => {
  it('shows MB sent and flags an upload that stopped moving', () => {
    const job = { pct: 0, sent: 12 * 1024 ** 2, total: 500 * 1024 ** 2, movedAt: 1000 };
    expect(uploadLabel(job, 2000)).toEqual({ size: '12 MB / 500 MB', stuck: false });
    expect(uploadLabel(job, 1000 + STALL_MS + 1).stuck).toBe(true);
    expect(uploadLabel({ ...job, total: 1.6 * 1024 ** 3, sent: 0 }, 2000).size).toBe('0 MB / 1.60 GB');
  });
});

// One phone whose player reports its events by hand, the way YouTube and the video tag do.
function onePhone(state = 'playing', pos = 100) {
  const w = { now: 1e6, state, pos, sent: [], plays: 0, slow: false };
  const player = {
    ready: true, canNudge: true, state: () => w.state, time: () => w.pos, duration: () => 5000,
    play: () => { w.plays += 1; if (!w.slow) w.state = 'playing'; }, pause: () => { w.state = 'paused'; }, seek: (s) => { w.pos = s; }, setRate: () => {}
  };
  const engine = new SyncEngine({ player, now: () => w.now, send: async (next) => { w.sent.push(next.playing); return { play: { ...next, seq: engine.play.seq + 1 } }; } });
  engine.play = { playing: true, pos: 100, rate: 1, at: w.now, seq: 1 };
  w.run = async (ms) => {
    for (let i = 0; i < ms; i += 250) { w.now += 250; if (w.state === 'playing') w.pos += 0.25; engine.tick(); await new Promise((r) => { setTimeout(r, 0); }); }
  };
  w.event = (s) => { w.state = s; engine.onPlayerState(s); };
  return { w, engine };
}

describe('pause always wins', () => {
  it('a pause in the player right after our own seek reaches the partner', async () => {
    const { w, engine } = onePhone('playing', 95);
    engine.tick(); // 5 s behind: we jump
    expect(w.pos).toBe(100);
    await w.run(500);
    w.event('paused');
    await w.run(6000);
    expect(w).toMatchObject({ sent: [false], state: 'paused', plays: 0 });
  });

  it('a pause right after our own play has started reaches the partner, a leftover one does not', async () => {
    const { w, engine } = onePhone('idle');
    w.slow = true;
    engine.tick(true);
    engine.onPlayerState('paused'); // from before our play
    expect(w.sent).toEqual([]);
    w.event('playing');
    await w.run(250);
    w.event('paused');
    await w.run(6000);
    expect(w).toMatchObject({ sent: [false], state: 'paused', plays: 1 });
  });

  it('our own pause is not sent again when the partner resumes at once', async () => {
    const { w, engine } = onePhone();
    engine.setPlay({ playing: false, pos: 100, rate: 1, at: w.now, seq: 2 });
    w.now += 300;
    engine.setPlay({ playing: true, pos: 100, rate: 1, at: w.now, seq: 3 });
    engine.onPlayerState('paused');
    await w.run(500);
    expect(w).toMatchObject({ sent: [], state: 'playing' });
  });

  it('a slow start after the partner paused does not resume the film for both', async () => {
    const { w, engine } = onePhone('idle');
    w.slow = true;
    engine.tick(true);
    w.now += 1000;
    engine.setPlay({ playing: false, pos: 101, rate: 1, at: w.now, seq: 2 });
    w.now += 1500;
    w.event('playing');
    await w.run(1000);
    expect(w).toMatchObject({ sent: [], state: 'paused' });
    w.now += 2000;
    w.event('playing'); // now the person taps play
    await w.run(250);
    expect(w.sent).toEqual([true]);
  });

  it('an old snapshot cannot undo a pause, but a new start from the library counts', async () => {
    const { w, engine } = onePhone();
    await w.run(4000);
    engine.play = { ...engine.play, seq: 5 };
    const old = engine.play;
    engine.command({ playing: false });
    await w.run(250);
    engine.setPlay({ ...old });
    await w.run(4000);
    expect(w).toMatchObject({ state: 'paused', plays: 0 });
    engine.setPlay({ playing: true, pos: 0, rate: 1, at: w.now, seq: 1 });
    expect(w).toMatchObject({ state: 'playing', pos: 0 });
  });
});
