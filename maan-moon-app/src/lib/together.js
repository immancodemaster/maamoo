// Small things two people do together, all optional and without penalties:
//   Vaara pechu        three short cards a week, both write, then both read
//   Padam mudinja pechu three questions after a Movie Night
//   Nalla news         tell something good, the other one celebrates it
//   Namma pazhakkam    your own ritual, both tick it
//   Veedu              for people who live together: how was today, who does what, this month's plan
//   Maasa recap        counts only, nothing anyone wrote
// Pure rules plus the actions; everything lives on the room doc.
import { hashText, monthKey } from './small.js';

export const TALK_MS = 15 * 60000;
export const MAX_NOTE = 300;
export const LIMITS = { talks: 12, movieTalks: 12, news: 30, rituals: 8, chores: 20, plans: 12, months: 13, songs: 60 };

export const TALK_CARDS = [
  { id: 'thanks', emoji: '💛', title: 'Nandri', ask: 'Indha vaaram avanga senja edhukku thanks solla aasai?' },
  { id: 'topic', emoji: '💬', title: 'Oru vishayam', ask: 'Pesanum nu nenachitu irukka oru vishayam? Kutram sollaama, "enakku ippadi irundhuchu" nu ezhudhu.' },
  { id: 'ask', emoji: '🤝', title: 'Adutha vaaram', ask: 'Indha vaaram avanga un kitta enna panna nalla irukkum?' }
];

const MOVIE_QUESTIONS = [
  'Endha scene unakku romba pudichuchu? Yen?',
  'Andha padathula yaaru namma maadhiri irundhaanga?',
  'Avangalukku vandha problem namakku vandha enna pannuvom?',
  'Avanga oruthar oruthara epdi paathukittaanga? Namma epdi?',
  'Endha character oda mudivu thappu nu thonuchu?',
  'Avanga sandai potta apram epdi sari pannaanga?',
  'Climax-a nee maathina epdi maathuva?',
  'Avanga kitta irundhu namma edukka koodiya oru nalla vishayam?',
  'Avanga oruthar kitta oruthar sollaama vitta vishayam enna?'
];
export function movieQuestions(id) {
  const start = hashText(id) % 3; // always one about the film, one about us and one about what next
  return [0, 1, 2].map((kind) => MOVIE_QUESTIONS[3 * ((start + kind) % 3) + kind]);
}

export const CHEERS = ['🎉', '👏', '🥳', '💪', '😍'];
export const NEWS_ASKS = ['Epdi nadandhuchu? Full-ah sollu!', 'Kettadhum enna thonuchu?', 'Idha epdi celebrate pannalaam?'];

export const DAY_MOODS = [
  { value: 'super', emoji: '😄', label: 'Super' },
  { value: 'ok', emoji: '🙂', label: 'OK' },
  { value: 'tired', emoji: '😴', label: 'Tired' },
  { value: 'low', emoji: '😔', label: 'Konjam low' },
  { value: 'hug', emoji: '🫂', label: 'Hug venum' }
];
export const CHORES = ['Samayal', 'Paathiram', 'Thuni', 'Veedu perukka', 'Kadai', 'Bill kattu'];

const text = (v, max = MAX_NOTE) => String(v || '').trim().slice(0, max);
export const bothIn = (x) => Boolean(x?.answers?.partnerA && x.answers.partnerB);

