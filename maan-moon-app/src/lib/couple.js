// The couple ("room") document: one private Firestore doc per pair, members = [uidA, uidB].
// Every change goes through a Firestore transaction that reads the LATEST server copy,
// so two partners editing at the same time can no longer overwrite each other.
import { doc, onSnapshot, runTransaction, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { applyGameMove, canChangeGame, createGame, getGameMeta, PROPOSAL_GAMES } from './games.js';
import { addMovieTalk, tick, togetherActions } from './together.js';
import { cleanLimits, limitHit, limitsOf } from './limits.js';
import { isPack, packFor } from './questionPacks.js';
import { cardById, DECK_BUDGETS, DECK_PLACES, deckState } from './dateDeck.js';
import { addStamp, isReady, makeSecrets, makeWord, MAX_LINE, MAX_PLACE, openQuest, planTime, stampFrom } from './quest.js';

export const SLOTS = ['partnerA', 'partnerB'];
export const otherSlot = (slot) => (slot === 'partnerA' ? 'partnerB' : 'partnerA');

export const XP_PER_LEVEL = 200;
export const LEVEL_TITLES = [
  'Cute Newbie', 'Cringe Apprentice', 'Drama Rookie', 'Sweet Talker', 'Cringe Champion',
  'Love Lawyer', 'Panchayat Pro', 'Romance Ranger', 'Legendary Duo'
];
export function levelInfo(xp = 0) {
  const level = 1 + Math.floor(xp / XP_PER_LEVEL);
  return { level, title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)], inLevel: xp % XP_PER_LEVEL, pct: Math.round(((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100) };
}

export const XP = {
  propose: 5, accept: 20, gameWin: 15, gameLose: 5, punishmentDone: 30, reviewer: 5,
  pickupLoved: 10, pickupSent: 3, story: 5, dream: 10, cart: 5, bonusGift: 3, dailyQ: 5, weekly: 15, snap: 3, dare: 5, keep: 3, movie: 15
};

export const starterTemplates = [
  { crimeName: 'Called me bro', rule: 'Use my nickname, not bro.', punishment: 'Send one sweet voice note', punishmentType: 'online' },
  { crimeName: 'Forgot goodnight', rule: 'Goodnight text should never be missed.', punishment: 'Send a 30-sec goodnight voice note', punishmentType: 'online' },
  { crimeName: 'Ignored my call', rule: 'Call back when free after missing a call.', punishment: 'Plan a small date idea', punishmentType: 'online' },
  { crimeName: 'Late reply', rule: 'Reply within a reasonable time.', punishment: 'Write 3 compliments', punishmentType: 'online' },
  { crimeName: 'Seen-zoned me', rule: 'Do not leave me on seen.', punishment: 'Buy my favourite snack', punishmentType: 'offline' }
];

export function emptyCouple(uid, profile) {
  const now = Date.now();
  return {
    appName: 'maamOo',
    version: 2,
    members: [uid],
    slots: { partnerA: uid, partnerB: null },
    profiles: { partnerA: profile, partnerB: null },
    createdAt: now,
    updatedAt: now,
    tourSeen: {},
    loveNotes: { partnerA: null, partnerB: null },
    bonus: { partnerA: 0, partnerB: 0 },
    stats: { partnerA: { xp: 0 }, partnerB: { xp: 0 }, streak: { count: 0, lastDay: '' }, qStreak: { count: 0, lastDay: '' } },
    proposals: [],
    crimeLists: { partnerA: [], partnerB: [] },
    carts: { partnerA: [], partnerB: [] },
    loggedCrimes: [],
    gameSessions: [],
    pickupLines: [],
    dreams: [],
    dreamHistory: [],
    notifications: [],
    activities: [],
    presence: {},
    panchayat: [],
    dailyQ: {},
    weekly: {},
    pings: {},
    limits: {},
    qPack: null,
    deck: {},
    quest: null,
    passport: [],
    talks: [],
    movieTalks: [],
    news: [],
    rituals: [],
    songs: {},
    home: {},
    tally: {},
    shareBond: {},
    hideSeen: {},
    closed: null,
    aselLock: null
  };
}

export function normalizeCouple(data = {}) {
  const base = emptyCouple(null, null);
  return {
    ...base,
    ...data,
    slots: { ...base.slots, ...(data.slots || {}) },
    profiles: { ...base.profiles, ...(data.profiles || {}) },
    loveNotes: { ...base.loveNotes, ...(data.loveNotes || {}) },
    bonus: { ...base.bonus, ...(data.bonus || {}) },
    stats: {
      partnerA: { xp: 0, ...(data.stats?.partnerA || {}) },
      partnerB: { xp: 0, ...(data.stats?.partnerB || {}) },
      streak: { count: 0, lastDay: '', ...(data.stats?.streak || {}) },
      qStreak: { count: 0, lastDay: '', ...(data.stats?.qStreak || {}) }
    },
    crimeLists: { partnerA: [], partnerB: [], ...(data.crimeLists || {}) },
    carts: { partnerA: [], partnerB: [], ...(data.carts || {}) },
    tourSeen: data.tourSeen || {},
    presence: data.presence || {},
    dailyQ: data.dailyQ || {},
    weekly: data.weekly || {},
    pings: data.pings || {},
    limits: data.limits || {},
    deck: data.deck || {},
    passport: data.passport || [],
    talks: data.talks || [],
    movieTalks: data.movieTalks || [],
    news: data.news || [],
    rituals: data.rituals || [],
    songs: data.songs || {},
    home: data.home || {},
    tally: data.tally || {},
    shareBond: data.shareBond || {},
    hideSeen: data.hideSeen || {}
  };
}

export function slotForUid(couple, uid) {
  if (!couple || !uid) return null;
  return SLOTS.find((slot) => couple.slots?.[slot] === uid) || null;
}

export function nameOf(couple, slot) {
  return couple?.profiles?.[slot]?.nickname || (slot === 'partnerA' ? 'Partner A' : 'Partner B');
}

export function subscribeCouple(coupleId, onData, onError) {
  let last = null;
  return onSnapshot(
    doc(db, 'couples', coupleId),
    { includeMetadataChanges: true },
    (snap) => {
      // Without internet an unread room looks like a deleted one: wait for the server. Other changes of state are not news.
      if (!snap.exists() && snap.metadata.fromCache) return;
      const text = snap.exists() ? JSON.stringify(snap.data()) : '';
      if (text === last) return;
      last = text;
      onData(snap.exists() ? { id: snap.id, ...normalizeCouple(snap.data()) } : null);
    },
    onError
  );
}

// ---------- internal helpers ----------
export const createId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36)}`;

export function localDay(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ---------- Streak leave ----------
// Every streak forgives LEAVES_PER_MONTH missed days a month. Used ones are kept on the streak: leave = { month, used }.
export const LEAVES_PER_MONTH = 2;
const dayNo = (day) => { const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
export function leaveState(streak, today = localDay()) {
  const month = today.slice(0, 7);
  const used = streak?.leave?.month === month ? streak.leave.used : 0;
  const left = Math.max(0, LEAVES_PER_MONTH - used);
  const missed = streak?.lastDay ? Math.max(0, dayNo(today) - dayNo(streak.lastDay) - 1) : 0;
  return { missed, left, covered: missed <= left, next: { month, used: used + missed } };
}

// Streak as it stands today: 0 once more days were missed than this month's leave covers.
export function currentStreak(streak, now = Date.now()) {
  if (!streak?.lastDay) return 0;
  return leaveState(streak, localDay(now)).covered ? streak.count || 0 : 0;
}

function bumpStreak(stats) {
  const today = localDay();
  const streak = stats.streak || { count: 0, lastDay: '' };
  if (streak.lastDay === today) return stats;
  const leave = leaveState(streak, today);
  const kept = Boolean(streak.lastDay) && leave.covered;
  const count = kept ? streak.count + 1 : 1;
  return { ...stats, streak: { count, lastDay: today, best: Math.max(count, streak.best || 0), leave: kept && leave.missed ? leave.next : streak.leave || null } };
}

// ---------- together streak (both answer the daily question) ----------
// Day keys are local dates like "2026-12-12"; shift them by whole days.
export function shiftDay(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

// Monday of the day's week; one freeze per week.
export function weekOf(day) {
  const [y, m, d] = day.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return shiftDay(day, -dow);
}

// The together streak as it stands today.
// alive: last both-answered day is today or yesterday.
// savable: days were missed, and this week's freeze (one day) or this month's leave covers them, so answering today keeps it.
export function togetherStreak(qs, today = localDay()) {
  const count = qs?.count || 0;
  const freezeLeft = qs?.freezeWeek !== weekOf(today);
  const leave = leaveState(qs, today);
  const base = { count: 0, best: qs?.best || 0, freezeLeft, leaveLeft: leave.left, doneToday: false, savable: false };
  if (!qs?.lastDay || !count) return base;
  if (qs.lastDay === today) return { ...base, count, doneToday: true };
  if (qs.lastDay === shiftDay(today, -1)) return { ...base, count };
  if (qs.lastDay === shiftDay(today, -2) && freezeLeft) return { ...base, count, savable: true, by: 'freeze' };
  if (leave.covered) return { ...base, count, savable: true, by: 'leave' };
  return base;
}

export const MOON_CYCLE = 30;

// ---------- moon streak ----------
// moon = { posted: { partnerA: day, partnerB: day }, count, lastDay, best, fullMoons }
// A day counts when both of you post a snap. Miss more days than the month's leave and it's amavasai (0).
export function moonState(moon, today = localDay()) {
  const count = moon?.count || 0;
  const alive = Boolean(moon?.lastDay) && leaveState(moon, today).covered;
  const live = alive ? count : 0;
  const phase = live === 0 ? 0 : ((live - 1) % MOON_CYCLE) + 1;
  return {
    count: live,
    phase,
    full: phase === MOON_CYCLE,
    doneToday: moon?.lastDay === today,
    best: moon?.best || 0,
    fullMoons: moon?.fullMoons || 0,
    postedToday: { partnerA: moon?.posted?.partnerA === today, partnerB: moon?.posted?.partnerB === today }
  };
}

// Returns the next moon object after `slot` posts a snap on `today`.
export function bumpMoon(moon, slot, today = localDay()) {
  const prev = moon || { posted: {}, count: 0, lastDay: '', best: 0, fullMoons: 0 };
  const posted = { ...(prev.posted || {}), [slot]: today };
  const next = { ...prev, posted };
  const both = posted.partnerA === today && posted.partnerB === today;
  if (!both || prev.lastDay === today) return next;
  const leave = leaveState(prev, today);
  const kept = Boolean(prev.lastDay) && leave.covered;
  const count = kept ? (prev.count || 0) + 1 : 1;
  const fullMoons = (prev.fullMoons || 0) + (count % MOON_CYCLE === 0 ? 1 : 0);
  return { ...next, count, lastDay: today, best: Math.max(count, prev.best || 0), fullMoons, leave: kept && leave.missed ? leave.next : prev.leave || null };
}

function bumpTogetherStreak(stats, today = localDay()) {
  const qs = stats.qStreak || { count: 0, lastDay: '' };
  const now = togetherStreak(qs, today);
  if (now.doneToday) return stats;
  const count = now.count + 1;
  const next = { ...qs, count, lastDay: today, best: Math.max(count, qs.best || 0) };
  if (now.by === 'freeze') next.freezeWeek = weekOf(today);
  if (now.by === 'leave') next.leave = leaveState(qs, today).next;
  return { ...stats, qStreak: next };
}

function addXp(c, slot, amount) {
  if (!slot || !amount) return c;
  const cur = c.stats[slot]?.xp || 0;
  return { ...c, stats: { ...c.stats, [slot]: { ...c.stats[slot], xp: cur + amount } } };
}

function notice(c, payload) {
  return { ...c, notifications: [{ id: createId('n'), readBy: [], createdAt: Date.now(), ...payload }, ...c.notifications].slice(0, 50) };
}

function activity(c, text, actor) {
  return { ...c, activities: [{ id: createId('a'), text, actor, createdAt: Date.now() }, ...c.activities].slice(0, 30) };
}

// 'declined' = "Not for me": the receiver said no. No penalty for either side.
const FINAL_PROPOSAL = ['accepted', 'denied', 'declined'];
const isActive = (item) => !['completed', 'removed_by_bonus', 'declined'].includes(item.status);
export const isActivePunishment = isActive;

function trim(c) {
  const openProps = c.proposals.filter((p) => !FINAL_PROPOSAL.includes(p.status));
  const doneProps = c.proposals.filter((p) => FINAL_PROPOSAL.includes(p.status)).slice(0, 150);
  const activeLogs = c.loggedCrimes.filter(isActive);
  const doneLogs = c.loggedCrimes.filter((l) => !isActive(l)).slice(0, 200);
  return {
    ...c,
    proposals: [...openProps, ...doneProps].sort((a, b) => b.createdAt - a.createdAt),
    loggedCrimes: [...activeLogs, ...doneLogs].sort((a, b) => b.createdAt - a.createdAt),
    gameSessions: c.gameSessions.slice(0, 20),
    pickupLines: c.pickupLines.slice(0, 150),
    dreamHistory: c.dreamHistory.slice(0, 100),
    panchayat: c.panchayat.slice(-150),
    // keep the last 14 days of daily-question answers
    dailyQ: Object.fromEntries(Object.entries(c.dailyQ || {}).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14)),
    weekly: Object.fromEntries(Object.entries(c.weekly || {}).sort(([a], [b]) => b.localeCompare(a)).slice(0, 8))
  };
}

// Same finishing step as a Firestore write: trim old items, bump the daily streak.
// The demo room (lib/demo.js) uses it to keep a local room in the same shape.
export function finalizeCouple(next) {
  return trim({ ...next, stats: bumpStreak(next.stats) });
}

const NO_NET = 'No internet. Try again when you are back online.';
// Firestore's own words for "could not reach the server".
const netProblem = (error) => error?.code === 'unavailable' || /connection failed|client is offline/i.test(error?.message || '');

async function mutate(coupleId, producer) {
  if (!db) throw new Error('Firebase is not configured.');
  // A write to the room needs the server. Say so now instead of after ~10 s of retries.
  if (globalThis.navigator?.onLine === false) throw new Error(NO_NET);
  const ref = doc(db, 'couples', coupleId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Your room was not found.');
    const raw = snap.data();
    const current = normalizeCouple(raw);
    const next = producer(current);
    if (!next || next === current) return false;
    const finished = trim({ ...next, stats: bumpStreak(next.stats) });
    tx.set(ref, { ...finished, members: raw.members, slots: raw.slots, updatedAt: Date.now() });
    return true;
  }).catch((error) => { throw netProblem(error) ? new Error(NO_NET) : error; });
}

// An accepted case is a rule for next time and a thandanai to do now.
const thandanaiFor = (p) => ({
  id: createId('l'), crimeName: p.crimeName, rule: p.rule || '', punishment: p.punishment, punishmentType: p.punishmentType || 'online',
  loggedBy: p.proposedBy, against: p.proposedFor, status: 'pending', proposalId: p.id, createdAt: Date.now()
});

// ---------- public actions (bound to a couple + the acting slot) ----------
// `store` is optional: the demo room passes a local store { mutate(producer), setField(path, value) }
// so the same actions run on an in-memory room instead of Firestore.
export function makeActions(coupleId, me, store = null) {
  const partner = otherSlot(me);
  const m = store ? store.mutate : (producer) => mutate(coupleId, producer);
  const setField = store
    ? store.setField
    : (path, value) => updateDoc(doc(db, 'couples', coupleId), { [path]: value }).catch(() => {});

  const finishGameRewards = (c, game, players) => {
    if (!game.finished || !game.winner) return c;
    const loser = game.winner === players[0] ? players[1] : players[0];
    let next = addXp(c, game.winner, XP.gameWin);
    next = addXp(next, loser, XP.gameLose);
    next = { ...next, bonus: { ...next.bonus, [game.winner]: (next.bonus[game.winner] || 0) + 1 } };
    return tick(next, 'game');
  };

  // Saves the game of a case, and what it means for the case when it is over.
  const settleCase = (c, p, game) => {
    let status = 'game';
    let { crimeLists, loggedCrimes } = c;
    if (game.finished && game.winner === p.proposedBy) {
      status = 'accepted';
      const rule = { id: createId('r'), crimeName: p.crimeName, rule: p.rule, punishment: p.punishment, punishmentType: p.punishmentType, createdBy: p.proposedBy, acceptedAt: Date.now(), method: 'game' };
      crimeLists = { ...c.crimeLists, [p.proposedFor]: [rule, ...(c.crimeLists[p.proposedFor] || [])] };
      loggedCrimes = [thandanaiFor(p), ...loggedCrimes];
    } else if (game.finished && game.winner === p.proposedFor) {
      status = 'receiver_won';
    }
    let next = { ...c, crimeLists, loggedCrimes, proposals: c.proposals.map((x) => (x.id === p.id ? { ...p, game, status, ...(status === 'accepted' ? { acceptedAt: Date.now() } : {}) } : x)) };
    next = finishGameRewards(next, game, [p.proposedBy, p.proposedFor]);
    if (game.finished) {
      const text = game.winner ? `${nameOf(c, game.winner)} won ${game.title} for "${p.crimeName}"` : `${game.title} was a draw — play again`;
      next = notice(next, { title: game.winner ? 'Game over' : 'Draw!', message: text, target: 'both', type: 'game' });
      next = activity(next, text, game.winner || me);
    }
    return next;
  };
  const hereGame = (type, by, w, score, players) => ({ ...createGame(type, by, { forCase: true }), here: true, winner: w, finished: true, finishedAt: Date.now(), score: score && by !== players[0] ? [score[1], score[0]] : score });

  // Stops a case that touches something on the partner's "Not for me" list.
  const checkLimits = (c, item) => {
    const hit = limitHit(limitsOf(c, partner), item.crimeName, item.rule, item.punishment);
    if (hit) throw new Error(`${nameOf(c, partner)} said no to this: ${hit}. Try another one.`);
  };

  // The quest for this week's agreed date; made the first time someone plans it or taps ready.
  const questFor = (c) => {
    if (openQuest(c)) return c.quest;
    const week = weekOf(localDay());
    const { chosen, done } = deckState(c, week, packFor(c));
    if (!chosen || (done.partnerA && done.partnerB)) return null;
    return { id: createId('q'), week, cardId: chosen.id, createdAt: Date.now(), plan: null, ready: {}, step: 0 };
  };
  const inStep = (c, id, step) => (c.quest?.id === id && c.quest.step === step && openQuest(c) ? c.quest : null);
  // Both did the date: XP once per week, a Passport stamp, and the quest is closed.
  const finishDate = (c, q, card) => {
    const cur = c.weekly[q.week] || {};
    const paid = Boolean(cur.picks && cur.partnerA && cur.partnerB);
    const at = Date.now();
    let next = { ...tick(c, 'date'), quest: null, passport: addStamp(c.passport, stampFrom(q, card, at, localDay(at))) };
    if (!paid) {
      next = { ...next, weekly: { ...next.weekly, [q.week]: { picks: { partnerA: card.id, partnerB: card.id }, ...cur, partnerA: cur.partnerA || at, partnerB: cur.partnerB || at } } };
      next = addXp(addXp(next, me, XP.weekly), partner, XP.weekly);
    }
    return activity(next, `"${card.title}" done together 🎉`, me);
  };

  return {
    me,
    partner,
    ...togetherActions({ m, me, partner, notice, addXp, nameOf, createId, localDay, weekOf }),

    touchPresence: () => setField(`presence.${me}`, Date.now()),

    // Friends see the partner's name and "Couple" only when both of you say yes. Either can take it back.
    setShareBond: (on) => m((c) => {
      if (Boolean(c.shareBond[me]) === on) return c;
      const next = { ...c, shareBond: { ...c.shareBond, [me]: on } };
      if (!on || c.shareBond[partner]) return next;
      return notice(next, { title: 'Show it to friends? 🫶', message: `${nameOf(c, me)} said OK. Friends see it only if you say OK too. It is fine to say no.`, target: partner, type: 'friends' });
    }),

    // Last seen off: nobody sees mine, and I don't see theirs.
    setHideSeen: (on) => m((c) => ({ ...c, hideSeen: { ...c.hideSeen, [me]: on }, presence: on ? { ...c.presence, [me]: 0 } : c.presence })),

    markTourSeen: (uid) => setField(`tourSeen.${uid}`, true),

    updateMyProfile: (patch) => m((c) => ({ ...c, profiles: { ...c.profiles, [me]: { ...c.profiles[me], ...patch } } })),

    markNotificationsRead: (type = null) => m((c) => {
      let changed = false;
      const notifications = c.notifications.map((n) => {
        const visible = (n.target === 'both' || n.target === me) && !n.readBy?.includes(me);
        if (!visible || (type && n.type !== type)) return n;
        changed = true;
        return { ...n, readBy: [...(n.readBy || []), me] };
      });
      return changed ? { ...c, notifications } : c;
    }),

    // Proposals ------------------------------------------------------------
    propose: (payload) => m((c) => {
      checkLimits(c, payload);
      const proposal = {
        id: createId('p'), status: 'pending', createdAt: Date.now(), proposedBy: me, proposedFor: partner,
        crimeName: payload.crimeName, rule: payload.rule, punishment: payload.punishment,
        punishmentType: payload.punishmentType || 'online', severity: payload.severity || 'minor',
        history: [{ actor: me, text: 'Proposed', at: Date.now() }]
      };
      let next = { ...c, proposals: [proposal, ...c.proposals] };
      next = addXp(next, me, XP.propose);
      next = notice(next, { title: 'New case ⚖️', message: `${nameOf(c, me)} filed a case on you: "${proposal.crimeName}"`, target: partner, type: 'proposal' });
      return activity(next, `${nameOf(c, me)} filed a case: "${proposal.crimeName}"`, me);
    }),

    acceptProposal: (proposalId, editedPunishment) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (!p || p.proposedFor !== me || !['pending', 'receiver_won'].includes(p.status)) return c;
      const edited = typeof editedPunishment === 'string' ? editedPunishment.trim() : '';
      if (edited && edited === p.punishment) return c;
      const accepted = { ...p, punishment: edited || p.punishment, status: 'accepted', acceptedAt: Date.now(), editedBy: edited ? me : null };
      const rule = {
        id: createId('r'), crimeName: accepted.crimeName, rule: accepted.rule, punishment: accepted.punishment,
        punishmentType: accepted.punishmentType, createdBy: p.proposedBy, acceptedAt: Date.now(), method: edited ? 'edited' : p.game ? 'game' : 'direct'
      };
      let next = {
        ...c,
        proposals: c.proposals.map((x) => (x.id === proposalId ? { ...accepted, history: [{ actor: me, text: edited ? 'Edited & accepted' : 'Accepted', at: Date.now() }, ...(x.history || [])] } : x)),
        crimeLists: { ...c.crimeLists, [me]: [rule, ...(c.crimeLists[me] || [])] },
        loggedCrimes: [thandanaiFor(accepted), ...c.loggedCrimes]
      };
      next = addXp(next, me, XP.accept);
      next = notice(next, { title: edited ? 'Edited and accepted' : 'Accepted with tiny drama', message: `${nameOf(c, me)} accepted "${p.crimeName}"`, target: partner, type: 'proposal' });
      return activity(next, `${nameOf(c, me)} accepted "${p.crimeName}"`, me);
    }),

    // "Not for me": say no to a new case without a game, a reason or a penalty.
    declineProposal: (proposalId) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (!p || p.proposedFor !== me || !['pending', 'receiver_won'].includes(p.status)) return c;
      const next = { ...c, proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, status: 'declined', declinedAt: Date.now() } : x)) };
      return notice(next, { title: 'Not for me 🙏', message: `${nameOf(c, me)} is not comfortable with "${p.crimeName}". Try another one.`, target: partner, type: 'proposal' });
    }),

    denyProposal: (proposalId) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (!p || p.proposedFor !== me || p.status !== 'receiver_won') return c;
      let next = { ...c, proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, status: 'denied', deniedAt: Date.now() } : x)) };
      next = notice(next, { title: 'Proposal denied', message: `${nameOf(c, me)} won the game and denied "${p.crimeName}"`, target: partner, type: 'proposal' });
      return activity(next, `${nameOf(c, me)} denied "${p.crimeName}" with dramatic dignity`, me);
    }),

    challengeProposal: (proposalId, gameType) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (!p || p.proposedFor !== me || p.status !== 'pending') return c;
      if (!PROPOSAL_GAMES.includes(gameType)) return c;
      const game = createGame(gameType, me, { forCase: true });
      let next = { ...c, proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, status: 'game', game } : x)) };
      next = notice(next, { title: 'Game challenge!', message: `${nameOf(c, me)} wants to fight "${p.crimeName}" with ${game.title}`, target: partner, type: 'game' });
      return activity(next, `${nameOf(c, me)} challenged "${p.crimeName}" with ${game.title}`, me);
    }),

    playProposalMove: (proposalId, move) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (p?.status !== 'game' || !p.game || p.game.finished) return c;
      const game = applyGameMove(p.game, me, move, [p.proposedBy, p.proposedFor]);
      return game === p.game ? c : settleCase(c, p, game);
    }),

    // Another game for the same case (see canChangeGame).
    changeProposalGame: (proposalId, gameType) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (!p || !canChangeGame(p, me) || !PROPOSAL_GAMES.includes(gameType)) return c;
      const game = createGame(gameType, me, { forCase: true });
      const next = { ...c, proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, game } : x)) };
      return notice(next, { title: 'New game for the case', message: `${nameOf(c, me)} picked ${game.title} for "${p.crimeName}"`, target: partner, type: 'game' });
    }),

    // A case played by both on one phone. w: the winner. When the phone's owner says they won, the other one confirms it.
    playedCaseHere: (proposalId, gameType, w, score = null) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      const open = p && (p.status === 'pending' ? p.proposedFor === me : p.status === 'game' && p.game && !p.game.finished);
      if (!open || p.claim || ![me, partner].includes(w) || !PROPOSAL_GAMES.includes(gameType)) return c;
      if (w === partner) return settleCase(c, p, hereGame(gameType, me, w, score, [p.proposedBy, p.proposedFor]));
      const claim = { by: me, type: gameType, score, at: Date.now() };
      const game = p.game || createGame(gameType, me, { forCase: true });
      const next = { ...c, proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, status: 'game', game, claim } : x)) };
      return notice(next, { title: 'Is this true?', message: `${nameOf(c, me)} says they won ${getGameMeta(gameType).title} for "${p.crimeName}"`, target: partner, type: 'proposal' });
    }),
    answerClaim: (proposalId, yes) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (!p?.claim || p.claim.by === me || p.status !== 'game') return c;
      const { claim, ...rest } = p;
      if (yes) return settleCase(c, rest, hereGame(claim.type, claim.by, claim.by, claim.score, [p.proposedBy, p.proposedFor]));
      const next = { ...c, proposals: c.proposals.map((x) => (x.id === proposalId ? rest : x)) };
      return notice(next, { title: 'Play again', message: `${nameOf(c, me)} doesn't agree about ${getGameMeta(claim.type).title}. Play once more for "${p.crimeName}".`, target: partner, type: 'game' });
    }),

    replayProposalGame: (proposalId) => m((c) => {
      const p = c.proposals.find((x) => x.id === proposalId);
      if (!p?.game?.draw || !PROPOSAL_GAMES.includes(p.game.type)) return c;
      return { ...c, proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, status: 'game', game: createGame(p.game.type, me, { forCase: true }) } : x)) };
    }),

    deleteRule: (owner, ruleId) => m((c) => {
      const rule = c.crimeLists[owner]?.find((r) => r.id === ruleId);
      // The one who made it, or the one who has to follow it ("Not for me" after accepting).
      if (!rule || (rule.createdBy !== me && owner !== me)) return c;
      return activity({ ...c, crimeLists: { ...c.crimeLists, [owner]: c.crimeLists[owner].filter((r) => r.id !== ruleId) } }, `${nameOf(c, me)} deleted the rule "${rule.crimeName}"`, me);
    }),

    // Casual games ---------------------------------------------------------
    inviteGame: (gameType) => m((c) => {
      if (!PROPOSAL_GAMES.includes(gameType)) return c;
      const game = createGame(gameType, me);
      const session = { id: createId('g'), invitedBy: me, players: [me, partner], game, createdAt: Date.now() };
      let next = { ...c, gameSessions: [session, ...c.gameSessions] };
      next = notice(next, { title: 'Game invite', message: `${nameOf(c, me)} invited you to ${game.title}`, target: partner, type: 'game' });
      return activity(next, `${nameOf(c, me)} started ${game.title}`, me);
    }),

    playCasualMove: (sessionId, move) => m((c) => {
      const s = c.gameSessions.find((x) => x.id === sessionId);
      if (!s?.game || s.game.finished) return c;
      const game = applyGameMove(s.game, me, move, s.players);
      if (game === s.game) return c;
      let next = { ...c, gameSessions: c.gameSessions.map((x) => (x.id === sessionId ? { ...x, game } : x)) };
      next = finishGameRewards(next, game, s.players);
      if (game.finished) {
        const text = game.winner ? `${nameOf(c, game.winner)} won ${game.title} (+1 escape pass)` : `${game.title} ended in a draw`;
        next = notice(next, { title: 'Game over', message: text, target: 'both', type: 'game' });
        next = activity(next, text, game.winner || me);
      }
      return next;
    }),

    // Crime cart + punishments --------------------------------------------
    addToCart: (template) => m((c) => {
      checkLimits(c, template);
      const item = { id: createId('c'), crimeName: template.crimeName, rule: template.rule || '', punishment: template.punishment, punishmentType: template.punishmentType || 'online', createdAt: Date.now() };
      return { ...c, carts: { ...c.carts, [me]: [item, ...(c.carts[me] || [])] } };
    }),

    removeFromCart: (itemId) => m((c) => ({ ...c, carts: { ...c.carts, [me]: (c.carts[me] || []).filter((i) => i.id !== itemId) } })),

    submitCart: () => m((c) => {
      const items = c.carts[me] || [];
      if (!items.length) return c;
      items.forEach((i) => checkLimits(c, i)); // the list may have changed since it went into the cart
      const logs = items.map((i) => ({ ...i, id: createId('l'), loggedBy: me, against: partner, status: 'pending', createdAt: Date.now() }));
      let next = { ...c, carts: { ...c.carts, [me]: [] }, loggedCrimes: [...logs, ...c.loggedCrimes] };
      next = addXp(next, me, XP.cart);
      next = notice(next, { title: 'Cases filed ⚖️', message: `${nameOf(c, me)} filed ${logs.length} case(s) on you`, target: partner, type: 'crime' });
      return activity(next, `${nameOf(c, me)} filed ${logs.length} case${logs.length === 1 ? '' : 's'}`, me);
    }),

    // "Not for me" on a thandanai already given: it just closes, no escape pass needed.
    declinePunishment: (logId) => m((c) => {
      const log = c.loggedCrimes.find((l) => l.id === logId);
      if (!log || log.against !== me || !['pending', 'meet_pending'].includes(log.status)) return c;
      const next = { ...c, loggedCrimes: c.loggedCrimes.map((l) => (l.id === logId ? { ...l, status: 'declined', declinedAt: Date.now() } : l)) };
      return notice(next, { title: 'Not for me 🙏', message: `${nameOf(c, me)} is not comfortable with "${log.punishment}". Try another one.`, target: log.loggedBy, type: 'punishment' });
    }),

    setLimits: (limits) => m((c) => ({ ...c, limits: { ...c.limits, [me]: cleanLimits(limits) } })),

    claimDone: (logId) => m((c) => {
      const log = c.loggedCrimes.find((l) => l.id === logId);
      if (!log || log.against !== me || !['pending', 'meet_pending'].includes(log.status)) return c;
      let next = { ...c, loggedCrimes: c.loggedCrimes.map((l) => (l.id === logId ? { ...l, status: 'claimed', claimedAt: Date.now() } : l)) };
      return notice(next, { title: 'Punishment done?', message: `${nameOf(c, me)} says "${log.punishment}" is done. Review it!`, target: log.loggedBy, type: 'punishment' });
    }),

    reviewDone: (logId, approve) => m((c) => {
      const log = c.loggedCrimes.find((l) => l.id === logId);
      if (!log || log.loggedBy !== me || log.status !== 'claimed') return c;
      let next = { ...c, loggedCrimes: c.loggedCrimes.map((l) => (l.id === logId ? { ...l, status: approve ? 'completed' : 'meet_pending', reviewedAt: Date.now() } : l)) };
      if (approve) {
        next = addXp(next, log.against, XP.punishmentDone);
        next = tick(addXp(next, me, XP.reviewer), 'case');
      }
      next = notice(next, { title: approve ? 'Punishment cleared ✅' : 'Not yet — when we meet', message: `"${log.punishment}" ${approve ? 'was approved' : 'moved to when-we-meet'}`, target: log.against, type: 'punishment' });
      return activity(next, `${nameOf(c, me)} ${approve ? 'approved' : 'pushed to when-we-meet'} "${log.punishment}"`, me);
    }),

    useBonus: (logId) => m((c) => {
      const log = c.loggedCrimes.find((l) => l.id === logId);
      if (!log || log.against !== me || !isActive(log) || (c.bonus[me] || 0) < 1) return c;
      let next = { ...c, bonus: { ...c.bonus, [me]: c.bonus[me] - 1 }, loggedCrimes: c.loggedCrimes.map((l) => (l.id === logId ? { ...l, status: 'removed_by_bonus', removedAt: Date.now() } : l)) };
      next = notice(next, { title: 'Escape pass used', message: `${nameOf(c, me)} used an escape pass to skip "${log.punishment}"`, target: partner, type: 'punishment' });
      return activity(next, `${nameOf(c, me)} skipped "${log.punishment}" with an escape pass`, me);
    }),

    giftBonus: (points, reason) => m((c) => {
      const pts = Math.max(1, Math.min(10, Number(points) || 1));
      let next = { ...c, bonus: { ...c.bonus, [partner]: (c.bonus[partner] || 0) + pts } };
      next = addXp(next, me, XP.bonusGift);
      next = notice(next, { title: `+${pts} escape pass gift 🎁`, message: `${nameOf(c, me)} gave you ${pts} escape pass${reason ? ` — ${reason}` : ''}`, target: partner, type: 'bonus' });
      return activity(next, `${nameOf(c, me)} gave ${nameOf(c, partner)} ${pts} escape pass`, me);
    }),

    // Pick-up lines --------------------------------------------------------
    sendPickup: (payload) => m((c) => {
      const line = {
        id: createId('k'), type: payload.type, author: me, target: partner, text: payload.text,
        punchline: payload.punchline || '', promptLabel: payload.promptLabel || 'Why?',
        status: payload.type === 'question' ? 'waiting_prompt' : 'waiting_rating', createdAt: Date.now()
      };
      let next = { ...c, pickupLines: [line, ...c.pickupLines] };
      next = addXp(next, me, XP.pickupSent);
      return notice(next, { title: 'New pick-up line 💌', message: `${nameOf(c, me)} sent you a line. Rate it!`, target: partner, type: 'pickup' });
    }),

    revealPickup: (lineId) => m((c) => ({
      ...c,
      pickupLines: c.pickupLines.map((l) => (l.id === lineId && l.target === me && l.status === 'waiting_prompt' ? { ...l, status: l.punchline ? 'waiting_rating' : 'waiting_reply', revealedAt: Date.now() } : l))
    })),

    replyPickup: (lineId, reply) => m((c) => ({
      ...c,
      pickupLines: c.pickupLines.map((l) => (l.id === lineId && l.author === me && l.status === 'waiting_reply' ? { ...l, punchline: reply, status: 'waiting_rating' } : l))
    })),

    ratePickup: (lineId, loved) => m((c) => {
      const line = c.pickupLines.find((l) => l.id === lineId);
      if (!line || line.target !== me || line.status !== 'waiting_rating') return c;
      let next = { ...c, pickupLines: c.pickupLines.map((l) => (l.id === lineId ? { ...l, status: 'rated', loved, ratedAt: Date.now() } : l)) };
      if (loved) {
        next = { ...next, bonus: { ...next.bonus, [line.author]: (next.bonus[line.author] || 0) + 1 } };
        next = addXp(next, line.author, XP.pickupLoved);
        next = notice(next, { title: 'Line landed! +1 escape pass', message: `${nameOf(c, me)} loved your pick-up line`, target: line.author, type: 'pickup' });
      }
      return next;
    }),

    // Question of the day -----------------------------------------------------
    answerDailyQuestion: (text) => m((c) => {
      const answer = String(text || '').trim().slice(0, 500);
      if (!answer) return c;
      const day = localDay();
      const today = c.dailyQ[day] || {};
      if (today[me]) return c;
      let next = { ...c, dailyQ: { ...c.dailyQ, [day]: { ...today, pack: today.pack || packFor(c), [me]: { text: answer, at: Date.now() } } } };
      next = addXp(next, me, XP.dailyQ);
      next = activity(next, `${nameOf(c, me)} answered today's question`, me);
      if (!today[partner]) {
        return notice(next, { title: "Today's card 💭", message: `${nameOf(c, me)} answered. Your turn to reveal both!`, target: partner, type: 'dailyq' });
      }
      const saved = togetherStreak(c.stats.qStreak, day).by;
      next = tick(next, 'q');
      next = { ...next, stats: bumpTogetherStreak(next.stats, day) };
      const count = next.stats.qStreak.count;
      return notice(next, {
        title: 'Both answered! 👀',
        message: `See what ${nameOf(c, me)} said · 🔥 ${count} day${count === 1 ? '' : 's'} together${saved === 'freeze' ? ' (freeze used 🧊)' : saved ? ' (leave used 🏖️)' : ''}`,
        target: partner, type: 'dailyq'
      });
    }),

    setQuestionPack: (pack) => m((c) => (isPack(pack) && pack !== packFor(c) ? { ...c, qPack: pack } : c)),

    // New date deck: both pick one of three cards, do it, and each marks it done.
    setDeck: (patch) => m((c) => {
      const deck = { ...c.deck };
      if (DECK_PLACES.some((x) => x.value === patch.place)) deck.place = patch.place;
      if (DECK_BUDGETS.some((x) => x.value === patch.budget)) deck.budget = patch.budget;
      return { ...c, deck };
    }),

    pickDateCard: (cardId) => m((c) => {
      const week = weekOf(localDay());
      const cur = c.weekly[week] || {};
      const { cards, picks, chosen } = deckState(c, week, packFor(c));
      if (chosen || picks[me] === cardId || !cards.some((x) => x.id === cardId)) return c;
      const card = cards.find((x) => x.id === cardId);
      const next = { ...c, weekly: { ...c.weekly, [week]: { ...(cur.picks ? cur : {}), cards: cards.map((x) => x.id), picks: { ...picks, [me]: cardId } } } };
      if (picks[partner] === cardId) {
        return notice(next, { title: 'Date set! 🎉', message: `This week: ${card.emoji} ${card.title}`, target: partner, type: 'date' });
      }
      return notice(next, { title: 'New date 🃏', message: `${nameOf(c, me)} picked "${card.title}". Your turn!`, target: partner, type: 'date' });
    }),

    markDateDone: () => m((c) => {
      const week = weekOf(localDay());
      const cur = c.weekly[week] || {};
      const { chosen } = deckState(c, week, packFor(c));
      if (!chosen || cur[me]) return c;
      let next = { ...c, weekly: { ...c.weekly, [week]: { ...cur, [me]: Date.now() } } };
      if (!cur[partner]) return activity(next, `${nameOf(c, me)} finished "${chosen.title}"`, me);
      const q = c.quest?.week === week ? c.quest : { id: createId('q'), week, cardId: chosen.id };
      next = { ...c, weekly: { ...c.weekly, [week]: { ...cur, [me]: null } } };
      return finishDate(next, q, chosen);
    }),

    // Date Quest --------------------------------------------------------------
    planQuest: ({ day, time }) => m((c) => {
      const at = planTime({ day, time });
      if (!at || at < Date.now() - 5 * 60000) throw new Error('Pick a time that is still to come.');
      const q = questFor(c);
      if (!q || q.step) return c;
      const card = cardById(q.cardId);
      return notice({ ...c, quest: { ...q, plan: { day, time, by: me, ok: false } } },
        { title: 'Date plan 📅', message: `${nameOf(c, me)}: ${card.emoji} ${card.title}. Is this time OK?`, target: partner, type: 'quest' });
    }),
    okQuestPlan: () => m((c) => {
      const q = c.quest;
      if (!q?.plan || q.step || q.plan.ok || q.plan.by === me) return c;
      return notice({ ...c, quest: { ...q, plan: { ...q.plan, ok: true } } }, { title: 'Date set 📅', message: `${nameOf(c, me)} said OK`, target: partner, type: 'quest' });
    }),
    // Both tap ready within 30 minutes and step 1 opens on both phones.
    readyQuest: () => m((c) => {
      const q = questFor(c);
      if (!q || q.step || isReady(q, me)) return c;
      const ready = { ...q.ready, [me]: Date.now() };
      if (!isReady(q, partner)) return notice({ ...c, quest: { ...q, ready } }, { title: 'Date Quest 🗺️', message: `${nameOf(c, me)} is ready! Tap ready too`, target: partner, type: 'quest' });
      const one = makeWord(c);
      return { ...c, quest: { ...q, ready, step: 1, startedAt: Date.now(), words: { partnerA: one, partnerB: makeWord(c, one.options) }, solved: {}, secrets: makeSecrets(c), proof: {}, end: {} } };
    }),
    // words[slot] is what that person acts out; the other one answers it.
    guessQuestWord: (id, word) => m((c) => {
      const q = inStep(c, id, 1);
      if (!q || q.solved[me] || !q.words[partner].options.includes(word)) return c;
      if (word !== q.words[partner].word) return { ...c, quest: { ...q, words: { ...q.words, [partner]: makeWord(c, [q.words[partner].word]) }, missed: (q.missed || 0) + 1 } };
      const solved = { ...q.solved, [me]: true };
      return { ...c, quest: { ...q, solved, step: solved[partner] ? 2 : 1 } };
    }),
    startQuestTimer: (id) => m((c) => {
      const q = inStep(c, id, 2);
      return q && !q.timerAt ? { ...c, quest: { ...q, timerAt: Date.now() } } : c;
    }),
    addQuestProof: (id, kind) => m((c) => {
      const q = c.quest?.id === id && c.quest.step >= 2 ? c.quest : null;
      return q ? { ...c, quest: { ...q, proof: { ...q.proof, [me]: kind } } } : c;
    }),
    finishQuestMission: (id) => m((c) => {
      const q = inStep(c, id, 2);
      return q?.timerAt ? { ...c, quest: { ...q, step: 3 } } : c;
    }),
    endQuest: (id, { guess, line = '', place = '' }) => m((c) => {
      const q = inStep(c, id, 3);
      if (!q || q.end[me] || !q.secrets[partner].options.includes(guess)) return c;
      const end = { ...q.end, [me]: { guess, line: String(line).trim().slice(0, MAX_LINE) } };
      const done = { ...q, end, place: q.place || String(place).trim().slice(0, MAX_PLACE) };
      if (!end[partner]) return notice({ ...c, quest: done }, { title: 'Date Quest 🗺️', message: `${nameOf(c, me)} is done. Your turn!`, target: partner, type: 'quest' });
      return notice(finishDate(c, done, cardById(q.cardId)), { title: 'Passport stamp! 🛂', message: `You got the "${cardById(q.cardId).title}" stamp`, target: partner, type: 'quest' });
    }),
    // Either person can stop any time: no penalty, and the week's cards open again.
    stopQuest: (id) => m((c) => {
      if (c.quest?.id !== id) return c;
      const cur = c.weekly[c.quest.week] || {};
      const weekly = cur.partnerA || cur.partnerB ? c.weekly : { ...c.weekly, [c.quest.week]: { ...cur, picks: {} } };
      return notice({ ...c, quest: null, weekly }, { title: 'Quest stopped 👍', message: `${nameOf(c, me)} stopped this quest. You can pick another card.`, target: partner, type: 'quest' });
    }),
    stampMediaGone: (stampId, slot) => m((c) => {
      if (!c.passport.some((s) => s.id === stampId && s.media?.[slot])) return c;
      return { ...c, passport: c.passport.map((s) => (s.id === stampId ? { ...s, media: { ...s.media, [slot]: null } } : s)) };
    }),

    // "Thinking of you" tap: at most once every 30 minutes; the partner can answer with one emoji.
    pingPartner: () => m((c) => {
      const last = c.pings[me];
      if (last && Date.now() - last.at < 30 * 60000) throw new Error('You just sent one. Try again later 😄');
      const next = { ...c, pings: { ...c.pings, [me]: { at: Date.now(), reply: null } } };
      return notice(next, { title: `${nameOf(c, me)} is thinking of you 💭`, message: 'Reply with an emoji', target: partner, type: 'ping' });
    }),
    replyPing: (emoji) => m((c) => {
      const theirs = c.pings[partner];
      if (!theirs || theirs.reply) return c;
      const next = { ...c, pings: { ...c.pings, [partner]: { ...theirs, reply: String(emoji).slice(0, 8), replyAt: Date.now() } } };
      return notice(next, { title: `${nameOf(c, me)} replied ${emoji}`, message: 'To your "thinking of you"', target: partner, type: 'ping' });
    }),

    // Dreams (ASEL corner) ---------------------------------------------------
    setAselLock: (hash) => m((c) => ({ ...c, aselLock: hash ? { hash, setBy: me, at: Date.now() } : null })),

    addDream: (payload) => m((c) => {
      const dream = { id: createId('d'), ...payload, createdBy: me, updatedAt: Date.now() };
      let next = { ...c, dreams: [dream, ...c.dreams], dreamHistory: [{ id: createId('h'), dreamId: dream.id, actor: me, field: 'created', at: Date.now() }, ...c.dreamHistory] };
      next = addXp(next, me, XP.dream);
      return notice(next, { title: 'New dream 🌙', message: `${nameOf(c, me)} added "${dream.goalName}"`, target: partner, type: 'asel' });
    }),

    updateDream: (dreamId, patch) => m((c) => {
      const cur = c.dreams.find((d) => d.id === dreamId);
      if (!cur) return c;
      const changed = Object.keys(patch).filter((k) => (cur[k] || '') !== (patch[k] || ''));
      if (!changed.length) return c;
      const history = changed.map((field) => ({ id: createId('h'), dreamId, actor: me, field, at: Date.now() }));
      let next = { ...c, dreams: c.dreams.map((d) => (d.id === dreamId ? { ...d, ...patch, updatedAt: Date.now() } : d)), dreamHistory: [...history, ...c.dreamHistory] };
      return notice(next, { title: 'Dream updated 🌙', message: `${nameOf(c, me)} updated "${patch.goalName || cur.goalName}"`, target: partner, type: 'asel' });
    }),

    deleteDream: (dreamId) => m((c) => ({ ...c, dreams: c.dreams.filter((d) => d.id !== dreamId) })),

    // Love note (replaces the old one-way "Why maamOo" quote: both partners can write one)
    writeLoveNote: (text) => m((c) => {
      let next = { ...c, loveNotes: { ...c.loveNotes, [me]: { text: text.trim(), updatedAt: Date.now(), seen: false } } };
      return notice(next, { title: 'Secret love note 💌', message: `${nameOf(c, me)} left you a note. Tap the heart on Home.`, target: partner, type: 'note' });
    }),

    markLoveNoteSeen: () => setField(`loveNotes.${partner}.seen`, true),

    // Panchayat (AI judge chat) ---------------------------------------------
    sendPanchayat: (text, kind = 'chat', actor = me) => m((c) => {
      let next = { ...c, panchayat: [...c.panchayat, { id: createId('m'), actor, text, kind, createdAt: Date.now() }] };
      if (kind === 'chat') next = notice(next, { title: 'Panchayat ⚖️', message: `${nameOf(c, me)} said something in the panchayat`, target: partner, type: 'naatamai' });
      return next;
    }),

    clearPanchayat: () => m((c) => ({ ...c, panchayat: [] })),

    // Gamification helpers used by stories (stories live in a subcollection)
    rewardStory: () => m((c) => addXp(notice(c, { title: 'New story 📖', message: `${nameOf(c, me)} posted a story`, target: partner, type: 'story' }), me, XP.story)),

    // Snaps ------------------------------------------------------------------
    // Called after a snap is saved: moon streak, XP and a nudge for the partner.
    recordSnap: ({ dare = null, nightDrop = false, reply = false } = {}) => m((c) => {
      const today = localDay();
      const before = moonState(c.moon, today);
      const moon = reply ? c.moon : bumpMoon(c.moon, me, today);
      const after = moonState(moon, today);
      const title = reply ? '2 sec reply 🎬' : nightDrop ? 'Night drop 🌙' : dare ? (dare.late ? 'Dare done (late) ⏰' : 'Dare done 📸') : 'New snap 📸';
      const message = reply
        ? `${nameOf(c, me)} replied to your snap`
        : nightDrop ? `${nameOf(c, me)} locked a snap for 10 PM` : `${nameOf(c, me)} posted a snap`;
      let next = { ...tick(c, 'snap'), moon: moon || null };
      if (dare && !reply) next = { ...next, dareDone: { ...(c.dareDone || {}), [me]: { day: today, late: Boolean(dare.late) } } };
      next = notice(next, { title, message, target: partner, type: 'snap' });
      next = addXp(next, me, dare && !dare.late ? XP.dare : XP.snap);
      if (after.doneToday && !before.doneToday) next = activity(next, after.full ? `Full moon! 🌕 ${after.count} days of snaps together` : `Moon grew 🌙 ${after.count} day${after.count === 1 ? '' : 's'}`, me);
      return next;
    }),

    // "Enkitta kenji": ask the partner to delete a snap (only they can).
    begDelete: (filterName) => m((c) => notice(c, {
      title: `${nameOf(c, me)} is begging you 🙏`,
      message: filterName ? `Begging you to delete the "${filterName}" snap` : 'Begging you to delete that snap',
      target: partner, type: 'snap'
    })),
    snapDeleted: () => m((c) => notice(c, { title: 'Snap deleted', message: `${nameOf(c, me)} deleted your snap 😌`, target: partner, type: 'snap' })),

    // Movie Night (the night itself lives in the movies subcollection) ---------
    movieNotice: (title, message) => m((c) => notice(c, { title, message: `${nameOf(c, me)}: ${message}`, target: partner, type: 'movie' })),
    rewardMovie: (name) => m((c) => activity(addMovieTalk(tick(addXp(addXp(c, me, XP.movie), partner, XP.movie), 'movie'), name, createId('v')), `You watched "${name}" together 🍿`, me)),

    rewardKeep: () => m((c) => activity(addXp(addXp(c, me, XP.keep), partner, XP.keep), 'A snap went into the keep jar 🫙', me))
  };
}

export { getGameMeta };
