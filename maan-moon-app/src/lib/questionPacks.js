// Question packs: the question of the day fits what the two are to each other.
// Each pack = its own questions mixed with SHARED ones that suit anyone, so a pack
// runs for about ten weeks or more before a question comes back.

const SHARED = [
  'Innaiku un mood-a oru weather-la sollu.',
  'Indha vaaram unna romba sirikka vecha vishayam enna?',
  'Ennoda edha copy panna unakku aasai?',
  'Naan unakku oru superpower kudutha, enna venum?',
  'Oru naal full-ah phone illama irundha, enna pannuva?',
  'Unakku kashtama irukkum podhu naan enna sonna nalla irukkum?',
  'Naan unna pathi innum therinjukkadha oru vishayam sollu.',
  'Chinna vayasula nee enna aaganum nu aasai patta?',
  'Un life-la best oru naal edhu?',
  'Ippo un mind-la romba oduradhu enna?',
  'Oru vishayam pudhusa kathukalam na, edhu?',
  'Unakku yaar sonna advice innum nyabagam irukku? Enna adhu?',
  'Nee romba peruma padura un oru gunam edhu?',
  'Next month-kulla mudikkanum nu nenaikura oru vishayam enna?',
  'Lottery-la 1 lakh vizhundha mudhalla enna pannuva?',
  'Un school days-la marakka mudiyadha oru comedy sollu.',
  'Indha varusham nee evlo maari irukka? Edhula?',
  'Unakku bayam tharra oru chinna vishayam edhu?',
  'Rendu perum serndhu oru shop thirandha, enna shop?',
  'Un life-ku oru padam title vecha, enna title?',
  'Naan epdi kovatha kaatina unakku easy-ah puriyum?',
  'Unakku thaniya irukka venum na, naan epdi purinjukkanum?',
  'Innaiku un naal-la oru nalla chinna moment sollu.',
  'Un comfort food, comfort paattu, rendum enna?',
  'Rendu perum oru naal job maathikitta, un velai-la naan enna sodhappuven?'
];

const LOVERS = [
  'Namma first conversation-la unakku enna nyabagam irukku?',
  'Ennoda edha pakkum podhu unakku sirippu varum?',
  'Namma rendu perum serndhu oru trip pona, enga poganum?',
  'Ennoda worst habit edhu nu nee nenaikura?',
  'Unakku pidicha naan sonna oru dialogue enna?',
  'Innaiku ennai ninaichu sirichiya? Edhukku?',
  'Namma love story-ku oru movie title vecha enna vekkalam?',
  'Ennoda cooking-ku 10-ku evlo mark podra?',
  'Nee ennai first time paathappo enna nenachae?',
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
  'Namma kitta oru pet irundha, adhukku enna peru?',
  'Nee sandhosama irukka naan enna pannanum?',
  'Ennoda edha nee innum purinjika try pannura?',
  'Namma first date-ku 10-ku evlo mark?',
  'Naan unakku oru gift vaanganum na, edhu venum?',
  'Namma rendu perum serndhu kathukanum nu nenaikura oru vishayam edhu?',
  'Naan unna love pandren nu unakku edhula adhigama theriyum?',
  'Namma sanda potta apram, first enna panna nalla irukkum?',
  'Namma aarambathula panna edha ippo thirumba pannanum?'
];

const FRIENDS = [
  'Namma friendship epdi start aachu? Un version sollu.',
  'Namma panna periya mokka plan edhu?',
  'Ennoda edha pakkum podhu "ivan / ival ipdi dhaan" nu thonum?',
  'Naan maatikitta, nee enna excuse solluva?',
  'Namma friendship-ku oru theme song enna?',
  'Namma rendu perum oru YouTube channel start panna, enna peru?',
  'Ennoda best dialogue edhu? Nee copy adikura madhiri.',
  'Oru zombie attack-la naan enna role edupen?',
  'Namma pona trip-la best comedy edhu?',
  'Naan edhula nejamave talent nu nee nenaikura?',
  'Namma poganum nu solli poga-dha oru trip edhu?',
  'Canteen-la enakku nee enna order pannuva?',
  'Naan famous aana, media-ku enna secret solluva?',
  'Un worst exam story sollu.',
  'Naan unakku help panna oru time, nyabagam irukka?',
  'Namma rendu perla yaaru late-ah varuvaanga? Record evlo?',
  'Pathu varusham kazhichu namma enga meet pannuvom?',
  'Ennoda contact name un phone-la enna? Edhukku?',
  'Namma friendship-la oru rule vecha, enna rule?',
  'Unakku kashtam vandha, enkitta solla edhu thadukkudhu?',
  'Naan unakku kudutha worst advice edhu?',
  'Namma oru padam-la nadicha, yaaru hero, yaaru comedian?',
  'Naan maathikkanum nu nenaikura oru habit, honest-ah sollu.',
  'Unakku pudhusa pidicha paattu onnu suggest pannu.',
  'Innaiku ennai pathi oru nalla vishayam sollu, kindal illama.'
];

