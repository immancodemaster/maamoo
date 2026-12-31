// Phone notification for one new chat message. No Firebase imports, so it is easy to test.
import { cut, QUIET, sendTo } from './push.js';

export const HIDDEN = 'Pudhu message 💬';

// The words show on the lock screen only if the receiver chose that, and never for a 1-time photo or a locked message.
export function previewFor(message, showText) {
  if (!showText || message.once || message.unlockAt) return HIDDEN;
  if (message.kind === 'photo') return '📷 Photo';
  if (message.kind === 'voice') return '🎤 Voice message';
  if (message.kind === 'sticker') return 'Sticker';
  return cut(message.text, 120) || HIDDEN;
}

export const receiversOf = (chat, from) => (chat?.members || []).filter((uid) => uid !== from && !chat.muted?.[uid]);

// io: { userOf(uid) → { pushTokens, pushPreview, quietPush }, nameOf(uid), send(message), forget(uid, tokens) }
export async function sendChatPush(chatId, chat, message, io) {
  if (!chat || !message?.from) return 0;
  let sent = 0;
  for (const uid of receiversOf(chat, message.from)) {
    const user = await io.userOf(uid);
    const tokens = (user?.pushTokens || []).slice(-10);
    if (!tokens.length) continue;
    const push = { uid, id: `chat-${chatId}`, type: 'chat', title: cut(await io.nameOf(message.from) || 'maamOo', 80), body: previewFor(message, user.pushPreview === true), data: { chatId }, ...(user.quietPush ? QUIET : {}) };
    sent += await sendTo(push, tokens, io);
  }
  return sent;
}
