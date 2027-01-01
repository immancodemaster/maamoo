// A case played on one phone can end without internet. Its result waits on this phone until it can be saved.
const KEY = (coupleId) => `maamoo_case_results_${coupleId}`;
const read = (id) => { try { const l = JSON.parse(localStorage.getItem(KEY(id))); return Array.isArray(l) ? l : []; } catch { return []; } };
const write = (id, list) => { try { if (list.length) localStorage.setItem(KEY(id), JSON.stringify(list)); else localStorage.removeItem(KEY(id)); } catch { /* storage off */ } };

export function keepCaseResult(coupleId, r) { write(coupleId, [...read(coupleId).filter((x) => x.caseId !== r.caseId), r]); }
export const keptResult = (coupleId, caseId) => read(coupleId).find((r) => r.caseId === caseId) || null;

let busy = false;
// Saves everything that waits. Resolves to false when something has to wait longer.
export async function sendCaseResults(coupleId, actions) {
  if (busy) return false;
  busy = true;
  try {
    for (const r of read(coupleId)) {
      await actions.playedCaseHere(r.caseId, r.type, r.winner, r.score);
      write(coupleId, read(coupleId).filter((x) => x.caseId !== r.caseId));
    }
    return true;
  } catch { return false; } finally { busy = false; }
}
