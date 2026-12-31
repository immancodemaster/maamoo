import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
<<<<<<< HEAD
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { sendChatPush } from './chatPush.js';
=======
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
>>>>>>> ca13511d47470d0afc0fd53fac9ef33e5fd3cbbe
import { sendPushes } from './push.js';

initializeApp();
const user = (uid) => getFirestore().doc(`users/${uid}`);

<<<<<<< HEAD
const phones = {
  send: (message) => getMessaging().sendEachForMulticast(message),
  forget: (uid, tokens) => user(uid).update({ pushTokens: FieldValue.arrayRemove(...tokens) })
};

=======
>>>>>>> ca13511d47470d0afc0fd53fac9ef33e5fd3cbbe
// Same region as the database (Mumbai). maxInstances keeps a runaway loop from costing money.
export const pushOnNotice = onDocumentUpdated({ document: 'couples/{coupleId}', region: 'asia-south1', memory: '256MiB', maxInstances: 5 }, (event) =>
  sendPushes(event.data?.before.data(), event.data?.after.data(), {
    tokensOf: async (uid) => ((await user(uid).get()).data()?.pushTokens || []).slice(-10),
<<<<<<< HEAD
    ...phones
  }));

export const pushOnChat = onDocumentCreated({ document: 'chats/{chatId}/messages/{messageId}', region: 'asia-south1', memory: '256MiB', maxInstances: 5 }, async (event) => {
  const { chatId } = event.params;
  const chat = (await getFirestore().doc(`chats/${chatId}`).get()).data();
  return sendChatPush(chatId, chat, event.data?.data(), {
    userOf: async (uid) => (await user(uid).get()).data(),
    nameOf: async (uid) => (await getFirestore().doc(`publicProfiles/${uid}`).get()).data()?.nickname,
    ...phones
  });
});
=======
    send: (message) => getMessaging().sendEachForMulticast(message),
    forget: (uid, tokens) => user(uid).update({ pushTokens: FieldValue.arrayRemove(...tokens) })
  }));
>>>>>>> ca13511d47470d0afc0fd53fac9ef33e5fd3cbbe
