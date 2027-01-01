// Question packs, the weekly date deck and the "Not for me" list. Pure logic, no emulator.
import { describe, expect, it } from 'vitest';
import { emptyCouple, localDay, makeActions, nameOf, normalizeCouple, shiftDay, weekOf } from '../src/lib/couple.js';
import { promptFor } from '../src/lib/dailyQuestions.js';
import { cardById, deckPool, deckState, weekCards } from '../src/lib/dateDeck.js';
import { cleanLimits, limitHit } from '../src/lib/limits.js';
import { packFor, QUESTION_PACKS } from '../src/lib/questionPacks.js';

const profile = (nickname, type) => ({ nickname, theme: 'rose', relation: { type } });
function room(a = 'lover', b = 'lover') {
  const ref = { c: normalizeCouple({ ...emptyCouple('a', profile('Kutty', a)), profiles: { partnerA: profile('Kutty', a), partnerB: profile('Chellam', b) } }) };
  const store = { mutate: async (producer) => { const next = producer(ref.c); if (next === ref.c) return false; ref.c = next; return true; }, setField: async () => {} };
  return { ref, A: makeActions('x', 'partnerA', store), B: makeActions('x', 'partnerB', store) };
}

describe('question packs', () => {
  it('guesses the pack only when both sides agree', () => {
    expect(packFor(room('lover', 'lover').ref.c)).toBe('lovers');
    expect(packFor(room('bestie', 'bestie').ref.c)).toBe('friends');
    expect(packFor(room('lover', 'special').ref.c)).toBe('close');
    expect(packFor({ ...room().ref.c, qPack: 'married' })).toBe('married');
  });
  it('uses every question in a pack once before any repeats', () => {
    for (const pack of QUESTION_PACKS) {
      expect(new Set(pack.questions).size).toBe(pack.questions.length);
      const seen = [];
      for (let day = '2027-01-04'; seen.length < pack.questions.length; day = shiftDay(day, 1)) {
        const p = promptFor(day, pack.id);
        if (p.kind === 'question') seen.push(p.text);
      }
      expect(new Set(seen).size).toBe(pack.questions.length);
    }
  });
  it('does not swap today\'s question after someone answered', async () => {
    const { ref, A, B } = room();
    await A.answerDailyQuestion('hi');
    await B.setQuestionPack('married');
    await B.answerDailyQuestion('hello');
    expect(ref.c.dailyQ[localDay()].pack).toBe('lovers');
    expect(packFor(ref.c)).toBe('married');
  });
});

describe('date deck', () => {
  const settings = [{ place: 'far', budget: 0 }, { place: 'far', budget: 200 }, { place: 'near', budget: 0 }, { place: 'near', budget: 200 }];
  it('gives 3 different cards a week that fit, and none again for 5 weeks', () => {
    for (const s of settings) {
      const ids = [];
      for (let w = 0, week = '2027-01-04'; w < 5; w += 1, week = shiftDay(week, 7)) ids.push(...weekCards(week, s).map((x) => x.id));
      expect(new Set(ids).size).toBe(15);
      deckPool(s).forEach((x) => { expect(['any', s.place]).toContain(x.where); expect(x.cost).toBeLessThanOrEqual(s.budget); });
    }
  });
  it('fixes a date when both pick the same card, then pays XP once', async () => {
    const { ref, A, B } = room();
    const week = weekOf(localDay());
    const [one, two] = deckState(ref.c, week, 'lovers').cards;
    expect(await A.markDateDone()).toBe(false);
    await A.pickDateCard(one.id);
    await B.setDeck({ place: 'far', budget: 0 }); // must not change this week's cards any more
    await B.pickDateCard(two.id);
    expect(deckState(ref.c, week, 'lovers').chosen).toBe(null);
    await B.pickDateCard(one.id);
    expect(deckState(ref.c, week, 'lovers').chosen).toEqual(cardById(one.id));
    expect(await A.pickDateCard(two.id)).toBe(false);
    await A.markDateDone();
    expect(ref.c.stats.partnerA.xp).toBe(0);
    await B.markDateDone();
    expect(await B.markDateDone()).toBe(false);
    expect([ref.c.stats.partnerA.xp, ref.c.stats.partnerB.xp]).toEqual([15, 15]);
  });
  it('a week finished in the old app version still gets a full date', async () => {
    const { ref, A, B } = room();
    const week = weekOf(localDay());
    ref.c = { ...ref.c, weekly: { [week]: { partnerA: 1, partnerB: 2 } } };
    const { cards, done } = deckState(ref.c, week, 'lovers');
    expect(cards).toHaveLength(3);
    expect(done).toEqual({ partnerA: false, partnerB: false });
    await A.pickDateCard(cards[0].id);
    await B.pickDateCard(cards[0].id);
    expect(deckState(ref.c, week, 'lovers').done).toEqual({ partnerA: false, partnerB: false });
    await A.markDateDone();
    await B.markDateDone();
    expect([ref.c.stats.partnerA.xp, ref.c.stats.partnerB.xp]).toEqual([15, 15]);
  });
});

