import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Eye, Plus, Send, Trash2, X } from 'lucide-react';
import { deleteMoment, liveStories, loadMoment, markSeen, MAX_STORY_TEXT, postMoment, STORY_BGS, viewMoment, watchViews } from '../lib/moments.js';
import { ensureChat, sendMessage } from '../lib/chat.js';
import { nameOf } from '../lib/couple.js';
import { Button, Field, Segmented, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import PersonAvatar from '../ui/PersonAvatar.jsx';
import { PhotoCamera, useSecureScreen } from './Snaps.jsx';

const EMOJIS = ['❤️', '😂', '🔥', '🥺', '👏'];
const SHOW_MS = 6000;

export function StoryComposer({ onClose }) {
  const { uid, couple, partner } = useMaamoo();
  const run = useRunner();
  const [camera, setCamera] = useState(false);
  const [text, setText] = useState('');
  const [bg, setBg] = useState('rose');
  const [audience, setAudience] = useState('friends');
  const [busy, setBusy] = useState(false);
  const who = (
    <Segmented value={audience} onChange={setAudience} options={[
      { value: 'friends', label: `Friends + ${nameOf(couple, partner)}` },
      { value: 'partner', label: `${nameOf(couple, partner)} mattum` }
    ]} />
  );
  const post = (kind, data = null) => run(() => postMoment(uid, { kind, text, data, bg, audience }), { ok: 'Story potaachu. 24 mani neram irukkum' });
  async function postText() {
    setBusy(true);
    const ok = await post('text');
    setBusy(false);
    if (ok) onClose();
  }
  if (camera) {
    return (
      <PhotoCamera open title="Photo story" onClose={onClose} onSend={(data) => post('photo', data)} extra={(
        <div className="stack">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="Caption (optional)" aria-label="Caption" />
          {who}
        </div>
      )} />
    );
  }
  return (
    <Sheet open onClose={onClose} title="Story podu">
      <Button variant="ghost" onClick={() => setCamera(true)}><Camera size={16} /> Photo podu</Button>
      <div className={`story-text-edit bg-${bg}`}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_STORY_TEXT} rows={4} placeholder="Illa inga type pannu…" aria-label="Story" />
      </div>
      <div className="row tight">{STORY_BGS.map((b) => <button key={b} type="button" className={`swatch bg-${b} ${bg === b ? 'on' : ''}`} aria-label={`Colour ${b}`} aria-pressed={bg === b} onClick={() => setBg(b)} />)}</div>
      <Field label="Yaar paakalaam?">{who}</Field>
      <Button disabled={busy || !text.trim()} onClick={postText}>{busy ? 'Podudhu…' : 'Story podu'}</Button>
    </Sheet>
  );
}

