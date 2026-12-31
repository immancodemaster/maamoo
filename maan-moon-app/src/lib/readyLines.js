// Ready-made lines for when AI is off, slow or offline, so an AI button never ends in an error.
// Works with any AI provider: the screens ask AI first and use these only when that fails.
import { limitHit } from './limits.js';

export const READY_PUNISHMENTS = {
  funny: ['Oru paatu 20 second-ku comedy voice-la paadi voice note anuppu', 'Villain voice-la "sorry" solli voice note anuppu', 'Innaiku fulla ella message-kum "yes boss" nu mudi', 'News reader maadhiri un thappa 30 second-la vaasi', '5 nimisham emoji mattum vechu pesu', 'Un thappuku oru rhyme ezhudhi anuppu'],
  romantic: ['Enakku pidicha 3 vishayam ezhudhi anuppu', 'Namma first meet pathi oru voice note anuppu', 'Innaiku night oru chinna love letter type pannu', 'Namakku oru song dedicate panni yen nu sollu', 'Naalaiku kaalaila mudhal good morning nee dhaan', 'Namma best memory onnu 5 line-la ezhudhu'],
  savage: ['"Naan dhaan thappu, nee dhaan correct" nu 10 thadava type pannu', 'Un thappuku nee-ye judge-ah irundhu theerpu sollu', 'Innaiku argument-la nee dhaan thothutta nu oththuko', 'Oru naal fulla ennoda choice dhaan final', '1 mani neram joke sollaama iru, mudinja', 'En nickname-ah innaiku nee maatha koodaadhu, naan vekkura per dhaan unakku'],
  soft: ['Oru sweet good night voice note anuppu', '3 compliments type pannu', 'Oru virtual hug sticker anuppu', '5 nimisham phone call pannu', 'Innaiku naal epdi pochu nu mudhalla nee kelu', 'Oru cute sorry message anuppu']
};

export const READY_PICKUPS = {
  filmy: ['Nee illaadha naal, interval illaadha padam maadhiri. Mudiyave maatengudhu.', 'En life padathula nee guest role illa, main lead.', 'Naan oru thadava sonna nooru thadava, nee oru thadava sirichaa aayiram thadava.', 'Un entry-ku mattum en heart-la BGM thaana varudhu.', 'Climax edhuva irundhaalum, en padathula lead nee dhaan.'],
  cute: ['Un message vandha en phone kooda sirikkudhu.', 'Nee en favourite notification.', 'Innaiku weather nalla irukku. Yenna nee sirichitta.', 'Un per type panna en keyboard-ke pidikkudhu.', 'Nee coffee-la sugar maadhiri, konjam irundhaale podhum.'],
  flirty: ['Unna paatha udane en plan ellaam maaridudhu.', 'Nee online vandhaale en battery full aagudhu.', 'Konjam thalli nillu, en concentration poidudhu.', 'Un kitta pesuna time mattum fast-forward-la odudhu.', 'Enakku oru vazhi sollu, un manasukku shortcut iruka?'],
  savage: ['Naan busy dhaan, aana unakku mattum exception.', 'Ellarukum type pannuven, unakku mattum dhaan yosichu type pannuven.', 'Nee lucky. Yenna naan unna choose panniten.', 'Late reply panna block pannuven nu solven, aana panna maaten.', 'Un attitude-ku naan fan illa, naan dhaan competition.'],
  tanglish: ['Nee en life-oda Wi-Fi, connection cut aana naan offline.', 'Un smile-ku oru subscribe button irundha naan first subscriber.', 'Google-la thedinaalum un maadhiri oruthar kedaikaadhu.', 'En playlist-la ellaa paatum un pathi dhaan pola.', 'Nee en alarm maadhiri, un ninaippu illaama naan ezhundhukka maaten.'],
  tamil: ['நிலா கூட உன்னைப் பார்த்து வெட்கப்படும்.', 'உன் சிரிப்பு என் நாளின் முதல் வெளிச்சம்.', 'என் மௌனத்துக்கும் உன் பெயர் தெரியும்.', 'நீ பேசும்போது நேரம் நின்றுவிடுகிறது.', 'உன்னோடு நடக்கும் பாதை எல்லாம் அழகு.']
};

// Never the one already showing, so every tap gives something new.
const pick = (list, now) => {
  const rest = list.filter((x) => x !== now);
  return (rest.length ? rest : list)[Math.floor(Math.random() * (rest.length || list.length))];
};

// Skips anything on the receiver's "Idhu venaam" list. Null when nothing is left to suggest.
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
  '⚖️ Naatamai innaiku leave. Theerpu illa, aana idha try pannunga:',
  '1. Oruthar 2 nimisham pesunga, innoruthar kelunga. Apram maathunga.',
  '2. "Nee eppovum…" vendaam. "Enakku ipdi feel aachu…" nu sollunga.',
  '3. Rendu perum oru chinna vishayam maathikka oththukonga.'
].join('\n');
