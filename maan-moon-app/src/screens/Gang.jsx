import { useEffect, useState } from 'react';
import { Check, Flag, Plus, Trash2, UserMinus, UserPlus, Video } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import {
  addGangRule, caseResult, createGang, dareOf, declineGangCase, deleteGang, deleteGangRule, deleteStep, doneGangCase, doneGangDare, dropInvite, GANG_MAX, GANG_MIN,
  inviteToGang, joinGang, leaveGang, loadStep, openGangCase, postStep, removeFromGang, STEP_MS, stepOf, voteGangCase, weekNow
} from '../lib/gangs.js';
import { Avatar, Button, EmptyState, Field, Glass, IconButton, PageHeader, Pill, Segmented, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import ReportSheet from '../ui/ReportSheet.jsx';
import { VideoCamera } from './Snaps.jsx';

const EMOJIS = ['🫶', '🔥', '😎', '🦁', '🍕', '🎸'];

export default function Gang({ onBack }) {
  const { couple, me, uid, gangs, go, friendships } = useMaamoo();
  const run = useRunner();
  const myName = nameOf(couple, me);
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(null);
  const gang = gangs.mine.find((g) => g.id === openId) || (gangs.mine.length === 1 && openId !== 'list' ? gangs.mine[0] : null);
  if (gang) return <GangRoom key={gang.id} gang={gang} onBack={gangs.mine.length === 1 ? onBack : () => setOpenId('list')} />;
  const noFriends = !friendships.some((f) => f.status === 'accepted');
  return (
    <div className="screen">
      <PageHeader title="Gang room" subtitle={`${GANG_MIN} to ${GANG_MAX} friends`} onBack={onBack} />
      {gangs.asked.map((g) => (
        <Glass key={g.id} className="card" tone="butter">
          <strong>{g.emoji} {g.name}</strong>
          <p className="small">{g.names[g.owner]} invites you to the gang. In it: {Object.values(g.names).join(', ')}. They will see your name.</p>
          <div className="row"><Button className="grow" onClick={() => run(() => joinGang(g.id, uid, myName), { ok: 'You joined the gang 🎉', celebrate: true })}>Join</Button><Button variant="ghost" onClick={() => run(() => dropInvite(g.id, uid), { ok: 'Invite declined' })}>No thanks</Button></div>
        </Glass>
      ))}
      {gangs.mine.map((g) => <button key={g.id} className="glass movie-home" onClick={() => setOpenId(g.id)}><span className="fold-emoji">{g.emoji}</span><span className="grow"><strong>{g.name}</strong><span className="small muted">{g.members.length} per</span></span></button>)}
      {!gangs.mine.length && !gangs.asked.length ? <EmptyState emoji="🫶" title="Bring your gang" text="Gang rules, thandanai votes and a dare every week. The gang can't see your private room." /> : null}
      <Button onClick={() => setForm({ name: '', emoji: '🫶' })}><Plus size={16} /> New gang</Button>
      {noFriends ? <Button variant="ghost" onClick={() => go('friends')}><UserPlus size={16} /> Add friends first</Button> : null}
      <Sheet open={Boolean(form)} onClose={() => setForm(null)} title="New gang">
        {form ? (
          <div className="stack">
            <Field label="Gang name"><input value={form.name} maxLength={24} placeholder="Last bench gang" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <div className="chip-wrap">{EMOJIS.map((x) => <button key={x} type="button" className={`chip ${form.emoji === x ? 'active' : ''}`} aria-pressed={form.emoji === x} onClick={() => setForm({ ...form, emoji: x })}>{x}</button>)}</div>
            <Button disabled={!form.name.trim()} onClick={async () => { if (await run(async () => { setOpenId(await createGang(uid, myName, form)); }, { ok: 'Gang ready' })) setForm(null); }}>Create</Button>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

function GangRoom({ gang, onBack }) {
  const { uid, friendships } = useMaamoo();
  const run = useRunner();
  const [part, setPart] = useState('dare');
  const [people, setPeople] = useState(false);
  const [report, setReport] = useState(null);
  const name = (u) => (u === uid ? 'You' : gang.names[u] || 'Friend');
  const owner = gang.owner === uid;
  const free = friendships.filter((f) => f.status === 'accepted').map((f) => ({ uid: f.members.find((m) => m !== uid), f })).filter((x) => !gang.members.includes(x.uid) && !gang.invited.includes(x.uid));
  const waiting = gang.cases.filter((c) => !c.off && c.about !== uid && caseResult(c) === null && c.votes[uid] === undefined).length;
  return (
    <div className="screen">
      <PageHeader title={`${gang.emoji} ${gang.name}`} subtitle={gang.members.map(name).join(', ')} onBack={onBack} right={<IconButton label="Gang people" onClick={() => setPeople(true)}><UserPlus size={18} /></IconButton>} />
      {gang.members.length < GANG_MIN ? <Glass className="card" tone="butter"><p className="small">{GANG_MIN - gang.members.length} more needed to start the gang. {gang.invited.length ? `Invites waiting: ${gang.invited.length}.` : ''}</p><Button className="sm" onClick={() => setPeople(true)}><UserPlus size={16} /> Invite friends</Button></Glass> : null}
      <Segmented value={part} onChange={setPart} options={[{ value: 'dare', label: 'Dare' }, { value: 'vote', label: 'Vote', badge: waiting }, { value: 'rules', label: 'Rules' }]} />
      {part === 'dare' ? <Dares gang={gang} name={name} /> : part === 'vote' ? <Votes gang={gang} name={name} /> : <Rules gang={gang} name={name} />}

      <Sheet open={people} onClose={() => setPeople(false)} title={`${gang.name} · ${gang.members.length}/${GANG_MAX}`}>
        <div className="stack">
          {gang.members.map((u) => (
            <div key={u} className="friend-row">
              <Avatar name={gang.names[u]} size={32} /><strong className="grow">{name(u)}{u === gang.owner ? ' 👑' : ''}</strong>
              {u !== uid ? <IconButton label={`Report ${name(u)}`} onClick={() => { setPeople(false); setReport({ uid: u, name: gang.names[u] || 'Friend', where: 'gang' }); }}><Flag size={15} /></IconButton> : null}
              {owner && u !== uid ? <IconButton label={`Remove ${name(u)}`} className="danger" onClick={() => { if (window.confirm(`Remove ${name(u)} from the gang?`)) run(() => removeFromGang(gang.id, u), { ok: 'Removed' }); }}><UserMinus size={15} /></IconButton> : null}
            </div>
          ))}
          {owner && gang.invited.length ? <div className="row between small muted"><span>Invites waiting: {gang.invited.length}</span><button className="link" onClick={() => run(async () => { for (const u of gang.invited) await dropInvite(gang.id, u); }, { ok: 'Invites cancelled' })}>Cancel</button></div> : null}
          <h3>Invite friends</h3>
          {free.length ? free.map((x) => <div key={x.uid} className="friend-row"><strong className="grow">{x.f.names?.[x.uid] || 'Friend'}</strong><Button className="sm" disabled={gang.members.length + gang.invited.length >= GANG_MAX} onClick={() => run(() => inviteToGang(gang.id, x.uid), { ok: 'Invite sent' })}>Invite</Button></div>) : <p className="muted small">No more friends to invite. Add them with a code on the Friends page.</p>}
          <Button variant="danger-ghost" onClick={() => { if (window.confirm('Leave this gang?')) run(() => leaveGang(gang, uid), { ok: 'You left the gang' }); }}>Leave gang</Button>
          {owner && gang.members.length > 1 ? <Button variant="danger-ghost" onClick={() => { if (window.confirm(`This deletes "${gang.name}" for everyone. Delete it?`)) run(() => deleteGang(gang), { ok: 'Gang deleted' }); }}><Trash2 size={16} /> Delete gang</Button> : null}
        </div>
      </Sheet>
      {report ? <ReportSheet person={report} onClose={() => setReport(null)} /> : null}
    </div>
  );
}

function Dares({ gang, name }) {
  const { uid } = useMaamoo();
  const run = useRunner();
  const week = weekNow();
  const w = gang.dares?.[week] || {};
  const done = Object.keys(w.done || {}).filter((u) => gang.members.includes(u));
  const steps = Object.keys(w.steps || {}).filter((u) => gang.members.includes(u));
  const [emoji, dare] = dareOf(gang.id, week);
  const [cam, setCam] = useState(false);
  const mine = steps.includes(uid);
  return (
    <>
      <Glass className="card">
        <div className="row between"><h2 className="section-title">This week's dare</h2><Pill tone="mint">{done.length}/{gang.members.length}</Pill></div>
        <p className="daily-q-text">{emoji} {dare}</p>
        {done.length ? <p className="muted small">✅ {done.map(name).join(', ')}</p> : null}
        {done.includes(uid) ? null : <Button onClick={() => run(() => doneGangDare(gang.id, uid, week), { ok: 'Great! ✅', celebrate: done.length + 1 === gang.members.length })}><Check size={16} /> I did it</Button>}
      </Glass>
      <Glass className="card">
        <div className="row between"><h2 className="section-title">Same step 💃</h2><Pill tone="lilac">{steps.length}/{gang.members.length}</Pill></div>
        <p className="daily-q-text">{stepOf(gang.id, week)}</p>
        <p className="muted small">Everyone does the same step for 10 seconds. Post yours to see the others.</p>
        {mine ? <div className="step-grid">{steps.map((u) => <StepVideo key={u} gangId={gang.id} week={week} who={u} label={name(u)} />)}</div> : steps.length ? <p className="small">🔒 {steps.map(name).join(', ')} potutaanga</p> : null}
        <Button variant={mine ? 'ghost' : 'primary'} onClick={() => setCam(true)}><Video size={16} /> {mine ? 'Record again' : 'Record 10 sec'}</Button>
        {mine ? <button className="link" onClick={() => run(() => deleteStep(gang.id, week, uid), { ok: 'Video deleted' })}>Delete my video</button> : null}
      </Glass>
      <VideoCamera open={cam} ms={STEP_MS} title={stepOf(gang.id, week)} onClose={() => setCam(false)} onSend={(data) => run(() => postStep(gang.id, uid, week, data), { ok: 'Step posted 💃' })} />
    </>
  );
}

function StepVideo({ gangId, week, who, label }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let on = true; loadStep(gangId, week, who).then((d) => { if (on) setSrc(d || ''); }).catch(() => { if (on) setSrc(''); }); return () => { on = false; }; }, [gangId, week, who]);
  return <figure>{src ? <video src={src} controls playsInline loop /> : <div className="snap-locked"><span className="small">{src === null ? 'Loading…' : 'Could not open'}</span></div>}<figcaption className="small">{label}</figcaption></figure>;
}

function Votes({ gang, name }) {
  const { uid } = useMaamoo();
  const run = useRunner();
  const [form, setForm] = useState(null);
  const others = gang.members.filter((u) => u !== uid);
  return (
    <>
      <Button disabled={gang.members.length < GANG_MIN} onClick={() => setForm({ about: others[0], what: '' })}><Plus size={16} /> File a case</Button>
      {gang.cases.length ? gang.cases.map((c) => {
        const result = caseResult(c);
        const mine = c.about === uid;
        const total = Object.keys(c.votes).length;
        return (
          <Glass key={c.id} className="card">
            <div className="row between small"><strong>Case on {name(c.about)}</strong><span className="muted">{c.off ? '' : result === null ? `${Math.max(1, Math.ceil((c.endsAt - Date.now()) / 3600000))}h left · ${total} vote${total === 1 ? '' : 's'}` : 'Ended'}</span></div>
            <h3>{c.what}</h3>
            {c.off ? <p className="muted small">🙏 {name(c.about)} said not for me. Let's play something else.</p>
              : result === null ? (
                mine ? <p className="muted small">The gang is voting. You can't vote on this one 😄</p>
                  : <div className="chip-wrap">{c.options.map((o, i) => <button key={o} className={`chip ${c.votes[uid] === i ? 'active' : ''}`} aria-pressed={c.votes[uid] === i} onClick={() => run(() => voteGangCase(gang.id, uid, c.id, i), { ok: 'Vote added' })}>{o}</button>)}</div>
              ) : <p><b>Thandanai:</b> {result || 'No one voted. Lucky escape!'}</p>}
            {c.done ? <Pill tone="mint">Done ✅</Pill> : null}
            {mine && !c.off && !c.done ? <div className="row">{result ? <Button className="sm" onClick={() => run(() => doneGangCase(gang.id, uid, c.id), { ok: 'Great!', celebrate: true })}>I did it</Button> : null}<Button variant="ghost" className="sm" onClick={() => run(() => declineGangCase(gang.id, uid, c.id), { ok: 'Okay, we skipped it' })}>Not for me</Button></div> : null}
          </Glass>
        );
      }) : <EmptyState emoji="🗳️" title="No cases" text="File a case on someone. The gang votes for 24 hours." />}
      <Sheet open={Boolean(form)} onClose={() => setForm(null)} title="Gang case">
        {form ? (
          <div className="stack">
            <div className="chip-wrap">{others.map((u) => <button key={u} type="button" className={`chip ${form.about === u ? 'active' : ''}`} aria-pressed={form.about === u} onClick={() => setForm({ ...form, about: u })}>{name(u)}</button>)}</div>
            <Field label="What did they do?"><input value={form.what} maxLength={80} placeholder="Came late to the plan" onChange={(e) => setForm({ ...form, what: e.target.value })} /></Field>
            <Button disabled={!form.what.trim()} onClick={async () => { if (await run(() => openGangCase(gang.id, uid, form.about, form.what), { ok: 'Voting started!' })) setForm(null); }}>Start the vote</Button>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

function Rules({ gang, name }) {
  const { uid } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState('');
  return (
    <Glass className="card">
      <h2 className="section-title">Gang rules</h2>
      {gang.rules.length ? gang.rules.map((r) => <div key={r.id} className="friend-row"><span className="grow">{r.text}<span className="muted small block">{name(r.by)}</span></span>{r.by === uid || gang.owner === uid ? <IconButton label="Delete rule" className="danger" onClick={() => run(() => deleteGangRule(gang.id, r.id))}><Trash2 size={14} /></IconButton> : null}</div>) : <p className="muted small">No rules yet. Try one like "Cancel a plan, give a treat".</p>}
      <form className="row" onSubmit={async (e) => { e.preventDefault(); if (await run(() => addGangRule(gang.id, uid, text), { ok: 'Rule added' })) setText(''); }}>
        <input className="grow" value={text} maxLength={80} placeholder="New rule" aria-label="New gang rule" onChange={(e) => setText(e.target.value)} />
        <Button type="submit" className="sm" disabled={!text.trim() || gang.rules.length >= 12}>Add</Button>
      </form>
    </Glass>
  );
}
