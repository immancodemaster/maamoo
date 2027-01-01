import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, Ban, BellOff, Bell, Camera, Check, CheckCheck, ChevronLeft, Clock, Copy, CornerUpLeft, Eraser, Eye, EyeOff, Forward, Gavel, HandHeart, Hourglass, Lock,
  Mic, MoreVertical, Palette, Pause, Pencil, Pin, Play, Plus, Search, Send, Smile, Star, Timer, Trash2, X
} from 'lucide-react';
import {
  canEdit, clearChat, cleanupMessages, deleteForAll, DISAPPEAR, editMessage, endCool, ensureChat, hideForMe, isLocked, linkParts, loadChatMedia, markRead, MAX_TEXT,
  openOnce, pinMessage, previewOf, react, REACTIONS, replyInfo, sendMessage, setDisappear, setMuted, setTheme, setTyping, star, starred, startCool, stickerOf, STICKERS, THEMES, unreadOf,
  visibleMessages, watchMessages
} from '../lib/chat.js';
import { playCodeIn } from '../lib/invite.js';
import { useVoiceClip } from '../lib/useVoiceClip.js';
import { Button, buzz, EmptyState, Field, presenceText, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import PersonAvatar from '../ui/PersonAvatar.jsx';
import ReportSheet from '../ui/ReportSheet.jsx';
import { ComposeProposal } from './Proposals.jsx';
import { PersonSheet } from './Profile.jsx';
import { PhotoCamera, useNow, useSecureScreen } from './Snaps.jsx';

const PAGE = 60;
const TYPING_MS = 6000;
const clock = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const dayName = (ts) => {
  const day = (t) => new Date(t).toDateString();
  if (day(ts) === day(Date.now())) return 'Today';
  if (day(ts) === day(Date.now() - 86400000)) return 'Yesterday';
  if (day(ts) === day(Date.now() + 86400000)) return 'Tomorrow';
  return new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
};
const when = (ts) => `${dayName(ts)} ${clock(ts)}`;

export default function ChatRoom({ person, onClose }) {
  const { uid, couple, social, openChat, toast } = useMaamoo();
  const run = useRunner();
  const now = useNow(1000);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState('');
  const [max, setMax] = useState(PAGE);
  const [raw, setRaw] = useState(null);
  const [menu, setMenu] = useState(null); // message whose options are open
  const [panel, setPanel] = useState(null); // more | add | stickers | lock | case | theme | disappear | starred | forward | person | report | clear | photo | once
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [look, setLook] = useState(null); // full-screen photo { data, text, once }
  const [query, setQuery] = useState(null); // null = search closed
  const [caseFor, setCaseFor] = useState(null);
  const [marked, setMarked] = useState([]);
  const [far, setFar] = useState(false);
  const listRef = useRef(null);
  const { chat, chatId } = person;
  const other = person.uid;
  const isPartner = person.kind === 'couple';
  const exists = Boolean(chat);

  // First time: make the chat. After that, listen to it.
  const { kind, ref } = person;
  const membersKey = person.members.join(',');
  useEffect(() => {
    if (exists) { setReady(true); return undefined; }
    let live = true;
    ensureChat({ kind, ref, members: membersKey.split(',') }).then(() => { if (live) setReady(true); }).catch(() => { if (live) setFailed('Could not open the chat. Check your internet and come back.'); });
    return () => { live = false; };
  }, [exists, kind, ref, membersKey]);
  useEffect(() => (ready ? watchMessages(chatId, query === null ? max : 400, setRaw, () => setFailed('Messages did not load. Open the chat again.')) : undefined), [ready, chatId, max, query === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const messages = useMemo(() => visibleMessages(raw || [], chat, uid, now), [raw, chat, uid, now]);
  const found = query?.trim() ? messages.filter((m) => !m.deleted && m.kind !== 'sticker' && m.text.toLowerCase().includes(query.trim().toLowerCase())) : messages;

  // Read marks: only while this chat is really on the screen.
  const unread = unreadOf(chat, uid);
  const newest = chat?.last?.at || 0;
  const theirsUnread = exists && (unread > 0 || (chat.last?.from === other && newest > (chat.read?.[uid] || 0)));
  useEffect(() => {
    if (!theirsUnread) return undefined;
    const mark = () => { if (!document.hidden) markRead(chatId, uid).catch(() => {}); };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [theirsUnread, newest, chatId, uid]);

  // Disappeared messages are removed from the server too.
  const cleaned = useRef(0);
  useEffect(() => {
    if (!raw || !chat || Date.now() - cleaned.current < 20000) return;
    if (raw.some((m) => m.expiresAt && m.expiresAt <= now)) { cleaned.current = Date.now(); cleanupMessages(chat, raw).catch(() => {}); }
  }, [raw, chat, now]);

  // "typing…": timed from when it reached this phone, so a wrong phone clock doesn't matter.
  const theirTyping = chat?.typing?.[other] || 0;
  const [typedAt, setTypedAt] = useState(0);
  const firstTyping = useRef(theirTyping);
  useEffect(() => { if (theirTyping !== firstTyping.current) { firstTyping.current = theirTyping; setTypedAt(theirTyping ? Date.now() : 0); } }, [theirTyping]);
  const isTyping = now - typedAt < TYPING_MS;

  const seenHidden = Boolean(couple.hideSeen?.partnerA || couple.hideSeen?.partnerB);
  const status = isTyping ? 'typing…' : isPartner && !seenHidden ? presenceText(couple.presence?.[couple.slots.partnerA === other ? 'partnerA' : 'partnerB']) : '';
  const cool = chat?.cool && chat.cool.until > now ? chat.cool : null;
  const nameFor = useCallback((id) => (id === uid ? 'You' : person.name), [uid, person.name]);

  const send = useCallback((msg) => {
    if (!chat) return Promise.resolve(false);
    listRef.current?.scrollTo({ top: 0 });
    return run(async () => { await sendMessage(chat, uid, msg); });
  }, [chat, uid, run]);

  async function sendText(text) {
    if (editing) { const m = editing; setEditing(null); await run(() => editMessage(chat, m, text)); return; }
    const reply = replyTo ? replyInfo(replyTo) : null;
    setReplyTo(null);
    // A message that could not go comes back to the box.
    return send({ text, replyTo: reply });
  }

  async function openPhoto(m) {
    if (m.once) {
      if (m.from === uid || m.openedAt) return;
      await run(async () => { setLook({ data: await openOnce(chatId, m), text: m.text, once: true }); });
      return;
    }
    await run(async () => { const data = await loadChatMedia(chatId, m); if (data) setLook({ data, text: m.text }); });
  }
  const jumpTo = (id) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) { toast('That one is far up. Tap "Older messages".'); return; }
    el.scrollIntoView({ block: 'center' });
    el.classList.add('flash');
    window.setTimeout(() => el.classList.remove('flash'), 1200);
  };
  const act = (fn, opts) => { setMenu(null); return run(fn, opts); };
  const evidence = () => messages.filter((m) => m.from === other && !m.deleted).slice(-5).map((m) => ({ text: previewOf(m).slice(0, 200), at: m.at }));

  let lastDay = '';
  const rows = [];
  found.forEach((m) => {
    const d = dayName(m.at);
    if (d !== lastDay) { rows.push(<li key={`d-${m.id}`} className="chat-day"><span>{d}</span></li>); lastDay = d; }
    rows.push(<Message key={m.id} m={m} chatId={chatId} mine={m.from === uid} uid={uid} now={now} read={(chat?.read?.[other] || 0) >= m.at} nameFor={nameFor}
      onMenu={setMenu} onHeart={() => { buzz(); run(() => react(chatId, m, uid, '❤️')); }} onPhoto={openPhoto} onJump={jumpTo} />);
  });

  return (
    <section className={`chat-room bg-chat-${chat?.theme || 'plain'}`} aria-label={`${person.name} chat`}>
      <header className="chat-top">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onClose}><ChevronLeft size={22} /></button>
        <button type="button" className="chat-who grow" onClick={() => setPanel('person')}>
          <PersonAvatar photo={person.card?.photo} name={person.name} size={40} />
          <span className="grow"><strong>{person.name}</strong>{status ? <small className={isTyping ? 'is-typing' : ''}>{status}</small> : null}</span>
        </button>
        <button type="button" className="icon-btn" aria-label="Chat options" disabled={!chat} onClick={() => setPanel('more')}><MoreVertical size={20} /></button>
      </header>
      {query !== null ? (
        <div className="chat-strip"><Search size={16} /><input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search this chat" aria-label="Search" /><button type="button" className="icon-btn" aria-label="Close search" data-back onClick={() => setQuery(null)}><X size={18} /></button></div>
      ) : chat?.pin ? (
        <div className="chat-strip"><Pin size={16} /><button type="button" className="grow strip-text" onClick={() => jumpTo(chat.pin.id)}>{chat.pin.text}</button><button type="button" className="icon-btn" aria-label="Unpin" onClick={() => run(() => pinMessage(chatId, null))}><X size={18} /></button></div>
      ) : null}

      {/* column-reverse: opens at the newest message and stays there without any scrolling code */}
      <div className="chat-scroll" ref={listRef} onScroll={(e) => setFar(e.currentTarget.scrollTop < -300)}>
        <ul className="chat-lines">
          {raw && query === null && raw.length >= max ? <li className="center"><Button variant="ghost" className="sm" onClick={() => setMax((n) => n + PAGE)}>Older messages</Button></li> : null}
          {chat?.disappear ? <li className="chat-day"><span><Timer size={12} /> Messages disappear after {DISAPPEAR.find((d) => d.value === chat.disappear)?.label}</span></li> : null}
          {rows}
        </ul>
        {failed ? <p className="error center">{failed}</p> : raw === null ? <p className="muted center">Loading…</p>
          : found.length === 0 ? <EmptyState emoji={query?.trim() ? '🔍' : '👋'} title={query?.trim() ? 'Nothing found' : `Send ${person.name} your first message`} /> : null}
      </div>
      {far ? <button type="button" className="chat-down icon-btn" aria-label="Newest message" onClick={() => listRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowDown size={18} /></button> : null}

      {cool ? (
        <div className="cool-bar" role="status">
          <HandHeart size={22} />
          <span className="grow small"><strong>{cool.by === uid ? 'You asked for some time' : `${person.name} needs some time`}</strong><br />Talk again in {mmss((cool.until - now) / 1000)}. It is not a fight, only a pause.</span>
          {cool.by === uid ? <Button className="sm" onClick={() => run(() => endCool(chatId), { ok: "Let's talk 🤝" })}>I'm OK now</Button> : null}
        </div>
      ) : (
        <Composer key={editing?.id || 'new'} disabled={!chat} initial={editing?.text || ''} editing={editing} replyTo={replyTo} nameFor={nameFor}
          onCancel={() => { setEditing(null); setReplyTo(null); }} onSend={sendText} onPanel={setPanel}
          onTyping={(on) => setTyping(chatId, uid, on).catch(() => {})} onVoice={(data, secs) => send({ kind: 'voice', data, secs })} onError={(e) => toast(e.message, 'error')} />
      )}

      <Sheet open={Boolean(menu)} onClose={() => setMenu(null)} title="Message">
        {menu ? <MessageMenu m={menu} uid={uid} pinned={chat?.pin?.id === menu.id} isPartner={isPartner} now={now}
          onReact={(e) => act(() => react(chatId, menu, uid, e))}
          onReply={() => { setReplyTo(menu); setEditing(null); setMenu(null); }}
          onEdit={() => { setEditing(menu); setReplyTo(null); setMenu(null); }}
          onCopy={() => { navigator.clipboard?.writeText(menu.text).then(() => toast('Copied')).catch(() => toast('Could not copy', 'error')); setMenu(null); }}
          onStar={() => act(() => star(chatId, menu, uid), { ok: menu.stars?.[uid] ? 'Star removed' : 'Starred ⭐' })}
          onPin={() => act(() => pinMessage(chatId, chat.pin?.id === menu.id ? null : menu), { ok: chat.pin?.id === menu.id ? 'Unpinned' : 'Pinned 📌' })}
          onForward={() => { setPanel({ forward: menu }); setMenu(null); }}
          onCase={() => { setCaseFor(menu); setMenu(null); }}
          onHide={() => act(() => hideForMe(chatId, menu, uid), { ok: 'Deleted for you' })}
          onDelete={() => act(() => deleteForAll(chat, menu), { ok: 'Deleted for both' })} /> : null}
      </Sheet>

      <Sheet open={panel === 'more'} onClose={() => setPanel(null)} title={person.name}>
        <div className="menu-list">
          <MenuRow icon={Search} label="Search" onClick={() => { setQuery(''); setPanel(null); }} />
          <MenuRow icon={Star} label="Starred messages" onClick={() => { setPanel('starred'); run(async () => setMarked(await starred(chatId, uid))); }} />
          <MenuRow icon={Timer} label="Disappearing messages" sub={DISAPPEAR.find((d) => d.value === (chat?.disappear || 0))?.label} onClick={() => setPanel('disappear')} />
          <MenuRow icon={Palette} label="Chat colour" onClick={() => setPanel('theme')} />
          <MenuRow icon={chat?.muted?.[uid] ? Bell : BellOff} label={chat?.muted?.[uid] ? 'Unmute' : 'Mute'} sub="Phone notification" onClick={() => { setPanel(null); run(() => setMuted(chatId, uid, !chat?.muted?.[uid]), { ok: chat?.muted?.[uid] ? 'Unmuted' : 'Muted' }); }} />
          <MenuRow icon={Eraser} label="Clear chat" sub="Only for you" onClick={() => setPanel('clear')} />
          {isPartner ? null : <MenuRow icon={Ban} label="Block / Report" onClick={() => setPanel('report')} />}
        </div>
      </Sheet>
      <Sheet open={panel === 'clear'} onClose={() => setPanel(null)} title="Clear this chat?">
        <p>All messages go from your side. {person.name} still has them.</p>
        <Button variant="danger" onClick={() => { setPanel(null); run(() => clearChat(chatId, uid), { ok: 'Cleared' }); }}>Clear</Button>
      </Sheet>
      <Sheet open={panel === 'disappear'} onClose={() => setPanel(null)} title="Disappearing messages">
        <p className="muted small">Only for messages sent from now on. It works for both of you.</p>
        <div className="chip-wrap">{DISAPPEAR.map((d) => <button key={d.value} type="button" className={`chip ${(chat?.disappear || 0) === d.value ? 'active' : ''}`} aria-pressed={(chat?.disappear || 0) === d.value} onClick={() => { setPanel(null); run(() => setDisappear(chatId, d.value), { ok: 'Changed' }); }}>{d.label}</button>)}</div>
      </Sheet>
      <Sheet open={panel === 'theme'} onClose={() => setPanel(null)} title="Chat colour">
        <p className="muted small">You both see the same colour.</p>
        <div className="row wrap">{THEMES.map((t) => <button key={t} type="button" className={`swatch big bg-chat-${t} ${(chat?.theme || 'plain') === t ? 'on' : ''}`} aria-label={t} aria-pressed={(chat?.theme || 'plain') === t} onClick={() => run(() => setTheme(chatId, t))} />)}</div>
      </Sheet>
      <Sheet open={panel === 'starred'} onClose={() => setPanel(null)} title="Starred messages">
        {marked.length ? marked.map((m) => <div key={m.id} className="friend-row"><span className="grow"><strong className="small">{nameFor(m.from)}</strong><p>{previewOf(m)}</p></span><span className="muted tiny">{when(m.at)}</span></div>) : <p className="muted">Tap a message to star it.</p>}
      </Sheet>
      <Sheet open={panel === 'add'} onClose={() => setPanel(null)} title="What do you want to send?">
        <div className="add-grid">
          <AddTile icon={Camera} label="Photo" onClick={() => setPanel('photo')} />
          <AddTile icon={Eye} label="1-time photo" onClick={() => setPanel('once')} />
          <AddTile icon={Smile} label="Sticker" onClick={() => setPanel('stickers')} />
          <AddTile icon={Hourglass} label="Time-lock" onClick={() => setPanel('lock')} />
          {isPartner ? <AddTile icon={Gavel} label="File a case" onClick={() => { setPanel(null); setCaseFor({ text: '' }); }} /> : null}
          {isPartner ? <AddTile icon={HandHeart} label="Ask for some time" onClick={() => { setPanel(null); run(() => startCool(chatId, uid), { ok: '15 minute pause' }); }} /> : null}
        </div>
      </Sheet>
      <Sheet open={panel === 'stickers'} onClose={() => setPanel(null)} title="Stickers">
        <div className="sticker-grid">{STICKERS.map((s) => <button key={s.id} type="button" className="sticker" onClick={() => { setPanel(null); send({ kind: 'sticker', text: s.id }); }}><b>{s.emoji}</b><span>{s.text}</span></button>)}</div>
      </Sheet>
      {panel === 'lock' ? <LockSheet name={person.name} onClose={() => setPanel(null)} onSend={(text, unlockAt) => send({ text, unlockAt })} /> : null}
      <CameraSheet mode={panel === 'photo' || panel === 'once' ? panel : null} name={person.name} onClose={() => setPanel(null)} onSend={(data, text, once) => send({ kind: 'photo', data, text, once })} />
      <Sheet open={Boolean(caseFor)} onClose={() => setCaseFor(null)} title={`File a case on ${person.name}`}>
        {caseFor ? <ComposeProposal initial={caseFor.text ? { crimeName: `"${caseFor.text.replace(/\s+/g, ' ').slice(0, 40)}" message` } : undefined} onDone={() => setCaseFor(null)} /> : null}
      </Sheet>
      {panel?.forward ? <ForwardSheet m={panel.forward} chatId={chatId} onClose={() => setPanel(null)} onDone={(id) => { setPanel(null); if (id !== chatId) openChat(id); }} people={social.people} uid={uid} /> : null}
      {panel === 'person' ? <PersonSheet person={person} onClose={() => setPanel(null)} onReport={isPartner ? null : () => setPanel('report')} /> : null}
      {panel === 'report' ? <ReportSheet person={{ uid: other, name: person.name, where: 'chat', messages: evidence() }} onClose={() => setPanel(null)} onBlocked={onClose} /> : null}
      {look ? <PhotoView look={look} onClose={() => setLook(null)} /> : null}
    </section>
  );
}

const MenuRow = ({ icon: Icon, label, sub, danger, onClick }) => (
  <button type="button" className={`menu-row ${danger ? 'danger' : ''}`} onClick={onClick}><Icon size={19} /><span className="grow"><strong>{label}</strong>{sub ? <span className="muted small">{sub}</span> : null}</span></button>
);
const AddTile = ({ icon: Icon, label, onClick }) => <button type="button" className="add-tile" onClick={onClick}><Icon size={24} /><span>{label}</span></button>;

function MessageMenu({ m, uid, pinned, isPartner, now, onReact, onReply, onEdit, onCopy, onStar, onPin, onForward, onCase, onHide, onDelete }) {
  const mine = m.from === uid;
  const words = m.kind === 'text' && !m.unlockAt;
  if (m.deleted) return <div className="menu-list"><MenuRow icon={EyeOff} label="Delete for me" onClick={onHide} /></div>;
  return (
    <>
      <div className="react-row">{REACTIONS.map((e) => <button key={e} type="button" className={m.reactions?.[uid] === e ? 'on' : ''} aria-label={`React ${e}`} onClick={() => onReact(e)}>{e}</button>)}</div>
      <div className="menu-list">
        <MenuRow icon={CornerUpLeft} label="Reply" onClick={onReply} />
        {words ? <MenuRow icon={Copy} label="Copy" onClick={onCopy} /> : null}
        {canEdit(m, uid, now) ? <MenuRow icon={Pencil} label="Edit" sub="Up to 15 minutes" onClick={onEdit} /> : null}
        <MenuRow icon={Star} label={m.stars?.[uid] ? 'Remove star' : 'Star'} onClick={onStar} />
        <MenuRow icon={Pin} label={pinned ? 'Unpin' : 'Pin'} onClick={onPin} />
        {words || (m.kind === 'photo' && !m.once) ? <MenuRow icon={Forward} label="Forward" onClick={onForward} /> : null}
        {isPartner && !mine && words ? <MenuRow icon={Gavel} label="File a case on this ⚖️" onClick={onCase} /> : null}
        <MenuRow icon={EyeOff} label="Delete for me" onClick={onHide} />
        {mine ? <MenuRow icon={Trash2} label="Delete for both" danger onClick={onDelete} /> : null}
      </div>
    </>
  );
}

function Message({ m, chatId, mine, uid, now, read, nameFor, onMenu, onHeart, onPhoto, onJump }) {
  const { go } = useMaamoo();
  const tap = useRef(0);
  // One tap opens the options, two quick taps send a heart.
  const onTap = () => {
    if (tap.current) { window.clearTimeout(tap.current); tap.current = 0; if (!m.deleted) onHeart(); return; }
    tap.current = window.setTimeout(() => { tap.current = 0; onMenu(m); }, 240);
  };
  useEffect(() => () => window.clearTimeout(tap.current), []);
  const reactions = Object.values(m.reactions || {});
  const locked = isLocked(m, now);
  return (
    <li id={`msg-${m.id}`} className={`msg ${mine ? 'mine' : 'theirs'} ${m.kind === 'sticker' && !m.deleted ? 'is-sticker' : ''}`}>
      <div className="msg-bubble" role="button" tabIndex={0} aria-label={`${nameFor(m.from)}: ${previewOf(m)}`} onClick={onTap}
        onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onMenu(m); } }}
        onContextMenu={(e) => { e.preventDefault(); onMenu(m); }}>
        {m.forwarded && !m.deleted ? <small className="msg-tag"><Forward size={11} /> Forwarded</small> : null}
        {m.story ? <small className="msg-tag">Reply to story</small> : null}
        {m.replyTo ? <button type="button" className="quote" onClick={(e) => { e.stopPropagation(); onJump(m.replyTo.id); }}><strong>{nameFor(m.replyTo.from)}</strong><span>{m.replyTo.text}</span></button> : null}
        {m.deleted ? <em className="msg-gone"><Ban size={13} /> Message deleted</em>
          : m.unlockAt ? <LockedText m={m} chatId={chatId} locked={locked} mine={mine} />
            : m.kind === 'photo' ? <PhotoBody m={m} chatId={chatId} mine={mine} onOpen={onPhoto} />
              : m.kind === 'voice' ? <VoiceBody m={m} chatId={chatId} />
                : m.kind === 'sticker' ? <span className="sticker"><b>{stickerOf(m.text).emoji}</b><span>{stickerOf(m.text).text}</span></span>
                  : <span className="msg-text">{linkParts(m.text).map((p, i) => (p.link ? <a key={i} href={p.text} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.stopPropagation(); const code = playCodeIn(p.text); if (code) { e.preventDefault(); go('games', `room:${code}`); } }}>{p.text}</a> : p.text))}</span>}
        <span className="msg-meta">
          {m.stars?.[uid] ? <Star size={11} fill="currentColor" aria-label="Starred" /> : null}{m.editedAt && !m.deleted ? 'edited · ' : ''}{clock(m.at)}
          {mine && !m.deleted ? (m.sending ? <Clock size={13} aria-label="Sending" /> : read ? <CheckCheck size={15} className="seen" aria-label="Seen" /> : <Check size={14} aria-label="Sent" />) : null}
        </span>
      </div>
      {reactions.length ? <span className="msg-reacts">{reactions.join('')}</span> : null}
    </li>
  );
}

