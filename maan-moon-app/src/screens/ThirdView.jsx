import { useEffect, useState } from 'react';
import { nameOf } from '../lib/couple.js';
import { Button, Field, Pill, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';

export const WRITE_MS = 7 * 60000;
const ASKS = [
  'Ungala renda perayum nesikkara oru friend idha paathaanga. Avanga enna nadandhuchu nu solluvaanga?',
  'Avanga pakkathula irundhu paatha, adhu yen nadandhirukkum?',
  'Andha friend rendu perukkum enna oru chinna vazhi solluvaanga?'
];
const EMPTY = ['', '', ''];

// Seven quiet minutes of writing about a fight as a friend of both would see it.
// Nothing is saved or sent: it is gone when the sheet closes, unless one line is sent to the panchayat.
export default function ThirdView({ open, onClose }) {
  const { couple, partner, actions } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState(EMPTY);
  const [line, setLine] = useState('');
  const [start, setStart] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!open) return undefined;
    setText(EMPTY); setLine(''); setStart(Date.now()); setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);
  const left = Math.max(0, WRITE_MS - (now - start));
  const wrote = text.some((t) => t.trim());
  const close = () => { if (!wrote || window.confirm('Ezhudhinadhu save aagaadhu. Close pannalaama?')) onClose(); };
  return (
    <Sheet open={open} onClose={close} title="3rd person view">
      <div className="row between"><p className="muted small">Idhu unakku mattum. Save aagaadhu, yaarukkum pogaadhu, AI-kum pogaadhu.</p><Pill tone="lilac">{left ? `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}` : 'Podhum 👍'}</Pill></div>
      {ASKS.map((q, i) => <Field key={q} label={q}><textarea rows={3} maxLength={1500} value={text[i]} onChange={(e) => setText(text.map((t, k) => (k === i ? e.target.value : t)))} /></Field>)}
      <Field label={`${nameOf(couple, partner)}-ku oru line sollanuma?`} hint="venaam-na vidu"><input value={line} maxLength={300} placeholder="Ippo enakku puriyudhu…" onChange={(e) => setLine(e.target.value)} /></Field>
      {line.trim() ? <Button onClick={async () => { if (await run(() => actions.sendPanchayat(line.trim()), { ok: 'Andha line mattum anupiyaachu' })) onClose(); }}>Andha line mattum anupu</Button> : null}
      <Button variant="ghost" onClick={onClose}>Mudichuten</Button>
    </Sheet>
  );
}
