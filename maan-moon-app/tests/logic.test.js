// Pure-logic checks (no emulator needed, but runs with `npm run test:emulators` too).
import { describe, expect, it } from 'vitest';
import { bumpMoon, currentStreak, MOON_CYCLE, moonState, shiftDay } from '../src/lib/couple.js';
import { dareFor, dareState, DARE_WINDOW_MS, nextNightDrop } from '../src/lib/snaps.js';
import { applyGameMove, canChangeGame, canPlayGame, createGame, inviteExpired, isKnownGame, PROPOSAL_GAMES } from '../src/lib/games.js';

const day = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

describe('streak', () => {
  const now = Date.now();
  it('shows the count when last active today or yesterday', () => {
    expect(currentStreak({ count: 4, lastDay: day(now) }, now)).toBe(4);
    expect(currentStreak({ count: 4, lastDay: day(now - 86400000) }, now)).toBe(4);
  });
  it('shows 0 once more days were missed than the 2 leaves a month', () => {
    expect(currentStreak({ count: 9, lastDay: day(now - 4 * 86400000) }, now)).toBe(0);
    expect(currentStreak(undefined, now)).toBe(0);
  });
});

describe('games', () => {
  it('every game in the app can settle a case, a removed one cannot', () => {
    expect(PROPOSAL_GAMES).toHaveLength(105);
    ['quicktap', 'dice', 'cards', 'number', 'coin', 'loveguess', 'scramble', 'ludo', 'yazyclassic', 'bolts'].forEach((t) => { expect(PROPOSAL_GAMES).not.toContain(t); expect(isKnownGame(t)).toBe(false); });
    ['rps', 'memory', 'chess', 'pingpong', 'pool'].forEach((t) => expect(PROPOSAL_GAMES).toContain(t));
  });
  it('another game for a case: the receiver only, before a live game starts, or when the game is gone', () => {
    const at = (game) => ({ status: 'game', proposedFor: 'partnerA', proposedBy: 'partnerB', game });
    const live = createGame('pingpong', 'partnerA', { forCase: true });
    expect(canChangeGame(at(live), 'partnerA')).toBe(true);
    expect(canChangeGame(at(live), 'partnerB')).toBe(false);
    const begun = applyGameMove(live, 'partnerB', 'begin', ['partnerB', 'partnerA']);
    expect(begun.begun).toBeTruthy();
    expect(canChangeGame(at(begun), 'partnerA')).toBe(false);
    expect(canChangeGame(at({ type: 'dice', title: 'Lucky Dice', startedAt: Date.now() }), 'partnerA')).toBe(true);
    const chess = createGame('chess', 'partnerA', { forCase: true });
    expect(canChangeGame(at(chess), 'partnerA')).toBe(true);
    expect(canChangeGame(at(applyGameMove(chess, 'partnerA', '52-36', ['partnerB', 'partnerA'])), 'partnerA')).toBe(false);
    // a case waits as long as it has to, a casual invite does not
    expect(inviteExpired({ ...live, startedAt: 1 })).toBe(false);
    expect(canPlayGame({ type: 'dice', turn: 'partnerA', moves: {} }, 'partnerA')).toBe(false);
  });
  it('every game finishes with a winner or a draw', () => {
    for (const type of ['rps', 'memory']) {
      let g = createGame(type, 'partnerA');
      const choice = { rps: 'rock', memory: 'ring' }[type];
      g = applyGameMove(g, 'partnerA', choice, ['partnerA', 'partnerB']);
      expect(g.finished).toBe(false);
      g = applyGameMove(g, 'partnerB', choice, ['partnerA', 'partnerB']);
      expect(g.finished).toBe(true);
      expect(Boolean(g.winner) || g.draw).toBe(true);
    }
  });
});

describe('snaps: daily dare, moon streak, night drop', () => {

  it('both partners get the same dare, between 10:00 and 21:00', () => {
    for (const d of ['2026-12-17', '2026-12-18', '2027-01-01']) {
      const a = dareFor('roomX', d);
      expect(dareFor('roomX', d)).toEqual(a);
      const h = new Date(a.at).getHours();
      expect(h).toBeGreaterThanOrEqual(10);
      expect(h).toBeLessThan(21);
      expect(a.closesAt - a.at).toBe(DARE_WINDOW_MS);
      expect(dareState(a, a.at - 1)).toBe('waiting');
      expect(dareState(a, a.at + 1000)).toBe('open');
      expect(dareState(a, a.closesAt + 1)).toBe('late');
    }
    expect(dareFor('roomX', '2026-12-17').at).not.toBe(dareFor('roomY', '2026-12-17').at);
  });

  it('moon grows only when both post, and too many missed days is amavasai', () => {
    const d1 = '2026-12-17';
    let m = bumpMoon(null, 'partnerA', d1);
    expect(moonState(m, d1).count).toBe(0);
    m = bumpMoon(m, 'partnerB', d1);
    expect(moonState(m, d1)).toMatchObject({ count: 1, phase: 1, doneToday: true });
    m = bumpMoon(m, 'partnerB', d1);
    expect(moonState(m, d1).count).toBe(1);
    const d2 = shiftDay(d1, 1);
    m = bumpMoon(bumpMoon(m, 'partnerA', d2), 'partnerB', d2);
    expect(moonState(m, d2).count).toBe(2);
    expect(moonState(m, shiftDay(d2, 4)).count).toBe(0);
    const d5 = shiftDay(d2, 4);
    m = bumpMoon(bumpMoon(m, 'partnerA', d5), 'partnerB', d5);
    expect(moonState(m, d5).count).toBe(1);
  });

  it('30 days makes a full moon', () => {
    let m = null;
    let d = '2026-12-01';
    for (let i = 0; i < MOON_CYCLE; i += 1) { m = bumpMoon(bumpMoon(m, 'partnerA', d), 'partnerB', d); d = shiftDay(d, 1); }
    const last = shiftDay(d, -1);
    expect(moonState(m, last)).toMatchObject({ count: 30, phase: 30, full: true, fullMoons: 1 });
  });

  it('night drop opens at the next 10 PM', () => {
    const morning = new Date(2026, 11, 17, 9, 0).getTime();
    expect(new Date(nextNightDrop(morning)).getDate()).toBe(17);
    expect(new Date(nextNightDrop(morning)).getHours()).toBe(22);
    const late = new Date(2026, 11, 17, 23, 0).getTime();
    expect(new Date(nextNightDrop(late)).getDate()).toBe(18);
  });
});
