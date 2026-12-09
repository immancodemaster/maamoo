// Gemini via Firebase AI Logic: no API key is shipped inside the app.
// Enable it in Firebase console → AI Logic → Get started (Gemini Developer API, free tier).
import { getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { app } from './firebase.js';

const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash';
let model = null;

function getModel() {
  if (!app) throw new Error('Firebase is not configured.');
  if (!model) model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { model: MODEL });
  return model;
}

async function ask(prompt) {
  try {
    const result = await getModel().generateContent(prompt);
    return result.response.text().trim();
  } catch (error) {
    const msg = String(error?.message || error);
    if (/app.?check/i.test(msg)) throw new Error('AI is locked by App Check. See HANDOFF.md → AI setup.');
    if (/not.*enabled|PERMISSION|403/i.test(msg)) throw new Error('Firebase AI Logic is not enabled for this project yet.');
    throw new Error('Naatamai ku puriyala, konjam kazhichu try pannunga.');
  }
}

function languageHint(text) {
  if (/[஀-௿]/.test(text)) return 'Respond entirely in Tamil script.';
  if (/\b(da|di|pa|ma|enna|illa|ipo|naan|nee|romba|seri|sollu|vendam|vendum|iruku|irukku|pannitu|aiyo|yov)\b/i.test(text)) {
    return 'Respond in Tanglish (Tamil words in English letters mixed with English), warm and casual.';
  }
  return 'Respond in simple English.';
}

export async function judgeFight(conversation, nameA, nameB) {
  const prompt = `You are "Naatamai", a wise, funny village elder who settles small fights between two close people (a couple, best friends, siblings, or something they can't name) in the app maamOo.
${languageHint(conversation)}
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

export function suggestPickup(mode, from, to) {
  return ask(`Write ONE short, clean pick-up line (max 2 sentences) for a playful app for close duos (couples, best friends, or something special). Keep it fun, not creepy. From ${from} to ${to}. Style: ${PICKUP_MODES[mode] || PICKUP_MODES.cute}. No quotes, no explanation.`);
}

const PUNISH_MODES = {
  funny: 'hilariously embarrassing but harmless', romantic: 'a sweet romantic task', savage: 'playfully dramatic', soft: 'a tiny easy cute task'
};

export function suggestPunishment(crimeName, rule, mode) {
  return ask(`Suggest ONE safe, harmless, consensual punishment task for a close duo's playful "crime" app. Crime: "${crimeName}". Rule: "${rule}". Style: ${PUNISH_MODES[mode] || PUNISH_MODES.funny}. No money demands, nothing risky or humiliating in public. One sentence, no quotes.`);
}
