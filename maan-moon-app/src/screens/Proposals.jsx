import { useEffect, useState } from 'react';
import { ChevronDown, Edit3, Plus, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { nameOf, starterTemplates } from '../lib/couple.js';
import { Button, EmptyState, Field, Glass, PageHeader, Pill, Segmented, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { limitHit, limitLabels, limitsOf } from '../lib/limits.js';
import { readyPunishment } from '../lib/readyLines.js';
import { CaseGameSheet, hereIntent } from './Games.jsx';
import { canChangeGame, canPlayGame, getGameMeta, isKnownGame, isLiveGame } from '../lib/games.js';
import { keptResult } from '../lib/caseResults.js';
import { effectiveChatStyle } from '../lib/chatStyles.js';
import { InfoTip } from '../ui/InfoTip.jsx';

const STATUS = {
  pending: { label: 'Waiting', tone: 'butter' },
  game: { label: 'Game on', tone: 'lilac' },
  receiver_won: { label: 'Receiver won', tone: 'rose' },
  accepted: { label: 'Accepted', tone: 'mint' },
  denied: { label: 'Denied', tone: '' },
  declined: { label: 'Not for me', tone: '' }
};

export default function Proposals() {
  const { couple, me, partner } = useMaamoo();
  const forMe = couple.proposals.filter((p) => p.proposedFor === me);
  const sent = couple.proposals.filter((p) => p.proposedBy === me);
  const waiting = forMe.filter((p) => ['pending', 'receiver_won'].includes(p.status)).length;
  const open = forMe.some((p) => ['pending', 'receiver_won', 'game'].includes(p.status));
  const [view, setView] = useState(open ? 'forme' : 'sent');
  const [composeOpen, setComposeOpen] = useState(false);

  return (
    <div className="screen">
      <PageHeader title="Cases ⚖️" subtitle={`Between you and ${nameOf(couple, partner)}`} right={<Button onClick={() => setComposeOpen(true)} className="sm"><Plus size={16} /> File a case</Button>} />
      <Segmented value={view} onChange={setView} options={[
        { value: 'forme', label: 'For me', badge: waiting },
        { value: 'sent', label: 'Sent' },
        { value: 'rules', label: 'Rule book' }
      ]} />
      {view === 'rules' ? <RuleBook /> : (
        <div className="stack">
          {(view === 'forme' ? forMe : sent).length === 0
            ? <EmptyState emoji={view === 'forme' ? '😇' : '📝'} title={view === 'forme' ? 'No cases on you' : 'No cases yet'} text={view === 'forme' ? 'All clear 😇' : 'If they break a rule, file a case with a cute thandanai.'} action={view === 'sent' ? <Button onClick={() => setComposeOpen(true)}><Plus size={16} /> File a case</Button> : null} />
            : (view === 'forme' ? forMe : sent).map((p, i) => <ProposalCard key={p.id} proposal={p} delay={i * 0.04} />)}
        </div>
      )}
      <Sheet open={composeOpen} onClose={() => setComposeOpen(false)} title={`File a case on ${nameOf(couple, partner)}`}>
        <ComposeProposal onDone={() => { setComposeOpen(false); setView('sent'); }} />
      </Sheet>
    </div>
  );
}

// A half-typed case survives closing the sheet (kept in memory, one per room and person).
const drafts = new Map();

export function ComposeProposal({ onDone, initial }) {
  const { couple, me, partner, actions, toast } = useMaamoo();
  const run = useRunner();
  const draftKey = `${couple.id}:${me}${initial ? ':chat' : ''}`; // one started from a chat message is its own draft
  const [form, setForm] = useState(() => (!initial && drafts.get(draftKey)) || { crimeName: '', rule: '', punishment: '', punishmentType: 'online', severity: 'minor', ...initial });
  useEffect(() => { drafts.set(draftKey, form); }, [draftKey, form]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMode, setAiMode] = useState('funny');
  const [more, setMore] = useState(false);
  const avoid = limitsOf(couple, partner);
  const hit = limitHit(avoid, form.crimeName, form.rule, form.punishment);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const picked = starterTemplates.find((t) => t.crimeName === form.crimeName);

  // AI first; when it is off or offline, a ready-made one. Never an error.
  async function suggest() {
    setAiBusy(true);
    let text = '';
    if (form.crimeName.trim()) {
      try { text = (await (await import('../lib/ai.js')).suggestPunishment(form.crimeName, form.rule, aiMode, effectiveChatStyle(couple.profiles[me]), limitLabels(avoid))).slice(0, 160); } catch { /* ready-made below */ }
    }
    if (!text || limitHit(avoid, text)) text = readyPunishment(aiMode, avoid, form.punishment) || '';
    if (text) setForm((f) => ({ ...f, punishment: text }));
    else toast('No ready-made ones left for this list. Type your own.', 'error');
    setAiBusy(false);
  }

  async function submit(e) {
    e.preventDefault();
    const ok = await run(() => actions.propose({
      crimeName: form.crimeName.trim().slice(0, 60), rule: (form.rule.trim() || `Not allowed from now on: ${form.crimeName.trim()}`).slice(0, 200),
      punishment: form.punishment.trim().slice(0, 200), punishmentType: form.punishmentType, severity: form.severity
    }), { ok: 'Proposal sent', xp: 5 });
    if (ok) { drafts.delete(draftKey); onDone?.(); }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="chip-wrap">
        {starterTemplates.map((t) => (
          <button type="button" key={t.crimeName} className={`chip ${picked === t ? 'active' : ''}`} aria-pressed={picked === t} onClick={() => setForm((f) => ({ ...f, ...t }))}>{t.crimeName}</button>
        ))}
      </div>
      <Field label="What did they do?"><input value={form.crimeName} onChange={set('crimeName')} maxLength={60} placeholder="Tap one above, or type here" required /></Field>
      <Field label="Thandanai">
        <textarea value={form.punishment} onChange={set('punishment')} maxLength={200} rows={2} placeholder="Send one sweet voice note" required />
      </Field>
      <Button type="button" variant="ghost" onClick={suggest} disabled={aiBusy}><Wand2 size={16} className={aiBusy ? 'anim-spin' : ''} /> {aiBusy ? 'Thinking…' : 'Another thandanai'}</Button>
      <button type="button" className="link" aria-expanded={more} onClick={() => setMore((v) => !v)}>More options <ChevronDown size={16} className={more ? 'flip' : ''} /></button>
      {more ? (
        <div className="stack">
          <Field label="The rule" hint="optional"><input value={form.rule} onChange={set('rule')} maxLength={200} placeholder="Use my nickname, not bro" /></Field>
          <Field label="Thandanai style">
            <select value={aiMode} onChange={(e) => setAiMode(e.target.value)}>
              <option value="funny">Funny</option><option value="romantic">Romantic</option><option value="savage">Savage</option><option value="soft">Soft</option>
            </select>
          </Field>
          <div className="row">
            <Field label="Where">
              <select value={form.punishmentType} onChange={set('punishmentType')}><option value="online">Online</option><option value="offline">When we meet</option></select>
            </Field>
            <Field label="Severity">
              <select value={form.severity} onChange={set('severity')}><option value="minor">Minor</option><option value="medium">Medium</option><option value="major">Major</option></select>
            </Field>
          </div>
        </div>
      ) : null}
      {limitLabels(avoid).length ? <p className="muted small">{nameOf(couple, partner)} said no to: {limitLabels(avoid).join(' · ')}</p> : null}
      {hit ? <p className="error" role="alert">This is on their "Not for me" list: {hit}. Try another one.</p> : null}
      <Button type="submit" disabled={Boolean(hit)}><Sparkles size={16} /> File a case · +5 XP</Button>
    </form>
  );
}

export function ProposalCard({ proposal: p, delay = 0 }) {
  const { couple, me, partner, actions, go } = useMaamoo();
  const run = useRunner();
  const [chooser, setChooser] = useState(false);
  const [edit, setEdit] = useState(p.punishment);
  const isReceiver = p.proposedFor === me;
  const st = STATUS[p.status] || STATUS.pending;
  // A settled case shows its game as one line, unless it only just finished.
  const closed = ['accepted', 'denied'].includes(p.status) && Date.now() - (p.game?.finishedAt || 0) > 10 * 60000;

  return (
    <Glass className="card" delay={delay}>
      <div className="row between">
        <Pill tone={st.tone}>{st.label}</Pill>
        <span className="muted small">{nameOf(couple, p.proposedBy)} → {nameOf(couple, p.proposedFor)} · {timeAgo(p.createdAt)}</span>
      </div>
      <h3>{p.crimeName}</h3>
      {p.rule ? <p className="muted">{p.rule}</p> : null}
      <div className="punish"><span>⚖️</span><strong>{p.punishment}</strong><Pill>{p.punishmentType === 'offline' ? 'when we meet' : 'online'}</Pill></div>

      {closed && p.game?.finished ? (
        <p className="small muted">{getGameMeta(p.game.type).emoji} {p.game.winner ? `${p.game.winner === me ? 'You' : nameOf(couple, p.game.winner)} won ${p.game.title}` : `${p.game.title}: draw`}</p>
      ) : p.claim ? null : p.game?.finished && p.game.here ? (
        <p className="small">{getGameMeta(p.game.type).emoji} {p.game.winner === me ? 'You' : nameOf(couple, p.game.winner)} won {p.game.title} on one phone</p>
      ) : p.game && !isKnownGame(p.game.type) && !p.game.finished ? (
        <p className="small muted">{p.game.title} is no longer in the app. {isReceiver ? 'Pick another game.' : `${nameOf(couple, p.proposedFor)} can pick another game.`}</p>
      ) : p.game && (p.status === 'game' || p.game.finished) && isKnownGame(p.game.type) ? (
        <Button onClick={() => go('games', p.id)}>{getGameMeta(p.game.type).emoji} {p.game.finished ? 'See the result' : isLiveGame(p.game.type) ? `Play ${p.game.title} live` : canPlayGame(p.game, me) ? `Your move in ${p.game.title}` : `Open ${p.game.title}`}</Button>
      ) : null}
      {keptResult(couple.id, p.id) ? <p className="small muted">You played this on one phone. The result is saved when you have internet.</p>
        : p.claim ? (p.claim.by === me
          ? <p className="small muted">You won {getGameMeta(p.claim.type).title} on one phone. Waiting for {nameOf(couple, partner)} to say it is true.</p>
          : (
            <div className="win-box">
              <strong>{nameOf(couple, p.claim.by)} says they won {getGameMeta(p.claim.type).title} on one phone. True?</strong>
              <div className="row">
                <Button className="grow" busyText="Saving…" onClick={() => run(() => actions.answerClaim(p.id, true), { ok: 'Okay' })}>Yes, true</Button>
                <Button variant="ghost" className="grow" busyText="Saving…" onClick={() => run(() => actions.answerClaim(p.id, false), { ok: 'Play once more' })}>No, play again</Button>
              </div>
            </div>
          )) : p.status === 'game' && p.game && !p.game.finished ? (
          <div className="row tight center-row">
            {isKnownGame(p.game.type) ? <button type="button" className="link" onClick={() => go('games', hereIntent(p.id, p.game.type))}>Play on this phone</button> : null}
            {canChangeGame(p, me) ? <button type="button" className="link" onClick={() => setChooser(true)}>Pick another game</button> : null}
          </div>
        ) : null}

      {isReceiver && p.status === 'pending' ? (
        <div className="row">
          <Button className="grow" busyText="Sending…" onClick={() => run(() => actions.acceptProposal(p.id), { ok: 'Accepted. It is in your thandanai list', xp: 20, celebrate: true })}>Accept</Button>
          <Button variant="dark" className="grow" onClick={() => setChooser(true)}>Play to escape</Button>
        </div>
      ) : null}
      {isReceiver && p.status === 'pending' ? (
        <div className="row tight center-row">
          <button className="link" onClick={() => run(() => actions.declineProposal(p.id), { ok: 'Okay, we skipped it 👍' })}>Not for me</button>
          <InfoTip title="Not for me">Not comfortable? You don't have to say why. You lose no XP and no escape pass.</InfoTip>
        </div>
      ) : null}

      {isReceiver && p.status === 'receiver_won' ? (
        <div className="win-box">
          <strong>🏆 You won! Choose the twist:</strong>
          <Field label="Change the thandanai"><input value={edit} onChange={(e) => setEdit(e.target.value)} maxLength={200} /></Field>
          <div className="row wrap">
            <Button className="grow" busyText="Sending…" onClick={() => run(() => actions.acceptProposal(p.id), { ok: 'Accepted. It is in your thandanai list', xp: 20, celebrate: true })}>Accept original</Button>
            <Button variant="ghost" className="grow" disabled={!edit.trim() || edit.trim() === p.punishment} busyText="Sending…" onClick={() => run(() => actions.acceptProposal(p.id, edit), { ok: 'Changed and accepted. It is in your thandanai list', xp: 20, celebrate: true })}><Edit3 size={15} /> Accept edited</Button>
            <Button variant="danger" className="grow" onClick={() => run(() => actions.denyProposal(p.id), { ok: 'Denied with dramatic dignity' })}>Deny</Button>
          </div>
        </div>
      ) : null}

      {!isReceiver && p.status === 'pending' ? <p className="muted small">Waiting for {nameOf(couple, p.proposedFor)} to accept or play</p> : null}
      {!isReceiver && p.status === 'receiver_won' ? <p className="muted small">{nameOf(couple, p.proposedFor)} won the game and is deciding your fate 😬</p> : null}

      <CaseGameSheet proposal={p} open={chooser} onClose={() => setChooser(false)} change={p.status === 'game'} />
    </Glass>
  );
}

function RuleBook() {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const sections = [[me, `${nameOf(couple, me)}'s rules (you follow)`], [partner, `${nameOf(couple, partner)}'s rules`]];
  return (
    <div className="stack">
      {sections.map(([slot, title]) => (
        <Glass key={slot} className="card">
          <h2 className="section-title">{title}</h2>
          {(couple.crimeLists[slot] || []).length === 0 ? <p className="muted small">No accepted rules yet.</p> : (
            <ul className="rule-list">
              {couple.crimeLists[slot].map((r) => (
                <li key={r.id}>
                  <div className="grow"><strong>{r.crimeName}</strong><p className="muted small">{r.rule}</p><p className="small">⚖️ {r.punishment}</p></div>
                  {slot === me && r.createdBy !== me ? <button className="link" aria-label={`Remove rule: ${r.crimeName}`} onClick={() => run(() => actions.deleteRule(slot, r.id), { ok: 'Rule removed 👍' })}>Remove</button> : null}
                  {r.createdBy === me ? <button className="icon-btn danger" aria-label={`Delete rule ${r.crimeName}`} onClick={() => run(() => actions.deleteRule(slot, r.id), { ok: 'Rule deleted' })}><Trash2 size={16} /></button> : null}
                </li>
              ))}
            </ul>
          )}
        </Glass>
      ))}
    </div>
  );
}
