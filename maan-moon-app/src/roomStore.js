import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, getFirestore, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

const storagePrefix = 'maamoo-room';
const channelName = 'maamoo-sync';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(channelName) : null;
const localSubscribers = new Map();

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const firebaseReady = Object.values(firebaseConfig).every(Boolean);
const firebaseApp = firebaseReady ? initializeApp(firebaseConfig) : null;
const db = firebaseReady ? getFirestore(firebaseApp) : null;
const auth = firebaseReady ? getAuth(firebaseApp) : null;
if (auth) setPersistence(auth, browserLocalPersistence).catch(() => {});

export const authReady = firebaseReady;

export const people = {
  partnerA: { id: 'partnerA', label: 'Partner A', partner: 'partnerB' },
  partnerB: { id: 'partnerB', label: 'Partner B', partner: 'partnerA' },
  admin: { id: 'admin', label: 'Admin', partner: null }
};

export const gameCatalog = [
  { type: 'rps', title: 'Stone Paper Scissors', choices: ['rock', 'paper', 'scissors'], mode: 'choice' },
  { type: 'dice', title: 'Lucky Dice', choices: ['roll'], mode: 'roll' },
  { type: 'cards', title: 'High Card', choices: ['draw'], mode: 'draw' },
  { type: 'number', title: 'Secret Number', choices: ['1', '2', '3', '4', '5'], mode: 'choice' },
  { type: 'tictactoe', title: 'Tic Tac Toe', choices: ['0', '1', '2', '3', '4', '5', '6', '7', '8'], mode: 'board' },
  { type: 'coin', title: 'Coin Toss Duel', choices: ['heads', 'tails'], mode: 'choice' },
  { type: 'quicktap', title: 'Quick Tap', choices: ['tap'], mode: 'speed' },
  { type: 'loveguess', title: 'Love Meter Guess', choices: ['25', '50', '75', '100'], mode: 'choice' },
  { type: 'scramble', title: 'Word Scramble Race', choices: ['cringe', 'cuddle', 'forever', 'silly'], mode: 'choice' },
  { type: 'memory', title: 'Memory Pair Duel', choices: ['heart', 'ring', 'coffee', 'star'], mode: 'choice' },
  { type: 'ludo', title: 'Ludo Race', choices: ['roll'], mode: 'ludo' }
];

export const starterTemplates = {
  partnerA: [
    { label: 'Called me bro', rule: 'Use nickname instead of bro.', punishment: 'Send one sweet voice note', punishmentType: 'online' },
    { label: 'Missed Saturday duty', rule: 'Saturday kiss emoji and love you duty was missed.', punishment: 'Draw us together and send it', punishmentType: 'online' },
    { label: 'No love you on call', rule: 'Love you should be said during call if this rule is accepted.', punishment: 'Write a small love letter', punishmentType: 'online' }
  ],
  partnerB: [
    { label: 'Forgot goodnight', rule: 'Goodnight message should not be missed.', punishment: 'Send a goodnight voice note', punishmentType: 'online' },
    { label: 'Ignored call', rule: 'Call back when free after missing a call.', punishment: 'Plan a small date idea', punishmentType: 'online' }
  ]
};

export function seedRoom(roomId) {
  const now = Date.now();
  return {
    id: roomId,
    appName: 'maamOo',
    profilesByUid: {},
    partnerSlots: { partnerA: null, partnerB: null },
    roomAccess: { partnerA: null, partnerB: null, admin: null },
    tourSeenByUid: {},
    whyMaamooQuote: {
      text: 'maamOo happens when an average IT guy meets mOon with a kaDal Of lOve',
      updatedBy: null,
      updatedAt: now,
      seenBy: []
    },
    bonus: { partnerA: 2, partnerB: 3 },
    stats: {
      streak: 7,
      partnerA: { xp: 140, badges: ['Sweet Debugger', 'Cringe Champion'] },
      partnerB: { xp: 160, badges: ['Care Star', 'Bonus Queen'] }
    },
    proposals: [
      {
        id: 'proposal_seed_goodnight',
        type: 'crime',
        proposedBy: 'partnerB',
        proposedFor: 'partnerA',
        crimeName: 'Forgot goodnight',
        rule: 'Goodnight message should not be missed.',
        punishment: 'Send a goodnight voice note',
        punishmentType: 'online',
        severity: 'medium',
        status: 'pending',
        createdAt: now - 3600000,
        history: [{ actor: 'partnerB', text: 'Proposed this crime.', at: now - 3600000 }]
      }
    ],
    crimeLists: {
      partnerA: [
        {
          id: 'rule_partnerA_bro',
          crimeName: 'Called me bro',
          rule: 'Use nickname instead of bro.',
          punishment: 'Send one sweet voice note',
          punishmentType: 'online',
          createdBy: 'partnerB',
          acceptedAt: now - 86400000,
          acceptanceMethod: 'direct'
        }
      ],
      partnerB: [
        {
          id: 'rule_partnerB_saturday',
          crimeName: 'Missed Saturday duty',
          rule: 'Saturday kiss emoji and love you duty was missed.',
          punishment: 'Draw us together and send it',
          punishmentType: 'online',
          createdBy: 'partnerA',
          acceptedAt: now - 172800000,
          acceptanceMethod: 'direct'
        }
      ]
    },
    carts: { partnerA: [], partnerB: [] },
    loggedCrimes: [
      {
        id: 'log_seed_bro',
        crimeName: 'Called me bro',
        rule: 'Use nickname instead of bro.',
        punishment: 'Send one sweet voice note',
        punishmentType: 'online',
        loggedBy: 'partnerA',
        against: 'partnerB',
        status: 'pending',
        createdAt: now - 7200000
      }
    ],
    gameSessions: [],
    pickupLines: [
      {
        id: 'pickup_seed',
        type: 'quote',
        author: 'partnerA',
        target: 'partnerB',
        text: 'If home had a heartbeat, it would sound like you.',
        positiveLabel: 'Impressed',
        negativeLabel: 'Drama',
        status: 'waiting_rating',
        createdAt: now - 2800000
      }
    ],
    stories: [
      {
        id: 'story_seed',
        author: 'partnerB',
        mood: 'Soft',
        text: 'Today felt like a small future-memory day.',
        createdAt: now - 5400000
      }
    ],
    dreams: [
      {
        id: 'dream_house',
        goalName: 'Buy a house together',
        timePeriod: '2028',
        location: 'Thanjavur or Tirunelveli',
        occupation: 'Developer and Nurse',
        notes: 'A calm house with room for future plans, plants, and late-night tea.',
        updatedAt: now - 9000000
      }
    ],
    dreamHistory: [
      { id: 'history_seed', dreamId: 'dream_house', actor: 'partnerA', field: 'goalName', oldValue: '', newValue: 'Buy a house together', at: now - 9000000 }
    ],
    notifications: [
      {
        id: 'notice_welcome',
        title: 'maamOo is live',
        message: 'Being cringe personally starts here.',
        target: 'both',
        type: 'system',
        readBy: [],
        createdAt: now - 6000000
      }
    ],
    activities: [
      { id: 'activity_seed_1', text: 'A proposal is waiting for a tiny dramatic decision.', actor: 'partnerB', createdAt: now - 3600000 },
      { id: 'activity_seed_2', text: 'A crime cart item is ready for review.', actor: 'partnerA', createdAt: now - 7200000 }
    ],
    panchayatMessages: []
  };
}

