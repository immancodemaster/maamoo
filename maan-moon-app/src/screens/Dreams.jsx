import { useState } from 'react';
import { Edit3, Lock, Plus, Trash2, Unlock } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { Button, EmptyState, Field, Glass, PageHeader, Pill, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';

let unlockedThisSession = false;

async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function Dreams({ onBack }) {
  const { couple, actions, toast } = useMaamoo();
  const run = useRunner();
  const [unlocked, setUnlocked] = useState(unlockedThisSession || !couple.aselLock);
  const [pin, setPin] = useState('');
  const [editing, setEditing] = useState(null);
  const [lockSheet, setLockSheet] = useState(false);

  async function unlock(e) {
    e.preventDefault();
    if ((await hashPin(pin, couple.id)) === couple.aselLock?.hash) { unlockedThisSession = true; setUnlocked(true); }
    else { toast('Wrong PIN 🙅', 'error'); setPin(''); }
  }

  if (!unlocked) {
    return (
      <div className="screen">
        <PageHeader title="ASEL corner 🌙" subtitle="Future dreams, locked with your room PIN" onBack={onBack} />
        <Glass className="card center lock-card" delay={0.05}>
          <Lock size={36} className="anim-wiggle-slow" />
          <form className="stack" onSubmit={unlock}>
            <input className="code-input" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••" aria-label="PIN" />
            <Button type="submit" disabled={pin.length < 4}>Unlock</Button>
          </form>
          <p className="muted small">Forgot it? Ask your partner — the PIN is shared by both of you.</p>
        </Glass>
      </div>
    );
  }

  return (
    <div className="screen">
      <PageHeader title="ASEL corner 🌙" subtitle="Dreams you build together" onBack={onBack}
        right={<button className="icon-btn" aria-label="PIN lock settings" onClick={() => setLockSheet(true)}>{couple.aselLock ? <Lock size={16} /> : <Unlock size={16} />}</button>} />
      <Button onClick={() => setEditing({})}><Plus size={16} /> Add a dream · +10 XP</Button>
      {couple.dreams.length === 0 ? <EmptyState emoji="🏡" title="No dreams yet" text="A house? A trip? A dog named Biscuit? Write it down." /> : (
        <div className="stack">
          {couple.dreams.map((d, i) => (
            <Glass key={d.id} className="card dream" delay={Math.min(i, 8) * 0.05}>
              <div className="row between"><Pill tone="lilac">{d.timePeriod || 'someday'}</Pill><span className="row tight">
                <button className="icon-btn" aria-label="Edit dream" onClick={() => setEditing(d)}><Edit3 size={15} /></button>
                <button className="icon-btn danger" aria-label="Delete dream" onClick={() => { if (window.confirm('Delete this dream?')) run(() => actions.deleteDream(d.id), { ok: 'Dream removed' }); }}><Trash2 size={15} /></button>
              </span></div>
              <h3>{d.goalName}</h3>
              {d.notes ? <p className="pre">{d.notes}</p> : null}
              <div className="row wrap small">{d.location ? <Pill>📍 {d.location}</Pill> : null}{d.occupation ? <Pill>💼 {d.occupation}</Pill> : null}</div>
              <p className="muted tiny">Updated {timeAgo(d.updatedAt)}{d.createdBy ? ` · started by ${nameOf(couple, d.createdBy)}` : ''}</p>
            </Glass>
          ))}
        </div>
      )}

      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit dream' : 'New dream'}>
        {editing ? (
          <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(['goalName', 'timePeriod', 'location', 'occupation', 'notes'].map((k) => [k, String(new FormData(e.currentTarget).get(k) || '').trim().slice(0, k === 'notes' ? 1000 : 80)]));
            run(() => (editing.id ? actions.updateDream(editing.id, f) : actions.addDream(f)), { ok: editing.id ? 'Dream updated' : 'Dream added 🌙', xp: editing.id ? undefined : 10, celebrate: !editing.id });
            setEditing(null);
          }}>
            <Field label="Dream"><input name="goalName" defaultValue={editing.goalName} required placeholder="Our own house" /></Field>
            <div className="row"><Field label="When"><input name="timePeriod" defaultValue={editing.timePeriod} placeholder="2028" /></Field><Field label="Where"><input name="location" defaultValue={editing.location} placeholder="Thanjavur" /></Field></div>
            <Field label="Work / role" hint="optional"><input name="occupation" defaultValue={editing.occupation} placeholder="Dev & Nurse" /></Field>
            <Field label="Notes"><textarea name="notes" rows={4} defaultValue={editing.notes} placeholder="Plants, late-night tea, big windows…" /></Field>
            <Button type="submit">{editing.id ? 'Save' : 'Add dream'}</Button>
          </form>
        ) : null}
      </Sheet>

      <Sheet open={lockSheet} onClose={() => setLockSheet(false)} title="Room PIN">
        <form className="stack" onSubmit={async (e) => {
          e.preventDefault();
          const p = String(new FormData(e.currentTarget).get('pin') || '');
          if (p && !/^\d{4,6}$/.test(p)) { toast('PIN must be 4–6 digits', 'error'); return; }
          await run(async () => actions.setAselLock(p ? await hashPin(p, couple.id) : null), { ok: p ? 'PIN set 🔒' : 'Lock removed' });
          setLockSheet(false);
        }}>
          <p className="row tight small muted">Shared PIN <InfoTip title="Room PIN">You both use the same PIN. Leave it empty to remove the lock. It keeps others out on a shared phone, but it is not encryption.</InfoTip></p>
          <input className="code-input" name="pin" type="password" inputMode="numeric" maxLength={6} placeholder="New PIN" aria-label="New PIN" />
          <Button type="submit">Save</Button>
        </form>
      </Sheet>
    </div>
  );
}