function useMedia(m, chatId, on = true) {
  const [state, setState] = useState({ data: null, error: false });
  const latest = useRef(m);
  useEffect(() => { latest.current = m; });
  // While it is still being sent there is nothing on the server to read.
  const waiting = m.sending;
  useEffect(() => {
    if (!on || waiting) return undefined;
    let live = true;
    loadChatMedia(chatId, latest.current).then((data) => { if (live) setState({ data, error: !data }); }).catch(() => { if (live) setState({ data: null, error: true }); });
    return () => { live = false; };
  }, [chatId, m.id, on, waiting]);
  return state;
}

function LockedText({ m, chatId, locked, mine }) {
  const { data, error } = useMedia(m, chatId, mine || !locked);
  return (
    <>
      <small className="msg-tag"><Lock size={11} /> {locked ? `Opens ${when(m.unlockAt)}` : 'Time-lock message'}</small>
      <span className="msg-text">{data || (error ? 'Could not open' : locked && !mine ? '⏳ Still locked' : '…')}</span>
    </>
  );
}

function PhotoBody({ m, chatId, mine, onOpen }) {
  const { data, error } = useMedia(m, chatId, !m.once);
  if (m.once) {
    return (
      <button type="button" className="once" disabled={mine || Boolean(m.openedAt)} onClick={(e) => { e.stopPropagation(); onOpen(m); }}>
        <span className="once-ic">1</span>{m.openedAt ? 'Opened' : mine ? '1-time photo' : 'Tap to see'}
      </button>
    );
  }
  return (
    <>
      {data ? <img className="msg-photo" src={data} alt={m.text || 'Photo'} onClick={(e) => { e.stopPropagation(); onOpen(m); }} /> : <span className={`msg-photo empty-photo ${error ? '' : 'shimmer'}`}>{error ? 'Could not open photo' : ''}</span>}
      {m.text ? <span className="msg-text">{m.text}</span> : null}
    </>
  );
}

