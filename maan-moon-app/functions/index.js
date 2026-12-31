import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { sendPushes } from './push.js';

initializeApp();
const user = (uid) => getFirestore().doc(`users/${uid}`);

// Same region as the database (Mumbai). maxInstances keeps a runaway loop from costing money.
export const pushOnNotice = onDocumentUpdated({ document: 'couples/{coupleId}', region: 'asia-south1', memory: '256MiB', maxInstances: 5 }, (event) =>
  sendPushes(event.data?.before.data(), event.data?.after.data(), {
    tokensOf: async (uid) => ((await user(uid).get()).data()?.pushTokens || []).slice(-10),
    isQuiet: async (uid) => (await user(uid).get()).data()?.quietPush === true,
    send: (message) => getMessaging().sendEachForMulticast(message),
    forget: (uid, tokens) => user(uid).update({ pushTokens: FieldValue.arrayRemove(...tokens) })
  }));