// Full screen. Tap right for next, left for back. owner = uid.
export function StoryViewer({ owner, onClose, onAdd }) {
  const { uid, couple, me, social } = useMaamoo();
  const run = useRunner();
  const own = owner === uid;
  const person = own ? { name: nameOf(couple, me), card: social.myCard } : social.people.find((p) => p.uid === owner);
  const source = own ? social.myStories : person?.stories;
  // The list as it was when opened, so one that arrives or runs out does not jump the page.
  const [list] = useState(() => liveStories(source || []));
  const [i, setI] = useState(0);
  const [content, setContent] = useState(null); // { id, text, data, bg } or { id, gone }
  const [reply, setReply] = useState('');
  const [typing, setTyping] = useState(false);
  const [views, setViews] = useState([]);
  const [who, setWho] = useState(false);
  const covered = useSecureScreen();
  const story = list[i];
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!story) { closeRef.current(); return undefined; }
    let live = true;
    loadMoment(owner, story.id).catch(() => null).then((c) => {
      if (!live) return;
      setContent(c ? { id: story.id, ...c } : { id: story.id, gone: true });
      if (c && !own) { markSeen(story.id); viewMoment(owner, story.id, uid).catch(() => {}); }
    });
    return () => { live = false; };
  }, [owner, own, story, uid]);

  useEffect(() => (own && story ? watchViews(uid, story.id, setViews) : undefined), [own, story, uid]);

  const ready = content?.id === story?.id;
  const paused = typing || who || covered || !ready;
  useEffect(() => {
    if (paused || !story) return undefined;
    const id = window.setTimeout(() => (i + 1 < list.length ? setI(i + 1) : closeRef.current()), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [paused, i, list.length, story]);

  if (!person || !story) return null;
  const nameFor = (id) => social.people.find((p) => p.uid === id);

  async function answer(text, emoji = null) {
    const ok = await run(async () => {
      const id = await ensureChat(person);
      await sendMessage({ ...(person.chat || { disappear: 0 }), id, members: person.members }, uid, { text, story: { id: story.id, kind: story.kind } });
      if (emoji) await viewMoment(owner, story.id, uid, emoji).catch(() => {});
    }, { ok: 'Anupiyaachu' });
    if (ok) { setReply(''); setTyping(false); }
  }

  return createPortal(
    <div className={`story-view bg-${ready && content.bg ? content.bg : 'night'}`} role="dialog" aria-modal="true" aria-label={`${person.name} story`}>
      <div className="story-bars" aria-hidden="true">{list.map((s, k) => <i key={s.id} className={k < i ? 'done' : k === i ? `now ${paused ? 'hold' : ''}` : ''}><b key={`${s.id}${i}`} /></i>)}</div>
      <header className="story-top">
        <PersonAvatar photo={person.card?.photo} name={person.name} size={36} />
        <span className="grow"><strong>{person.name}</strong><small>{timeAgo(story.at)}{story.audience === 'partner' ? ' · rendu perukku mattum' : ''}</small></span>
        {own ? <button type="button" className="icon-btn" aria-label="Innoru story" onClick={onAdd}><Plus size={18} /></button> : null}
        {own ? <button type="button" className="icon-btn" aria-label="Story delete pannu" onClick={async () => { if (await run(() => deleteMoment(uid, story.id), { ok: 'Story delete aachu' })) onClose(); }}><Trash2 size={18} /></button> : null}
        <button type="button" className="icon-btn" aria-label="Close" data-back onClick={onClose}><X size={20} /></button>
      </header>
      <div className={`story-body ${covered ? 'covered' : ''}`} onContextMenu={(e) => e.preventDefault()}>
        {!ready ? <p>Loading…</p> : content.gone ? <p>Indha story mudinjadhu.</p>
          : <>{content.data ? <img src={content.data} alt="" draggable={false} /> : null}{content.text ? <p className={content.data ? 'story-caption' : 'story-words'}>{content.text}</p> : null}</>}
        <button type="button" className="story-tap left" aria-label="Previous" onClick={() => setI(Math.max(0, i - 1))} />
        <button type="button" className="story-tap right" aria-label="Next" onClick={() => (i + 1 < list.length ? setI(i + 1) : onClose())} />
      </div>
      <footer className="story-foot">
        {own ? (
          <button type="button" className="btn btn-glass-dark" onClick={() => setWho(true)}><Eye size={16} /> {views.length} per paathaanga</button>
        ) : (
          <>
            <div className="story-emojis">{EMOJIS.map((e) => <button key={e} type="button" aria-label={`React ${e}`} onClick={() => answer(e, e)}>{e}</button>)}</div>
            <form className="composer" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) answer(reply); }}>
              <input value={reply} onChange={(e) => setReply(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} maxLength={500} placeholder={`${person.name}-ku reply…`} aria-label="Reply" />
              <button type="submit" className="send" aria-label="Send" disabled={!reply.trim()}><Send size={18} /></button>
            </form>
          </>
        )}
      </footer>
      <Sheet open={who} onClose={() => setWho(false)} title="Yaar paathaanga">
        {views.length ? views.map((v) => { const p = nameFor(v.uid); return <div key={v.uid} className="friend-row"><PersonAvatar photo={p?.card?.photo} name={p?.name || '?'} size={36} /><strong className="grow">{p?.name || 'Friend'}</strong><span>{v.emoji || ''}</span><span className="muted small">{timeAgo(v.at)}</span></div>; }) : <p className="muted">Innum yaarum paakala.</p>}
      </Sheet>
    </div>,
    document.body
  );
}