function VoiceBody({ m, chatId }) {
  const { data, error } = useMedia(m, chatId);
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  const [pos, setPos] = useState(0);
  const [rate, setRate] = useState(1);
  const total = m.secs || 1;
  const toggle = (e) => { e.stopPropagation(); const a = ref.current; if (!a) return; if (a.paused) { a.playbackRate = rate; a.play().catch(() => {}); } else a.pause(); };
  return (
    <span className="voice-msg">
      {data ? <audio ref={ref} src={data} preload="auto" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setPos(0); }} onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)} /> : null}
      <button type="button" className="voice-play" disabled={!data} aria-label={on ? 'Pause' : 'Play'} onClick={toggle}>{on ? <Pause size={18} /> : <Play size={18} />}</button>
      <span className="voice-line" aria-hidden="true"><i style={{ width: `${Math.min(100, (pos / total) * 100)}%` }} /></span>
      <span className="tiny">{error ? 'Could not open' : mmss(on || pos ? pos : total)}</span>
      <button type="button" className="rate" aria-label="Speed" onClick={(e) => { e.stopPropagation(); const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; setRate(next); if (ref.current) ref.current.playbackRate = next; }}>{rate}x</button>
    </span>
  );
}

function PhotoView({ look, onClose }) {
  return <div className="photo-view" role="dialog" aria-modal="true" aria-label="Photo">{look.once ? <OnceView look={look} /> : <img src={look.data} alt={look.text || 'Photo'} />}{look.text ? <p>{look.text}</p> : null}
    <button type="button" className="icon-btn" aria-label="Close" data-back onClick={onClose}><X size={20} /></button></div>;
}
function OnceView({ look }) {
  const covered = useSecureScreen();
  return <img className={covered ? 'covered' : ''} src={look.data} alt="1-time" draggable={false} onContextMenu={(e) => e.preventDefault()} />;
}

