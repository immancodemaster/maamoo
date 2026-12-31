// How the app's AI should talk to each person: the everyday mixed language young
// people actually text in, picked per person in Settings.
const mix = (lang, place) =>
  `Write the way young people in ${place} casually text: ${lang} words written in English letters, mixed naturally with English, short and warm. Use common everyday slang only, nothing crude or offensive, no forced or outdated phrases.`;
const script = (lang) => `Write in ${lang} script, casual and warm, the way young people text each other. Keep it short.`;

export const CHAT_STYLES = [
  { id: 'auto', label: '✨ Auto (English)', prompt: null },
  { id: 'english', label: 'English', prompt: 'Write in simple, casual English: short, warm, a little playful, easy words only, never cringe or outdated.' },
  { id: 'tanglish', label: 'Tanglish (Tamil + English)', prompt: mix('Tamil', 'Tamil Nadu') },
  { id: 'hinglish', label: 'Hinglish (Hindi + English)', prompt: mix('Hindi', 'North India') },
  { id: 'manglish', label: 'Manglish (Malayalam + English)', prompt: mix('Malayalam', 'Kerala') },
  { id: 'tenglish', label: 'Tenglish (Telugu + English)', prompt: mix('Telugu', 'Andhra Pradesh and Telangana') },
  { id: 'kanglish', label: 'Kanglish (Kannada + English)', prompt: mix('Kannada', 'Karnataka') },
  { id: 'banglish', label: 'Banglish (Bengali + English)', prompt: mix('Bengali', 'West Bengal and Bangladesh') },
  { id: 'minglish', label: 'Minglish (Marathi + English)', prompt: mix('Marathi', 'Maharashtra') },
  { id: 'roman-urdu', label: 'Roman Urdu (Urdu + English)', prompt: mix('Urdu', 'Pakistan') },
  { id: 'taglish', label: 'Taglish (Filipino + English)', prompt: mix('Tagalog', 'the Philippines') },
  { id: 'singlish', label: 'Singlish (Singapore)', prompt: 'Write in Singlish, the casual English young Singaporeans text in, with natural particles like lah, leh, lor. Short and warm, nothing crude.' },
  { id: 'spanglish', label: 'Spanglish (Spanish + English)', prompt: mix('Spanish', 'the US and Latin America') },
  { id: 'arabizi', label: 'Arabizi (Arabic in English letters)', prompt: 'Write in Arabizi: Arabic written in English letters and numbers (like 3, 7, 2) mixed with English, the way young Arabs text. Short and warm, nothing crude.' },
  { id: 'tamil', label: 'தமிழ் (Tamil script)', prompt: script('Tamil') },
  { id: 'hindi', label: 'हिन्दी (Hindi script)', prompt: script('Hindi (Devanagari)') },
  { id: 'malayalam', label: 'മലയാളം (Malayalam script)', prompt: script('Malayalam') },
  { id: 'telugu', label: 'తెలుగు (Telugu script)', prompt: script('Telugu') },
  { id: 'kannada', label: 'ಕನ್ನಡ (Kannada script)', prompt: script('Kannada') }
];

export function chatStylePrompt(id) {
  return CHAT_STYLES.find((s) => s.id === id)?.prompt || null;
}

// Best guess from the phone's own language and time zone, with no location permission.
// Many Indian phones are set to plain English (en-IN), which can't tell Tamil Nadu from
// Delhi, so those fall back to Auto (follow how the person types).
const BY_LANGUAGE = { ta: 'tanglish', hi: 'hinglish', ml: 'manglish', te: 'tenglish', kn: 'kanglish', bn: 'banglish', mr: 'minglish', ur: 'roman-urdu', tl: 'taglish', fil: 'taglish', es: 'spanglish', ar: 'arabizi' };
const BY_ZONE = { 'Asia/Manila': 'taglish', 'Asia/Singapore': 'singlish', 'Asia/Karachi': 'roman-urdu', 'Asia/Dhaka': 'banglish', 'Asia/Dubai': 'arabizi', 'Asia/Riyadh': 'arabizi', 'Asia/Qatar': 'arabizi', 'Asia/Kuwait': 'arabizi', 'Asia/Bahrain': 'arabizi', 'Asia/Muscat': 'arabizi', 'Africa/Cairo': 'arabizi' };
const ENGLISH_REGIONS = ['US', 'GB', 'AU', 'CA', 'NZ', 'IE'];

export function guessChatStyle() {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const tag of langs) {
      const [lang, region] = String(tag || '').split('-');
      if (BY_LANGUAGE[lang?.toLowerCase()]) return BY_LANGUAGE[lang.toLowerCase()];
      if (lang?.toLowerCase() === 'en' && region?.toUpperCase() === 'SG') return 'singlish';
    }
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (BY_ZONE[zone]) return BY_ZONE[zone];
    const [lang, region] = String(langs[0] || '').split('-');
    if (lang?.toLowerCase() === 'en' && ENGLISH_REGIONS.includes(region?.toUpperCase())) return 'english';
  } catch { /* no browser info */ }
  return 'auto';
}

// What the app uses for this person: their own pick, else the guess.
export function effectiveChatStyle(profile) {
  const picked = profile?.chatStyle;
  return picked && picked !== 'auto' ? picked : guessChatStyle();
}

// Fixed cards (daily question, date deck) stay in simple English unless the person picked a language.
export const cardStyle = (profile) => (profile?.chatStyle && profile.chatStyle !== 'auto' ? profile.chatStyle : 'english');

export const labelOf = (id) => CHAT_STYLES.find((s) => s.id === id)?.label || CHAT_STYLES[0].label;
