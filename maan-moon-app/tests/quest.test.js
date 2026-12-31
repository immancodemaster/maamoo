// Date Quest and Passport rules. Pure logic, no emulator.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyCouple, localDay, makeActions, normalizeCouple, shiftDay, weekOf } from '../src/lib/couple.js';
import { DATE_CARDS, deckState, weekCards } from '../src/lib/dateDeck.js';
import { nextBotStep } from '../src/lib/demo.js';
import { limitHit } from '../src/lib/limits.js';
import { remindersFor } from '../src/lib/movieReminders.js';
import { isPhotoOff, makeSecrets, makeWord, MAX_STAMPS, openQuest, planTime, QUEST_SECRETS, QUEST_WORDS, questMinutes, READY_MS, addStamp } from '../src/lib/quest.js';

const profile = (nickname) => ({ nickname, theme: 'rose', relation: { type: 'lover' } });
function room() {
  const ref = { c: normalizeCouple({ ...emptyCouple('a', profile('Kutty')), profiles: { partnerA: profile('Kutty'), partnerB: profile('Chellam') } }) };
  const store = { mutate: async (producer) => { const next = producer(ref.c); if (next === ref.c) return false; ref.c = next; return true; }, setField: async () => {} };
  return { ref, A: makeActions('x', 'partnerA', store), B: makeActions('x', 'partnerB', store) };
}
const week = () => weekOf(localDay());
async function picked() {
  const r = room();
  const card = deckState(r.ref.c, week(), 'lovers').cards[0];
  await r.A.pickDateCard(card.id); await r.B.pickDateCard(card.id);
  return { ...r, card };
}
async function toEnd(r) {
  await r.A.readyQuest(); await r.B.readyQuest();
  const { id, words } = r.ref.c.quest;
  await r.B.guessQuestWord(id, words.partnerA.word); await r.A.guessQuestWord(id, words.partnerB.word);
  await r.A.startQuestTimer(id); await r.B.finishQuestMission(id);
  return id;
}
afterEach(() => vi.useRealTimers());