function Composer({ disabled, initial, editing, replyTo, nameFor, onCancel, onSend, onPanel, onTyping, onVoice, onError }) {
  const [text, setText] = useState(initial);
  const box = useRef(null);
  const typed = useRef(0);
  const voice = useVoiceClip(onVoice, onError);
  useEffect(() => { const el = box.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 130)}px`; }, [text]);
  useEffect(() => { if (editing || replyTo) box.current?.focus(); }, [editing, replyTo]);

  function change(e) {
    setText(e.target.value);
    if (Date.now() - typed.current > 4000 && e.target.value.trim()) { typed.current = Date.now(); onTyping(true); }
  }
  async function submit(e) {
    e?.preventDefault();
    const words = text.trim();
    if (!words || disabled) return;
    setText('');
    typed.current = 0;
    box.current?.focus();
    if ((await onSend(words)) === false) setText((now) => now || words);
  }
  const quote = editing ? { title: 'Edit', text: editing.text } : replyTo ? { title: nameFor(replyTo.from), text: previewOf(replyTo) } : null;
  return (
    <form className="chat-composer" onSubmit={submit}>
      {quote ? <div className="quote"><span className="grow"><strong>{quote.title}</strong><span>{quote.text}</span></span><button type="button" className="icon-btn" aria-label="Cancel" onClick={onCancel}><X size={16} /></button></div> : null}
      {voice.secs !== null ? (
        <div className="row">
          <button type="button" className="icon-btn danger" aria-label="Cancel voice" onClick={voice.cancel}><Trash2 size={20} /></button>
          <span className="grow center" role="status"><span className="rec-dot anim-beat">●</span> {mmss(voice.secs)} / 1:00</span>
          <button type="button" className="send" aria-label="Send voice" onClick={voice.stop}><Send size={19} /></button>
        </div>
      ) : (
        <div className="row tight composer-row">
          {editing ? null : <button type="button" className="icon-btn" aria-label="Photo, sticker and more" disabled={disabled} onClick={() => onPanel('add')}><Plus size={22} /></button>}
          <textarea ref={box} rows={1} value={text} maxLength={MAX_TEXT} onChange={change} placeholder="Message" aria-label="Message"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) submit(e); }} />
          {text.trim() || editing ? <button type="submit" className="send" aria-label="Send" disabled={disabled || !text.trim()}><Send size={19} /></button>
            : <button type="button" className="send" aria-label="Record voice" disabled={disabled} onClick={voice.start}><Mic size={20} /></button>}
        </div>
      )}
    </form>
  );
}

function CameraSheet({ mode, name, onClose, onSend }) {
  const [text, setText] = useState('');
  return <PhotoCamera open={Boolean(mode)} onClose={onClose} title={mode === 'once' ? '1-time photo' : 'Photo'} onSend={async (data) => { const ok = await onSend(data, text, mode === 'once'); if (ok) setText(''); return ok; }}
    extra={<div className="stack"><input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Caption (optional)" aria-label="Caption" />{mode === 'once' ? <p className="muted tiny">{name} can see it only once.</p> : null}</div>} />;
}

// Words that open only at a chosen time: birthday 12 o'clock, exam morning, "thoongi ezhundhu paaru".
function LockSheet({ name, onClose, onSend }) {
  const [text, setText] = useState('');
  const [at, setAt] = useState('');
  const pad = (n) => String(n).padStart(2, '0');
  const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const preset = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); setAt(local(d)); };
  const ms = at ? new Date(at).getTime() : 0;
  const [min] = useState(() => local(new Date()));
  const ok = text.trim() && ms > Date.now();
  return (
    <Sheet open onClose={onClose} title="Time-lock message ⏳">
      <p className="muted small">{name} knows a message is waiting. They can read it only at the time you pick.</p>
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_TEXT} placeholder="Happy birthday…" aria-label="Message" />
      <div className="chip-wrap">
        <button type="button" className="chip" onClick={() => preset(0, 22)}>Tonight 10 PM</button>
        <button type="button" className="chip" onClick={() => preset(1, 0)}>Midnight</button>
        <button type="button" className="chip" onClick={() => preset(1, 7)}>Tomorrow 7 AM</button>
      </div>
      <Field label="When should it open?"><input type="datetime-local" value={at} min={min} onChange={(e) => setAt(e.target.value)} /></Field>
      <Button disabled={!ok} onClick={async () => { if (await onSend(text, ms)) onClose(); }}><Lock size={16} /> Lock and send</Button>
    </Sheet>
  );
}

function ForwardSheet({ m, chatId, people, uid, onClose, onDone }) {
  const run = useRunner();
  const go = (p) => run(async () => {
    const data = m.kind === 'photo' ? await loadChatMedia(chatId, m) : null;
    const id = await ensureChat(p);
    await sendMessage({ ...(p.chat || { disappear: 0 }), id, members: p.members }, uid, { kind: m.kind, text: m.text, data, forwarded: true });
    onDone(p.chatId);
  }, { ok: 'Forwarded' });
  return (
    <Sheet open onClose={onClose} title="Send to">
      <div className="menu-list">{people.map((p) => <button key={p.uid} type="button" className="menu-row" onClick={() => go(p)}><PersonAvatar photo={p.card?.photo} name={p.name} size={36} /><strong className="grow">{p.name}</strong></button>)}</div>
    </Sheet>
  );
}
