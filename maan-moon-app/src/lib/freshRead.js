// Read something that has just unlocked. The rules compare with the time of the open connection, which can be
// older than the unlock time, so a refusal is tried once more on a new connection.
import { disableNetwork, enableNetwork, getDoc } from 'firebase/firestore';
import { db } from './firebase.js';

export async function readUnlocked(ref, unlockAt) {
  try {
    return await getDoc(ref);
  } catch (error) {
    if (error?.code !== 'permission-denied' || !unlockAt || Date.now() < unlockAt) throw error;
    await disableNetwork(db);
    await enableNetwork(db);
    return getDoc(ref);
  }
}
