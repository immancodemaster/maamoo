// "Today's card": one Tanglish prompt per day for both partners.
// Answers stay hidden until both of you have answered.
import { packInfo } from './questionPacks.js';

// Thanks days (Wednesday and Sunday): say thanks for one small thing instead of a question.
export const THANKS_PROMPTS = [
  'Indha vaaram unakkaga senja oru chinna vishayathukku thanks sollu 💛',
  'Unna sirikka vecha oru moment-ku thanks sollu.',
  'Nee sollama purinjikitta oru vishayathukku thanks sollu.',
  'Kashta naal-la support panna oru time-ku thanks sollu.',
  'Ennoda oru habit-a porutthukittadhukku thanks sollu 😄',
  'Recent-ah sonna oru nalla vaarthaikku thanks sollu.'
];

export const dayIndex = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};
const pick = (list, i) => list[((i % list.length) + list.length) % list.length];

// Question days are Mon, Tue, Thu, Fri, Sat: count only those, so every question gets its turn.
const QUESTION_SLOT = { 1: 0, 2: 1, 4: 2, 5: 3, 6: 4 };

// What today's card asks: { kind: 'question' | 'thanks', text }.
// day is a local date key like "2026-12-12" (same format as the streak).
export function promptFor(day, pack = 'close') {
  const i = dayIndex(day);
  const dow = new Date(i * 86400000).getUTCDay(); // 0 Sunday, 3 Wednesday
  if (dow === 0 || dow === 3) return { kind: 'thanks', text: pick(THANKS_PROMPTS, Math.floor(i / 7)) };
  const monday = i - (dow - 1);
  const week = Math.floor((monday + 3) / 7); // 1970-01-05 (index 4) was a Monday
  return { kind: 'question', text: pick(packInfo(pack).questions, week * 5 + QUESTION_SLOT[dow]) };
}