export const roomStore = {
  subscribe(roomId, callback) {
    // Always register locally so persistRoom can do optimistic updates in Firestore mode
    const subscribers = localSubscribers.get(roomId) || new Set();
    subscribers.add(callback);
    localSubscribers.set(roomId, subscribers);

    if (db) {
      const ref = doc(db, 'rooms', roomId);
      const unsub = onSnapshot(ref, async (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          const serverTs = typeof data.updatedAt === 'number' ? data.updatedAt : 0;

          // Read what we currently have locally
          const localRaw = localStorage.getItem(getKey(roomId));
          let localTs = 0;
          let local = null;
          if (localRaw) {
            try {
              local = JSON.parse(localRaw);
              localTs = typeof local.updatedAt === 'number' ? local.updatedAt : 0;
            } catch {}
          }

          // Skip stale server echoes — if local is newer than the server snapshot,
          // the server is still catching up to our optimistic write, ignore it.
          if (serverTs > 0 && serverTs < localTs) return;

          const incoming = normalizeRoom(roomId, data);

          // Merge any arrays that may be local-only (sent optimistically but not yet
          // reflected in this snapshot). This prevents chat messages from vanishing.
          if (local) {
            // panchayat messages
            const serverPmIds = new Set((incoming.panchayatMessages || []).map((m) => m.id));
            const localOnlyPm = (local.panchayatMessages || []).filter((m) => !serverPmIds.has(m.id));
            if (localOnlyPm.length) {
              incoming.panchayatMessages = [...incoming.panchayatMessages, ...localOnlyPm]
                .sort((a, b) => a.createdAt - b.createdAt);
            }

            // proposals — merge local-only by id
            const serverPropIds = new Set((incoming.proposals || []).map((p) => p.id));
            const localOnlyProps = (local.proposals || []).filter((p) => !serverPropIds.has(p.id));
            if (localOnlyProps.length) {
              incoming.proposals = [...incoming.proposals, ...localOnlyProps];
            }

            // cart items — merge local-only by id
            const serverCartIds = new Set((incoming.cartItems || []).map((c) => c.id));
            const localOnlyCart = (local.cartItems || []).filter((c) => !serverCartIds.has(c.id));
            if (localOnlyCart.length) {
              incoming.cartItems = [...incoming.cartItems, ...localOnlyCart];
            }

            // stories — merge local-only by id
            const serverStoryIds = new Set((incoming.stories || []).map((s) => s.id));
            const localOnlyStories = (local.stories || []).filter((s) => !serverStoryIds.has(s.id));
            if (localOnlyStories.length) {
              incoming.stories = [...incoming.stories, ...localOnlyStories];
            }

            // dreams — merge local-only by id
            const serverDreamIds = new Set((incoming.dreams || []).map((d) => d.id));
            const localOnlyDreams = (local.dreams || []).filter((d) => !serverDreamIds.has(d.id));
            if (localOnlyDreams.length) {
              incoming.dreams = [...incoming.dreams, ...localOnlyDreams];
            }
          }

          localStorage.setItem(getKey(roomId), JSON.stringify(incoming));
          callback(incoming);
        } else {
          const room = seedRoom(roomId);
          await setDoc(ref, { ...room, updatedAt: serverTimestamp() });
          localStorage.setItem(getKey(roomId), JSON.stringify(room));
          callback(room);
        }
      });
      return () => {
        subscribers.delete(callback);
        unsub();
      };
    }

    callback(readLocal(roomId));

    const channelListener = (event) => {
      if (event.data?.roomId === roomId) callback(readLocal(roomId));
    };
    const storageListener = (event) => {
      if (event.key === getKey(roomId)) callback(readLocal(roomId));
    };
    channel?.addEventListener('message', channelListener);
    window.addEventListener('storage', storageListener);
    return () => {
      subscribers.delete(callback);
      channel?.removeEventListener('message', channelListener);
      window.removeEventListener('storage', storageListener);
    };
  },

  markNotificationRead(roomId, notificationId, reader) {
    mutateRoom(roomId, (room) => ({
      ...room,
      notifications: room.notifications.map((item) =>
        item.id === notificationId ? { ...item, readBy: Array.from(new Set([...(item.readBy || []), reader])) } : item
      )
    }));
  },

  markAllNotificationsRead(roomId, reader) {
    mutateRoom(roomId, (room) => ({
      ...room,
      notifications: room.notifications.map((item) =>
        (item.target === 'both' || item.target === reader) && !item.readBy?.includes(reader)
          ? { ...item, readBy: Array.from(new Set([...(item.readBy || []), reader])) }
          : item
      )
    }));
  },

  markNotificationsByType(roomId, reader, type) {
    mutateRoom(roomId, (room) => ({
      ...room,
      notifications: room.notifications.map((item) => {
        const visible = (item.target === 'both' || item.target === reader) && !item.readBy?.includes(reader);
        const matches = type === null || item.type === type;
        if (!visible || !matches) return item;
        return { ...item, readBy: Array.from(new Set([...(item.readBy || []), reader])) };
      })
    }));
  }
};

