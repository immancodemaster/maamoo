// Seeds the local emulators with a demo couple (demo-a@maamoo.dev / demo-b@maamoo.dev, password demo1234)
// Run while emulators are up: npx vitest run scripts/seed-demo.test.js --environment node
import { it } from 'vitest';
import { auth } from '../src/lib/firebase.js';
import { createCouple, joinWithCode, logIn, saveUserProfile, signUp } from '../src/lib/account.js';
import { makeActions } from '../src/lib/couple.js';
import { postStory } from '../src/lib/stories.js';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../src/lib/firebase.js';
import { acceptFriend, ensureFriendCode, friendshipId, publishPublicProfile, sendFriendRequest } from '../src/lib/friends.js';
import { chatIdFor, ensureChat, sendMessage } from '../src/lib/chat.js';
import { postMoment } from '../src/lib/moments.js';

it('seed demo couple', async () => {
  const A = { email: 'demo-a@maamoo.dev', password: 'demo1234' };
  const B = { email: 'demo-b@maamoo.dev', password: 'demo1234' };
  const a = (await signUp(A.email, A.password)).user;
  await saveUserProfile(a.uid, { nickname: 'Kutty', theme: 'rose' });
  const coupleId = await createCouple(a, { nickname: 'Kutty', theme: 'rose' }, { type: 'lover' });
  const code = (await getDoc(doc(db, 'couples', coupleId))).data().inviteCode;
  const b = (await signUp(B.email, B.password)).user;
  await saveUserProfile(b.uid, { nickname: 'Chellam', theme: 'lilac' });
  await joinWithCode(b, { nickname: 'Chellam', theme: 'lilac' }, code, { type: 'special' });
  const actB = makeActions(coupleId, 'partnerB');
  await actB.propose({ crimeName: 'Forgot goodnight text', rule: 'Goodnight text should never be missed', punishment: 'Send a 30-sec goodnight voice note', punishmentType: 'online' });
  await actB.addToCart({ crimeName: 'Late reply', punishment: 'Write 3 compliments' });
  await actB.addToCart({ crimeName: 'Called me bro', punishment: 'One sweet voice note' });
  await actB.addToCart({ crimeName: 'Seen-zoned me', punishment: 'Buy my favourite snack', punishmentType: 'offline' });
  await actB.submitCart();
  await actB.sendPickup({ type: 'question', text: 'Are you a Wi-Fi signal?', punchline: "Because I'm feeling a connection." });
  await actB.inviteGame('rps');
  await postStory(coupleId, { author: 'partnerB', authorUid: b.uid, mood: '🥰 Soft', text: 'Innaiku romba nalla naal. Coffee date was cute ☕' });
  await logIn(A.email, A.password);
  const actA = makeActions(coupleId, 'partnerA');
  await actA.sendPickup({ type: 'quote', text: 'Nee illama en phone battery kooda charge aagala.' });
  await actA.giftBonus(1, 'for being cute');
  await actA.writeLoveNote('maamOo happens when an average IT guy meets a moon full of love 🌙');
  // A friend with a chat and a story: demo-c@maamoo.dev
  const cCred = (await signUp('demo-c@maamoo.dev', 'demo1234')).user;
  await saveUserProfile(cCred.uid, { nickname: 'Machan', theme: 'mint' });
  const friendCode = await ensureFriendCode(cCred.uid, null);
  await logIn(A.email, A.password);
  await sendFriendRequest(a.uid, 'Kutty', friendCode);
  await logIn('demo-c@maamoo.dev', 'demo1234');
  const ref = friendshipId(a.uid, cCred.uid);
  await acceptFriend(ref, cCred.uid, 'Machan');
  await publishPublicProfile(cCred.uid, { nickname: 'Machan', theme: 'mint', xp: 40, level: 1, streak: 0 });
  await ensureChat({ kind: 'friend', ref, members: [a.uid, cCred.uid] });
  await sendMessage({ id: chatIdFor('friend', ref), members: [a.uid, cCred.uid], disappear: 0 }, cCred.uid, { text: 'Dei Sunday cricket varuviya? 🏏' });
  await postMoment(cCred.uid, { kind: 'text', text: 'Trichy train la poitu iruken 🚆', bg: 'mint', audience: 'friends' });
  await logIn(A.email, A.password);
  console.log('seeded', coupleId, auth.currentUser.email);
});
