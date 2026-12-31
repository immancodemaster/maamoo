import { useEffect, useState } from 'react';
import { nameOf } from '../lib/couple.js';
import { Button, Field, Pill, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';

export const WRITE_MS = 7 * 60000;
const ASKS = [
  'A friend who loves you both saw this. How would they say what happened?',
  'From the other side, why might it have happened?',
  'What small step would that friend suggest for you both?'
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
  const close = () => { if (!wrote || window.confirm('What you wrote will not be saved. Close it?')) onClose(); };
  return (
    <Sheet open={open} onClose={close} title="3rd person view">
      <div className="row between"><p className="muted small">This is only for you. It is not saved and not sent to anyone, not even the AI.</p><Pill tone="lilac">{left ? `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}` : "That's enough 👍"}</Pill></div>
      {ASKS.map((q, i) => <Field key={q} label={q}><textarea rows={3} maxLength={1500} value={text[i]} onChange={(e) => setText(text.map((t, k) => (k === i ? e.target.value : t)))} /></Field>)}
      <Field label={`Want to say one line to ${nameOf(couple, partner)}?`} hint="optional"><input value={line} maxLength={300} placeholder="Now I understand…" onChange={(e) => setLine(e.target.value)} /></Field>
      {line.trim() ? <Button onClick={async () => { if (await run(() => actions.sendPanchayat(line.trim()), { ok: 'Sent only that line' })) onClose(); }}>Send only this line</Button> : null}
      <Button variant="ghost" onClick={onClose}>I'm done</Button>
    </Sheet>
  );
}
