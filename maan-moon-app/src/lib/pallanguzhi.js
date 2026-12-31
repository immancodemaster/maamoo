// Pallanguzhi for two phones. Pits 0-6 belong to the first player, 7-13 to the second; sowing goes 0 → 13 → 0.
// Tamil Nadu rules, one round:
//   - pick up all seeds of one of your pits and sow them one by one into the next pits
//   - last seed down: pick up the next pit and go on; if it is empty, win what is in the pit after it and stop
//   - a pit that grows to exactly 4 while sowing is a "pasu": its owner takes the 4 at once
//   - nobody left on your side when it is your turn: the round is over and each keeps what is on their side
export const PITS = 14;
export const SEEDS = 5;
export const ownerOf = (pit) => (pit < 7 ? 0 : 1);

export const newBoard = () => ({ pits: Array(PITS).fill(SEEDS), won: [0, 0] });
export const legalPits = (state, side) => state.pits.map((n, i) => (n && ownerOf(i) === side ? i : -1)).filter((i) => i >= 0);

export function sow(state, start) {
  const pits = [...state.pits];
  const won = [...state.won];
  const side = ownerOf(start);
  let at = start;
  // Each lap ends or captures; the cap only guards against an endless loop.
  for (let laps = 0; laps < 200; laps += 1) {
    let hand = pits[at];
    pits[at] = 0;
    while (hand) {
      at = (at + 1) % PITS;
      pits[at] += 1;
      hand -= 1;
      if (pits[at] === 4) { won[ownerOf(at)] += 4; pits[at] = 0; }
    }
    at = (at + 1) % PITS;
    if (!pits[at]) {
      const prize = (at + 1) % PITS;
      won[side] += pits[prize];
      pits[prize] = 0;
      break;
    }
  }
  return { pits, won };
}

// After a move: who plays next, or the final count.
export function settle(state, nextSide) {
  if (legalPits(state, nextSide).length) return { ...state, over: false };
  const won = state.won.map((w, side) => w + state.pits.reduce((sum, n, i) => sum + (ownerOf(i) === side ? n : 0), 0));
  return { pits: Array(PITS).fill(0), won, over: true };
}
