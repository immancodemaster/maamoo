import { useState } from 'react';
import { Send, Wand2 } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { Button, EmptyState, Field, Glass, PageHeader, Pill, Segmented, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { readyPickup } from '../lib/readyLines.js';
import { effectiveChatStyle } from '../lib/chatStyles.js';

export default function Pickup({ onBack }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [type, setType] = useState('question');
  const [text, setText] = useState('');
  const [punchline, setPunchline] = useState('');
  const [mode, setMode] = useState('filmy');
  const [aiBusy, setAiBusy] = useState(false);
  const toRate = couple.pickupLines.filter((l) => l.target === me && ['waiting_prompt', 'waiting_rating'].includes(l.status)).length;
  const loved = couple.pickupLines.filter((l) => l.author === me && l.loved).length;

  async function ai() {
    setAiBusy(true);
    let line = '';
    try { line = (await (await import('../lib/ai.js')).suggestPickup(mode, nameOf(couple, me), nameOf(couple, partner), effectiveChatStyle(couple.profiles[me]))).slice(0, 200); }
    catch { /* ready-made below */ }
    setText(line || readyPickup(mode, text));
    setType('quote');
    setAiBusy(false);
  }

  async function send(e) {
    e.preventDefault();
    const ok = await run(() => actions.sendPickup({ type, text: text.trim().slice(0, 200), punchline: punchline.trim().slice(0, 200) }), { ok: 'Line sent 💌', xp: 3 });
    if (ok) { setText(''); setPunchline(''); }
  }

  return (
    <div className="screen">
      <PageHeader title="Pick-up lines" subtitle={`Make ${nameOf(couple, partner)} blush. Loved lines = +1 escape pass`} onBack={onBack} right={<Pill tone="rose">💘 {loved} landed</Pill>} />
      <Glass className="card" delay={0.04}>
        <form className="stack" onSubmit={send}>
          <Segmented value={type} onChange={setType} options={[{ value: 'question', label: 'Question + reveal' }, { value: 'quote', label: 'One-liner' }]} />
          <Field label={type === 'question' ? 'Question' : 'Line'}><textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder={type === 'question' ? 'Are you a Wi-Fi signal?' : 'Nee illama en phone battery kooda charge aagala.'} required /></Field>
          {type === 'question' ? <Field label="Punchline" hint="revealed when they tap"><input value={punchline} onChange={(e) => setPunchline(e.target.value)} maxLength={200} placeholder="Because I'm feeling a connection." /></Field> : null}
          <div className="ai-row">
            <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Line style">
              <option value="filmy">Filmy</option><option value="cute">Cute</option><option value="flirty">Flirty</option><option value="savage">Savage</option><option value="tanglish">Tanglish</option><option value="tamil">Tamil</option>
            </select>
            <Button type="button" variant="ghost" onClick={ai} disabled={aiBusy}><Wand2 size={16} className={aiBusy ? 'anim-spin' : ''} /> {aiBusy ? 'Writing…' : 'Line sollu'}</Button>
          </div>
          <Button type="submit" disabled={!text.trim()}><Send size={16} /> Send</Button>
        </form>
      </Glass>
      <h2 className="section-title">Inbox {toRate ? <Pill tone="rose">{toRate} to rate</Pill> : null}</h2>
      {couple.pickupLines.length === 0 ? <EmptyState emoji="💌" title="No lines yet" text="Be the first to cringe." /> : (
        <div className="stack">
          {couple.pickupLines.map((l, i) => <Line key={l.id} line={l} delay={Math.min(i, 8) * 0.04} />)}
        </div>
      )}
    </div>
  );
}

function Line({ line, delay }) {
  const { couple, me, actions } = useMaamoo();
  const run = useRunner();
  const [reply, setReply] = useState('');
  const forMe = line.target === me;
  return (
    <Glass className={`card line ${forMe ? 'line-in' : 'line-out'}`} delay={delay}>
      <div className="row between"><span className="muted small">{forMe ? `from ${nameOf(couple, line.author)}` : `to ${nameOf(couple, line.target)}`} · {timeAgo(line.createdAt)}</span>{line.status === 'rated' ? <Pill tone={line.loved ? 'rose' : ''}>{line.loved ? '💘 Loved' : '🙄 Cringe'}</Pill> : null}</div>
      <p className="line-text">{line.text}</p>
      {line.type === 'question' && line.status === 'waiting_prompt' && forMe ? <Button variant="ghost" onClick={() => run(() => actions.revealPickup(line.id))}>{line.promptLabel || 'Why?'} 👀</Button> : null}
      {line.type === 'question' && line.status === 'waiting_reply' && !forMe ? (
        <div className="row"><input className="grow" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={200} placeholder="Type the punchline" aria-label="Punchline" /><Button disabled={!reply.trim()} onClick={() => run(() => actions.replyPickup(line.id, reply.trim()))}>Reveal</Button></div>
      ) : null}
      {line.type === 'question' && line.status === 'waiting_reply' && forMe ? <p className="muted small">Waiting for the punchline…</p> : null}
      {line.punchline && line.status !== 'waiting_prompt' ? <p className="punchline pop-in">→ {line.punchline}</p> : null}
      {line.status === 'waiting_rating' && forMe ? (
        <div className="row">
          <Button className="grow" onClick={() => run(() => actions.ratePickup(line.id, true), { ok: '+1 escape pass for them', celebrate: true })}>💘 Loved it</Button>
          <Button variant="dark" className="grow" onClick={() => run(() => actions.ratePickup(line.id, false), { ok: 'Cringe noted 🙄' })}>🙄 Cringe</Button>
        </div>
      ) : null}
    </Glass>
  );
}
