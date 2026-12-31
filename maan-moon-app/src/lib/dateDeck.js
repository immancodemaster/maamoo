// New date deck: three new things to do together each week. Both pick one, do it, mark it done.
// where: 'far' works on a call, 'near' needs you in the same place, 'any' works both ways.
// cost: rough rupees for the two of you, 0 or 200.
import { dayIndex } from './dailyQuestions.js';
import { limitHit, limitsOf } from './limits.js';

const c = (id, emoji, title, text, where, cost) => ({ id, emoji, title, text, where, cost });

export const DATE_CARDS = [
  // on a call or in the same place
  c('newdish', '🍳', 'Same dish challenge', 'You both cook the same new dish. Give marks and see whose is better.', 'any', 200),
  c('laugh', '😂', 'Don\'t laugh', 'One of you is funny for 1 minute. The other must not laugh. Then swap.', 'any', 0),
  c('songswap', '🎶', '3 song swap', 'Give each other 3 songs. Listen together and say why you picked each one.', 'any', 0),
  c('newwords', '🗣️', 'New language', 'Learn 5 words in a language you don\'t know, then say one movie line with them.', 'any', 0),
  c('blinddraw', '✏️', 'Eyes closed drawing', 'Close your eyes and draw each other\'s face. Then show it.', 'any', 0),
  c('timecapsule', '💌', 'Future letter', 'Write a letter to read one year from now. Put the date on it and keep it safe.', 'any', 0),
  c('teach', '🧠', '10 minute teacher', 'Teach them something you know in 10 minutes. Then swap.', 'any', 0),
  c('oldphotos', '📷', 'Old photo stories', 'Pick 3 old photos each. Tell the story behind each one.', 'any', 0),
  c('budgettrip', '🗺️', '₹2000 trip plan', 'Each of you plans a one-day trip for ₹2000. Then pick the best one.', 'any', 0),
  c('quizme', '❓', 'Quiz about me', 'Write 7 questions about yourself. See how many they get right.', 'any', 0),
  c('dance', '💃', '30 second dance', 'Learn a short dance and do it together. You don\'t have to share it.', 'any', 0),
  c('dubbing', '🎬', 'Dubbing time', 'Mute a movie scene and speak the lines yourselves. Make it funny.', 'any', 0),
  c('switchplaylist', '🎧', 'Their playlist day', 'Listen only to their playlist for a day. Tell them your top 3 at night.', 'any', 0),
  c('snacktaste', '🍿', 'Snack taste test', 'Each of you gets one new snack. Taste both together and give marks out of 10.', 'any', 200),

  // only on a call
  c('hometour', '🏠', 'Tour of my world', 'Show your room, street and tea shop on a video call.', 'far', 0),
  c('samesky', '🌙', 'Same moon', 'Go to the terrace at the same time. Look at the moon and talk for 15 minutes.', 'far', 0),
  c('dinnercall', '🍛', 'Dinner on call', 'Have dinner at the same time with the call on. No other apps.', 'far', 0),
  c('surpriseorder', '🛵', 'Surprise order', 'Order something under ₹100 for each other. Don\'t tell until it arrives.', 'far', 200),
  c('walktalk', '🚶', 'Walk and talk', 'Both of you walk in your own town and talk on a call for 20 minutes.', 'far', 0),
  c('studycall', '📚', 'Quiet call', 'Keep the call on while you both do your own work for 45 minutes. Silence is fine.', 'far', 0),
  c('voicestory', '🎙️', 'Voice story', 'One says a line, the other adds the next. Make a 10 line story in voice notes.', 'far', 0),
  c('postcard', '✉️', 'A real letter', 'Write a letter by hand and send it by mail. Don\'t tell them until it arrives.', 'far', 200),

  // only in the same place
  c('newplace', '📍', 'New place', 'Go somewhere neither of you has been. A park, a temple, a beach, anything.', 'near', 0),
  c('buslast', '🚌', 'Last stop', 'Take a town bus to the last stop. Have a tea there and come back.', 'near', 200),
  c('sunrise', '🌅', 'Sunrise date', 'Wake up early one day and watch the sunrise together. Tea is a must.', 'near', 0),
  c('phonefree', '📵', '2 hours, no phone', 'Both phones go in the bag. Talk, walk and play for 2 hours.', 'near', 0),
  c('streetfood', '🌮', 'Street food hunt', '3 shops, one new item at each. Pick the winner.', 'near', 200),
  c('boardgame', '🎲', 'Old school game', 'Carrom, pallanguzhi or UNO. The loser gives the next treat.', 'near', 0),
  c('market', '🛍️', '₹100 gift', '₹100 each and 20 minutes. Find the best gift for the other.', 'near', 200),
  c('library', '📖', 'Book pick', 'Pick a book for them at a book shop or library. Say why you chose it.', 'near', 0),
  c('photowalk', '📸', 'Photo walk', 'Walk for 30 minutes. Take one photo for each colour, 5 colours in all.', 'near', 0),
  c('swapcook', '👩‍🍳', 'Kitchen swap', 'The one who never cooks must cook. The other can only give directions.', 'near', 200),
  c('plant', '🪴', 'Our plant', 'Plant something together and give it a name. Take turns to water it.', 'near', 200),
  c('stars', '✨', 'Terrace night', 'Lie on a mat on the terrace and watch the sky for 30 minutes. Only childhood stories.', 'near', 0),

  // "Newly married" pack only: housework that turns into a date
  { ...c('kitchenduo', '🧽', 'Dishes duet', 'One washes, one dries. Both must sing until it is done.', 'near', 0), pack: 'married' },
  { ...c('laundryrace', '🧺', 'Laundry race', 'Who folds more clothes in 10 minutes? The loser makes tea.', 'near', 0), pack: 'married' },
  { ...c('swapjobs', '🔄', 'Job swap', 'Do each other\'s housework today. At the end, say whose job is harder.', 'near', 0), pack: 'married' },
  { ...c('cupboard', '🗄️', 'Old cupboard', 'Clean one cupboard together. Tell a story for every old thing you find.', 'near', 0), pack: 'married' },
  { ...c('homecafe', '🕯️', 'Home cafe', 'Turn the hall into a cafe. One makes the menu, one cooks. No phones.', 'near', 200), pack: 'married' }
];

