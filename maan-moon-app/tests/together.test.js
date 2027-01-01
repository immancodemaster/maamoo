// Our time, Our home, recap, streak leave, Pallanguzhi, the app lock and gang votes. Pure logic, no emulator.
import { describe, expect, it, vi } from 'vitest';
import { currentStreak, emptyCouple, leaveState, localDay, makeActions, normalizeCouple, shiftDay, togetherStreak } from '../src/lib/couple.js';
import { memoryFor, movieQuestions, recapOf } from '../src/lib/together.js';
import { monthKey, shiftMonth } from '../src/lib/small.js';
import { applyGameMove, createGame, PROPOSAL_GAMES } from '../src/lib/games.js';
import { legalPits, newBoard, sow } from '../src/lib/pallanguzhi.js';
import { caseResult } from '../src/lib/gangs.js';
import { deckPool } from '../src/lib/dateDeck.js';

const profile = (nickname) => ({ nickname, theme: 'rose', relation: { type: 'lover' } });
function room() {
  const ref = { c: normalizeCouple({ ...emptyCouple('a', profile('Kutty')), profiles: { partnerA: profile('Kutty'), partnerB: profile('Chellam') } }) };
  const store = { mutate: async (fn) => { const next = fn(ref.c); if (next === ref.c) return false; ref.c = next; return true; }, setField: async () => {} };
  return { ref, A: makeActions('x', 'partnerA', store), B: makeActions('x', 'partnerB', store) };
}
const count = (c, key) => recapOf(c, monthKey()).find((r) => r.key === key)?.n || 0;

describe('Our time', () => {
  it('week talk: one a week, every card optional, both get XP once', async () => {
    const { ref, A, B } = room();
    await A.startTalk();
    expect(await B.startTalk()).toBe(false);
    const { id } = ref.c.talks[0];
    await expect(A.answerTalk(id, { thanks: ' ' })).rejects.toThrow();
    await A.answerTalk(id, { topic: 'phone neram' });
    expect(await A.answerTalk(id, { topic: 'again' })).toBe(false);
    await B.answerTalk(id, { ask: 'walk' });
    expect([ref.c.stats.partnerA.xp, ref.c.stats.partnerB.xp, count(ref.c, 'talk')]).toEqual([10, 10, 1]);
    expect(ref.c.notifications.every((n) => !n.message.includes('phone neram'))).toBe(true); // answers never go into a notification
  });
  it('a watched film leaves three different questions', async () => {
    const { ref, A, B } = room();
    await A.rewardMovie('Our film');
    const [t] = ref.c.movieTalks;
    expect(t.title).toBe('Our film');
    for (const id of ['a', 'b', 'c', t.id]) expect(new Set(movieQuestions(id)).size).toBe(3);
    await A.answerMovieTalk(t.id, ['x', '', '']);
    await B.skipMovieTalk(t.id);
    expect(ref.c.movieTalks).toEqual([]);
  });
  it('good news: only the other one celebrates, once', async () => {
    const { ref, A, B } = room();
    await A.shareNews('Job kedachuchu');
    const [n] = ref.c.news;
    expect(await A.cheerNews(n.id, '🎉')).toBe(false);
    expect(await B.cheerNews(n.id, 'x')).toBe(false);
    await B.cheerNews(n.id, '🎉', 'Semma');
    expect(await B.cheerNews(n.id, '👏')).toBe(false);
    expect(await B.deleteNews(n.id)).toBe(false);
    expect(count(ref.c, 'news')).toBe(1);
  });
  it('ritual counts only when both ticked in the same day', async () => {
    const { ref, A, B } = room();
    await A.addRitual({ name: 'Coffee', every: 'day' });
    const { id } = ref.c.rituals[0];
    await A.tickRitual(id);
    expect(ref.c.rituals[0].count).toBe(0);
    expect(await A.tickRitual(id)).toBe(false);
    await B.tickRitual(id);
    expect([ref.c.rituals[0].count, count(ref.c, 'ritual')]).toEqual([1, 1]);
  });
  it('On this day prefers the same date, then the same pick on both phones, never something recent', () => {
    const items = [{ id: 'a', day: '2026-10-05' }, { id: 'b', day: '2026-09-17' }, { id: 'c', day: '2026-12-10' }];
    expect(memoryFor('2026-12-17', items)).toMatchObject({ id: 'b', same: true });
    const x = memoryFor('2026-12-18', items);
    expect(x.same).toBe(false);
    expect(memoryFor('2026-12-18', [...items].reverse()).id).toBe(x.id);
    expect(memoryFor('2026-12-18', [items[2]])).toBeNull();
  });
  it('housework: nobody can hand it to the other one, and only the doer unticks', async () => {
    const { ref, A, B } = room();
    await A.addChore('Thuni');
    const { id } = ref.c.home.chores[0];
    await A.takeChore(id);
    await B.takeChore(id);
    expect(ref.c.home.chores[0].who).toBe('partnerA');
    await B.doneChore(id);
    expect(await A.doneChore(id)).toBe(false);
    await B.doneChore(id);
    expect(ref.c.home.chores[0].done).toBeNull();
    expect(deckPool({ place: 'near', budget: 200 }).some((x) => x.pack)).toBe(false);
    expect(deckPool({ place: 'near', budget: 200, pack: 'married' }).filter((x) => x.pack)).toHaveLength(5);
  });
  it('month maths', () => { expect([shiftMonth('2027-01', -1), shiftMonth('2026-12', 1)]).toEqual(['2026-12', '2027-01']); });
});

