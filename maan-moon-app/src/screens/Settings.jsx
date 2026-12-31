import PushCard from '../ui/PushCard.jsx';
import { useEffect, useState } from 'react';
import { Bell, Download, Heart, LogOut, Trash2, UserX } from 'lucide-react';
import { closeRoom, deleteMyAccount, importLegacyRoom, logOut, saveUserProfile } from '../lib/account.js';
import { usesPassword } from '../lib/googleLogin.js';
import { AppLockCard } from '../ui/AppLock.jsx';
import { DownloadRoom } from './ClosedRoom.jsx';
import { nameOf, otherSlot } from '../lib/couple.js';
import { Button, EmptyState, Field, Glass, PageHeader, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { cleanRelation } from '../lib/relations.js';
import { RelationPicker, ThemePicker } from './Auth.jsx';
import { CHAT_STYLES, guessChatStyle, labelOf } from '../lib/chatStyles.js';
import { LimitsCard } from './Limits.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';

// Where a notification leads when tapped.
export const OPENS = { proposal: 'proposals', game: 'games', story: 'stories', crime: 'punishments', punishment: 'punishments', bonus: 'punishments', pickup: 'pickup', naatamai: 'naatamai', asel: 'dreams', snap: 'snaps', movie: 'movies', dailyq: 'home', ping: 'home', note: 'home', date: 'home', quest: 'quest', chat: 'chat', friends: 'friends', together: 'together' };

export function Notifications({ onBack }) {
  const { couple, me, actions, go } = useMaamoo();
  const run = useRunner();
  const list = couple.notifications.filter((n) => n.target === 'both' || n.target === me);
  const unread = list.filter((n) => !n.readBy?.includes(me)).length;
  return (
    <div className="screen">
      <PageHeader title="Notifications" subtitle={`${unread} unread`} onBack={onBack} right={unread ? <Button variant="ghost" className="sm" onClick={() => run(() => actions.markNotificationsRead())}>Mark all read</Button> : null} />
      <PushCard partnerName={nameOf(couple, otherSlot(me))} />
      {list.length === 0 ? <EmptyState emoji="🔔" title="All quiet" /> : (
        <Glass className="card" delay={0.04}>
          <ul className="notif-list">
            {list.map((n) => (
              <li key={n.id} className={n.readBy?.includes(me) ? '' : 'unread'}>
                <button className="notif-btn" onClick={() => go(OPENS[n.type] || 'home')}>
                  <Bell size={16} />
                  <span className="grow"><strong>{n.title}</strong><span className="muted small">{n.message}</span></span>
                  <span className="muted tiny">{timeAgo(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Glass>
      )}
    </div>
  );
}

// Profile changes on their way to the server, so reopening Settings right after Save shows the new choice.
const saving = new Map();

export function Settings({ onBack }) {
  const { couple, me, partner, uid, userDoc, authUser, actions, toast } = useMaamoo();
  const run = useRunner();
  const saveKey = `${couple.id}:${me}`;
  const profile = { ...couple.profiles[me], ...saving.get(saveKey) };
  const [nickname, setNickname] = useState(profile.nickname || '');
  const [theme, setTheme] = useState(profile.theme || 'rose');
  const [note, setNote] = useState(couple.loveNotes?.[me]?.text || '');
  const [danger, setDanger] = useState(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [legacyId, setLegacyId] = useState('');
  const [relation, setRelation] = useState(profile.relation || null);
  const [chatStyle, setChatStyle] = useState(profile.chatStyle || 'auto');
  const relationChanged = JSON.stringify(cleanRelation(relation)) !== JSON.stringify(profile.relation || null);

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  async function savePatch(patch) {
    const mine = { ...saving.get(saveKey), ...patch };
    const drop = () => { if (saving.get(saveKey) === mine) saving.delete(saveKey); };
    saving.set(saveKey, mine);
    try {
      const changed = await actions.updateMyProfile(patch);
      window.setTimeout(drop, 5000); // the room's own copy has it by then
      return changed;
    } catch (error) { drop(); throw error; }
  }

  async function saveProfile(e) {
    e.preventDefault();
    const clean = nickname.trim().slice(0, 24);
    if (!clean) return;
    await run(async () => {
      await saveUserProfile(uid, { nickname: clean, gender: userDoc?.gender, theme });
      await savePatch({ nickname: clean, theme });
    }, { ok: 'Profile saved' });
  }

  async function doDanger() {
    setBusy(true);
    try {
      if (danger === 'delete') await deleteMyAccount(password, couple);
      else await closeRoom(uid, couple);
    } catch (err) {
      toast(err?.code?.includes('credential') || err?.code?.includes('password') ? 'Wrong password.' : err.message, 'error');
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <PageHeader title="Settings" onBack={onBack} />

      <Glass className="card" delay={0.04}>
        <h2 className="section-title">Your profile</h2>
        <form className="stack" onSubmit={saveProfile}>
          <Field label="Nickname"><input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={24} required /></Field>
          <Field label="Colour"><ThemePicker value={theme} onChange={setTheme} /></Field>
          <Button type="submit">Save profile</Button>
        </form>
      </Glass>

      <Glass className="card" delay={0.06}>
        <h2 className="section-title">What is {nameOf(couple, partner)} to you?</h2>
        <p className="row tight small muted">Only your side <InfoTip title="Relationship">This is only your side. {nameOf(couple, partner)} sets theirs. They can be different.</InfoTip></p>
        <RelationPicker value={relation} onChange={setRelation} name={nameOf(couple, partner)} />
        <Button disabled={!cleanRelation(relation) || !relationChanged} onClick={() => run(() => savePatch({ relation: cleanRelation(relation) }), { ok: 'Relationship saved' })}>Save</Button>
      </Glass>

      <LimitsCard delay={0.065} />

      <Glass className="card" delay={0.07}>
        <h2 className="section-title">💬 Language</h2>
        <p className="row tight small muted">For questions, date cards and Naatamai <InfoTip title="Language">The app is in simple English. Pick another language and the questions, date cards and Naatamai use it. On Auto, only Naatamai and the AI change, from your phone's settings: {labelOf(guessChatStyle())}.</InfoTip></p>
        <select value={chatStyle} onChange={(e) => setChatStyle(e.target.value)} aria-label="Language">
          {CHAT_STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <Button disabled={chatStyle === (profile.chatStyle || 'auto')} onClick={() => run(() => savePatch({ chatStyle }), { ok: 'Language saved' })}>Save</Button>
      </Glass>

      <Glass className="card" delay={0.075}>
        <h2 className="section-title">Privacy</h2>
        <label className="check"><input type="checkbox" checked={Boolean(couple.hideSeen[me])} onChange={(e) => { const on = e.target.checked; run(() => actions.setHideSeen(on), { ok: on ? 'Last seen off' : 'Last seen on' }); }} /><span>Hide my last seen and online. You won&apos;t see theirs either.</span></label>
        <AppLockCard />
      </Glass>

      <Glass className="card" delay={0.08}>
        <h2 className="section-title"><Heart size={18} /> Secret love note for {nameOf(couple, partner)}</h2>
        <p className="muted small">They see a beating heart on Home until they open it.</p>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="maamOo happens when…" aria-label="Love note" />
        <Button onClick={() => run(() => actions.writeLoveNote(note), { ok: 'Note hidden 💌' })} disabled={!note.trim()}>Save note</Button>
      </Glass>

      {couple.importedFrom ? null : (
        <Glass className="card" delay={0.12}>
          <h2 className="section-title"><Download size={18} /> Import from old maamOo</h2>
          <p className="row tight small muted">From the first version <InfoTip title="Import">If you used the first version (room ID like maamoo_001), bring your stories, rules, dreams and bonus here. Do it only once.</InfoTip></p>
          <div className="row">
            <input className="grow" value={legacyId} onChange={(e) => setLegacyId(e.target.value)} placeholder="Old room ID" aria-label="Old room ID" />
            <Button variant="ghost" disabled={!legacyId.trim() || busy} onClick={async () => {
              setBusy(true);
              await run(async () => { const r = await importLegacyRoom(legacyId, couple, uid); toast(`Imported ${r.stories} stories & ${r.proposals} proposals`); }, { celebrate: true });
              setBusy(false);
            }}>Import</Button>
          </div>
        </Glass>
      )}

      <Glass className="card" delay={0.16}>
        <h2 className="section-title">Account</h2>
        <p className="muted small">Signed in as {authUser?.email} · room since {new Date(couple.createdAt).toLocaleDateString()}</p>
        <Button variant="ghost" onClick={logOut}><LogOut size={16} /> Logout</Button>
      </Glass>

      <Glass className="card" delay={0.2}>
        <h2 className="section-title">Leave maamOo</h2>
        <p className="muted small">If you unpair, the room closes right away. It is deleted after 7 days.</p>
        <DownloadRoom couple={couple} />
        <Button variant="danger-ghost" onClick={() => setDanger('unpair')}><UserX size={16} /> Unpair</Button>
        <Button variant="danger-ghost" onClick={() => setDanger('delete')}><Trash2 size={16} /> Delete my account</Button>
      </Glass>
      <p className="muted tiny center">maamOo v{import.meta.env.VITE_APP_VERSION || '2.0.0'} · made with too much cringe</p>

      <Sheet open={Boolean(danger)} onClose={() => { setDanger(null); setPassword(''); }} title={danger === 'delete' ? 'Delete account?' : 'Unpair?'}>
        <div className="stack">
          <p>{danger === 'delete'
            ? 'This permanently deletes your login, your profile, your friends list and your shared room (stories, rules, dreams, games) for both of you. This cannot be undone.'
            : `Your room with ${nameOf(couple, partner)} closes right away for both of you. For 7 days you can both download it, or open it again if you both say OK. After that everything is deleted.`}</p>
          {danger === 'delete' && usesPassword(authUser) ? <Field label="Confirm with your password"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field> : null}
          <Button variant="danger" disabled={busy || (danger === 'delete' && usesPassword(authUser) && password.length < 6)} onClick={doDanger}>{busy ? 'Wait…' : danger === 'delete' ? 'Yes, delete permanently' : 'Yes, unpair'}</Button>
        </div>
      </Sheet>
    </div>
  );
}
