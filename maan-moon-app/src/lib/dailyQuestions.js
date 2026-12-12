// "Question of the day": one Tanglish question per day for both partners.
// Answers stay hidden until both of you have answered.
export const DAILY_QUESTIONS = [
  'Namma first conversation-la unakku enna nyabagam irukku?',
  'Ennoda edha pakkum podhu unakku sirippu varum?',
  'Namma rendu perum serndhu oru trip pona, enga poganum?',
  'Ennoda worst habit edhu nu nee nenaikura?',
  'Unakku pidicha naan sonna oru dialogue enna?',
  'Innaiku ennai ninaichu sirichiya? Edhukku?',
  'Naan unakku oru superpower kudutha, enna venum?',
  'Namma love story-ku oru movie title vecha enna vekkalam?',
  'Ennoda cooking-ku 10-ku evlo mark podra?',
  'Nee ennai first time paathappo enna nenachae?',
  'Oru naal full-ah phone illama irundha, ennoda enna pannalam?',
  'Ennoda edha copy panna unakku aasai?',
  "Unakku pidicha 'namma' song edhu?",
  'Naan cute-ah sanda podra moment edhu?',
  '5 varushathula namma Sunday eppadi irukkanum?',
  'Ennai oru emoji-la sollu, edhu?',
  'Neeyum naanum swap aana, first enna pannuva?',
  'Ennoda message-la unakku pidicha type edhu?',
  'Namma rendu perla yaaru adhigam sorry solluvaanga?',
  'Unakku romba pidicha namma photo edhu, edhukku?',
  'Naan illama bore adikkum podhu enna pannuva?',
  'Ennoda edha pathi friends-kitta peruma pesuva?',
  'Oru naal en job-a nee panna enna pannuva?',
  'Namma kitta oru pet irundha, adhukku enna peru?',
  'Nee sandhosama irukka naan enna pannanum?',
  'Ennoda edha nee innum purinjika try pannura?',
  'Namma first date-ku 10-ku evlo mark?',
  'Naan unakku oru gift vaanganum na, edhu venum?',
  'Innaiku un mood-a oru weather-la sollu.',
  'Namma rendu perum serndhu kathukanum nu nenaikura oru vishayam edhu?'
];

// day is a local date key like "2026-12-12" (same format as the streak).
export function questionFor(day) {
  const [y, m, d] = day.split('-').map(Number);
  const index = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return DAILY_QUESTIONS[((index % DAILY_QUESTIONS.length) + DAILY_QUESTIONS.length) % DAILY_QUESTIONS.length];
}

// Thanks days (Wednesday and Sunday): say thanks for one small thing instead of a question.
export const THANKS_PROMPTS = [
  'Indha vaaram unakkaga senja oru chinna vishayathukku thanks sollu 💛',
  'Unna sirikka vecha oru moment-ku thanks sollu.',
  'Nee sollama purinjikitta oru vishayathukku thanks sollu.',
  'Kashta naal-la support panna oru time-ku thanks sollu.',
  'Ennoda oru habit-a porutthukittadhukku thanks sollu 😄',
  'Recent-ah sonna oru nalla vaarthaikku thanks sollu.'
];

const dayIndex = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};
const pick = (list, i) => list[((i % list.length) + list.length) % list.length];

// What today's card asks: { kind: 'question' | 'thanks', text }.
export function promptFor(day) {
  const i = dayIndex(day);
  const dow = new Date(i * 86400000).getUTCDay(); // 0 Sunday, 3 Wednesday
  if (dow === 0 || dow === 3) return { kind: 'thanks', text: pick(THANKS_PROMPTS, Math.floor(i / 7)) };
  return { kind: 'question', text: questionFor(day) };
}

// One thing to do together each week: something new, or a dare to make the other laugh.
export const WEEKLY_CHALLENGES = [
  'Video call-la rendu perum ore pudhu dish samaichu kaattunga 🍳',
  'Partner-a 1 nimisham-la sirikka vai, mudiyala na un punishment 😂',
  'Rendu perum paakadha oru padam ore time-la paarunga 🎬',
  'Oru song-ku un partner-ku dedicate pannu, kaaranam sollu 🎶',
  'Partner-oda best photo-ku oru funny caption podu 📸',
  'Rendu perum pudhusa 5 vaarthai vera language-la kathukonga 🗣️',
  'Un partner-a imitate panni oru voice note anuppu 🎙️',
  'Next meet-ku oru pudhu idam plan pannunga 🗺️'
];

export function challengeFor(week) {
  return pick(WEEKLY_CHALLENGES, Math.floor(dayIndex(week) / 7));
}