describe('Not for me', () => {
  it('matches whole words, in English letters and Tamil', () => {
    const l = cleanLimits({ topics: ['ex', 'family'], custom: ['பல்லி', ' snake ', 'x'] });
    expect(l.custom).toEqual(['பல்லி', 'snake']);
    expect(limitHit(l, 'Write an exam')).toBe(null);
    expect(limitHit(l, 'Text your ex')).toContain('Old relationships');
    expect(limitHit(l, '', null, 'AMMA kitta sollu!')).toContain('Family');
    expect(limitHit(l, 'பல்லி photo')).toContain('பல்லி');
    expect(limitHit(l, 'பல்லிகள்')).toBe(null);
  });
  it('stops a case, a cart item and an old cart that touch the partner\'s list', async () => {
    const { ref, A, B } = room();
    const bad = { crimeName: 'Late', rule: 'Be on time', punishment: 'Send a selfie' };
    await A.addToCart(bad);
    await B.setLimits({ topics: ['photo'], custom: [] });
    await expect(A.propose(bad)).rejects.toThrow('said no to this');
    await expect(A.addToCart(bad)).rejects.toThrow('said no to this');
    await expect(A.submitCart()).rejects.toThrow('said no to this');
    expect(await B.propose(bad)).toBe(true); // Kutty has no list
    expect(ref.c.loggedCrimes).toHaveLength(0);
  });
  it('puts the thandanai on the to-do list once, after a yes or a lost escape game', async () => {
    const { ref, A, B } = room();
    await A.propose({ crimeName: 'Late', rule: 'Be on time', punishment: 'One voice note' });
    const first = ref.c.proposals[0].id;
    await B.acceptProposal(first, 'Two voice notes');
    expect(await B.acceptProposal(first)).toBe(false);
    expect(ref.c.loggedCrimes).toHaveLength(1);
    expect(ref.c.loggedCrimes[0]).toMatchObject({ against: 'partnerB', loggedBy: 'partnerA', punishment: 'Two voice notes', status: 'pending', proposalId: first });
    await A.propose({ crimeName: 'Seen', rule: 'Reply', punishment: 'Three compliments' });
    const second = ref.c.proposals.find((p) => p.crimeName === 'Seen').id;
    await B.challengeProposal(second, 'rps');
    expect(ref.c.loggedCrimes).toHaveLength(1);
    await B.playProposalMove(second, 'scissors');
    await A.playProposalMove(second, 'rock');
    const log = ref.c.loggedCrimes.find((l) => l.proposalId === second);
    expect(log.punishment).toBe('Three compliments');
    await B.claimDone(log.id);
    await A.reviewDone(log.id, true);
    expect(ref.c.loggedCrimes.find((l) => l.id === log.id).status).toBe('completed');
  });
  it('a case on one phone: losing counts at once, a win needs a yes from the other one', async () => {
    const { ref, A, B } = room();
    const fight = async (name) => { await A.propose({ crimeName: name, rule: 'x', punishment: 'Snack' }); return ref.c.proposals.find((p) => p.crimeName === name).id; };
    const get = (id) => ref.c.proposals.find((p) => p.id === id);
    const one = await fight('One');
    await A.playedCaseHere(one, 'pingpong', 'partnerB', [0, 5]); // not their case to start
    expect(get(one).status).toBe('pending');
    await B.playedCaseHere(one, 'dice', 'partnerA'); // a removed game
    expect(get(one).status).toBe('pending');
    await B.playedCaseHere(one, 'pingpong', 'partnerA', [2, 5]);
    expect(get(one)).toMatchObject({ status: 'accepted', game: { here: true, winner: 'partnerA', score: [5, 2] } });
    expect(ref.c.loggedCrimes.filter((l) => l.proposalId === one)).toHaveLength(1);

    const two = await fight('Two');
    await B.playedCaseHere(two, 'chess', 'partnerB');
    expect(get(two)).toMatchObject({ status: 'game', claim: { by: 'partnerB', type: 'chess' } });
    await B.answerClaim(two, true); // not your own claim
    expect(get(two).status).toBe('game');
    await A.answerClaim(two, false);
    expect(get(two).claim).toBeUndefined();
    await B.changeProposalGame(two, 'rps');
    expect(get(two).game.type).toBe('rps');
    await B.playedCaseHere(two, 'rps', 'partnerB');
    await A.answerClaim(two, true);
    expect(get(two)).toMatchObject({ status: 'receiver_won', game: { type: 'rps', winner: 'partnerB' } });
  });
  it('lets the receiver say no before and after accepting, free of charge', async () => {
    const { ref, A, B } = room();
    const good = { crimeName: 'Late', rule: 'Be on time', punishment: 'One voice note' };
    await A.propose(good);
    const p = ref.c.proposals[0];
    expect(await A.declineProposal(p.id)).toBe(false); // only the receiver
    await B.declineProposal(p.id);
    expect(ref.c.proposals[0].status).toBe('declined');
    expect(await B.acceptProposal(p.id)).toBe(false);
    await A.propose(good);
    await B.acceptProposal(ref.c.proposals[0].id);
    const xp = ref.c.stats.partnerB.xp;
    await A.addToCart(good); await A.submitCart();
    const log = ref.c.loggedCrimes[0];
    expect(await A.declinePunishment(log.id)).toBe(false);
    await B.declinePunishment(log.id);
    expect(ref.c.loggedCrimes[0].status).toBe('declined');
    await B.deleteRule('partnerB', ref.c.crimeLists.partnerB[0].id);
    expect(ref.c.crimeLists.partnerB).toHaveLength(0);
    expect(ref.c.stats.partnerB.xp).toBe(xp);
    expect(nameOf(ref.c, 'partnerB')).toBe('Chellam');
  });
});
