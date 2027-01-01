import { useState } from 'react';
import { Globe, Smartphone } from 'lucide-react';
import { gameCatalog, isLiveGame } from '../lib/games.js';
import { nameOf } from '../lib/couple.js';
import { Button, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';
import { GAMES, KINDS, liveType } from '../arcade/list.js';

const kindOf = (type) => GAMES.find((g) => liveType(g.id) === type)?.kind;
const engineId = (type) => GAMES.find((g) => liveType(g.id) === type)?.id;
export const hereIntent = (caseId, type) => `here:${caseId}:${engineId(type)}`;

// Picks the game for a case: any game, on two phones or both on this one. change: another game for a case that has one.
export function CaseGameSheet({ proposal, open, onClose, change = false }) {
  return <Sheet open={open} onClose={onClose} title="Pick a game">{open ? <Picker proposal={proposal} onClose={onClose} change={change} /> : null}</Sheet>;
}

function Picker({ proposal, onClose, change }) {
  const { couple, me, partner, actions, go } = useMaamoo();
  const run = useRunner();
  const [word, setWord] = useState('');
  const [kind, setKind] = useState('all');
  const [picked, setPicked] = useState(null);
  const them = nameOf(couple, partner);
  const list = gameCatalog.filter((g) => (kind === 'all' || kindOf(g.type) === kind) && g.title.toLowerCase().includes(word.trim().toLowerCase()));

  async function online() {
    const ok = await run(() => (change ? actions.changeProposalGame : actions.challengeProposal)(proposal.id, picked.type), { ok: 'Game on!' });
    if (ok) { onClose(); go('games', proposal.id); }
  }
  if (picked) {
    const live = isLiveGame(picked.type);
    return (
      <div className="stack">
        <h3>{picked.emoji} {picked.title}</h3>
        {couple.demo && live ? null : (
          <>
            <Button onClick={online} busyText="Sending…"><Globe size={17} /> Online, on two phones</Button>
            <p className="muted small">{live ? `${them} gets an invite. Both play at the same time.` : `${them} can play their part later.`}</p>
          </>
        )}
        <Button variant="dark" onClick={() => { onClose(); go('games', hereIntent(proposal.id, picked.type)); }}><Smartphone size={17} /> Both on this phone</Button>
        <p className="muted small">Sit together. Works without internet too.{proposal.proposedFor === me ? ` If you win, ${them} has to say it is true.` : ''}</p>
        <button type="button" className="link" onClick={() => setPicked(null)}>Another game</button>
      </div>
    );
  }
  return (
    <div className="stack">
      <p className="row tight small muted">Win to escape <InfoTip title="Play to escape">Win and you can change or cancel the punishment. Lose and the case is accepted.</InfoTip></p>
      <input type="search" value={word} onChange={(e) => setWord(e.target.value)} placeholder="Find a game" aria-label="Find a game" />
      <div className="chip-row">{KINDS.map(([id, name]) => <button key={id} type="button" className={`chip ${kind === id ? 'active' : ''}`} aria-pressed={kind === id} onClick={() => setKind(id)}>{name}</button>)}</div>
      {list.length ? (
        <div className="game-grid case-games">
          {list.map((g) => <button key={g.type} type="button" className="glass game-tile" onClick={() => setPicked(g)}><span className="game-emoji">{g.emoji}</span><strong>{g.title}</strong></button>)}
        </div>
      ) : <p className="muted small">No game with that name.</p>}
    </div>
  );
}