export const DECK_PLACES = [{ value: 'far', label: 'Far 📞' }, { value: 'near', label: 'Near 📍' }];
export const DECK_BUDGETS = [{ value: 0, label: '₹0' }, { value: 200, label: 'Up to ₹200' }];

export const cardById = (id) => DATE_CARDS.find((x) => x.id === id) || null;

// The room's deck settings. Long-distance pack starts on "far", everyone else on "near".
export function deckSettings(couple, pack) {
  const place = ['far', 'near'].includes(couple?.deck?.place) ? couple.deck.place : pack === 'distance' ? 'far' : 'near';
  const budget = couple?.deck?.budget === 0 ? 0 : 200;
  return { place, budget, pack };
}

export const deckPool = ({ place, budget, pack }) => DATE_CARDS.filter((x) => (!x.pack || x.pack === pack) && (x.where === 'any' || x.where === place) && x.cost <= budget);

// A fixed shuffle, so "any" and place-only cards are mixed and both phones get the same order.
const rank = (id) => { let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; };

// Three cards for the week (Monday date key). The pool is walked in order: no repeat until it runs out.
// Cards that touch either person's "Not for me" list are left out while at least three others remain.
export function weekCards(week, settings, couple = null) {
  const all = deckPool(settings);
  const fits = couple ? all.filter((x) => ['partnerA', 'partnerB'].every((s) => !limitHit(limitsOf(couple, s), x.title, x.text))) : all;
  const pool = [...(fits.length >= 3 ? fits : all)].sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
  const start = Math.floor((dayIndex(week) + 3) / 7) * 3;
  return [0, 1, 2].map((k) => pool[(start + k) % pool.length]);
}

// This week's deck as the room sees it. Once someone picks, the three cards stay fixed for the week.
export function deckState(couple, week, pack) {
  const w = couple?.weekly?.[week] || {};
  const settings = deckSettings(couple, pack);
  const saved = (w.cards || []).map(cardById).filter(Boolean);
  const cards = saved.length === 3 ? saved : weekCards(week, settings, couple);
  const picks = w.picks || {};
  const chosen = picks.partnerA && picks.partnerA === picks.partnerB ? cardById(picks.partnerA) : null;
  // Marks without picks are from the old weekly challenge, not from a date.
  const marked = (slot) => Boolean(w.picks && w[slot]);
  return { cards, picks, chosen, settings, done: { partnerA: marked('partnerA'), partnerB: marked('partnerB') } };
}