describe('Streak leave', () => {
  const today = '2026-12-20';
  it('covers two missed days a month and then stops', () => {
    expect(leaveState({ lastDay: '2026-12-17' }, today)).toMatchObject({ missed: 2, left: 2, covered: true });
    expect(leaveState({ lastDay: '2026-12-17', leave: { month: '2026-12', used: 1 } }, today).covered).toBe(false);
    expect(leaveState({ lastDay: '2026-12-17', leave: { month: '2026-11', used: 2 } }, today).covered).toBe(true); // a new month, new leave
    expect(leaveState({ lastDay: '2026-12-16' }, today).covered).toBe(false);
  });
  it('the together streak uses the weekly freeze first', () => {
    expect(togetherStreak({ count: 5, lastDay: '2026-12-18' }, today).by).toBe('freeze');
    expect(togetherStreak({ count: 5, lastDay: '2026-12-17' }, today)).toMatchObject({ by: 'leave', count: 5 });
    expect(togetherStreak({ count: 5, lastDay: '2026-12-15' }, today).count).toBe(0);
  });
  it('taking leave is recorded when the streak goes on', async () => {
    const { ref, A, B } = room();
    ref.c = { ...ref.c, stats: { ...ref.c.stats, qStreak: { count: 4, lastDay: shiftDay(localDay(), -3) } } };
    await A.answerDailyQuestion('a');
    await B.answerDailyQuestion('b');
    expect(ref.c.stats.qStreak).toMatchObject({ count: 5, leave: { used: 2 } });
    expect(currentStreak(ref.c.stats.qStreak)).toBe(5);
  });
});

describe('Pallanguzhi', () => {
  const total = (s) => s.pits.reduce((a, b) => a + b, 0) + s.won[0] + s.won[1];
  it('sows, then takes the pit after an empty one', () => {
    const pits = Array(14).fill(0); pits[0] = 2; pits[4] = 3; pits[12] = 1;
    expect(sow({ pits, won: [0, 0] }, 0)).toEqual({ pits: [0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0], won: [3, 0] });
  });
  it('four in a pit goes to its owner', () => {
    const pits = Array(14).fill(0); pits[6] = 1; pits[7] = 3;
    expect(sow({ pits, won: [0, 0] }, 6).won).toEqual([0, 4]);
  });
  it('random games keep all 70 seeds, take turns and end', () => {
    expect(total(newBoard())).toBe(70);
    expect(PROPOSAL_GAMES).not.toContain('pallanguzhi');
    const players = ['partnerB', 'partnerA'];
    let finished = 0;
    for (let g = 0; g < 200; g += 1) {
      let game = createGame('pallanguzhi', 'partnerB');
      expect(applyGameMove(game, 'partnerA', '7', players)).toBe(game); // not their turn
      expect(applyGameMove(game, 'partnerB', '8', players)).toBe(game); // not their pit
      for (let n = 0; n < 400 && !game.finished; n += 1) {
        const moves = legalPits(game, players.indexOf(game.turn));
        game = applyGameMove(game, game.turn, String(moves[Math.floor(Math.random() * moves.length)]), players);
        expect(total(game)).toBe(70);
      }
      if (game.finished) { finished += 1; expect(game.winner === null).toBe(game.won[0] === game.won[1]); }
    }
    expect(finished).toBe(200);
  });
});

describe('app lock', () => {
  it('opens only with the PIN, waits after five wrong tries, and never keeps the PIN', async () => {
    const box = new Map();
    vi.stubGlobal('localStorage', { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) });
    const lock = await import('../src/lib/appLock.js');
    await expect(lock.setLock('12')).rejects.toThrow();
    await lock.setLock('4826');
    expect([...box.values()].join()).not.toContain('4826');
    for (let i = 0; i < 5; i += 1) expect(await lock.tryPin('0000')).toBe(false);
    expect(lock.waitLeft()).toBeGreaterThan(0);
    expect(await lock.tryPin('4826')).toBe(false); // still waiting
    expect(await lock.tryPin('4826', Date.now() + 31000)).toBe(true);
    const { quietIf } = await import('../src/lib/quiet.js');
    expect(quietIf({ id: 1, title: 'Movie', body: 'Our film' })).toEqual({ id: 1, title: 'maamOo', body: 'New message' });
    lock.setPhoneLock(); // the phone's own lock: no PIN is kept and none opens it
    expect([lock.lockKind(), lock.hasLock(), await lock.tryPin('4826'), [...box.values()].join()]).toEqual(['phone', true, false, '{"phone":true}']);
    lock.clearLock();
    expect(lock.lockKind()).toBe(null);
    expect(quietIf({ body: 'x' }).body).toBe('x');
    vi.unstubAllGlobals();
  });
});

it('gang vote: hidden until the day is over, most votes win, no votes means no thandanai', () => {
  const c = { endsAt: 100, options: ['a', 'b', 'c'], votes: { x: 1, y: 1, z: 0 } };
  expect([caseResult(c, 50), caseResult(c, 100), caseResult({ ...c, votes: {} }, 100)]).toEqual([null, 'b', '']);
});
