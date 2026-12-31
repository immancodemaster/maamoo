import { useEffect, useRef, useState } from 'react';
import { Gavel, Send, Trash2 } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { Button, EmptyState, Glass, PageHeader, useMaamoo, useRunner } from '../ui/kit.jsx';
import { NAATAMAI_AWAY } from '../lib/readyLines.js';
import ThirdView from './ThirdView.jsx';
import { effectiveChatStyle } from '../lib/chatStyles.js';

export default function Naatamai({ onBack }) {
  const { couple, me, partner, actions, toast } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState('');
  const [viewOpen, setViewOpen] = useState(false);
  const [thinking, setThinking] = useState(false);
  const endRef = useRef(null);
  const msgs = couple.panchayat || [];

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length]);
  useEffect(() => { actions.markNotificationsRead('naatamai'); }, [actions]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const ok = await run(() => actions.sendPanchayat(text.trim().slice(0, 500)));
    if (ok) setText('');
  }

  async function judge() {
    const chat = msgs.filter((m) => m.kind === 'chat');
    if (!chat.some((m) => m.actor === me) || !chat.some((m) => m.actor === partner)) { toast('Both of you need to speak first.', 'error'); return; }
    setThinking(true);
    try {
      const convo = chat.slice(-30).map((m) => `${nameOf(couple, m.actor)}: ${m.text}`).join('\n');
      const v = await (await import('../lib/ai.js')).judgeFight(convo, nameOf(couple, me), nameOf(couple, partner), effectiveChatStyle(couple.profiles[me]));
      const verdict = [`${v.emoji || '⚖️'} ${v.summary || ''}`, v.sideA ? `${nameOf(couple, me)}: ${v.sideA}` : '', v.sideB ? `${nameOf(couple, partner)}: ${v.sideB}` : '', v.verdict ? `🤝 ${v.verdict}` : ''].filter(Boolean).join('\n');
      await actions.sendPanchayat(verdict.slice(0, 1500), 'verdict', 'naatamai');
    } catch {
      await run(() => actions.sendPanchayat(NAATAMAI_AWAY, 'verdict', 'naatamai'));
    } finally { setThinking(false); }
  }

  return (
    <div className="screen panchayat">
      <PageHeader title="Naatamai ⚖️" subtitle="AI village elder settles your fights. Fairly. Mostly." onBack={onBack}
        right={msgs.length ? <button className="icon-btn" aria-label="Clear panchayat" onClick={() => { if (window.confirm('Clear the whole panchayat chat?')) run(() => actions.clearPanchayat(), { ok: 'Cleared' }); }}><Trash2 size={16} /></button> : null} />
      <Glass className="chat" delay={0.04}>
        {msgs.length === 0 ? <EmptyState emoji="⚖️" title="Panchayat is empty" text="Both of you say your side here, then call Naatamai." /> : msgs.map((m) => (
          <div key={m.id} className={`bubble ${m.kind === 'verdict' ? 'verdict' : m.actor === me ? 'mine' : 'theirs'} pop-in`}>
            {m.kind !== 'verdict' && m.actor !== me ? <span className="who">{nameOf(couple, m.actor)}</span> : null}
            {m.kind === 'verdict' ? <span className="who">⚖️ Naatamai</span> : null}
            <span className="pre">{m.text}</span>
          </div>
        ))}
        <div ref={endRef} />
      </Glass>
      <Button variant="dark" onClick={judge} disabled={thinking}><Gavel size={16} className={thinking ? 'anim-wiggle' : ''} /> {thinking ? 'Naatamai yosikkuraar…' : 'Ask Naatamai to judge'}</Button>
      <Button variant="ghost" onClick={() => setViewOpen(true)}>👀 3rd person view (7 nimisham)</Button>
      <ThirdView open={viewOpen} onClose={() => setViewOpen(false)} />
      <form className="composer" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Your side…" aria-label="Message" />
        <button className="send" aria-label="Send" disabled={!text.trim()}><Send size={18} /></button>
      </form>
      <p className="muted tiny center">AI can be wrong. For serious problems, talk to someone you trust.</p>
    </div>
  );
}
