// Gemini via Firebase AI Logic: no API key is shipped inside the app.
// Enable it in Firebase console → AI Logic → Get started (Gemini Developer API, free tier).
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { app } from './firebase.js';

// Google retires Gemini models often (gemini-2.5-* now returns 404 "no longer available").
// Try the configured model first, then known-good fallbacks, and remember which one worked.
const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];
const MODELS = [...new Set([import.meta.env.VITE_GEMINI_MODEL, ...FALLBACK_MODELS].filter(Boolean))];
const models = new Map();
let ai = null;
let workingIndex = 0;
let blockedUntil = 0; // after a billing/permission refusal, wait before asking again
const AI_OFF = 'Naatamai is resting. AI is not available right now, try again later.';

function getModel(name) {
  if (!app) throw new Error('Firebase is not configured.');
  if (!ai) ai = getAI(app, { backend: new GoogleAIBackend() });
  if (!models.has(name)) models.set(name, getGenerativeModel(ai, { model: name }));
  return models.get(name);
}

const isModelGone = (msg) => /\b404\b|not.?found|no longer available|not supported for generateContent/i.test(msg);

async function ask(prompt) {
  if (Date.now() < blockedUntil) throw new Error(AI_OFF);
  let lastError;
  for (let i = workingIndex; i < MODELS.length; i++) {
    try {
      const result = await getModel(MODELS[i]).generateContent(prompt);
      workingIndex = i;
      return result.response.text().trim();
    } catch (error) {
      lastError = error;
      if (!isModelGone(String(error?.message || error))) break;
    }
  }
  const msg = String(lastError?.message || lastError);
  console.error('[maamOo AI]', lastError);
  // Billing, App Check or AI Logic setup: the console line above has the real reason.
  if (/app.?check|not.*enabled|PERMISSION|billing|\b40[23]\b/i.test(msg)) { blockedUntil = Date.now() + 10 * 60000; throw new Error(AI_OFF); }
  throw new Error('Naatamai ku puriyala, konjam kazhichu try pannunga.');
}

import { chatStylePrompt } from './chatStyles.js';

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

export async function judgeFight(conversation, nameA, nameB, style) {
  const prompt = `You are "Naatamai", a wise, funny village elder who settles small fights between two close people (a couple, best friends, siblings, or something they can't name) in the app maamOo.
${languageHint(conversation, style)}
Keep it kind and fair. Never take sides harshly. No insults. If anything sounds like real abuse or danger, gently suggest talking to a trusted person or professional instead of joking.

Conversation between ${nameA} and ${nameB}:
${conversation}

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
  return ask(`Write ONE short, clean pick-up line (max 2 sentences) for a playful app for close duos (couples, best friends, or something special). Keep it fun, not creepy. From ${from} to ${to}. Style: ${PICKUP_MODES[mode] || PICKUP_MODES.cute}.${lang} No quotes, no explanation.`);
}

const PUNISH_MODES = {
  funny: 'hilariously embarrassing but harmless', romantic: 'a sweet romantic task', savage: 'playfully dramatic', soft: 'a tiny easy cute task'
};

// avoid = the receiver's "Idhu venaam" list, as plain words.
export function suggestPunishment(crimeName, rule, mode, style, avoid = []) {
  const skip = avoid.length ? ` Never involve these topics, the person said no to them: ${avoid.join('; ')}.` : '';
  const lang = chatStylePrompt(style) ? ` ${chatStylePrompt(style)}` : ` ${languageHint(`${crimeName} ${rule}`)}`;
  return ask(`Suggest ONE safe, harmless, consensual punishment task for a close duo's playful "crime" app. Crime: "${crimeName}". Rule: "${rule}". Style: ${PUNISH_MODES[mode] || PUNISH_MODES.funny}.${lang} No money demands, nothing risky or humiliating in public.${skip} One sentence, no quotes.`);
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