describe('date quest', () => {
  it('has no repeated words or secrets, and every card has a time', () => {
    expect(new Set(QUEST_WORDS).size).toBe(QUEST_WORDS.length);
    expect(new Set(QUEST_SECRETS.map((s) => s.id)).size).toBe(QUEST_SECRETS.length);
    DATE_CARDS.forEach((x) => expect(questMinutes(x.id)).toBeGreaterThan(5));
  });

  it('needs the same card first', async () => {
    const { ref, A } = room();
    await A.readyQuest();
    expect(ref.c.quest).toBe(null);
  });

  it('plans a time: the other person says OK or proposes another', async () => {
    const { ref, A, B } = await picked();
    const day = shiftDay(localDay(), 1);
    await expect(A.planQuest({ day: shiftDay(localDay(), -1), time: '10:00' })).rejects.toThrow();
    await A.planQuest({ day, time: '18:00' });
    await A.okQuestPlan();
    expect(ref.c.quest.plan.ok).toBe(false);
    const id = ref.c.quest.id;
    await B.planQuest({ day, time: '19:30' });
    expect(ref.c.quest).toMatchObject({ id, plan: { by: 'partnerB', time: '19:30', ok: false } });
    await A.okQuestPlan();
    expect(ref.c.quest.plan.ok).toBe(true);
    const at = planTime(ref.c.quest.plan);
    expect(remindersFor([{ id, status: 'accepted', startAt: at, title: 'x' }], Date.now(), 'quest').at(-1).at).toBe(at);
  });

  it('starts only when both are ready within 30 minutes', async () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 6, 12) });
    const { ref, A, B } = await picked();
    await A.readyQuest();
    vi.setSystemTime(Date.now() + READY_MS + 1000);
    await B.readyQuest();
    expect(ref.c.quest.step).toBe(0);
    await A.readyQuest();
    expect(ref.c.quest.step).toBe(1);
  });

  it('runs all three steps, stamps the Passport and pays XP once', async () => {
    const r = await picked();
    const { ref, A, B, card } = r;
    await A.readyQuest(); await B.readyQuest();
    const { id, words } = ref.c.quest;
    const wrong = words.partnerA.options.find((w) => w !== words.partnerA.word);
    await B.guessQuestWord(id, wrong);
    expect(ref.c.quest.step).toBe(1);
    expect(ref.c.quest.words.partnerA.word).not.toBe(words.partnerA.word);
    await B.guessQuestWord(id, ref.c.quest.words.partnerA.word);
    expect(ref.c.quest.step).toBe(1);
    await A.guessQuestWord(id, ref.c.quest.words.partnerB.word);
    expect(ref.c.quest.step).toBe(2);
    await A.finishQuestMission(id); // the timer has to be started first
    expect(ref.c.quest.step).toBe(2);
    await A.startQuestTimer(id);
    const at = ref.c.quest.timerAt;
    await B.startQuestTimer(id);
    expect(ref.c.quest.timerAt).toBe(at);
    await A.addQuestProof(id, 'voice');
    await B.finishQuestMission(id);
    const xp = ref.c.stats.partnerA.xp || 0;
    const { secrets } = ref.c.quest;
    await A.endQuest(id, { guess: secrets.partnerB.id, line: ' Semma ', place: 'Marina' });
    await A.endQuest(id, { guess: secrets.partnerB.id, line: 'again' });
    expect(ref.c.passport).toHaveLength(0);
    await B.endQuest(id, { guess: secrets.partnerA.options.find((x) => x !== secrets.partnerA.id) });
    expect(ref.c.quest).toBe(null);
    expect(ref.c.passport).toHaveLength(1);
    expect(ref.c.passport[0]).toMatchObject({ id, cardId: card.id, place: 'Marina', media: { partnerA: 'voice' }, end: { partnerA: { line: 'Semma' } } });
    expect(ref.c.stats.partnerA.xp - xp).toBe(15);
    expect(deckState(ref.c, week(), 'lovers').done.partnerB).toBeTruthy();
    const before = ref.c;
    await A.readyQuest(); await A.markDateDone();
    expect(ref.c).toBe(before);
    await B.stampMediaGone(id, 'partnerA');
    expect(ref.c.passport[0].media.partnerA).toBe(null);
  });

  it('stops with no penalty and opens the cards again', async () => {
    const r = await picked();
    const id = await toEnd(r);
    const xp = r.ref.c.stats;
    await r.B.stopQuest(id);
    expect(r.ref.c.quest).toBe(null);
    expect(r.ref.c.passport).toHaveLength(0);
    expect(r.ref.c.stats).toEqual(xp);
    expect(deckState(r.ref.c, week(), 'lovers').chosen).toBe(null);
  });

  it('survives Sunday and closes the week it began in', async () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 10, 22) });
    const r = await picked();
    const first = week();
    const id = await toEnd(r);
    vi.setSystemTime(new Date(2027, 0, 11, 1));
    expect(week()).not.toBe(first);
    expect(openQuest(r.ref.c).id).toBe(id);
    const s = r.ref.c.quest.secrets;
    await r.A.endQuest(id, { guess: s.partnerB.id }); await r.B.endQuest(id, { guess: s.partnerA.id });
    expect(r.ref.c.weekly[first].partnerA).toBeTruthy();
    expect(r.ref.c.weekly[week()]?.partnerA).toBeFalsy();
  });

  it('gives a stamp and closes the quest when both use the short way', async () => {
    const { ref, A, B } = await picked();
    await A.planQuest({ day: shiftDay(localDay(), 1), time: '18:00' });
    await A.markDateDone(); await A.markDateDone();
    expect(ref.c.passport).toHaveLength(0);
    await B.markDateDone();
    expect(ref.c.quest).toBe(null);
    expect(ref.c.passport).toHaveLength(1);
    expect(ref.c.stats.partnerA.xp).toBe(ref.c.stats.partnerB.xp);
  });

  it('respects both "Idhu venaam" lists', () => {
    const { ref } = room();
    const c = { ...ref.c, limits: { partnerB: { topics: ['photo'], custom: ['biryani', 'padam'] } } };
    expect(isPhotoOff(c)).toBe(true);
    expect(isPhotoOff(ref.c)).toBe(false);
    for (let i = 0; i < 60; i += 1) {
      expect(makeWord(c).options).not.toContain('Biryani');
      const s = makeSecrets(c);
      expect([...s.partnerA.options, ...s.partnerB.options]).not.toContain('hero');
      expect(s.partnerA.options).toContain(s.partnerA.id);
      const cards = weekCards(shiftDay('2027-01-04', i * 7), { place: 'near', budget: 200 }, c);
      expect(cards).toHaveLength(3);
      cards.forEach((x) => expect(limitHit(c.limits.partnerB, x.title, x.text)).toBeFalsy());
    }
  });

  it('keeps the newest stamps and never adds one twice', () => {
    let p = [];
    for (let i = 0; i < MAX_STAMPS + 5; i += 1) p = addStamp(p, { id: `s${i}` });
    expect(p).toHaveLength(MAX_STAMPS);
    expect(addStamp(p, p[0])).toBe(p);
  });

  it('the demo partner can finish a quest with you', async () => {
    const r = await picked();
    const { ref, A, B } = r;
    const bot = async () => { const s = nextBotStep(ref.c); await s.run(B); };
    await A.planQuest({ day: shiftDay(localDay(), 1), time: '18:00' }); await bot();
    expect(ref.c.quest.plan.ok).toBe(true);
    await A.readyQuest(); await bot(); await bot();
    const id = ref.c.quest.id;
    await A.guessQuestWord(id, ref.c.quest.words.partnerB.word);
    await A.startQuestTimer(id); await A.finishQuestMission(id);
    await A.endQuest(id, { guess: ref.c.quest.secrets.partnerB.options[0] }); await bot();
    expect(ref.c.passport).toHaveLength(1);
  });
});
