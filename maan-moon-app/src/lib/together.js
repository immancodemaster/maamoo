// Small things two people do together, all optional and without penalties:
//   Weekly talk        three short cards a week, both write, then both read
//   Movie talk         three questions after a Movie Night
//   Good news          tell something good, the other one celebrates it
//   Our habits         your own ritual, both tick it
//   Our home           for people who live together: how was today, who does what, this month's plan
//   Monthly recap      counts only, nothing anyone wrote
// Pure rules plus the actions; everything lives on the room doc.
import { hashText, monthKey } from './small.js';

export const TALK_MS = 15 * 60000;
export const MAX_NOTE = 300;
export const LIMITS = { talks: 12, movieTalks: 12, news: 30, rituals: 8, chores: 20, plans: 12, months: 13, songs: 60 };

export const TALK_CARDS = [
  { id: 'thanks', emoji: '💛', title: 'Thank you', ask: 'What did they do this week that you want to thank them for?' },
  { id: 'topic', emoji: '💬', title: 'One thing', ask: 'Is there something you want to talk about? No blame. Write it as "I felt…".' },
  { id: 'ask', emoji: '🤝', title: 'Next week', ask: 'What would you like them to do for you this week?' }
];

const MOVIE_QUESTIONS = [
  'Which scene did you like most? Why?',
  'Who in the movie was like us?',
  'What would we do if we had their problem?',
  'How did they care for each other? How do we?',
  'Whose choice felt wrong to you?',
  'How did they make up after a fight?',
  'How would you change the ending?',
  'What good thing can we learn from them?',
  'What did they never tell each other?'
];
export function movieQuestions(id) {
  const start = hashText(id) % 3; // always one about the film, one about us and one about what next
  return [0, 1, 2].map((kind) => MOVIE_QUESTIONS[3 * ((start + kind) % 3) + kind]);
}

export const CHEERS = ['🎉', '👏', '🥳', '💪', '😍'];
export const NEWS_ASKS = ['How did it happen? Tell me everything!', 'How did you feel when you heard it?', 'How should we celebrate?'];

export const DAY_MOODS = [
  { value: 'super', emoji: '😄', label: 'Super' },
  { value: 'ok', emoji: '🙂', label: 'OK' },
  { value: 'tired', emoji: '😴', label: 'Tired' },
  { value: 'low', emoji: '😔', label: 'A bit low' },
  { value: 'hug', emoji: '🫂', label: 'Need a hug' }
];
export const CHORES = ['Cooking', 'Dishes', 'Laundry', 'Sweeping', 'Shopping', 'Pay bills'];

const text = (v, max = MAX_NOTE) => String(v || '').trim().slice(0, max);
export const bothIn = (x) => Boolean(x?.answers?.partnerA && x.answers.partnerB);

// ---------- monthly counts for the recap ----------
export const RECAP = [
  { key: 'date', emoji: '🛂', label: 'dates' },
  { key: 'q', emoji: '💭', label: 'days you both answered' },
  { key: 'talk', emoji: '🫶', label: 'weekly talks' },
  { key: 'movie', emoji: '🍿', label: 'movies together' },
  { key: 'snap', emoji: '📸', label: 'snaps' },
  { key: 'game', emoji: '🎮', label: 'games' },
  { key: 'case', emoji: '⚖️', label: 'thandanai done' },
  { key: 'news', emoji: '🎉', label: 'good news' },
  { key: 'ritual', emoji: '🕯️', label: 'habits done together' }
];
export function tick(c, key, now = Date.now()) {
  const month = monthKey(now);
  const cur = c.tally?.[month] || {};
  const tally = { ...c.tally, [month]: { ...cur, [key]: (cur[key] || 0) + 1 } };
  return { ...c, tally: Object.fromEntries(Object.entries(tally).sort(([a], [b]) => b.localeCompare(a)).slice(0, LIMITS.months)) };
}
export const recapOf = (c, month) => RECAP.map((r) => ({ ...r, n: c.tally?.[month]?.[r.key] || 0 })).filter((r) => r.n);

// Rituals are ticked per day or per week. `period` is the local day, or the Monday of the week.
export const ritualDone = (r, slot, period) => r.done?.[slot] === period;

