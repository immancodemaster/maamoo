// AI runs on an open model at Cloudflare Workers AI (free plan), through our own small Worker
// in ai-worker/. The Worker checks the Firebase login; no key is shipped inside the app.
import { auth } from './firebase.js';
import { chatStylePrompt } from './chatStyles.js';

const AI_URL = import.meta.env.VITE_AI_URL || 'https://maamoo-ai.maamoo.workers.dev';
const AI_OFF = 'Naatamai is resting. AI is not available right now, try again later.';
const AI_BUSY = 'Naatamai ku puriyala, konjam kazhichu try pannunga.';
let blockedUntil = 0; // once the free day is used up, wait before asking again

async function ask(prompt) {
  if (!auth?.currentUser || Date.now() < blockedUntil) throw new Error(AI_OFF);
  let status = 0;
  let body = null;
  try {
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(AI_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal: AbortSignal.timeout(45000)
    });
    status = res.status;
    body = await res.json();
  } catch (error) {
    console.error('[maamOo AI]', error);
    throw new Error(AI_BUSY, { cause: error });
  }
  if (status === 200 && body?.text) return body.text.trim();
  console.error('[maamOo AI]', status, body?.error);
  if (body?.error === 'slow_down') throw new Error('Konjam porunga, oru nimisham kazhichu try pannunga.');
  if (body?.error === 'daily_limit') { blockedUntil = Date.now() + 10 * 60000; throw new Error(AI_OFF); }
  throw new Error(AI_BUSY);
}

// The person's chosen chat style wins; with none (or Auto), guess from what they typed.
function languageHint(text, style) {
  const chosen = chatStylePrompt(style);
  if (chosen) return chosen;
  if (/[஀-௿]/.test(text)) return 'Respond entirely in Tamil script.';
  if (/\b(da|di|pa|ma|enna|illa|ipo|naan|nee|romba|seri|sollu|vendam|vendum|iruku|irukku|pannitu|aiyo|yov)\b/i.test(text)) {
    return 'Respond in Tanglish (Tamil words in English letters mixed with English), warm and casual.';
  }
  return 'Respond in simple English.';
}

// Open models drift into English unless the language is repeated at the end, right where they start writing.
const NEUTRAL = 'Speak to both with equal respect and use their names. Never use da, di, dei, avan or aval (or டா, டி, டேய், அவன், அவள்): you do not know their gender. In Tamil or Tanglish use only the respectful plural for both of them: avanga, -aanga (அவங்க, -ஆங்க), never avar, -aaru (அவர், -ஆரு).';

export async function judgeFight(conversation, nameA, nameB, style) {
  const prompt = `You are "Naatamai", a wise, funny village elder who settles small fights between two close people (a couple, best friends, siblings, or something they can't name) in the app maamOo.
Keep it kind and fair. Never take sides harshly. No insults. If anything sounds like real abuse or danger, gently suggest talking to a trusted person or professional instead of joking.

Conversation between ${nameA} and ${nameB}:
${conversation}

${NEUTRAL}
LANGUAGE RULE for summary, sideA, sideB and verdict, all four of them: ${languageHint(conversation, style)} Only the JSON keys stay in English.
Reply ONLY with JSON (no markdown):
{"summary":"1-2 neutral sentences","sideA":"${nameA}'s feeling, softened, 1 sentence","sideB":"${nameB}'s feeling, softened, 1 sentence","verdict":"a warm, practical middle-ground judgement, 2-3 sentences","emoji":"one emoji"}`;
  const text = await ask(prompt);
  try {
    return JSON.parse(text.replace(/^```(json)?|```$/g, '').trim());
  } catch {
    return { summary: text, sideA: '', sideB: '', verdict: '', emoji: '⚖️' };
  }
}

const PICKUP_MODES = {
  cute: 'sweet and adorable', flirty: 'playfully flirty but clean', savage: 'confidently savage with a loving twist',
  filmy: 'dramatic Tamil-cinema style dialogue in Tanglish', tanglish: 'in Tanglish, playful and modern', tamil: 'in Tamil script, romantic'
};

// Modes that already name a language (filmy, tanglish, tamil) keep it; the others follow the chat style.
const LANGUAGE_MODES = ['filmy', 'tanglish', 'tamil'];

export function suggestPickup(mode, from, to, style) {
  const lang = LANGUAGE_MODES.includes(mode) ? '' : ` ${chatStylePrompt(style) || ''}`;
  return ask(`Write ONE short, clean pick-up line (max 2 sentences) for a playful app for close duos (couples, best friends, or something special). Keep it fun, not creepy. It must make clear sense when read aloud, with one simple idea. Do not call anyone hero, heroine, boy or girl. From ${from} to ${to}. Style: ${PICKUP_MODES[mode] || PICKUP_MODES.cute}.${lang} No quotes, no explanation.`);
}

const PUNISH_MODES = {
  funny: 'hilariously embarrassing but harmless', romantic: 'a sweet romantic task', savage: 'playfully dramatic', soft: 'a tiny easy cute task'
};

// avoid = the receiver's "Idhu venaam" list, as plain words.
export function suggestPunishment(crimeName, rule, mode, style, avoid = []) {
  const skip = avoid.length ? ` Never involve these topics, the person said no to them: ${avoid.join('; ')}.` : '';
  const lang = chatStylePrompt(style) ? ` ${chatStylePrompt(style)}` : ` ${languageHint(`${crimeName} ${rule}`)}`;
  return ask(`Suggest ONE safe, harmless, consensual punishment task for a close duo's playful "crime" app. Crime: "${crimeName}". Rule: "${rule}". Style: ${PUNISH_MODES[mode] || PUNISH_MODES.funny}.${lang} No money demands, nothing risky. It must stay between the two of them: no social media posts, stories or statuses, no strangers, nothing in public.${skip} Do not use da, di, dei. Pick any kind of task (a drawing, a rhyme, a song, a dance, a small chore, a compliment, a silly photo just for the two of them), not always a voice note. One sentence, no quotes.`);
}

// Fixed app text (daily card, date deck) in the person's chat style.
// Tanglish is how it's written, so Tanglish and Auto keep the original. Cached per phone.
export async function localizeText(text, style) {
  const target = chatStylePrompt(style);
  if (!text || !target || style === 'tanglish') return text;
  const key = `maamoo.l10n.${style}.${text}`;
  try { const hit = localStorage.getItem(key); if (hit) return hit; } catch { /* storage off */ }
  const out = (await ask(`Rewrite this short Tanglish line from a couples app so it keeps the same meaning, emoji and playful tone. ${target} Reply with only the rewritten line, no quotes.\n\n${text}`)).trim().slice(0, 300);
  try { localStorage.setItem(key, out); } catch { /* storage off */ }
  return out || text;
}
