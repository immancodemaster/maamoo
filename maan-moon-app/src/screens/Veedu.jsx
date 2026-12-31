import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { localDay, nameOf, weekOf } from '../lib/couple.js';
import { CHORES, DAY_MOODS } from '../lib/together.js';
import { monthKey, monthName } from '../lib/small.js';
import { Button, Glass, IconButton, PageHeader, Pill, useMaamoo, useRunner } from '../ui/kit.jsx';

function AddLine({ placeholder, onAdd }) {
  const [text, setText] = useState('');
  return (
    <form className="row" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && await onAdd(text)) setText(''); }}>
      <input className="grow" value={text} maxLength={80} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" variant="ghost" className="sm" disabled={!text.trim()} aria-label="Add"><Plus size={16} /></Button>
    </form>
  );
}

// "Namma veedu": for people who live together. One tap a day, who does what, and this month's plan.
export default function Veedu({ onBack }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const them = nameOf(couple, partner);
  const { mood = {}, chores = [], plan } = couple.home;
  const day = localDay();
  const week = weekOf(day);
  const moodOf = (slot) => (mood[slot]?.day === day ? DAY_MOODS.find((m) => m.value === mood[slot].value) : null);
  const mine = moodOf(me);
  const theirs = moodOf(partner);
  const month = monthKey();
  const items = plan ? (plan.month === month ? plan.items : plan.items.filter((x) => !x.done)) : [];
  const ideas = CHORES.filter((c) => !chores.some((x) => x.name === c));
  return (
    <div className="screen">
      <PageHeader title="Namma veedu" subtitle="Onnaa irukkavangalukku" onBack={onBack} />
      <Glass className="card">
        <h2 className="section-title">Innaiku eppadi?</h2>
        <div className="cheer-row mood-row">{DAY_MOODS.map((m) => <button key={m.value} type="button" className={mine?.value === m.value ? 'on' : ''} aria-pressed={mine?.value === m.value} onClick={() => run(() => actions.setDayMood(m.value), { ok: `${m.emoji} sollaachu` })}><span>{m.emoji}</span><span className="tiny">{m.label}</span></button>)}</div>
        <p className="muted small">{theirs ? `${them}: ${theirs.emoji} ${theirs.label}` : `${them} innum sollala`}</p>
      </Glass>

      <Glass className="card">
        <h2 className="section-title">🧺 Veetu velai</h2>
        <p className="muted small">Neenga eduthukalaam. Avanga mela poda mudiyaadhu. Tick ovvoru vaaramum pudhusa.</p>
        {chores.map((c) => {
          const done = c.done?.week === week;
          return (
            <div key={c.id} className="friend-row">
              <button className={`tick-btn ${done ? 'on' : ''}`} aria-label={`${c.name} done`} aria-pressed={done} disabled={done && c.done.by !== me} onClick={() => run(() => actions.doneChore(c.id))}>{done ? <Check size={16} /> : null}</button>
              <span className="grow"><strong className={done ? 'struck' : ''}>{c.name}</strong>{done ? <span className="muted small block">{nameOf(couple, c.done.by)} pannaanga</span> : null}</span>
              {c.who === partner ? <Pill tone="rose">{them}</Pill> : <button className={`chip ${c.who === me ? 'active' : ''}`} onClick={() => run(() => actions.takeChore(c.id))}>{c.who === me ? 'Naan' : 'Naan pandren'}</button>}
              <IconButton label={`Delete ${c.name}`} className="danger" onClick={() => run(() => actions.deleteChore(c.id))}><Trash2 size={14} /></IconButton>
            </div>
          );
        })}
        {ideas.length ? <div className="chip-wrap">{ideas.map((x) => <button key={x} className="chip" onClick={() => run(() => actions.addChore(x))}>+ {x}</button>)}</div> : null}
        <AddLine placeholder="Vera velai" onAdd={(t) => run(() => actions.addChore(t))} />
      </Glass>

      <Glass className="card">
        <h2 className="section-title">🗓️ {monthName(month)} plan</h2>
        {items.length ? items.map((x) => (
          <div key={x.id} className="friend-row">
            <button className={`tick-btn ${x.done ? 'on' : ''}`} aria-label={`${x.text} done`} aria-pressed={x.done} onClick={() => run(() => actions.togglePlan(x.id))}>{x.done ? <Check size={16} /> : null}</button>
            <span className={`grow ${x.done ? 'struck' : ''}`}>{x.text}</span>
            <IconButton label={`Delete ${x.text}`} className="danger" onClick={() => run(() => actions.deletePlan(x.id))}><Trash2 size={14} /></IconButton>
          </div>
        )) : <p className="muted small">Selavu, oor, function, date… indha maasathukku enna plan?</p>}
        <AddLine placeholder="Plan add pannu" onAdd={(t) => run(() => actions.addPlan(t))} />
      </Glass>
    </div>
  );
}
