// Date Quest: turns the week's date card into a three-step mission for two phones.
//   1 word    one phone shows a word, the other phone has the options (both take a turn)
//   2 mission do the date, phones down, each with a secret task the other can't see
//   3 end     guess each other's secret, write one line, and the Passport gets a stamp
// Everything is on the room doc: `quest` (the open one) and `passport` (finished ones).
// Photos and voice clips are in couples/{id}/stamps (lib/stamps.js).
import { cardById } from './dateDeck.js';
import { limitHit, limitsOf } from './limits.js';

export const READY_MS = 30 * 60000; // a "ready" tap counts for this long
export const MAX_STAMPS = 200;
export const MAX_LINE = 140;
export const MAX_PLACE = 40;

export const QUEST_WORDS = [
  'Auto', 'Filter coffee', 'Kuthu dance', 'Biryani', 'Terrace', 'Alarm', 'Traffic police', 'Cricket umpire', 'Dosa', 'Elephant',
  'Lift', 'Monkey', 'Bus conductor', 'Wedding stage', 'Swimming', 'Helmet', 'Rain', 'Ice cream', 'Gym', 'Ghost',
  'Parotta master', 'Selfie', 'Temple bell', 'Kite', 'Tailor', 'Cotton candy', 'Exam hall', 'Barber', 'Jallikattu', 'Train',
  'Guitar', 'Pani puri', 'Washing machine', 'Superstar', 'Yoga', 'Mosquito', 'Bindi', 'Umbrella', 'Goalkeeper', 'Coconut tree'
];

// Small and kind on purpose: nothing about touch, looks, money or filming someone secretly.
export const QUEST_SECRETS = [
  { id: 'laugh3', text: 'Make them laugh 3 times' },
  { id: 'wordnalla', text: 'Say "super" 5 times without them noticing' },
  { id: 'compliment', text: 'Give 2 compliments, like it is normal talk' },
  { id: 'hum', text: 'Hum the same song 3 times' },
  { id: 'question', text: 'Ask 2 questions about their childhood' },
  { id: 'thanks', text: 'Say thanks 3 times for small things they do' },
  { id: 'copy', text: 'Copy how they talk for a little while' },
  { id: 'tree', text: 'Tell a long story about a tree or a flower' },
  { id: 'agree', text: 'Say "correct" to the next 3 things they say' },
  { id: 'slow', text: 'Talk very slowly for 1 minute' },
  { id: 'future', text: 'Tell them a plan for next year' },
  { id: 'animal', text: 'Use an animal name 4 times' },
  { id: 'memory', text: 'Bring up an old memory of you two' },
  { id: 'hero', text: 'Say a movie line in a serious way' },
  { id: 'choose', text: 'Ask what they want first, 2 times' }
];
export const secretById = (id) => QUEST_SECRETS.find((x) => x.id === id) || null;

// Phones-down time in minutes. Cards not listed take 20.
const MINUTES = {
  laugh: 10, songswap: 25, newwords: 15, blinddraw: 10, timecapsule: 20, teach: 20, oldphotos: 20, budgettrip: 30, quizme: 15, dance: 25, dubbing: 15,
  switchplaylist: 30, newdish: 60, snacktaste: 15, hometour: 15, samesky: 15, dinnercall: 30, walktalk: 20, studycall: 45, voicestory: 15,
  newplace: 60, buslast: 60, sunrise: 45, phonefree: 120, streetfood: 60, boardgame: 45, market: 20, library: 30, photowalk: 30, swapcook: 60, plant: 30, stars: 30,
  kitchenduo: 20, laundryrace: 10, swapjobs: 45, cupboard: 40, homecafe: 60
};
export const questMinutes = (cardId) => MINUTES[cardId] || 20;

const shuffle = (list, rnd = Math.random) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const allowed = (couple, text) => ['partnerA', 'partnerB'].every((s) => !limitHit(limitsOf(couple, s), text));

// A clue for one phone and four options for the other; never the word that was just missed.
export function makeWord(couple, not = []) {
  const pool = shuffle(QUEST_WORDS.filter((w) => !not.includes(w) && allowed(couple, w)));
  const options = (pool.length >= 4 ? pool : shuffle(QUEST_WORDS.filter((w) => !not.includes(w)))).slice(0, 4);
  return { word: options[0], options: shuffle(options) };
}

export function makeSecrets(couple) {
  const ok = QUEST_SECRETS.filter((s) => allowed(couple, s.text));
  const pool = shuffle(ok.length >= 6 ? ok : QUEST_SECRETS).slice(0, 6);
  const side = (three) => ({ id: three[0].id, options: shuffle(three).map((x) => x.id) });
  return { partnerA: side(pool.slice(0, 3)), partnerB: side(pool.slice(3, 6)) };
}

const day = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
export const planTime = (plan) => {
  if (!day(plan?.day) || !/^\d{2}:\d{2}$/.test(plan?.time || '')) return null;
  const [y, m, d] = plan.day.split('-').map(Number);
  const [h, min] = plan.time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
};

// The open quest with its card, or null. A quest stays open past Sunday until it is finished or stopped.
export function openQuest(couple) {
  const q = couple?.quest;
  const card = q && cardById(q.cardId);
  return card ? { ...q, card } : null;
}
export const isReady = (q, slot, now = Date.now()) => Boolean(q?.ready?.[slot]) && now - q.ready[slot] < READY_MS;
export const isPhotoOff = (couple) => ['partnerA', 'partnerB'].some((s) => limitsOf(couple, s).topics.includes('photo'));

export function stampFrom(q, card, at, today) {
  return { id: q.id, cardId: card.id, title: card.title, emoji: card.emoji, day: today, at, place: q.place || '', end: q.end || {}, secrets: q.secrets || null, media: q.proof || {} };
}
export const addStamp = (passport, stamp) => ((passport || []).some((s) => s.id === stamp.id) ? passport : [stamp, ...(passport || [])].slice(0, MAX_STAMPS));