const DISTANCE = [
  'Next time meet pannum podhu first enna pannalam?',
  'Ippo un room jannal-la enna theriyudhu?',
  'Innaiku naan pakkathula irundha, enna panni iruppom?',
  'Un naal-la enkitta pesa best time edhu?',
  'Call-la irukkum podhu unakku romba pidicha moment edhu?',
  'Ennoda edha nee neril romba miss pandra?',
  'Un oor-la enna mattum kooptu poganum nu nenaikura idam edhu?',
  'Namma last meet-la best moment edhu?',
  'Un hostel / veetu saapaadu innaiku 10-ku evlo?',
  'Naan oru parcel anuppina, ulla enna irukkanum?',
  'Reply late aana, unakku mind-la enna odum?',
  'Naan busy nu epdi sonna unakku kashtama irukkaadhu?',
  'Un pudhu friends-la yaara enakku introduce pannanum?',
  'Dooram irundhaalum namma daily panna oru chinna pazhakkam enna?',
  'Innaiku un road-la, bus-la paatha oru vishayam sollu.',
  'Train ticket ippove book aana, first enga povom?',
  'Un room-la enna nyabagam padutharadhu enna?',
  'Namma dooram-ku nandri solla oru kaaranam irukka?',
  'Video call-la namma serndhu enna panna fun-ah irukkum?',
  'Kashtamana naal-la, call venuma illa message podhuma?',
  'Ore oor-la irundha, namma normal Tuesday epdi irukkum?',
  'Naan un oor-ku surprise-ah vandha, enna pannuva?',
  'Innaiku un voice-la sonna nalla irukkum nu nenaikura line enna?',
  'Namma countdown-ku oru peru vecha, enna peru?',
  'Indha vaaram unakku romba thaniya irundha moment edhu?'
];

const MARRIED = [
  'Indha vaaram naan veetla panna edhu unakku help-ah irundhuchu?',
  'Veetu velai-la unakku pidikkave pidikkaadhadhu edhu?',
  'Kalyanathukku apram enna pathi therinja pudhu vishayam enna?',
  'Namma kalyana naal-la yaarum paakkaadha comedy edhu?',
  'Innaiku un stress 10-ku evlo? Naan enna pannalam?',
  'Namma veetla oru pudhu pazhakkam start pannalam na, enna?',
  'Sunday-ku yaaru samaikanum? Enna menu?',
  'Namma rendu perum mattum irukka, vaarathula endha neram nallaa irukkum?',
  'Indha maasam namma edhukku konjam save pannalam?',
  'Un amma veetu pazhakkam edha nee romba miss pandra?',
  'Naan romba tired-ah irukkum podhu enna panna nalla irukkum nu nenaikura?',
  'Namma veetla un favourite corner edhu?',
  'Kalyanathukku munnadi panna edha thirumba start pannalam?',
  'Periya mudivu edukkum podhu namma epdi pesuna nalla irukkum?',
  'Naan sollaama irundhaalum nee gavanicha vishayam enna?',
  'Velai mudinju veetukku vandha first 10 nimisham epdi irukkanum?',
  'Next anniversary-ku chinna-dha enna pannalam?',
  'Namma pudhusa try pannanum nu nenaikura dish edhu?',
  'Unakku konjam me-time venum na, epdi arrange pannalam?',
  'Namma sanda-la yaaru first pesuvaanga? Adhu fair-ah?',
  'Pathu varusham kazhichu namma veedu epdi irukkum?',
  'Indha vaaram unakku nandri solla marandhadhu edhukku?',
  'Namma relatives function-la best escape plan enna?',
  'Veetla namma TV / phone illaama enna pannalam?',
  'Ippo namma life-la unakku romba pidicha oru chinna vishayam enna?'
];

// One question from the pack's own list, then one shared, and so on; leftovers go at the end.
function mix(own) {
  const out = [];
  for (let i = 0; i < Math.max(own.length, SHARED.length); i += 1) {
    if (own[i]) out.push(own[i]);
    if (SHARED[i]) out.push(SHARED[i]);
  }
  return out;
}

export const QUESTION_PACKS = [
  { id: 'close', label: 'Yaarukum', emoji: '✨', hint: 'Suits any two people', questions: SHARED },
  { id: 'friends', label: 'Friends', emoji: '🤝', hint: 'Gang comedy and honest talk', questions: mix(FRIENDS) },
  { id: 'lovers', label: 'Lovers', emoji: '💘', hint: 'Namma story, namma song', questions: mix(LOVERS) },
  { id: 'distance', label: 'Long distance', emoji: '🚆', hint: 'Vera vera oor-la irukkeenga', questions: mix(DISTANCE) },
  { id: 'married', label: 'Newly married', emoji: '🏡', hint: 'Veedu, velai, rendu perum', questions: mix(MARRIED) }
];

export const isPack = (id) => QUESTION_PACKS.some((p) => p.id === id);
export const packInfo = (id) => QUESTION_PACKS.find((p) => p.id === id) || QUESTION_PACKS[0];

// The pack the two picked, or a guess from what they are to each other.
// Lovers and friends only when both sides said so; anything mixed gets the neutral pack.
export function packFor(couple) {
  if (isPack(couple?.qPack)) return couple.qPack;
  const a = couple?.profiles?.partnerA?.relation?.type;
  const b = couple?.profiles?.partnerB?.relation?.type;
  if (a === 'lover' && b === 'lover') return 'lovers';
  if (a === 'bestie' && b === 'bestie') return 'friends';
  return 'close';
}