// ---------- monthly counts for the recap ----------
export const RECAP = [
  { key: 'date', emoji: '🛂', label: 'date' },
  { key: 'q', emoji: '💭', label: 'naal rendu perum badhil' },
  { key: 'talk', emoji: '🫶', label: 'vaara pechu' },
  { key: 'movie', emoji: '🍿', label: 'padam onnaa' },
  { key: 'snap', emoji: '📸', label: 'snap' },
  { key: 'game', emoji: '🎮', label: 'game' },
  { key: 'case', emoji: '⚖️', label: 'thandanai mudichaachu' },
  { key: 'news', emoji: '🎉', label: 'nalla news' },
  { key: 'ritual', emoji: '🕯️', label: 'namma pazhakkam' }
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
    // Vaara pechu -----------------------------------------------------------
    startTalk: () => m((c) => {
      const week = weekOf(localDay());
      if (c.talks.some((t) => t.week === week)) return c;
      const next = { ...c, talks: [{ id: createId('t'), week, startedAt: Date.now(), answers: {} }, ...c.talks].slice(0, LIMITS.talks) };
      return say(next, 'Vaara pechu 🫶', `${nameOf(c, me)} start pannitaanga. Time irukkum podhu vaanga.`);
    }),
    answerTalk: (id, cards) => m((c) => {
      const mine = Object.fromEntries(TALK_CARDS.map((k) => [k.id, text(cards[k.id])]));
      if (!Object.values(mine).some(Boolean)) throw new Error('Oru card-aavadhu ezhudhunga.');
      let both = false;
      let next = patchIn(c, 'talks', id, (t) => {
        if (t.answers[me]) return t;
        both = Boolean(t.answers[partner]);
        return { ...t, answers: { ...t.answers, [me]: { ...mine, at: Date.now() } } };
      });
      if (next === c) return c;
      if (!both) return say(next, 'Vaara pechu 🫶', `${nameOf(c, me)} ezhudhitaanga. Neengalum ezhudhina rendum theriyum.`);
      next = tick(addXp(addXp(next, me, 10), partner, 10), 'talk');
      return say(next, 'Vaara pechu ready 🫶', 'Rendu perum ezhudhiyaachu. Padichu pesunga.');
    }),

    // Padam mudinja pechu -----------------------------------------------------
    answerMovieTalk: (id, answers) => m((c) => {
      const mine = answers.map((a) => text(a));
      if (!mine.some(Boolean)) throw new Error('Oru kelvikku-aavadhu badhil sollunga.');
      const next = patchIn(c, 'movieTalks', id, (t) => (t.answers[me] ? t : { ...t, answers: { ...t.answers, [me]: { list: mine, at: Date.now() } } }));
      if (next === c) return c;
      const t = next.movieTalks.find((x) => x.id === id);
      return say(next, 'Padam mudinja pechu 🍿', bothIn(t) ? `"${t.title}" pathi rendu perum sollitinga. Paaru!` : `${nameOf(c, me)} "${t.title}" pathi sollitaanga. Neenga?`);
    }),
    skipMovieTalk: (id) => m((c) => ({ ...c, movieTalks: c.movieTalks.filter((t) => t.id !== id) })),

    // Nalla news ---------------------------------------------------------------
    shareNews: (value) => m((c) => {
      const news = text(value);
      if (!news) return c;
      const next = { ...c, news: [{ id: createId('g'), by: me, text: news, at: Date.now(), cheer: null }, ...c.news].slice(0, LIMITS.news) };
      return say(next, `${nameOf(c, me)}-ku nalla news! 🎉`, 'Vaa, onnaa celebrate pannalaam');
    }),
    cheerNews: (id, emoji, note = '') => m((c) => {
      if (!CHEERS.includes(emoji)) return c;
      const next = patchIn(c, 'news', id, (n) => (n.by === me || n.cheer ? n : { ...n, cheer: { emoji, text: text(note), at: Date.now() } }));
      return next === c ? c : say(tick(addXp(addXp(next, me, 5), partner, 5), 'news'), `${emoji} ${nameOf(c, me)} celebrate pannaanga`, text(note) || 'Un nalla news-ku');
    }),
    deleteNews: (id) => m((c) => (c.news.some((n) => n.id === id && n.by === me) ? { ...c, news: c.news.filter((n) => n.id !== id) } : c)),

    // Namma pazhakkam ------------------------------------------------------------
    addRitual: ({ name, emoji, every }) => m((c) => {
      const clean = text(name, 40);
      if (!clean) return c;
      if (c.rituals.length >= LIMITS.rituals) throw new Error(`${LIMITS.rituals} pazhakkam podhum. Onna eduthutu pudhusa podunga.`);
      const next = { ...c, rituals: [...c.rituals, { id: createId('r'), name: clean, emoji: text(emoji, 8) || '🕯️', every: every === 'week' ? 'week' : 'day', by: me, done: {}, count: 0, at: Date.now() }] };
      return say(next, 'Namma pazhakkam 🕯️', `${nameOf(c, me)}: "${clean}"`);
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

    // Idhe naal: a song that belongs to an old memory ----------------------------
    setMemorySong: (memoryId, song) => m((c) => {
      const songs = { ...c.songs };
      const clean = text(song, 80);
      if (clean) songs[memoryId] = { name: clean, by: me, at: Date.now() }; else delete songs[memoryId];
      return { ...c, songs: Object.fromEntries(Object.entries(songs).sort(([, a], [, b]) => b.at - a.at).slice(0, LIMITS.songs)) };
    }),

    // Veedu -------------------------------------------------------------------------
    setDayMood: (value) => m((c) => {
      const mood = DAY_MOODS.find((x) => x.value === value);
      if (!mood) return c;
      const next = home(c, { mood: { ...c.home.mood, [me]: { day: localDay(), value } } });
      return value === 'hug' ? say(next, `${nameOf(c, me)} 🫂`, 'Innaiku oru hug venumaam') : next;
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
      return undo || chore.who !== partner ? next : say(next, 'Veetu velai 🧺', `${nameOf(c, me)} "${chore.name}" mudichitaanga, unakkaga`);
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

// ---------- Idhe naal ----------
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
