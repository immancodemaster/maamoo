import { useState } from 'react';
import { BellOff, Plus, UserPlus, Zap } from 'lucide-react';
import { ensureChat, lastLine, sendMessage, unreadOf } from '../lib/chat.js';
import { liveStories, seenStories } from '../lib/moments.js';
import { nameOf } from '../lib/couple.js';
import { Button, EmptyState, Glass, PageHeader, useMaamoo, useRunner } from '../ui/kit.jsx';
import PersonAvatar from '../ui/PersonAvatar.jsx';
import { PhotoCamera, useNow } from './Snaps.jsx';
import { StoryComposer, StoryViewer } from './Moments.jsx';

export function shortTime(ts, now = Date.now()) {
  const d = new Date(ts);
  if (now - ts < 86400000 && d.getDate() === new Date(now).getDate()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

// The Chat tab: stories on top, then your partner, then friends.
export default function Chat() {
  const { couple, me, uid, go, social, openChat } = useMaamoo();
  const now = useNow(30000);
  const [adding, setAdding] = useState(false);
  const [instant, setInstant] = useState(false);
  const [watching, setWatching] = useState(null); // uid whose stories are open
  const seen = seenStories();
  const { people, myCard, myStories } = social;
  const mine = liveStories(myStories, now);
  const withStories = people.map((p) => ({ ...p, live: liveStories(p.stories, now) })).filter((p) => p.live.length)
    .map((p) => ({ ...p, fresh: p.live.some((s) => !seen.has(s.id)) })).sort((a, b) => Number(b.fresh) - Number(a.fresh));
  const partner = people.find((p) => p.kind === 'couple');
  const friends = people.filter((p) => p.kind === 'friend').sort((a, b) => (b.chat?.last?.at || 0) - (a.chat?.last?.at || 0));

  return (
    <div className="screen">
      <PageHeader title="Chat" subtitle="Neengalum unga gang-um" right={(
        <button type="button" className="me-btn" aria-label="Un profile" onClick={() => go('profile')}><PersonAvatar photo={myCard?.photo} name={nameOf(couple, me)} tone="ink" size={44} /></button>
      )} />

      <div className="story-row" aria-label="Stories">
        <button type="button" className="story-face" onClick={() => (mine.length ? setWatching(uid) : setAdding(true))}>
          <PersonAvatar photo={myCard?.photo} name={nameOf(couple, me)} tone="ink" size={58} ring={mine.length ? 'seen' : 'none'} />
          <span>Un story</span>
        </button>
        {withStories.map((p) => (
          <button type="button" key={p.uid} className="story-face" onClick={() => setWatching(p.uid)} aria-label={`${p.name} story`}>
            <PersonAvatar photo={p.card?.photo} name={p.name} size={58} ring={p.fresh ? 'new' : 'seen'} />
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      <div className="row">
        <Button variant="ghost" className="grow" onClick={() => setAdding(true)}><Plus size={16} /> Story podu</Button>
        <Button className="grow" onClick={() => setInstant(true)}><Zap size={16} /> Instant photo</Button>
      </div>

      {partner ? (
        <>
          <h2 className="section-title">Namma rendu per</h2>
          <Glass className="chat-list" tone="lilac" delay={0.05}><ChatRow person={partner} uid={uid} now={now} onOpen={openChat} /></Glass>
        </>
      ) : null}

      <div className="row between">
        <h2 className="section-title">Friends</h2>
        <Button variant="ghost" className="sm" onClick={() => go('friends')}><UserPlus size={15} /> Friend add pannu</Button>
      </div>
      {friends.length ? (
        <Glass className="chat-list" delay={0.1}>{friends.map((p) => <ChatRow key={p.uid} person={p} uid={uid} now={now} onOpen={openChat} />)}</Glass>
      ) : <EmptyState emoji="🫶" title="Innum friends illa" text="Friend code kuduthu add pannunga. Accept panna udane inga chat varum." />}

      {adding ? <StoryComposer onClose={() => setAdding(false)} /> : null}
      <Instant open={instant} onClose={() => setInstant(false)} />
      {watching ? <StoryViewer owner={watching} onClose={() => setWatching(null)} onAdd={() => { setWatching(null); setAdding(true); }} /> : null}
    </div>
  );
}

function ChatRow({ person, uid, now, onOpen }) {
  const last = lastLine(person.chat, uid, now);
  const unread = unreadOf(person.chat, uid);
  return (
    <button type="button" className="chat-row" onClick={() => onOpen(person.chatId)}>
      <PersonAvatar photo={person.card?.photo} name={person.name} size={50} />
      <span className="grow">
        <span className="row between"><strong>{person.name}</strong>{last ? <span className="muted tiny">{shortTime(last.at, now)}</span> : null}</span>
        <span className="row between">
          <span className={`chat-last small ${unread ? '' : 'muted'}`}>{last ? `${last.from === uid ? 'Nee: ' : ''}${last.text}` : 'Oru "hi" sollunga 👋'}</span>
          {person.chat?.muted?.[uid] ? <BellOff size={14} className="muted" aria-label="Muted" /> : null}
          {unread ? <b className="seg-badge" aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</b> : null}
        </span>
      </span>
    </button>
  );
}

// Instant: click, choose people, gone after one look.
function Instant({ open, onClose }) {
  const { uid, social } = useMaamoo();
  const run = useRunner();
  const [to, setTo] = useState([]);
  const [text, setText] = useState('');
  const { people } = social;
  const toggle = (id) => setTo((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  async function send(data) {
    const ok = await run(async () => {
      const failed = [];
      for (const p of people.filter((x) => to.includes(x.uid))) {
        try {
          const id = await ensureChat(p);
          await sendMessage({ ...(p.chat || { disappear: 0 }), id, members: p.members }, uid, { kind: 'photo', data, text, once: true });
        } catch (error) { console.warn('instant', error); failed.push(p); }
      }
      if (failed.length) { setTo(failed.map((p) => p.uid)); throw new Error(`${failed.map((p) => p.name).join(', ')}-ku pogala. Thirumba try pannunga.`); }
    }, { ok: 'Anupiyaachu ⚡' });
    if (ok) { setTo([]); setText(''); }
    return ok;
  }
  return (
    <PhotoCamera open={open} onClose={onClose} onSend={send} title="Instant photo ⚡" canSend={to.length > 0} extra={(
      <div className="stack">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="Edhavadhu ezhudhu (optional)" aria-label="Caption" />
        <div className="chip-wrap" aria-label="Yaarukku">
          {people.map((p) => <button key={p.uid} type="button" className={`chip ${to.includes(p.uid) ? 'active' : ''}`} aria-pressed={to.includes(p.uid)} onClick={() => toggle(p.uid)}>{p.name}</button>)}
        </div>
        <p className="muted tiny">Avanga oru thadava dhaan paaka mudiyum.</p>
      </div>
    )} />
  );
}
