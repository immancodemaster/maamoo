// Pure-logic checks (no emulator needed, but runs with `npm run test:emulators` too).
import { describe, expect, it } from 'vitest';
import { currentStreak } from '../src/lib/couple.js';
import { applyGameMove, createGame, PROPOSAL_GAMES } from '../src/lib/games.js';

const day = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

describe('streak', () => {
  const now = Date.now();
  it('shows the count when last active today or yesterday', () => {
    expect(currentStreak({ count: 4, lastDay: day(now) }, now)).toBe(4);
    expect(currentStreak({ count: 4, lastDay: day(now - 86400000) }, now)).toBe(4);
  });
  it('shows 0 once a day was missed', () => {
    expect(currentStreak({ count: 9, lastDay: day(now - 3 * 86400000) }, now)).toBe(0);
    expect(currentStreak(undefined, now)).toBe(0);
  });
});

describe('games', () => {
  it('Quick Tap cannot be used to fight a proposal', () => {
    expect(PROPOSAL_GAMES).not.toContain('quicktap');
    expect(PROPOSAL_GAMES).toContain('rps');
  });
  it('every game finishes with a winner or a draw', () => {
    for (const type of ['rps', 'dice', 'cards', 'number', 'coin', 'loveguess', 'scramble', 'memory']) {
      let g = createGame(type, 'partnerA');
      const choice = { rps: 'rock', dice: 'roll', cards: 'draw', number: '3', coin: 'heads', loveguess: '50', scramble: 'silly', memory: 'ring' }[type];
      g = applyGameMove(g, 'partnerA', choice, ['partnerA', 'partnerB']);
      expect(g.finished).toBe(false);
      g = applyGameMove(g, 'partnerB', choice, ['partnerA', 'partnerB']);
      expect(g.finished).toBe(true);
      expect(Boolean(g.winner) || g.draw).toBe(true);
    }
  });
  it('ludo ends when someone reaches the finish', () => {
    let g = createGame('ludo', 'partnerA');
    for (let i = 0; i < 100 && !g.finished; i += 1) g = applyGameMove(g, g.turn, 'roll', ['partnerA', 'partnerB']);
    expect(g.finished).toBe(true);
  });
});
