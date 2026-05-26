import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey, { apiVersion: 'v1' }) : null;

export const geminiReady = Boolean(apiKey);

export async function callGemini(prompt) {
  if (!genAI) throw new Error('Gemini API key not configured. Add VITE_GEMINI_API_KEY to .env');
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  try {
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (err) {
    console.error('[Gemini error]', err);
    throw new Error(err?.message || String(err));
  }
}

export async function resolveFight(sideA, sideB, nameA, nameB, fullConversation = '') {
  const combined = (fullConversation || sideA + ' ' + sideB);
  const hasTamil = /[஀-௿]/.test(combined);
  const hasTanglish = /\b(da|di|pa|ma|yaar|enna|illa|ipo|naan|nee|avlo|romba|super|ok|bro|yov|aiyo|seri|sollu|theriyum|vendam|vendum|povom|vandha|pannrom|iruku|irukku|pannitu)\b/i.test(combined);

  const langInstruction = hasTamil
    ? 'IMPORTANT: Respond entirely in Tamil script (not Tanglish, pure Tamil).'
    : hasTanglish
    ? 'IMPORTANT: Respond in Tanglish (Tamil words written in English letters mixed with English, casual and warm, like how Tamil friends text each other). Example style: "Nee sonna point valid da, but avanga side la paru..."'
    : 'Respond in English.';

  const convoSection = fullConversation
    ? `Full conversation:\n${fullConversation}`
    : `${nameA} says: "${sideA}"\n${nameB} says: "${sideB}"`;

  const prompt = `You are a wise, warm village elder (naatamai) for a couple app called maamOo. You read the full WhatsApp-style chat between the couple and give a fair, loving judgment — like a panchayat elder who has seen it all.

${langInstruction}

${convoSection}

Respond ONLY with a JSON object (no markdown, no code blocks) in this exact format:
{
  "summary": "1-2 sentence neutral summary of what happened",
  "cleanA": "Restate ${nameA}'s feeling without toxic/harsh language, max 1 sentence",
  "cleanB": "Restate ${nameB}'s feeling without toxic/harsh language, max 1 sentence",
  "solution": "A warm, practical middle-ground judgment they can follow, 2-3 sentences",
  "emoji": "One emoji that matches the vibe of this fight"
}`;

  const text = await callGemini(prompt);
  try {
    return JSON.parse(text.trim());
  } catch {
    return { summary: text, cleanA: '', cleanB: '', solution: '', emoji: '💬' };
  }
}

export async function generatePickupLine(mode, senderName, receiverName) {
  const modeInstructions = {
    cute: 'sweet and adorable, like a Disney movie moment',
    flirty: 'playfully flirty and fun, not too serious',
    savage: 'confidently savage with a loving twist at the end',
    emotional: 'deeply emotional and sincere, almost like a love letter',
    tamil: 'in Tamil language, romantic and sweet',
    tanglish: 'in Tanglish (Tamil + English mix), playful and modern'
  };

  const prompt = `You are writing a pickup line for a romantic couple app called maamOo.
Sender: ${senderName}
Receiver: ${receiverName}
Mode: ${modeInstructions[mode] || modeInstructions.cute}

Write ONE single pickup line. Keep it short (1-2 sentences max). No quotes, no explanation, just the line.`;

  return callGemini(prompt);
}

export async function generatePunishment(crimeName, rule, mode) {
  const modeInstructions = {
    funny: 'hilariously funny and embarrassing but harmless',
    romantic: 'sweet and romantic, like a love task',
    savage: 'playfully savage and dramatic',
    soft: 'very gentle and easy, like a tiny cute task'
  };

  const prompt = `You are creating a playful punishment for a couple's crime tracking app called maamOo.
Crime: "${crimeName}"
Rule broken: "${rule}"
Punishment style: ${modeInstructions[mode] || modeInstructions.funny}

Write ONE punishment task. Keep it short (1 sentence). No quotes, no explanation, just the punishment.`;

  return callGemini(prompt);
}
