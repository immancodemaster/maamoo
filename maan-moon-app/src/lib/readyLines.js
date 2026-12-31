// Ready-made lines for when AI is off, slow or offline, so an AI button never ends in an error.
// Works with any AI provider: the screens ask AI first and use these only when that fails.
import { limitHit } from './limits.js';

export const READY_PUNISHMENTS = {
  funny: ['Sing any song in a funny voice for 20 seconds and send it', 'Say sorry in a villain voice and send the voice note', 'End every message with "yes boss" for the whole day', 'Read out your mistake like a news reader for 30 seconds', 'Talk only in emojis for 5 minutes', 'Write a rhyme about your mistake and send it'],
  romantic: ['Write 3 things you like about me', 'Send a voice note about the first time we met', 'Type me a small love letter tonight', 'Dedicate a song to us and say why', 'I get your very first good morning tomorrow', 'Write our best memory in 5 lines'],
  savage: ['Type "I was wrong, you were right" 10 times', 'Be your own judge and give the verdict on your mistake', 'Accept that you lost today\'s argument', 'My choice is final for one whole day', 'No jokes for 1 hour, if you can', 'I pick your nickname today and you can\'t change it'],
  soft: ['Send a sweet good night voice note', 'Type 3 compliments', 'Send a virtual hug sticker', 'Call me for 5 minutes', 'Ask me first how my day was', 'Send a cute sorry message']
};

export const READY_PICKUPS = {
  filmy: ['A day without you is like a movie with no interval. It never ends.', 'You are not a guest role in my movie. You are the lead.', 'Say it once and I hear it a hundred times. Smile once and I see it a thousand times.', 'When you walk in, my heart plays background music.', 'Whatever the climax is, you are the lead in my movie.'],
  cute: ['When your message comes, even my phone smiles.', 'You are my favourite notification.', 'The weather is nice today, because you smiled.', 'Even my keyboard likes typing your name.', 'You are like sugar in coffee. A little is enough to make it sweet.'],
  flirty: ['One look at you and all my plans change.', 'My battery is full the moment you come online.', 'Stand a little far, I can\'t focus.', 'Time runs in fast-forward only when I talk to you.', 'Tell me, is there a shortcut to your heart?'],
  savage: ['I am busy, but you are the exception.', 'I type to everyone, but I think before I type to you.', 'You are lucky, because I picked you.', 'I say I will block you for late replies, but I never will.', 'I am not a fan of your attitude. I am the competition.'],
  tanglish: ['Nee en life-oda Wi-Fi, connection cut aana naan offline.', 'Un smile-ku oru subscribe button irundha naan first subscriber.', 'Google-la thedinaalum un maadhiri oruthar kedaikaadhu.', 'En playlist-la ellaa paatum un pathi dhaan pola.', 'Nee en alarm maadhiri, un ninaippu illaama naan ezhundhukka maaten.'],
  tamil: ['நிலா கூட உன்னைப் பார்த்து வெட்கப்படும்.', 'உன் சிரிப்பு என் நாளின் முதல் வெளிச்சம்.', 'என் மௌனத்துக்கும் உன் பெயர் தெரியும்.', 'நீ பேசும்போது நேரம் நின்றுவிடுகிறது.', 'உன்னோடு நடக்கும் பாதை எல்லாம் அழகு.']
};

// Never the one already showing, so every tap gives something new.
const pick = (list, now) => {
  const rest = list.filter((x) => x !== now);
  return (rest.length ? rest : list)[Math.floor(Math.random() * (rest.length || list.length))];
};

// Skips anything on the receiver's "Not for me" list. Null when nothing is left to suggest.
export function readyPunishment(mode, limits, now = '') {
  const all = [...(READY_PUNISHMENTS[mode] || READY_PUNISHMENTS.funny), ...(mode === 'soft' ? [] : READY_PUNISHMENTS.soft)];
  const own = READY_PUNISHMENTS[mode] || READY_PUNISHMENTS.funny;
  const ok = (x) => !limitHit(limits, x);
  const list = own.some((x) => ok(x) && x !== now) ? own.filter(ok) : all.filter(ok);
  return list.length ? pick(list, now) : null;
}

export const readyPickup = (mode, now = '') => pick(READY_PICKUPS[mode] || READY_PICKUPS.cute, now);

// Naatamai can't judge without AI, so this says so and gives steps instead of a made-up verdict.
export const NAATAMAI_AWAY = [
  '⚖️ Naatamai is on leave today. No verdict, but try this:',
  '1. One talks for 2 minutes, the other listens. Then swap.',
  '2. Do not say "You always…". Say "I felt…".',
  '3. Each of you agrees to change one small thing.'
].join('\n');
