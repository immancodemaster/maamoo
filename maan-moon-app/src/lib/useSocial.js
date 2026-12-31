// Live data behind Chat: for every person I can talk to, their card, our chat and their stories.
import { useEffect, useMemo, useState } from 'react';
import { chatIdFor, unreadOf, watchChat } from './chat.js';
import { nameOf } from './couple.js';
import { watchMoments } from './moments.js';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase.js';

// A listener that is refused stops for good. Right after "Accept" the server may not know the
// friendship yet, so try again a few times.
function steady(start) {
  let stop = () => {};
  let timer = 0;
  let tries = 0;
  const go = () => { stop = start(() => { if (tries < 4) { tries += 1; timer = setTimeout(go, 1500 * tries); } }); };
  go();
  return () => { clearTimeout(timer); stop(); };
}

export function useSocial({ uid, couple, partner, friendships, off }) {
  const [cards, setCards] = useState({});
  const [chats, setChats] = useState({});
  const [stories, setStories] = useState({});

  const partnerUid = couple.slots?.[partner] || null;
  const partnerName = nameOf(couple, partner);
  const friendKey = JSON.stringify(friendships.filter((f) => f.status === 'accepted')
    .map((f) => { const other = f.members.find((m) => m !== uid); return [f.id, other, f.names?.[other] || 'Friend']; }).sort());

  const people = useMemo(() => {
    if (off) return [];
    const friends = JSON.parse(friendKey).filter(([, other]) => other !== partnerUid)
      .map(([ref, other, name]) => ({ uid: other, name, kind: 'friend', ref, members: [uid, other], chatId: chatIdFor('friend', ref) }));
    const mine = partnerUid ? [{ uid: partnerUid, name: partnerName, kind: 'couple', ref: couple.id, members: [couple.slots.partnerA, couple.slots.partnerB], chatId: chatIdFor('couple', couple.id) }] : [];
    return [...mine, ...friends];
  }, [off, friendKey, partnerUid, partnerName, uid, couple.id, couple.slots?.partnerA, couple.slots?.partnerB]); // eslint-disable-line react-hooks/exhaustive-deps

  const watchKey = people.map((p) => `${p.kind}:${p.uid}:${p.chatId}`).join(',');
  useEffect(() => {
    if (off) return undefined;
    const put = (set, key) => (value) => set((prev) => ({ ...prev, [key]: value }));
    const card = (id) => steady((again) => onSnapshot(doc(db, 'publicProfiles', id), (s) => put(setCards, id)(s.exists() ? s.data() : null), again));
    const stops = [card(uid), steady((again) => watchMoments(uid, false, put(setStories, uid), again))];
    people.forEach((p) => {
      stops.push(card(p.uid));
      stops.push(steady((again) => watchMoments(p.uid, p.kind === 'friend', put(setStories, p.uid), again)));
      stops.push(steady((again) => watchChat(p.chatId, put(setChats, p.chatId), again)));
    });
    return () => stops.forEach((s) => s());
  }, [watchKey, uid, off]); // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(() => {
    const list = people.map((p) => ({ ...p, name: p.kind === 'couple' ? p.name : cards[p.uid]?.nickname || p.name, card: cards[p.uid] || null, chat: chats[p.chatId] || null, stories: stories[p.uid] || [] }));
    return { people: list, myCard: cards[uid] || null, myStories: stories[uid] || [], unread: list.filter((p) => unreadOf(p.chat, uid) && !p.chat.muted?.[uid]).length };
  }, [people, cards, chats, stories, uid]);
}
