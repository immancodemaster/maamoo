// Pudhu Date deck: three new things to do together each week. Both pick one, do it, mark it done.
// where: 'far' works on a call, 'near' needs you in the same place, 'any' works both ways.
// cost: rough rupees for the two of you, 0 or 200.
import { dayIndex } from './dailyQuestions.js';
import { limitHit, limitsOf } from './limits.js';

const c = (id, emoji, title, text, where, cost) => ({ id, emoji, title, text, where, cost });

export const DATE_CARDS = [
  // on a call or in the same place
  c('newdish', '🍳', 'Ore dish challenge', 'Rendu perum ore pudhu dish samainga. Yaarudhu nalla irukku nu mark podunga.', 'any', 200),
  c('laugh', '😂', 'Sirikka koodaadhu', '1 nimisham oruthar comedy pannanum, innoruthar sirikka koodaadhu. Apram maathunga.', 'any', 0),
  c('songswap', '🎶', '3 paattu swap', 'Aalukku 3 paattu kudunga. Onnaa kettu, ovvonnukkum kaaranam sollunga.', 'any', 0),
  c('newwords', '🗣️', 'Pudhu language', 'Theriyaadha oru language-la 5 vaarthai kathukitu, adhula oru dialogue pesunga.', 'any', 0),
  c('blinddraw', '✏️', 'Kanna moodi drawing', 'Kanna moodikittu oruthar moonjiya innoruthar varainga. Apram kaattunga.', 'any', 0),
  c('timecapsule', '💌', 'Future letter', '1 varusham kazhichu padikka oru letter ezhudhunga. Date potu bathirama vechukonga.', 'any', 0),
  c('teach', '🧠', '10 nimisham teacher', 'Unakku therinja oru vishayatha avangalukku 10 nimishathula sollikudu. Apram maathunga.', 'any', 0),
  c('oldphotos', '📷', 'Pazhaya photo story', 'Aalukku 3 pazhaya photo edunga. Adhu pinnaadi irukkura story sollunga.', 'any', 0),
  c('budgettrip', '🗺️', '₹2000 trip plan', '₹2000-ku oru naal trip plan pannunga. Rendu plan-la best edhu nu mudivu pannunga.', 'any', 0),
  c('quizme', '❓', 'Enna pathi quiz', 'Unna pathi 7 question ready pannu. Avanga evlo correct-ah solraanga nu paaru.', 'any', 0),
  c('dance', '💃', '30 second dance', 'Oru reel dance-a rendu perum kathukitu onnaa pannunga. Post panna vendaam.', 'any', 0),
  c('dubbing', '🎬', 'Dubbing time', 'Oru padam scene-a mute pannitu neenga dialogue pesunga. Comedy-ah irukkanum.', 'any', 0),
  c('switchplaylist', '🎧', 'Avanga playlist naal', 'Oru naal full-ah avanga playlist mattum kelu. Night-la best 3 sollu.', 'any', 0),
  c('snacktaste', '🍿', 'Snack taste test', 'Rendu perum pudhu snack onnu vaangi, onnaa saaptu 10-ku mark podunga.', 'any', 200),

  // only on a call
  c('hometour', '🏠', 'Un ulagam tour', 'Video call-la un room, street, tea kadai ellam suthi kaattu.', 'far', 0),
  c('samesky', '🌙', 'Ore nila', 'Ore neram maadi-la irundhu nila paathukitte 15 nimisham pesunga.', 'far', 0),
  c('dinnercall', '🍛', 'Call-la dinner', 'Ore neram saapadunga, phone-a edhir-la vechu. Vera app edhuvum open panna koodaadhu.', 'far', 0),
  c('surpriseorder', '🛵', 'Surprise order', 'Oruthar innorutharukku ₹100-kulla edhaavadhu order pannunga. Vandha apram dhaan sollanum.', 'far', 200),
  c('walktalk', '🚶', 'Walk and talk', 'Rendu perum avanga oor-la nadandhukitte 20 nimisham call pesunga.', 'far', 0),
  c('studycall', '📚', 'Amaidhi call', 'Call-a on-la vechu rendu perum avanga velai paarunga. 45 nimisham, pesaama kooda irukkalam.', 'far', 0),
  c('voicestory', '🎙️', 'Voice story', 'Oruthar oru line sollanum, innoruthar thodaranum. Voice note-la 10 line story.', 'far', 0),
  c('postcard', '✉️', 'Nejamaana letter', 'Kaila ezhudhi oru letter post pannunga. Vara varaikkum solla koodaadhu.', 'far', 200),

  // only in the same place
  c('newplace', '📍', 'Pudhu idam', 'Rendu perum pogaadha oru idathukku ponga. Park, kovil, beach, edhuvaanaalum.', 'near', 0),
  c('buslast', '🚌', 'Last stop', 'Oru town bus-la last stop varaikkum ponga. Anga oru tea kudichutu thirumba vaanga.', 'near', 200),
  c('sunrise', '🌅', 'Sunrise date', 'Oru naal seekiram ezhundhu onnaa sunrise paarunga. Tea kandippa.', 'near', 0),
  c('phonefree', '📵', '2 mani neram phone illa', 'Rendu phone-um bag-kulla. 2 mani neram pesunga, nadanga, vilayadunga.', 'near', 0),
  c('streetfood', '🌮', 'Street food hunt', '3 kadai, ovvonnulayum pudhusa oru item. Winner edhu nu mudivu pannunga.', 'near', 200),
  c('boardgame', '🎲', 'Pazhaya game', 'Carrom, pallanguzhi, UNO. Thothavanga adutha treat.', 'near', 0),
  c('market', '🛍️', '₹100 gift', 'Aalukku ₹100. 20 nimishathula innorutharukku best gift vaanganum.', 'near', 200),
  c('library', '📖', 'Book pick', 'Book kadai illa library-la avangalukku oru book select pannunga. Yen nu sollunga.', 'near', 0),
  c('photowalk', '📸', 'Photo walk', '30 nimisham nadanga. Ovvoru colour-la oru photo, mothama 5 colour.', 'near', 0),
  c('swapcook', '👩‍🍳', 'Kitchen maathu', 'Eppovum samaikkaadhavanga samaikkanum. Innoruthar vaaya mattum use pannalam.', 'near', 200),
  c('plant', '🪴', 'Namma chedi', 'Onnaa oru chedi vechu peru vainga. Yaaru thanni oothanum nu turn podunga.', 'near', 200),
  c('stars', '✨', 'Maadi night', 'Maadi-la paai pottu 30 nimisham vaanam paarunga. Childhood story mattum.', 'near', 0),

  // "Kalyanam aanavanga" pack only: housework that turns into a date
  { ...c('kitchenduo', '🧽', 'Paathiram duet', 'Oruthar kazhuvanum, oruthar thudaikkanum. Mudiyara varaikkum rendu perum paattu paadanum.', 'near', 0), pack: 'married' },
  { ...c('laundryrace', '🧺', 'Thuni race', '10 nimishathula yaaru adhigama thuni madikaraanga? Thothavanga tea podanum.', 'near', 0), pack: 'married' },
  { ...c('swapjobs', '🔄', 'Velai maathu', 'Innaiku oruthar velaiya innoruthar pannunga. Kadaisila yaaru velai kashtam nu pesunga.', 'near', 0), pack: 'married' },
  { ...c('cupboard', '🗄️', 'Pazhaya almirah', 'Oru almirah-va onnaa clean pannunga. Kedaikara pazhaya porul ovvonnukkum oru kadhai.', 'near', 0), pack: 'married' },
  { ...c('homecafe', '🕯️', 'Veetla cafe', 'Hall-a cafe maadhiri maathunga. Oruthar menu, oruthar samayal. Phone venaam.', 'near', 200), pack: 'married' }
];

export const DECK_PLACES = [{ value: 'far', label: 'Dooram 📞' }, { value: 'near', label: 'Pakkathula 📍' }];
export const DECK_BUDGETS = [{ value: 0, label: '₹0' }, { value: 200, label: '₹200 varai' }];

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
// Cards that touch either person's "Idhu venaam" list are left out while at least three others remain.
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