// ---------- actions ----------
export function togetherActions({ m, me, partner, notice, addXp, nameOf, createId, localDay, weekOf }) {
  const say = (c, title, message, type = 'together') => notice(c, { title, message, target: partner, type });
  const patchIn = (c, key, id, fn) => {
    const cur = c[key].find((x) => x.id === id);
    const next = cur && fn(cur);
    return next && next !== cur ? { ...c, [key]: c[key].map((x) => (x.id === id ? next : x)) } : c;
  };
  const home = (c, patch) => ({ ...c, home: { ...c.home, ...patch } });

  return {
    // Weekly talk -----------------------------------------------------------
    startTalk: () => m((c) => {
      const week = weekOf(localDay());
      if (c.talks.some((t) => t.week === week)) return c;
      const next = { ...c, talks: [{ id: createId('t'), week, startedAt: Date.now(), answers: {} }, ...c.talks].slice(0, LIMITS.talks) };
      return say(next, 'Weekly talk 🫶', `${nameOf(c, me)} started it. Come when you have time.`);
    }),
    answerTalk: (id, cards) => m((c) => {
      const mine = Object.fromEntries(TALK_CARDS.map((k) => [k.id, text(cards[k.id])]));
      if (!Object.values(mine).some(Boolean)) throw new Error('Write at least one card.');
      let both = false;
      let next = patchIn(c, 'talks', id, (t) => {
        if (t.answers[me]) return t;
        both = Boolean(t.answers[partner]);
        return { ...t, answers: { ...t.answers, [me]: { ...mine, at: Date.now() } } };
      });
      if (next === c) return c;
      if (!both) return say(next, 'Weekly talk 🫶', `${nameOf(c, me)} wrote theirs. Write yours to see both.`);
      next = tick(addXp(addXp(next, me, 10), partner, 10), 'talk');
      return say(next, 'Weekly talk ready 🫶', 'You both wrote. Read them and talk.');
    }),

    // Movie talk -----------------------------------------------------
    answerMovieTalk: (id, answers) => m((c) => {
      const mine = answers.map((a) => text(a));
      if (!mine.some(Boolean)) throw new Error('Answer at least one question.');
      const next = patchIn(c, 'movieTalks', id, (t) => (t.answers[me] ? t : { ...t, answers: { ...t.answers, [me]: { list: mine, at: Date.now() } } }));
      if (next === c) return c;
      const t = next.movieTalks.find((x) => x.id === id);
      return say(next, 'Movie talk 🍿', bothIn(t) ? `You both answered about "${t.title}". Have a look!` : `${nameOf(c, me)} answered about "${t.title}". Your turn!`);
    }),
    skipMovieTalk: (id) => m((c) => ({ ...c, movieTalks: c.movieTalks.filter((t) => t.id !== id) })),

    // Good news ---------------------------------------------------------------
    shareNews: (value) => m((c) => {
      const news = text(value);
      if (!news) return c;
      const next = { ...c, news: [{ id: createId('g'), by: me, text: news, at: Date.now(), cheer: null }, ...c.news].slice(0, LIMITS.news) };
      return say(next, `${nameOf(c, me)} has good news! 🎉`, 'Come, celebrate together');
    }),
    cheerNews: (id, emoji, note = '') => m((c) => {
      if (!CHEERS.includes(emoji)) return c;
      const next = patchIn(c, 'news', id, (n) => (n.by === me || n.cheer ? n : { ...n, cheer: { emoji, text: text(note), at: Date.now() } }));
      return next === c ? c : say(tick(addXp(addXp(next, me, 5), partner, 5), 'news'), `${emoji} ${nameOf(c, me)} is celebrating`, text(note) || 'For your good news');
    }),
    deleteNews: (id) => m((c) => (c.news.some((n) => n.id === id && n.by === me) ? { ...c, news: c.news.filter((n) => n.id !== id) } : c)),

    // Our habits ------------------------------------------------------------
    addRitual: ({ name, emoji, every }) => m((c) => {
      const clean = text(name, 40);
      if (!clean) return c;
      if (c.rituals.length >= LIMITS.rituals) throw new Error(`${LIMITS.rituals} habits are enough. Remove one to add a new one.`);
      const next = { ...c, rituals: [...c.rituals, { id: createId('r'), name: clean, emoji: text(emoji, 8) || '🕯️', every: every === 'week' ? 'week' : 'day', by: me, done: {}, count: 0, at: Date.now() }] };
      return say(next, 'Our habits 🕯️', `${nameOf(c, me)}: "${clean}"`);
    }),
    tickRitual: (id) => m((c) => {
      let both = false;
      const next = patchIn(c, 'rituals', id, (r) => {
        const period = r.every === 'week' ? weekOf(localDay()) : localDay();
        if (ritualDone(r, me, period)) return r;
        both = ritualDone(r, partner, period);
        return { ...r, done: { ...r.done, [me]: period }, count: r.count + (both ? 1 : 0) };
      });
      return both ? tick(next, 'ritual') : next;
    }),
    deleteRitual: (id) => m((c) => ({ ...c, rituals: c.rituals.filter((r) => r.id !== id) })),

    // On this day: a song that belongs to an old memory ----------------------------
    setMemorySong: (memoryId, song) => m((c) => {
      const songs = { ...c.songs };
      const clean = text(song, 80);
      if (clean) songs[memoryId] = { name: clean, by: me, at: Date.now() }; else delete songs[memoryId];
      return { ...c, songs: Object.fromEntries(Object.entries(songs).sort(([, a], [, b]) => b.at - a.at).slice(0, LIMITS.songs)) };
    }),

    // Our home -------------------------------------------------------------------------
    setDayMood: (value) => m((c) => {
      const mood = DAY_MOODS.find((x) => x.value === value);
      if (!mood) return c;
      const next = home(c, { mood: { ...c.home.mood, [me]: { day: localDay(), value } } });
      return value === 'hug' ? say(next, `${nameOf(c, me)} 🫂`, 'They need a hug today') : next;
    }),
    addChore: (name) => m((c) => {
      const clean = text(name, 40);
      const list = c.home.chores || [];
      if (!clean || list.length >= LIMITS.chores || list.some((x) => x.name === clean)) return c;
      return home(c, { chores: [...list, { id: createId('w'), name: clean, who: null, done: null }] });
    }),
    // Nobody can put work on the other one: I take it, or leave it open.
    takeChore: (id) => m((c) => home(c, { chores: c.home.chores.map((x) => (x.id === id ? { ...x, who: x.who === me ? null : x.who || me } : x)) })),
    doneChore: (id) => m((c) => {
      const chore = c.home.chores?.find((x) => x.id === id);
      const week = weekOf(localDay());
      if (!chore) return c;
      const undo = chore.done?.week === week;
      if (undo && chore.done.by !== me) return c;
      const next = home(c, { chores: c.home.chores.map((x) => (x.id === id ? { ...x, done: undo ? null : { week, by: me } } : x)) });
      return undo || chore.who !== partner ? next : say(next, 'Housework 🧺', `${nameOf(c, me)} did "${chore.name}" for you`);
    }),
    deleteChore: (id) => m((c) => home(c, { chores: c.home.chores.filter((x) => x.id !== id) })),
    addPlan: (value) => m((c) => {
      const clean = text(value, 80);
      const month = monthKey();
      const items = c.home.plan?.month === month ? c.home.plan.items : (c.home.plan?.items || []).filter((x) => !x.done); // unfinished ones move on
      if (!clean || items.length >= LIMITS.plans || items.some((x) => x.text === clean)) return c;
      return home(c, { plan: { month, items: [...items, { id: createId('i'), text: clean, by: me, done: false }] } });
    }),
    togglePlan: (id) => m((c) => home(c, { plan: { ...c.home.plan, items: c.home.plan.items.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) } })),
    deletePlan: (id) => m((c) => home(c, { plan: { ...c.home.plan, items: c.home.plan.items.filter((x) => x.id !== id) } }))
  };
}

// Called once when a watched film ends (couple.js rewardMovie).
export const addMovieTalk = (c, title, id) => ({ ...c, movieTalks: [{ id, title: text(title, 80), at: Date.now(), answers: {} }, ...c.movieTalks].slice(0, LIMITS.movieTalks) });

// ---------- On this day ----------
// Same date in an older month or year first; if there is none, one older memory per day, the same on both phones.
export function memoryFor(day, items) {
  const [y, mo, d] = day.split('-');
  const old = items.filter((x) => x.day < `${y}-${mo}-01` || Number(d) - Number(x.day.slice(8)) >= 14).filter((x) => x.day < day);
  if (!old.length) return null;
  const same = old.filter((x) => x.day.slice(8) === d).sort((a, b) => Number(b.day.slice(5, 7) === mo) - Number(a.day.slice(5, 7) === mo) || a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  if (same.length) return { ...same[0], same: true };
  const sorted = [...old].sort((a, b) => a.id.localeCompare(b.id));
  return { ...sorted[hashText(day) % sorted.length], same: false };
}