export function subscribeAuth(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signUpWithProfile(roomId, payload) {
  if (!auth) throw new Error('Firebase Auth is not configured. Fill the Vite Firebase environment variables first.');

  // Validate room constraints BEFORE creating the auth user
  let current;
  if (db) {
    const snap = await getDoc(doc(db, 'rooms', roomId));
    current = snap.exists() ? normalizeRoom(roomId, snap.data()) : seedRoom(roomId);
  } else {
    current = readLocal(roomId);
  }

  const existingPartners = Object.values(current.profilesByUid || {}).filter((p) => p.accountType === 'partner');
  if (existingPartners.length >= 2) {
    throw new Error('This room already has two partners. Use a different Room ID.');
  }
  if (existingPartners.length === 1 && payload.gender) {
    const takenGender = existingPartners[0].gender;
    if (takenGender && takenGender === payload.gender) {
      const needed = takenGender === 'male' ? 'female' : 'male';
      throw new Error(`This room already has a ${takenGender} partner. Only ${needed} can join this room.`);
    }
  }

  const credential = await createUserWithEmailAndPassword(auth, payload.email, payload.password);
  const partnerSlot = existingPartners.length === 0 ? 'partnerA' : 'partnerB';
  const profile = {
    uid: credential.user.uid,
    email: payload.email,
    nickname: payload.nickname || payload.username,
    username: payload.nickname || payload.username,
    gender: payload.gender || null,
    accountType: 'partner',
    partnerSlot,
    role: partnerSlot,
    enabled: true,
    createdAt: Date.now()
  };
  await upsertProfile(roomId, profile);
  return profile;
}

export async function loginWithEmail(email, password) {
  if (!auth) throw new Error('Firebase Auth is not configured. Fill the Vite Firebase environment variables first.');
  return signInWithEmailAndPassword(auth, email, password);
}

export async function addProfileForExistingUser(roomId, payload) {
  if (!db) throw new Error('Firebase is not configured. Check the Vite environment variables.');
  const snapshot = await getDoc(doc(db, 'rooms', roomId));
  const current = snapshot.exists() ? normalizeRoom(roomId, snapshot.data()) : seedRoom(roomId);

  // If this UID already has a profile, just update it
  const existing = current.profilesByUid?.[payload.uid];
  if (existing) {
    const updated = {
      ...existing,
      nickname: payload.nickname || existing.nickname,
      username: payload.nickname || existing.nickname,
      gender: payload.gender || existing.gender || null,
      enabled: true
    };
    await upsertProfile(roomId, updated);
    return updated;
  }

  const existingPartners = Object.values(current.profilesByUid || {}).filter((p) => p.accountType === 'partner');
  if (existingPartners.length >= 2) {
    throw new Error('This room already has two partner accounts. Use a different Room ID.');
  }
  if (existingPartners.length === 1 && payload.gender) {
    const takenGender = existingPartners[0].gender;
    if (takenGender && takenGender === payload.gender) {
      const needed = takenGender === 'male' ? 'female' : 'male';
      throw new Error(`This room already has a ${takenGender} partner. Only ${needed} can join this room.`);
    }
  }

  const partnerSlot = existingPartners.length === 0 ? 'partnerA' : 'partnerB';
  const profile = {
    uid: payload.uid,
    email: payload.email,
    nickname: payload.nickname,
    username: payload.nickname,
    gender: payload.gender || null,
    accountType: 'partner',
    partnerSlot,
    role: partnerSlot,
    enabled: true,
    createdAt: Date.now()
  };
  await upsertProfile(roomId, profile);
  return profile;
}

export async function logoutAuth() {
  if (!auth) return;
  await signOut(auth);
}

export async function getRoomProfile(roomId, uid) {
  if (!db || !uid) return null;
  const snapshot = await getDoc(doc(db, 'rooms', roomId));
  if (!snapshot.exists()) return null;
  const room = normalizeRoom(roomId, snapshot.data());
  return room.profilesByUid?.[uid] || null;
}

export function setProfileEnabled(roomId, uid, enabled, actor = 'admin') {
  mutateRoom(roomId, (room) => {
    const profile = room.profilesByUid?.[uid];
    if (!profile || actor !== 'admin') return room;
    return {
      ...room,
      profilesByUid: { ...room.profilesByUid, [uid]: { ...profile, enabled } },
      activities: addActivity(room.activities, `Admin ${enabled ? 'enabled' : 'disabled'} ${profile.nickname || profile.email}.`, actor)
    };
  });
}

export function markTourSeen(roomId, uid) {
  mutateRoom(roomId, (room) => ({
    ...room,
    tourSeenByUid: { ...room.tourSeenByUid, [uid]: true }
  }));
}

export function updateWhyMaamooQuote(roomId, text, actor) {
  mutateRoom(roomId, (room) => {
    const partner = people[actor]?.partner;
    return {
      ...room,
      whyMaamooQuote: { text: text.trim(), updatedBy: actor, updatedAt: Date.now(), seenBy: [] },
      activities: addActivity(room.activities, `${displayName(room, actor)} updated the Why maamOo quote.`, actor),
      notifications: partner ? addNotice(room.notifications, { title: '💫 ASEL updated', message: `${displayName(room, actor)} updated the "Why maamOo" quote.`, target: partner, type: 'asel' }) : room.notifications
    };
  });
}

export function markWhyMaamooQuoteSeen(roomId, uid) {
  mutateRoom(roomId, (room) => ({
    ...room,
    whyMaamooQuote: {
      ...room.whyMaamooQuote,
      seenBy: Array.from(new Set([...(room.whyMaamooQuote?.seenBy || []), uid]))
    }
  }));
}

async function upsertProfile(roomId, profile) {
  const current = db ? normalizeRoom(roomId, (await getDoc(doc(db, 'rooms', roomId))).data() || seedRoom(roomId)) : readLocal(roomId);
  const partnerSlots = { ...current.partnerSlots };
  if (profile.partnerSlot) partnerSlots[profile.partnerSlot] = profile.uid;
  const roomAccess = {
    ...current.roomAccess,
    ...(profile.accountType === 'admin' ? { admin: profile.uid } : { [profile.partnerSlot]: profile.uid })
  };
  const next = {
    ...current,
    profilesByUid: { ...current.profilesByUid, [profile.uid]: profile },
    partnerSlots,
    roomAccess
  };
  await persistRoom(roomId, next);
}

export function proposeItem(roomId, payload) {
  mutateRoom(roomId, (room) => {
    const proposal = {
      id: createId('proposal'),
      status: 'pending',
      createdAt: Date.now(),
      history: [{ actor: payload.proposedBy, text: 'Created proposal.', at: Date.now() }],
      ...payload
    };
    return {
      ...room,
      proposals: [proposal, ...room.proposals],
      notifications: addNotice(room.notifications, {
        title: 'Proposal sent successfully',
        message: `${displayName(room, payload.proposedBy)} sent a proposal to ${displayName(room, payload.proposedFor)}.`,
        target: payload.proposedFor,
        type: 'proposal'
      }),
      activities: addActivity(room.activities, `Proposal sent successfully by ${displayName(room, payload.proposedBy)}.`, payload.proposedBy)
    };
  });
}

export function acceptProposal(roomId, proposalId, actor, patch = {}, auditActor = actor) {
  mutateRoom(roomId, (room) => {
    const proposal = room.proposals.find((item) => item.id === proposalId);
    if (!proposal || proposal.proposedFor !== actor || !['pending', 'receiver_won'].includes(proposal.status)) return room;
    const punishmentPatch = typeof patch.punishment === 'string' ? patch.punishment.trim() : undefined;
    const isEditedAccept = punishmentPatch !== undefined;
    if (isEditedAccept && (!punishmentPatch || punishmentPatch === proposal.punishment)) return room;

    const accepted = {
      ...proposal,
      ...(isEditedAccept ? { punishment: punishmentPatch, editedPunishmentAt: Date.now(), editedPunishmentBy: auditActor } : {}),
      status: 'accepted',
      acceptedAt: Date.now()
    };
    const historyText = isEditedAccept ? `Edited punishment and accepted.` : 'Accepted and added to active crime list.';
    return {
      ...room,
      proposals: room.proposals.map((item) => (item.id === proposalId ? { ...accepted, history: addHistory(item.history, auditActor, historyText) } : item)),
      crimeLists: addAcceptedCrime(room.crimeLists, accepted, isEditedAccept ? 'edited_after_receiver_win' : 'direct'),
      notifications: addNotice(room.notifications, {
        title: isEditedAccept ? 'Edited and accepted' : 'Accepted with tiny drama',
        message: `${auditDisplayName(room, auditActor, actor)} accepted ${proposal.crimeName}.`,
        target: proposal.proposedBy,
        type: 'proposal'
      }),
      activities: addActivity(room.activities, `${auditDisplayName(room, auditActor, actor)} accepted ${proposal.crimeName}.`, actor)
    };
  });
}

export function deleteAcceptedCrime(roomId, owner, ruleId, actor, auditActor = actor) {
  mutateRoom(roomId, (room) => {
    const rule = room.crimeLists[owner]?.find((item) => item.id === ruleId);
    if (!rule || rule.createdBy !== actor) return room;
    return {
      ...room,
      crimeLists: { ...room.crimeLists, [owner]: room.crimeLists[owner].filter((item) => item.id !== ruleId) },
      activities: addActivity(room.activities, `${auditDisplayName(room, auditActor, actor)} deleted ${rule.crimeName}.`, actor)
    };
  });
}

export function startProposalGame(roomId, proposalId, actor, gameType = 'rps') {
  mutateRoom(roomId, (room) => {
    const proposal = room.proposals.find((item) => item.id === proposalId);
    if (!proposal || proposal.proposedFor !== actor || proposal.status !== 'pending') return room;
    const game = createGame(gameType, actor);
    return {
      ...room,
      proposals: room.proposals.map((item) =>
        item.id === proposalId
          ? { ...item, status: 'game', game, history: addHistory(item.history, actor, `Started ${game.title} challenge.`) }
          : item
      ),
      notifications: addNotice(room.notifications, {
        title: 'Game invite',
        message: `${displayName(room, actor)} invites you to play ${game.title} for your proposal.`,
        target: proposal.proposedBy,
        type: 'game'
      }),
      activities: addActivity(room.activities, `${displayName(room, actor)} started ${game.title}.`, actor)
    };
  });
}

export function playProposalMove(roomId, proposalId, actor, move) {
  mutateRoom(roomId, (room) => {
    const proposal = room.proposals.find((item) => item.id === proposalId);
    if (!proposal?.game || proposal.game.winner || ![proposal.proposedBy, proposal.proposedFor].includes(actor)) return room;
    const result = applyGameMove(proposal.game, actor, move, proposal.proposedBy, proposal.proposedFor);
    const resultGame = labelGameResult(room, result.game, result.winner, proposal.proposedBy, proposal.proposedFor);
    let nextStatus = 'game';
    let nextCrimeLists = room.crimeLists;
    if (result.winner === proposal.proposedBy) {
      nextStatus = 'accepted';
      nextCrimeLists = addAcceptedCrime(room.crimeLists, proposal, 'game_proposer_won');
    } else if (result.winner === proposal.proposedFor) {
      nextStatus = 'receiver_won';
    }

    const nextBonus = result.winner
      ? { ...room.bonus, [result.winner]: (room.bonus[result.winner] || 0) + 1 }
      : room.bonus;

    return {
      ...room,
      crimeLists: nextCrimeLists,
      bonus: nextBonus,
      proposals: room.proposals.map((item) =>
        item.id === proposalId ? { ...item, status: nextStatus, game: resultGame, history: addHistory(item.history, actor, `Played ${displayMove(result.revealedMove)}.`) } : item
      ),
      notifications: resultGame.resultText
        ? addNotice(room.notifications, { title: result.winner === actor ? 'You won! +1 bonus' : result.winner ? 'Sorry, you lose' : 'Game update', message: resultGame.resultText, target: 'both', type: 'game' })
        : room.notifications,
      activities: resultGame.resultText ? addActivity(room.activities, resultGame.resultText + (result.winner ? ` +1 bonus to ${displayName(room, result.winner)}.` : ''), result.winner || actor) : room.activities
    };
  });
}

export function resetProposalGame(roomId, proposalId, actor, gameType = 'rps') {
  mutateRoom(roomId, (room) => ({
    ...room,
    proposals: room.proposals.map((item) =>
      item.id === proposalId ? { ...item, status: 'game', game: createGame(gameType, actor), history: addHistory(item.history, actor, 'Restarted the game.') } : item
    )
  }));
}

export function denyProposal(roomId, proposalId, actor) {
  mutateRoom(roomId, (room) => ({
    ...room,
    proposals: room.proposals.map((item) => (item.id === proposalId ? { ...item, status: 'denied', deniedAt: Date.now(), history: addHistory(item.history, actor, 'Denied proposal.') } : item)),
    activities: addActivity(room.activities, `${displayName(room, actor)} denied a proposal.`, actor)
  }));
}

export function createCasualGame(roomId, inviter, gameType) {
  mutateRoom(roomId, (room) => {
    const partner = people[inviter]?.partner;
    if (!partner) return room;
    const game = createGame(gameType, inviter);
    const session = {
      id: createId('session'),
      type: 'casual',
      status: 'game',
      invitedBy: inviter,
      invitedFor: partner,
      players: [inviter, partner],
      game,
      createdAt: Date.now()
    };
    return {
      ...room,
      gameSessions: [session, ...room.gameSessions].slice(0, 20),
      notifications: addNotice(room.notifications, {
        title: 'Game invite',
        message: `${displayName(room, inviter)} invites you to play ${game.title}.`,
        target: partner,
        type: 'game'
      }),
      activities: addActivity(room.activities, `${displayName(room, inviter)} invited ${displayName(room, partner)} to ${game.title}.`, inviter)
    };
  });
}

export function playCasualGameMove(roomId, sessionId, actor, move) {
  mutateRoom(roomId, (room) => {
    const session = room.gameSessions.find((item) => item.id === sessionId);
    if (!session?.game || session.game.winner || !session.players.includes(actor)) return room;
    const result = applyGameMove(session.game, actor, move, session.players[0], session.players[1]);
    const resultGame = labelGameResult(room, result.game, result.winner, session.players[0], session.players[1]);
    const nextBonus = result.winner
      ? { ...room.bonus, [result.winner]: (room.bonus[result.winner] || 0) + 1 }
      : room.bonus;

    return {
      ...room,
      bonus: nextBonus,
      gameSessions: room.gameSessions.map((item) => (item.id === sessionId ? { ...item, game: resultGame, status: (resultGame.winner || resultGame.resultText) ? 'finished' : 'game' } : item)),
      notifications: resultGame.resultText ? addNotice(room.notifications, { title: result.winner === actor ? 'You won! +1 bonus' : result.winner ? 'Sorry, you lose' : 'Game update', message: resultGame.resultText, target: 'both', type: 'game' }) : room.notifications,
      activities: resultGame.resultText ? addActivity(room.activities, resultGame.resultText + (result.winner ? ` +1 bonus to ${displayName(room, result.winner)}.` : ''), result.winner || actor) : room.activities
    };
  });
}

export function addCartItem(roomId, person, template) {
  const item = { id: createId('cart'), crimeName: template.label || template.crimeName, rule: template.rule, punishment: template.punishment, punishmentType: template.punishmentType || 'online', createdAt: Date.now() };
  mutateRoom(roomId, (room) => {
    const partner = people[person]?.partner;
    return {
      ...room,
      carts: { ...room.carts, [person]: [item, ...(room.carts[person] || [])] },
      activities: addActivity(room.activities, 'Cart list added successfully.', person),
      notifications: partner ? addNotice(room.notifications, { title: '🛒 Crime Cart updated', message: `${displayName(room, person)} added "${item.crimeName}" to the crime cart.`, target: partner, type: 'cart' }) : room.notifications
    };
  });
}

export function removeCartItem(roomId, person, itemId) {
  mutateRoom(roomId, (room) => ({
    ...room,
    carts: { ...room.carts, [person]: (room.carts[person] || []).filter((item) => item.id !== itemId) }
  }));
}

export function submitCart(roomId, logger) {
  mutateRoom(roomId, (room) => {
    const against = people[logger].partner;
    const items = room.carts[logger] || [];
    const logs = items.map((item) => ({ ...item, id: createId('log'), loggedBy: logger, against, status: 'pending', createdAt: Date.now() }));
    return {
      ...room,
      carts: { ...room.carts, [logger]: [] },
      loggedCrimes: [...logs, ...room.loggedCrimes],
      notifications: addNotice(room.notifications, { title: 'Cart list added successfully', message: `${displayName(room, logger)} submitted ${logs.length} item${logs.length === 1 ? '' : 's'}.`, target: against, type: 'crime' }),
      activities: addActivity(room.activities, `Cart list added successfully by ${displayName(room, logger)}.`, logger)
    };
  });
}

export function updatePunishmentStatus(roomId, logId, status, actor) {
  mutateRoom(roomId, (room) => {
    const crime = room.loggedCrimes.find((item) => item.id === logId);
    if (!crime) return room;
    const next = room.loggedCrimes.map((item) => {
      if (item.id !== logId) return item;
      if (status === 'claimed_completed') return { ...item, status, claimedAt: Date.now(), claimedBy: actor };
      if (status === 'completed') return { ...item, status, completedAt: Date.now(), reviewedBy: actor };
      if (status === 'meet_pending') return { ...item, status, meetPendingAt: Date.now(), reviewedBy: actor, meetNote: 'We will see.' };
      return { ...item, status };
    });
    const target = status === 'claimed_completed' ? crime.loggedBy : crime.against;
    return {
      ...room,
      loggedCrimes: next,
      notifications: addNotice(room.notifications, { title: 'Punishment update', message: `${displayName(room, actor)} updated ${crime.crimeName}.`, target, type: 'punishment' }),
      activities: addActivity(room.activities, `${displayName(room, actor)} updated ${crime.crimeName}: ${status}.`, actor)
    };
  });
}

export function giveBonus(roomId, fromSlot, toSlot, points, reason) {
  mutateRoom(roomId, (room) => ({
    ...room,
    bonus: { ...room.bonus, [toSlot]: (room.bonus[toSlot] || 0) + points },
    activities: addActivity(
      room.activities,
      `${displayName(room, fromSlot)} gave ${points} bonus point${points !== 1 ? 's' : ''} to ${displayName(room, toSlot)}${reason ? ` — ${reason}` : ''}.`,
      fromSlot
    )
  }));
}

export function redeemBonus(roomId, person, logId) {
  mutateRoom(roomId, (room) => {
    if ((room.bonus[person] || 0) <= 0) return room;
    return {
      ...room,
      bonus: { ...room.bonus, [person]: room.bonus[person] - 1 },
      loggedCrimes: room.loggedCrimes.map((item) => (item.id === logId && item.against === person ? { ...item, status: 'removed_by_bonus', removedAt: Date.now() } : item)),
      activities: addActivity(room.activities, `${displayName(room, person)} redeemed one bonus.`, person)
    };
  });
}

export function createPickupLine(roomId, payload) {
  mutateRoom(roomId, (room) => {
    const partner = people[payload.author]?.partner;
    return {
      ...room,
      pickupLines: [{ id: createId('pickup'), status: payload.type === 'quote' ? 'waiting_rating' : 'waiting_prompt', createdAt: Date.now(), ...payload }, ...room.pickupLines],
      notifications: partner ? addNotice(room.notifications, { title: '💌 New pickup line', message: `${displayName(room, payload.author)} sent you a pickup line.`, target: partner, type: 'pickup' }) : room.notifications
    };
  });
}

export function clickPickupPrompt(roomId, pickupId, actor) {
  mutateRoom(roomId, (room) => {
    const pickup = room.pickupLines.find((p) => p.id === pickupId);
    if (!pickup) return room;
    // If punchline was pre-stored at creation, reveal it instantly
    const update = pickup.punchline
      ? { status: 'waiting_rating', reply: pickup.punchline, promptedBy: actor, promptedAt: Date.now() }
      : { status: 'waiting_reply', promptedBy: actor, promptedAt: Date.now() };
    return { ...room, pickupLines: room.pickupLines.map((item) => (item.id === pickupId ? { ...item, ...update } : item)) };
  });
}

export function replyPickupLine(roomId, pickupId, reply) {
  mutateRoom(roomId, (room) => ({
    ...room,
    pickupLines: room.pickupLines.map((item) => (item.id === pickupId ? { ...item, reply, status: 'waiting_rating', repliedAt: Date.now() } : item))
  }));
}

export function ratePickupLine(roomId, pickupId, rating, actor) {
  mutateRoom(roomId, (room) => {
    const pickup = room.pickupLines.find((item) => item.id === pickupId);
    const positive = rating === 'positive';
    return {
      ...room,
      pickupLines: room.pickupLines.map((item) => (item.id === pickupId ? { ...item, rating, ratedBy: actor, status: 'rated', ratedAt: Date.now() } : item)),
      bonus: positive && pickup ? { ...room.bonus, [pickup.author]: (room.bonus[pickup.author] || 0) + 1 } : room.bonus,
      activities: positive && pickup ? addActivity(room.activities, `${displayName(room, pickup.author)} earned a pickup-line bonus.`, pickup.author) : room.activities
    };
  });
}

export function addDream(roomId, payload, actor) {
  const dream = { id: createId('dream'), updatedAt: Date.now(), ...payload };
  mutateRoom(roomId, (room) => {
    const partner = people[actor]?.partner;
    return {
      ...room,
      dreams: [dream, ...room.dreams],
      dreamHistory: [{ id: createId('history'), dreamId: dream.id, actor, field: 'goalName', oldValue: '', newValue: dream.goalName, at: Date.now() }, ...room.dreamHistory],
      notifications: partner ? addNotice(room.notifications, { title: '🌙 New dream added', message: `${displayName(room, actor)} added a new dream: "${dream.goalName}".`, target: partner, type: 'asel' }) : room.notifications
    };
  });
}

export function updateDream(roomId, dreamId, patch, actor) {
  mutateRoom(roomId, (room) => {
    const current = room.dreams.find((dream) => dream.id === dreamId);
    if (!current) return room;
    const partner = people[actor]?.partner;
    const history = Object.entries(patch)
      .filter(([field, value]) => current[field] !== value)
      .map(([field, value]) => ({ id: createId('history'), dreamId, actor, field, oldValue: current[field] || '', newValue: value, at: Date.now() }));
    return {
      ...room,
      dreams: room.dreams.map((dream) => (dream.id === dreamId ? { ...dream, ...patch, updatedAt: Date.now() } : dream)),
      dreamHistory: [...history, ...room.dreamHistory],
      notifications: (partner && history.length) ? addNotice(room.notifications, { title: '🌙 Dream updated', message: `${displayName(room, actor)} updated the dream: "${patch.goalName || current.goalName}".`, target: partner, type: 'asel' }) : room.notifications
    };
  });
}

export function updatePresence(roomId, slot) {
  if (!slot) return;
  mutateRoom(roomId, (room) => ({
    ...room,
    presence: { ...(room.presence || {}), [slot]: Date.now() }
  }));
}

export function addStory(roomId, payload) {
  mutateRoom(roomId, (room) => {
    const partner = people[payload.author]?.partner;
    return {
      ...room,
      stories: [{ id: createId('story'), createdAt: Date.now(), ...payload }, ...room.stories],
      notifications: partner ? addNotice(room.notifications, { title: '📖 New story', message: `${displayName(room, payload.author)} posted a new story.`, target: partner, type: 'story' }) : room.notifications
    };
  });
}

export function sendPanchayatMessage(roomId, actor, text, type = 'chat') {
  mutateRoom(roomId, (room) => {
    const partner = actor !== 'naatamai' ? people[actor]?.partner : null;
    return {
      ...room,
      panchayatMessages: [
        ...room.panchayatMessages,
        { id: createId('pm'), actor, text, type, createdAt: Date.now() }
      ].slice(-200),
      notifications: (partner && type === 'chat') ? addNotice(room.notifications, { title: '⚖️ Panchayat message', message: `${displayName(room, actor)} sent a message in Panchayat.`, target: partner, type: 'naatamai' }) : room.notifications
    };
  });
}

export function clearPanchayat(roomId) {
  mutateRoom(roomId, (room) => ({ ...room, panchayatMessages: [] }));
}

export function reactToStory(roomId, storyId, actor, emoji) {
  mutateRoom(roomId, (room) => ({
    ...room,
    stories: room.stories.map((story) => {
      if (story.id !== storyId) return story;
      const current = story.reactions?.[emoji] || [];
      const updated = current.includes(actor) ? current.filter((r) => r !== actor) : [...current, actor];
      return { ...story, reactions: { ...(story.reactions || {}), [emoji]: updated } };
    })
  }));
}

function mutateRoom(roomId, producer) {
  const next = producer(readLocal(roomId));
  persistRoom(roomId, next);
}

function readLocal(roomId) {
  const key = getKey(roomId);
  const oldKey = `maan-moon-room:${roomId}`;
  const raw = localStorage.getItem(key) || localStorage.getItem(oldKey);
  if (!raw) {
    const seeded = seedRoom(roomId);
    localStorage.setItem(key, JSON.stringify(seeded));
    return seeded;
  }

  try {
    const parsed = normalizeRoom(roomId, JSON.parse(raw));
    localStorage.setItem(key, JSON.stringify(parsed));
    return parsed;
  } catch {
    const seeded = seedRoom(roomId);
    localStorage.setItem(key, JSON.stringify(seeded));
    return seeded;
  }
}

async function persistRoom(roomId, room) {
  const ts = Date.now();
  const next = { ...normalizeRoom(roomId, room), id: roomId, updatedAt: ts };
  // Optimistic: write locally and notify subscribers immediately
  localStorage.setItem(getKey(roomId), JSON.stringify(next));
  localSubscribers.get(roomId)?.forEach((cb) => cb(next));
  if (db) {
    await updateDoc(doc(db, 'rooms', roomId), next).catch(() => setDoc(doc(db, 'rooms', roomId), next));
    return;
  }
  channel?.postMessage({ roomId });
}

function normalizeRoom(roomId, room = {}) {
  const seeded = seedRoom(roomId);
  const profilesByUid = normalizeProfiles(room.profilesByUid || {});
  const partnerSlots = {
    partnerA: room.partnerSlots?.partnerA || room.roomAccess?.partnerA || room.roomAccess?.maan || findUidForSlot(profilesByUid, 'partnerA'),
    partnerB: room.partnerSlots?.partnerB || room.roomAccess?.partnerB || room.roomAccess?.moon || findUidForSlot(profilesByUid, 'partnerB')
  };
  return {
    ...seeded,
    ...room,
    appName: 'maamOo',
    profilesByUid,
    partnerSlots,
    roomAccess: { partnerA: partnerSlots.partnerA, partnerB: partnerSlots.partnerB, admin: room.roomAccess?.admin || findAdminUid(profilesByUid) },
    tourSeenByUid: room.tourSeenByUid || {},
    whyMaamooQuote: {
      ...seeded.whyMaamooQuote,
      ...(room.whyMaamooQuote || {})
    },
    bonus: normalizeKeyedObject({ ...seeded.bonus, ...(room.bonus || {}) }, 0),
    stats: normalizeKeyedObject({ ...seeded.stats, ...(room.stats || {}) }, {}),
    proposals: normalizeActorList(room.proposals || seeded.proposals),
    crimeLists: {
      partnerA: [...(room.crimeLists?.partnerA || []), ...(room.crimeLists?.maan || [])].map(normalizeActorFields),
      partnerB: [...(room.crimeLists?.partnerB || []), ...(room.crimeLists?.moon || [])].map(normalizeActorFields)
    },
    carts: {
      partnerA: [...(room.carts?.partnerA || []), ...(room.carts?.maan || [])].map(normalizeActorFields),
      partnerB: [...(room.carts?.partnerB || []), ...(room.carts?.moon || [])].map(normalizeActorFields)
    },
    loggedCrimes: normalizeActorList(room.loggedCrimes || room.crimes || seeded.loggedCrimes),
    gameSessions: normalizeActorList(room.gameSessions || []),
    pickupLines: normalizeActorList(room.pickupLines || seeded.pickupLines),
    stories: normalizeActorList(room.stories || seeded.stories),
    dreams: room.dreams || seeded.dreams,
    dreamHistory: normalizeActorList(room.dreamHistory || seeded.dreamHistory),
    notifications: normalizeActorList(room.notifications || seeded.notifications),
    activities: normalizeActorList(room.activities || seeded.activities),
    presence: room.presence || {},
    panchayatMessages: (room.panchayatMessages || []).map((m) => ({ ...m, actor: m.actor === 'naatamai' ? 'naatamai' : mapPerson(m.actor) }))
  };
}

function normalizeProfiles(profiles) {
  return Object.fromEntries(
    Object.entries(profiles).map(([uid, profile]) => {
      const role = mapPerson(profile.role);
      const accountType = profile.accountType || (role === 'admin' ? 'admin' : 'partner');
      const partnerSlot = accountType === 'partner' ? profile.partnerSlot || role : null;
      return [
        uid,
        {
          ...profile,
          nickname: profile.nickname || profile.username || profile.email,
          accountType,
          partnerSlot,
          role: accountType === 'admin' ? 'admin' : partnerSlot
        }
      ];
    })
  );
}

function normalizeActorList(items) {
  return items.map(normalizeActorFields);
}

function normalizeActorFields(item) {
  if (!item || typeof item !== 'object') return item;
  const next = { ...item };
  ['actor', 'author', 'target', 'proposedBy', 'proposedFor', 'createdBy', 'editedPunishmentBy', 'loggedBy', 'against', 'claimedBy', 'reviewedBy', 'invitedBy', 'invitedFor'].forEach((field) => {
    if (next[field]) next[field] = mapPerson(next[field]);
  });
  if (Array.isArray(next.players)) next.players = next.players.map(mapPerson);
  if (next.game) next.game = normalizeActorFields(next.game);
  return next;
}

function normalizeKeyedObject(source, fallback) {
  return {
    partnerA: source.partnerA ?? source.maan ?? fallback,
    partnerB: source.partnerB ?? source.moon ?? fallback
  };
}

function mapPerson(value) {
  if (value === 'maan') return 'partnerA';
  if (value === 'moon') return 'partnerB';
  return value;
}

function getAvailablePartnerSlot(room, preferred) {
  if (preferred && !room.partnerSlots?.[preferred]) return preferred;
  if (!room.partnerSlots?.partnerA) return 'partnerA';
  if (!room.partnerSlots?.partnerB) return 'partnerB';
  throw new Error('This room already has two partner accounts. Ask admin to manage access.');
}

function findUidForSlot(profiles, slot) {
  return Object.values(profiles).find((profile) => profile.partnerSlot === slot)?.uid || null;
}

function findAdminUid(profiles) {
  return Object.values(profiles).find((profile) => profile.accountType === 'admin')?.uid || null;
}

function addAcceptedCrime(crimeLists, proposal, method) {
  const accepted = {
    id: createId('rule'),
    crimeName: proposal.crimeName,
    rule: proposal.rule,
    punishment: proposal.punishment,
    punishmentType: proposal.punishmentType,
    severity: proposal.severity,
    createdBy: proposal.proposedBy,
    editedPunishmentBy: proposal.editedPunishmentBy,
    editedPunishmentAt: proposal.editedPunishmentAt,
    acceptedAt: Date.now(),
    acceptanceMethod: method
  };
  return {
    ...crimeLists,
    [proposal.proposedFor]: [accepted, ...(crimeLists[proposal.proposedFor] || [])]
  };
}

function addNotice(notifications, payload) {
  return [{ id: createId('notice'), readBy: [], createdAt: Date.now(), ...payload }, ...notifications].slice(0, 40);
}

function addActivity(activities, text, actor) {
  return [{ id: createId('activity'), text, actor, createdAt: Date.now() }, ...activities].slice(0, 24);
}

function addHistory(history = [], actor, text) {
  return [{ actor, text, at: Date.now() }, ...history];
}

function getKey(roomId) {
  return `${storagePrefix}:${roomId}`;
}

function createId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

const LUDO_FINISH = 20;

function createGame(gameType, actor) {
  const base = gameCatalog.find((item) => item.type === gameType) || gameCatalog[0];
  return {
    ...base,
    startedBy: actor,
    moves: {},
    revealed: {},
    board: Array(9).fill(null),
    turn: actor,
    winner: null,
    resultText: '',
    targetNumber: gameType === 'loveguess' ? Math.ceil(Math.random() * 100) : gameType === 'number' ? Math.ceil(Math.random() * 5) : null,
    targetWord: gameType === 'scramble' ? ['cringe', 'cuddle', 'forever', 'silly'][Math.floor(Math.random() * 4)] : null,
    targetPair: gameType === 'memory' ? ['heart', 'ring', 'coffee', 'star'][Math.floor(Math.random() * 4)] : null,
    positions: gameType === 'ludo' ? { partnerA: 0, partnerB: 0 } : null,
    lastRoll: gameType === 'ludo' ? {} : null
  };
}

function applyGameMove(game, actor, move, firstPlayer, secondPlayer) {
  if (game.type === 'tictactoe') return applyBoardMove(game, actor, move, firstPlayer, secondPlayer);
  if (game.type === 'ludo') return applyLudoMove(game, actor, firstPlayer, secondPlayer);
  const moveValue = resolveMoveValue(game, move);
  const moves = { ...game.moves, [actor]: move };
  const revealed = { ...(game.revealed || {}), [actor]: moveValue };
  const bothPlayed = moves[firstPlayer] && moves[secondPlayer];
  let winner = null;
  let resultText = '';

  if (game.type === 'quicktap') {
    winner = actor;
    resultText = `${displayName(null, actor)} tapped first. You won`;
  } else if (bothPlayed) {
    winner = getGameWinner(game, revealed[firstPlayer], revealed[secondPlayer], firstPlayer, secondPlayer);
    resultText = winner ? `${displayName(null, winner)} won ${game.title}. ${winner === actor ? 'You won' : 'Sorry, you lose'}` : `${game.title} is a draw. Play again.`;
  }

  return {
    winner,
    revealedMove: moveValue,
    game: { ...game, moves, revealed, winner, resultText }
  };
}

function labelGameResult(room, game, winner, firstPlayer, secondPlayer) {
  if (!game.resultText) return game;
  if (!winner) return { ...game, resultText: `${game.title} is a draw. Play again.` };
  const loser = winner === firstPlayer ? secondPlayer : firstPlayer;
  return { ...game, resultText: `${displayName(room, winner)} won ${game.title}. ${displayName(room, loser)} gets: Sorry, you lose.` };
}

function applyLudoMove(game, actor, firstPlayer, secondPlayer) {
  if (game.turn !== actor) return { winner: null, revealedMove: 0, game };
  const roll = Math.floor(Math.random() * 6) + 1;
  const opponent = actor === firstPlayer ? secondPlayer : firstPlayer;
  const positions = { ...game.positions };
  positions[actor] = Math.min((positions[actor] || 0) + roll, LUDO_FINISH);
  const won = positions[actor] >= LUDO_FINISH;
  const winner = won ? actor : null;
  const resultText = won
    ? `${displayName(null, actor)} reached the finish! 🏁 Winner!`
    : '';
  return {
    winner,
    revealedMove: roll,
    game: {
      ...game,
      positions,
      lastRoll: { ...game.lastRoll, [actor]: roll },
      turn: won ? actor : opponent,
      winner,
      resultText
    }
  };
}

function applyBoardMove(game, actor, move, firstPlayer, secondPlayer) {
  const index = Number(move);
  const board = [...(game.board || Array(9).fill(null))];
  if (!Number.isInteger(index) || board[index] || game.turn !== actor) {
    return { winner: null, revealedMove: move, game };
  }
  board[index] = actor === firstPlayer ? 'X' : 'O';
  const markWinner = getTicTacToeWinner(board);
  const winner = markWinner ? (markWinner === 'X' ? firstPlayer : secondPlayer) : null;
  const draw = !winner && board.every(Boolean);
  return {
    winner,
    revealedMove: index + 1,
    game: {
      ...game,
      board,
      turn: actor === firstPlayer ? secondPlayer : firstPlayer,
      winner,
      resultText: winner ? `${displayName(null, winner)} won Tic Tac Toe. You won` : draw ? 'Tic Tac Toe is a draw. Play again.' : ''
    }
  };
}

function resolveMoveValue(game, move) {
  if (game.type === 'dice') return Math.floor(Math.random() * 6) + 1;
  if (game.type === 'cards') return Math.floor(Math.random() * 13) + 1;
  if (game.type === 'coin') return Math.random() > 0.5 ? (move === 'heads' ? 2 : 1) : (move === 'tails' ? 2 : 1);
  if (game.type === 'number' || game.type === 'loveguess') return Number(move);
  if (game.type === 'scramble') return move === game.targetWord ? 2 : 1;
  if (game.type === 'memory') return move === game.targetPair ? 2 : 1;
  return move;
}

function getGameWinner(game, firstMove, secondMove, firstPlayer, secondPlayer) {
  if (game.type === 'rps') return getRpsWinner(firstMove, secondMove, firstPlayer, secondPlayer);
  if (game.type === 'number' || game.type === 'loveguess') {
    const firstDistance = Math.abs(game.targetNumber - firstMove);
    const secondDistance = Math.abs(game.targetNumber - secondMove);
    if (firstDistance === secondDistance) return null;
    return firstDistance < secondDistance ? firstPlayer : secondPlayer;
  }
  if (firstMove === secondMove) return null;
  return firstMove > secondMove ? firstPlayer : secondPlayer;
}

function getRpsWinner(firstMove, secondMove, firstPlayer, secondPlayer) {
  if (firstMove === secondMove) return null;
  if ((firstMove === 'rock' && secondMove === 'scissors') || (firstMove === 'paper' && secondMove === 'rock') || (firstMove === 'scissors' && secondMove === 'paper')) {
    return firstPlayer;
  }
  return secondPlayer;
}

function getTicTacToeWinner(board) {
  const wins = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
  ];
  return wins.map((combo) => combo.map((index) => board[index])).find(([a, b, c]) => a && a === b && b === c)?.[0] || null;
}

function displayMove(move) {
  if (move === 1) return '1';
  if (move === 11) return 'Jack';
  if (move === 12) return 'Queen';
  if (move === 13) return 'King';
  return String(move);
}

function displayName(room, value) {
  const key = mapPerson(value);
  if (!room) return people[key]?.label || key;
  const profile = Object.values(room.profilesByUid || {}).find((item) => item.partnerSlot === key || item.role === key);
  return profile?.nickname || people[key]?.label || key;
}

function auditDisplayName(room, auditActor, actor) {
  if (typeof auditActor === 'string' && auditActor.startsWith('admin_as_')) return `Admin acting as ${displayName(room, actor)}`;
  return displayName(room, actor);
}
