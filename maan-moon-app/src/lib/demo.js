// Solo try mode: a demo room that lives only on this phone, with "maamOo Bot" as the partner.
// Someone who installs the app can try cases, games and pick-up lines before their person joins.
// Nothing here touches Firestore: the same actions from couple.js run on a local copy through a small store.
import { createId, emptyCouple, finalizeCouple, localDay, normalizeCouple, starterTemplates, weekOf } from './couple.js';
import { isReady, openQuest } from './quest.js';
import { deckState } from './dateDeck.js';
import { packFor } from './questionPacks.js';
import { canPlayGame, getGameMeta, isLiveGame } from './games.js';
import { allMoves } from './chess.js';
import { botShot, randomPenalty, TABLES } from './farGames.js';
import { legalPits } from './pallanguzhi.js';
import { ritualDone } from './together.js';

export const DEMO_ID = 'demo-room';
export const DEMO_BOT_UID = 'maamoo-demo-bot';
export const BOT = 'partnerB';

// Parts of the app that need a real room on the server (or the AI) stay locked in the demo.
export const DEMO_LOCKED = new Set(['movies', 'stories', 'snaps', 'jar', 'naatamai', 'friends', 'gang', 'settings', 'chat', 'profile']);

const key = (uid) => `maamoo_demo_${uid}`;

export function loadDemo(uid) {
  if (!uid || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key(uid));
    return raw ? { ...normalizeCouple(JSON.parse(raw)), id: DEMO_ID, demo: true } : null;
  } catch {
    return null;
  }
}

export function saveDemo(uid, couple) {
  try { localStorage.setItem(key(uid), JSON.stringify(couple)); } catch { /* storage full or blocked: demo still works for this visit */ }
}

export function clearDemo(uid) {
  try { localStorage.removeItem(key(uid)); } catch { /* ignore */ }
}

export function createDemoCouple(uid, userDoc) {
  const now = Date.now();
  const me = { nickname: userDoc?.nickname || 'You', gender: userDoc?.gender || 'other', theme: userDoc?.theme || 'rose', relation: { type: 'special' } };
  const bot = { nickname: 'maamOo Bot 🦌', gender: 'other', theme: 'lilac', relation: { type: 'bestie' } };
  const goodnight = starterTemplates.find((t) => t.crimeName === 'Forgot goodnight') || starterTemplates[0];
  const base = emptyCouple(uid, me);
  return {
    ...base,
    id: DEMO_ID,
    demo: true,
    members: [uid, DEMO_BOT_UID],
    slots: { partnerA: uid, partnerB: DEMO_BOT_UID },
    profiles: { partnerA: me, partnerB: bot },
    // A case already waiting, so the first screen shows how it works.
    proposals: [{
      id: createId('p'), status: 'pending', createdAt: now, proposedBy: BOT, proposedFor: 'partnerA',
      crimeName: goodnight.crimeName, rule: goodnight.rule, punishment: goodnight.punishment,
      punishmentType: goodnight.punishmentType, severity: 'minor',
      history: [{ actor: BOT, text: 'Proposed', at: now }]
    }],
    loveNotes: {
      partnerA: null,
      partnerB: { text: 'Hi! I am maamOo Bot 🦌. This is a demo room. File a case on me, play a game, send me a pick-up line. Your real room opens when your person joins 💘', updatedAt: now, seen: false }
    },
    notifications: [{ id: createId('n'), readBy: [], createdAt: now, title: 'New case ⚖️', message: `maamOo Bot filed a case on you: "${goodnight.crimeName}"`, target: 'partnerA', type: 'proposal' }],
    activities: [{ id: createId('a'), text: 'Demo room ready. maamOo Bot is your partner 🦌', actor: BOT, createdAt: now }]
  };
}

// Apply one change to the local room the same way Firestore writes do.
export function applyDemoChange(current, producer) {
  const next = producer(current);
  if (!next || next === current) return null;
  return { ...finalizeCouple(next), id: DEMO_ID, demo: true, members: current.members, slots: current.slots, updatedAt: Date.now() };
}

// "a.b.c" = value on a copy of the room (used for presence, tour seen, love note seen).
export function setPath(obj, path, value) {
  const [head, ...rest] = path.split('.');
  if (!rest.length) return { ...obj, [head]: value };
  return { ...obj, [head]: setPath(obj?.[head] || {}, rest.join('.'), value) };
}

function botMove(game) {
  if (game.type === 'tictactoe') {
    const free = (game.board || []).map((v, i) => (v ? null : i)).filter((i) => i !== null);
    return String(free[Math.floor(Math.random() * free.length)]);
  }
  if (game.type === 'pallanguzhi') { const pits = legalPits(game, 1); return String(pits[Math.floor(Math.random() * pits.length)]); }
  if (TABLES[game.type]) return botShot(game.type, game.table, 1);
  if (game.type === 'penalty') return randomPenalty();
  if (game.type === 'chess') {
    const moves = allMoves(game.chess);
    const takes = moves.filter(([, to]) => game.chess.b[to] !== '.');
    const list = takes.length ? takes : moves;
    return list[Math.floor(Math.random() * list.length)].join('-');
  }
  const choices = getGameMeta(game.type).choices;
  return choices[Math.floor(Math.random() * choices.length)] || 'roll';
}

