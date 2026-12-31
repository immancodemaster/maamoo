import { useState } from 'react';
import { blockFriend, reportFriend, REPORT_REASONS } from '../lib/friends.js';
import { Button, Field, Sheet, useMaamoo, useRunner } from './kit.jsx';

// person = { uid, name, where: 'friends' | 'chat' | 'story' | 'gang', messages? }
export default function ReportSheet({ person, onClose, onBlocked }) {
  const { authUser } = useMaamoo();
  const run = useRunner();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const ok = await run(async () => {
      await reportFriend(authUser.uid, { about: person.uid, name: person.name, where: person.where, reason, note, messages: person.messages });
      if (block) await blockFriend(authUser.uid, person.uid, person.name);
    }, { ok: block ? 'Report + block aachu' : 'Report anupiyaachu' });
    setBusy(false);
    if (ok) { if (block) onBlocked?.(); onClose(); }
  };
  return (
    <Sheet open onClose={onClose} title={`Report ${person.name}`}>
      <p className="muted small">Idhu namma team-ku mattum pogum. {person.name}-ku theriyaadhu.</p>
      <div className="chip-wrap">{REPORT_REASONS.map((r) => <button key={r.value} type="button" className={`chip ${reason === r.value ? 'active' : ''}`} aria-pressed={reason === r.value} onClick={() => setReason(r.value)}>{r.label}</button>)}</div>
      <Field label="Enna nadandhuchu?" hint="optional"><textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      {person.messages?.length ? <p className="muted small">{person.messages.length} message report kooda pogum.</p> : null}
      <label className="check"><input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} /><span>Block-um pannu</span></label>
      <p className="muted tiny">Bayama irundha 112 (emergency), 181 (women helpline), illa 1930 (cyber crime) call pannunga.</p>
      <Button variant="danger" disabled={!reason || busy} onClick={send}>{busy ? 'Anupudhu…' : 'Report anupu'}</Button>
    </Sheet>
  );
}
