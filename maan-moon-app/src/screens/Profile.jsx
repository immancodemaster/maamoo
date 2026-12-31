import { useState } from 'react';
import { Camera, Flag, MessageCircle, Settings as Cog, Trash2 } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { currentStreak, levelInfo, nameOf } from '../lib/couple.js';
import { makeAvatar, MAX_BIO, saveBio, savePhoto } from '../lib/profile.js';
import { Button, Field, Flame, Glass, PageHeader, Pill, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import PersonAvatar from '../ui/PersonAvatar.jsx';
import { PhotoCamera } from './Snaps.jsx';

// My own profile: photo, bio, and what chat notifications may show.
export default function Profile({ onBack }) {
  const { uid, couple, me, partner, userDoc, social, go } = useMaamoo();
  const run = useRunner();
  const name = nameOf(couple, me);
  const card = social.myCard;
  const [camera, setCamera] = useState(false);
  const [draft, setDraft] = useState(null); // null = showing what is saved
  const bio = draft ?? card?.bio ?? '';
  const lvl = levelInfo(couple.stats[me]?.xp || 0);
  return (
    <div className="screen">
      <PageHeader title="My profile" subtitle={`${nameOf(couple, partner)} and your friends can see this`} onBack={onBack} />
      <Glass className="card profile-card" delay={0.04}>
        <button type="button" className="dp-btn" aria-label="Change photo" onClick={() => setCamera(true)}>
          <PersonAvatar photo={card?.photo} name={name} tone="ink" size={120} />
          <span className="dp-cam"><Camera size={18} /></span>
        </button>
        <h2>{name}</h2>
        <span className="row tight"><Pill tone="lilac">LV {lvl.level} · {lvl.title}</Pill><span className="small"><Flame size={14} /> {currentStreak(couple.stats.streak)}</span></span>
        {card?.photo ? <Button variant="ghost" className="sm" onClick={() => run(() => savePhoto(uid, name, null), { ok: 'Photo removed' })}><Trash2 size={15} /> Remove photo</Button> : null}
      </Glass>
      <Glass className="card" delay={0.08}>
        <Field label="Bio" hint={`${bio.length}/${MAX_BIO}`}><textarea rows={3} value={bio} onChange={(e) => setDraft(e.target.value)} maxLength={MAX_BIO} placeholder="One line about you" /></Field>
        <Button disabled={draft === null || draft.trim() === (card?.bio || '')} onClick={async () => { if (await run(() => saveBio(uid, name, bio), { ok: 'Bio saved' })) setDraft(null); }}>Save</Button>
        <Button variant="ghost" onClick={() => go('settings')}><Cog size={16} /> Change name, colour</Button>
      </Glass>
      <Glass className="card" delay={0.12}>
        <h2 className="section-title">Chat notification</h2>
        <label className="check"><input type="checkbox" checked={userDoc?.pushPreview === true} onChange={(e) => { const on = e.target.checked; run(() => updateDoc(doc(db, 'users', uid), { pushPreview: on }), { ok: on ? 'Message text will show' : 'Message text is hidden' }); }} /><span>Show the message on my lock screen. If off, it only says "New message".</span></label>
      </Glass>
      <PhotoCamera open={camera} onClose={() => setCamera(false)} title="Profile photo" extra={<p className="muted tiny center">Only the middle square of the photo will show.</p>}
        onSend={(data) => run(async () => savePhoto(uid, name, await makeAvatar(data)), { ok: 'Photo changed' })} />
    </div>
  );
}

// Someone else's profile, opened from the chat.
export function PersonSheet({ person, onClose, onReport }) {
  const { couple, partner } = useMaamoo();
  const c = person.card;
  const xp = c?.xp ?? (person.kind === 'couple' ? couple.stats[partner]?.xp : 0) ?? 0;
  return (
    <Sheet open onClose={onClose} title={person.name}>
      <div className="profile-card">
        <PersonAvatar photo={c?.photo} name={person.name} size={160} />
        <span className="row tight"><Pill tone="lilac">LV {levelInfo(xp).level}</Pill><span className="small"><Flame size={14} /> {c?.streak || 0}</span></span>
        {c?.bio ? <p className="pre center">{c.bio}</p> : null}
      </div>
      <Button onClick={onClose}><MessageCircle size={16} /> Message</Button>
      {onReport ? <Button variant="danger-ghost" onClick={onReport}><Flag size={16} /> Block / Report</Button> : null}
    </Sheet>
  );
}
