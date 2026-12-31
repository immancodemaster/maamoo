import { useState } from 'react';
import { Check, Gift, Plus, Send, Trash2 } from 'lucide-react';
import { isActivePunishment, nameOf, starterTemplates } from '../lib/couple.js';
import { Button, Coin, EmptyState, Field, Glass, PageHeader, Pill, Segmented, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';

const LABEL = { pending: ['Pending', 'rose'], claimed: ['Under review', 'butter'], meet_pending: ['When we meet', 'lilac'], completed: ['Done', 'mint'], removed_by_bonus: ['Escape pass used', 'mint'], declined: ['Idhu venaam', ''] };

export default function Punishments({ onBack }) {
  const { couple, me, partner, intent } = useMaamoo();
  const mine = couple.loggedCrimes.filter((l) => l.against === me);
  const review = couple.loggedCrimes.filter((l) => l.loggedBy === me && l.status === 'claimed');
  const [view, setView] = useState(['mine', 'review', 'cart'].includes(intent) ? intent : review.length ? 'review' : 'mine');
  const [giftOpen, setGiftOpen] = useState(false);

  return (
    <div className="screen">
      <PageHeader title="Thandanai" subtitle="Punishments, reviews, escape passes" onBack={onBack} right={<Button variant="ghost" className="sm" onClick={() => setGiftOpen(true)}><Gift size={16} /> Gift</Button>} />
      <Glass className="bonus-strip" delay={0.04}>
        <Coin size={28} />
        <div className="grow"><strong>{couple.bonus[me] || 0} escape pass{couple.bonus[me] === 1 ? '' : 'es'}</strong><p className="row tight small muted">1 pass = 1 skip <InfoTip title="Escape pass">Win games or pick-up lines to earn passes. Use one pass to skip one thandanai.</InfoTip></p></div>
        <div className="center"><span className="muted small">{nameOf(couple, partner)}</span><strong>{couple.bonus[partner] || 0}</strong></div>
      </Glass>
      <Segmented value={view} onChange={setView} options={[
        { value: 'mine', label: 'Against me', badge: mine.filter(isActivePunishment).length },
        { value: 'review', label: 'To review', badge: review.length },
        { value: 'cart', label: 'Repeat cases', badge: (couple.carts[me] || []).length }
      ]} />
      {view === 'mine' ? <List items={mine} empty="No thandanai 😇" /> : null}
      {view === 'review' ? <List items={couple.loggedCrimes.filter((l) => l.loggedBy === me)} empty={`File a case on ${nameOf(couple, partner)} from repeat cases.`} /> : null}
      {view === 'cart' ? <Cart /> : null}
      <GiftSheet open={giftOpen} onClose={() => setGiftOpen(false)} />
    </div>
  );
}

function List({ items, empty }) {
  const { couple, me, actions } = useMaamoo();
  const run = useRunner();
  if (!items.length) return <EmptyState emoji="🧾" title={empty} />;
  const sorted = [...items].sort((a, b) => Number(isActivePunishment(b)) - Number(isActivePunishment(a)) || b.createdAt - a.createdAt);
  return (
    <div className="stack">
      {sorted.map((l, i) => {
        const [label, tone] = LABEL[l.status] || LABEL.pending;
        const isMine = l.against === me;
        return (
          <Glass key={l.id} className={`card ${isActivePunishment(l) ? '' : 'faded'}`} delay={Math.min(i, 8) * 0.04}>
            <div className="row between"><Pill tone={tone}>{label}</Pill><span className="muted small">{isMine ? `by ${nameOf(couple, l.loggedBy)}` : `for ${nameOf(couple, l.against)}`} · {timeAgo(l.createdAt)}</span></div>
            <h3>{l.punishment}</h3>
            <p className="muted small">Thappu: {l.crimeName} · {l.punishmentType === 'offline' ? 'when we meet' : 'online'}</p>
            {isMine && ['pending', 'meet_pending'].includes(l.status) ? (
              <div className="row">
                <Button className="grow" onClick={() => run(() => actions.claimDone(l.id), { ok: 'Sent for review' })}><Check size={16} /> I did it</Button>
                <Button variant="ghost" className="grow" disabled={(couple.bonus[me] || 0) < 1} onClick={() => run(() => actions.useBonus(l.id), { ok: 'Escape pass used', celebrate: true })}><Gift size={16} /> Escape pass</Button>
              </div>
            ) : null}
            {isMine && ['pending', 'meet_pending'].includes(l.status) ? (
              <div className="row tight center-row">
                <button className="link" onClick={() => run(() => actions.declinePunishment(l.id), { ok: 'Sari, idhu venaam 👍' })}>Idhu venaam</button>
                <InfoTip title="Idhu venaam">Comfortable illa na, kaaranam solla thevai illa. Escape pass kuraiyaadhu.</InfoTip>
              </div>
            ) : null}
            {!isMine && l.status === 'claimed' ? (
              <div className="row">
                <Button className="grow" onClick={() => run(() => actions.reviewDone(l.id, true), { ok: 'Approved', xp: 5, celebrate: true })}>Yes, done ✅</Button>
                <Button variant="dark" className="grow" onClick={() => run(() => actions.reviewDone(l.id, false), { ok: 'Moved to when-we-meet' })}>Not yet 😤</Button>
              </div>
            ) : null}
          </Glass>
        );
      })}
    </div>
  );
}

function Cart() {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [custom, setCustom] = useState(false);
  const cart = couple.carts[me] || [];
  const templates = [...(couple.crimeLists[partner] || []), ...starterTemplates.filter((t) => !(couple.crimeLists[partner] || []).some((r) => r.crimeName === t.crimeName))];

  return (
    <div className="stack">
      <Glass className="card" delay={0.04}>
        <h2 className="section-title">Caught {nameOf(couple, partner)} doing…</h2>
        <p className="muted small">Their accepted rules come first. Tap to add to cart.</p>
        <div className="template-grid">
          {templates.map((t, i) => (
            <button key={`${t.crimeName}-${i}`} className="template pop-in" style={{ animationDelay: `${i * 0.03}s` }} onClick={() => run(() => actions.addToCart(t), { ok: 'Added to cart 🛒' })}>
              <Plus size={14} /><strong>{t.crimeName}</strong><span className="muted small">{t.punishment}</span>{t.id ? <Pill tone="mint">accepted rule</Pill> : null}
            </button>
          ))}
          <button className="template dashed" onClick={() => setCustom(true)}><Plus size={14} /><strong>New case</strong></button>
        </div>
      </Glass>
      <Glass className="card" delay={0.08}>
        <div className="row between"><h2 className="section-title">Cart</h2><Pill>{cart.length} item{cart.length === 1 ? '' : 's'}</Pill></div>
        {cart.length === 0 ? <p className="muted small">Empty. {nameOf(couple, partner)} is safe… for now.</p> : (
          <ul className="rule-list">
            {cart.map((c) => (
              <li key={c.id}><div className="grow"><strong>{c.crimeName}</strong><p className="small">⚖️ {c.punishment}</p></div><button className="icon-btn danger" aria-label="Remove" onClick={() => run(() => actions.removeFromCart(c.id))}><Trash2 size={16} /></button></li>
            ))}
          </ul>
        )}
        <Button disabled={!cart.length} onClick={() => run(() => actions.submitCart(), { ok: 'Case pottaachu ⚖️', xp: 5 })}><Send size={16} /> {nameOf(couple, partner)} mela Case போடு {cart.length ? `(${cart.length})` : ''}</Button>
      </Glass>
      <Sheet open={custom} onClose={() => setCustom(false)} title="New case">
        <form className="stack" onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          run(() => actions.addToCart({ crimeName: String(d.get('crimeName')).slice(0, 60), punishment: String(d.get('punishment')).slice(0, 200), punishmentType: d.get('type') }), { ok: 'Added to cart 🛒' });
          setCustom(false);
        }}>
          <Field label="Thappu"><input name="crimeName" required maxLength={60} placeholder="Didn't share fries" /></Field>
          <Field label="Thandanai"><input name="punishment" required maxLength={200} placeholder="Buy me fries. Large." /></Field>
          <Field label="Where"><select name="type"><option value="online">Online</option><option value="offline">When we meet</option></select></Field>
          <Button type="submit">Add to cart</Button>
        </form>
      </Sheet>
    </div>
  );
}

function GiftSheet({ open, onClose }) {
  const { couple, partner, actions } = useMaamoo();
  const run = useRunner();
  return (
    <Sheet open={open} onClose={onClose} title={`Gift escape pass to ${nameOf(couple, partner)} 🎁`}>
      <form className="stack" onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        run(() => actions.giftBonus(d.get('points'), String(d.get('reason') || '').slice(0, 80)), { ok: 'Escape pass sent 🎁', celebrate: true });
        onClose();
      }}>
        <Field label="Escape pass" hint="1–10"><input name="points" type="number" min="1" max="10" defaultValue="1" required /></Field>
        <Field label="Reason" hint="optional"><input name="reason" maxLength={80} placeholder="For being cute today" /></Field>
        <Button type="submit"><Gift size={16} /> Send gift</Button>
      </form>
    </Sheet>
  );
}