const think = () => 900 + Math.floor(Math.random() * 900);

// The bot's next reply to what the user did, or null when it has nothing to do.
// Returns { delay, run(botActions) }; every action re-checks the room, so a stale step does nothing.
export function nextBotStep(c) {
  const accept = c.proposals.find((p) => p.proposedFor === BOT && ['pending', 'receiver_won'].includes(p.status));
  if (accept) return { delay: think() + 600, run: (a) => a.acceptProposal(accept.id) };

  // A case played on this phone: the bot believes you.
  const claim = c.proposals.find((p) => p.status === 'game' && p.claim);
  if (claim) return { delay: think(), run: (a) => a.answerClaim(claim.id, true) };
  const proposalGame = c.proposals.find((p) => p.status === 'game' && p.game && !isLiveGame(p.game.type) && canPlayGame(p.game, BOT));
  if (proposalGame) return { delay: think(), run: (a) => a.playProposalMove(proposalGame.id, botMove(proposalGame.game)) };

  const session = c.gameSessions.find((s) => s.game && !isLiveGame(s.game.type) && canPlayGame(s.game, BOT));
  if (session) {
    return { delay: think(), run: (a) => a.playCasualMove(session.id, botMove(session.game)) };
  }

  // Weekly talk, good news and habits: the bot joins in after the user.
  const talk = c.talks.find((t) => t.answers.partnerA && !t.answers[BOT]);
  if (talk) return { delay: think() + 1200, run: (a) => a.answerTalk(talk.id, { thanks: 'Thanks for talking to me 🦌', topic: 'I am a bot, but losing a case still hurts a little 😅', ask: 'Invite your person!' }) };
  const news = c.news.find((n) => n.by !== BOT && !n.cheer);
  if (news) return { delay: think() + 600, run: (a) => a.cheerNews(news.id, '🎉', 'Great! How did it happen?') };
  const ritual = c.rituals.find((r) => r.done.partnerA && !ritualDone(r, BOT, r.done.partnerA));
  if (ritual) return { delay: think(), run: (a) => a.tickRitual(ritual.id) };

  const punishment = c.loggedCrimes.find((l) => l.against === BOT && ['pending', 'meet_pending'].includes(l.status));
  if (punishment) return { delay: think() + 1200, run: (a) => a.claimDone(punishment.id) };

  const toReveal = c.pickupLines.find((l) => l.target === BOT && l.status === 'waiting_prompt');
  if (toReveal) return { delay: think(), run: (a) => a.revealPickup(toReveal.id) };

  const toRate = c.pickupLines.find((l) => l.target === BOT && l.status === 'waiting_rating');
  if (toRate) return { delay: think() + 600, run: (a) => a.ratePickup(toRate.id, true) };

  const ping = c.pings?.partnerA;
  if (ping && !ping.reply) return { delay: think(), run: (a) => a.replyPing('🥰') };

  const today = c.dailyQ?.[localDay()];
  if (today?.partnerA && !today[BOT]) return { delay: think(), run: (a) => a.answerDailyQuestion('A long drive with you, filter coffee and good songs 🚗☕ (demo answer)') };

  // Date Quest: the bot says yes, taps ready, guesses the word and finishes with the user.
  const q = openQuest(c);
  if (q) {
    if (!q.step) {
      if (q.plan && !q.plan.ok && q.plan.by !== BOT) return { delay: think(), run: (a) => a.okQuestPlan() };
      if (isReady(q, 'partnerA') && !isReady(q, BOT)) return { delay: think(), run: (a) => a.readyQuest() };
    }
    // Leaves time to read how the word step works.
    if (q.step === 1 && !q.solved[BOT]) return { delay: 6000, run: (a) => a.guessQuestWord(q.id, q.words.partnerA.word) };
    if (q.step === 3 && !q.end[BOT]) return { delay: think(), run: (a) => a.endQuest(q.id, { guess: q.secrets.partnerA.options[0], line: 'Great date 🦌' }) };
  }

  // Date deck: the bot likes whatever the user picks.
  const deck = deckState(c, weekOf(localDay()), packFor(c));
  if (deck.picks.partnerA && !deck.chosen) return { delay: think() + 600, run: (a) => a.pickDateCard(deck.picks.partnerA) };
  if (deck.chosen && deck.done.partnerA && !deck.done[BOT]) return { delay: think(), run: (a) => a.markDateDone() };

  return null;
}
