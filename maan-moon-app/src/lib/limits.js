// "Not for me" list: topics each person doesn't want in cases or thandanai.
// Both can see both lists. A case that mentions one is stopped before it is sent.
// It is a word match, so it catches the obvious ones; "Not for me" on a case covers the rest.
export const LIMIT_TOPICS = [
  { id: 'body', emoji: '🪞', label: 'Body, looks', words: ['fat', 'weight', 'gundu', 'karuppu', 'colour', 'color', 'height', 'kullam', 'body', 'ugly', 'pimple', 'mudi', 'hair'] },
  { id: 'family', emoji: '👨‍👩‍👧', label: 'Family', words: ['amma', 'appa', 'mom', 'dad', 'mother', 'father', 'parents', 'family', 'akka', 'anna', 'thambi', 'thangachi', 'kudumbam'] },
  { id: 'money', emoji: '💸', label: 'Money', words: ['money', 'kaasu', 'panam', 'pay', 'buy', 'vaangi', 'salary', 'rs', 'rupees', 'gpay', 'treat'] },
  { id: 'faith', emoji: '🙏', label: 'Caste, religion', words: ['caste', 'jaathi', 'jathi', 'religion', 'madham', 'saami'] },
  { id: 'ex', emoji: '🕰️', label: 'Old relationships', words: ['ex', 'crush', 'breakup', 'pazhaya lover', 'pazhaya love', 'old love', 'old lover'] },
  { id: 'public', emoji: '📢', label: 'In front of others', words: ['public', 'status', 'story', 'post', 'instagram', 'insta', 'reel', 'ellar munnadi', 'in front of everyone', 'strangers', 'class-la', 'stage'] },
  { id: 'photo', emoji: '📷', label: 'Photo, video', words: ['photo', 'selfie', 'video', 'pic', 'picture'] },
  { id: 'food', emoji: '🍽️', label: 'Food, fasting', words: ['pattini', 'fasting', 'skip lunch', 'skip dinner', 'saapida koodaadhu', 'eat', 'spicy', 'milagai', 'starve', 'skip food', 'chilli'] },
  { id: 'marks', emoji: '📝', label: 'Marks, job', words: ['marks', 'arrear', 'exam', 'cgpa', 'job', 'fail', 'velai illa'] }
];

export const MAX_CUSTOM_LIMITS = 5;
export const MAX_CUSTOM_LIMIT = 30;

const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, MAX_CUSTOM_LIMIT);

export function cleanLimits(input) {
  const topics = LIMIT_TOPICS.map((t) => t.id).filter((id) => input?.topics?.includes(id));
  const custom = [...new Set((input?.custom || []).map(clean).filter((s) => s.length >= 2))].slice(0, MAX_CUSTOM_LIMITS);
  return { topics, custom };
}

export const limitsOf = (couple, slot) => cleanLimits(couple?.limits?.[slot]);

export function limitLabels(limits) {
  return [...LIMIT_TOPICS.filter((t) => limits.topics.includes(t.id)).map((t) => `${t.emoji} ${t.label}`), ...limits.custom.map((x) => `🚫 ${x}`)];
}

// Whole words only ("ex" must not match "exam"); Tamil letters and their vowel signs count as letters.
function has(text, phrase) {
  const safe = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${safe}(?=$|[^\\p{L}\\p{M}\\p{N}])`, 'u').test(text);
}

// The first limit the text runs into ("👨‍👩‍👧 Family"), or null.
export function limitHit(limits, ...parts) {
  const text = parts.filter(Boolean).join(' \n ').toLowerCase();
  const topic = LIMIT_TOPICS.find((t) => limits.topics.includes(t.id) && t.words.some((w) => has(text, w)));
  if (topic) return `${topic.emoji} ${topic.label}`;
  const own = limits.custom.find((x) => has(text, x));
  return own ? `🚫 ${own}` : null;
}
