// Solo try mode: the demo room runs the real actions on a local copy, and maamOo Bot answers.
import { describe, expect, it } from 'vitest';
import { makeActions } from '../src/lib/couple.js';
import { applyDemoChange, BOT, createDemoCouple, nextBotStep, setPath } from '../src/lib/demo.js';

function localRoom() {
  let room = createDemoCouple('user1', { nickname: 'Imman', theme: 'rose' });
  const store = {
    mutate: async (producer) => { const next = applyDemoChange(room, producer); if (!next) return false; room = next; return true; },
    setField: async (path, value) => { room = setPath(room, path, value); }
  };
  return { get: () => room, me: makeActions(room.id, 'partnerA', store), bot: makeActions(room.id, BOT, store) };
}

async function botReplies(r, max = 20) {
  for (let i = 0; i < max; i += 1) {
    const step = nextBotStep(r.get());
    if (!step) return;
    await step.run(r.bot);
  }
}

describe('demo room', () => {
  it('starts with a case from the bot waiting for the user', () => {
    const c = createDemoCouple('user1', { nickname: 'Imman' });
    expect(c.slots.partnerB).toBeTruthy();
    expect(c.proposals[0].proposedFor).toBe('partnerA');
    expect(nextBotStep(c)).toBeNull();
  });

  it('bot accepts a case the user files', async () => {
    const r = localRoom();
    await r.me.propose({ crimeName: 'Late reply', rule: 'Reply soon', punishment: '3 voice notes' });
    await botReplies(r);
    const p = r.get().proposals.find((x) => x.crimeName === 'Late reply');
    expect(p.status).toBe('accepted');
    expect(r.get().crimeLists[BOT].length).toBe(1);
  });

  it('bot plays its move in a casual game until it ends', async () => {
    const r = localRoom();
    await r.me.inviteGame('rps');
    await r.me.playCasualMove(r.get().gameSessions[0].id, 'rock');
    await botReplies(r);
    expect(r.get().gameSessions[0].game.finished).toBe(true);
  });

  it('bot plays tic tac toe turns', async () => {
    const r = localRoom();
    await r.me.inviteGame('tictactoe');
    for (let i = 0; i < 9 && !r.get().gameSessions[0].game.finished; i += 1) {
      const g = r.get().gameSessions[0].game;
      if (g.turn === 'partnerA') await r.me.playCasualMove(r.get().gameSessions[0].id, String(g.board.findIndex((v) => !v)));
      await botReplies(r, 1);
    }
    expect(r.get().gameSessions[0].game.finished).toBe(true);
  });

  it('bot does its punishment and rates pick-up lines', async () => {
    const r = localRoom();
    await r.me.addToCart({ crimeName: 'Seen-zoned me', punishment: 'Buy snacks' });
    await r.me.submitCart();
    await r.me.sendPickup({ type: 'line', text: 'Nee illama coffee kooda bitter' });
    await botReplies(r);
    expect(r.get().loggedCrimes[0].status).toBe('claimed');
    expect(r.get().pickupLines[0].status).toBe('rated');
    expect(r.get().bonus.partnerA).toBe(1);
  });

  it('local fields (tour seen, presence) update without Firestore', async () => {
    const r = localRoom();
    await r.me.markTourSeen('user1');
    await r.me.touchPresence();
    expect(r.get().tourSeen.user1).toBe(true);
    expect(r.get().presence.partnerA).toBeGreaterThan(0);
  });
});
