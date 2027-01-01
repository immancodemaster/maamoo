// "Someone else" on two phones: a room with a code. Anyone with the code can join, with or without an account.
import { useState } from 'react';
import { Copy, DoorOpen, Play, RotateCcw, Send, Share2 } from 'lucide-react';
import { ensureChat, sendMessage } from '../lib/chat.js';
import { cleanPlayCode, isPlayCode, playText } from '../lib/invite.js';
import { buzz, DeerMoon, useMaamoo, useRunner } from '../ui/kit.jsx';
import { Finder, useFinder } from './Finder.jsx';
import { ARCADE } from './index.js';
import LiveStage from './LiveStage.jsx';
import Preview from './Preview.jsx';

const TILE_COLORS = ['#5fd0ff', '#ff8fc0', '#ffd23f', '#4fd68f', '#b79bff', '#ff8a5c'];

// Before a room: make one or join one.
export function RoomDoor({ canHost, code: given, onMake, onJoin }) {
  const [code, setCode] = useState(given || '');
  const ok = isPlayCode(code);
  return (
    <>
      <p className="zone-note">Play from anywhere with a friend, each on your own phone. One makes a room and sends the code. They don't need an account.</p>
      <form className="room-card" onSubmit={(e) => { e.preventDefault(); if (ok) { buzz(); onJoin(code); } }}>
        <h2>I have a code</h2>
        <input className="room-code" value={code} onChange={(e) => setCode(cleanPlayCode(e.target.value))} placeholder="ABC234" aria-label="Room code" autoCapitalize="characters" autoComplete="off" />
        <button type="submit" className="toon-btn toon-go" disabled={!ok}><Play size={20} fill="currentColor" /> Join</button>
      </form>
      <div className="room-card">
        <h2>Make a room</h2>
        {canHost ? <button type="button" className="toon-btn toon-sun" onClick={() => { buzz(); onMake(); }}>Get a code</button> : <p>Log in to make a room. You can join one without login.</p>}
      </div>
    </>
  );
}

export function RoomLobby({ room, code, onBack, onRejoin }) {
  const { toast, social, uid } = useMaamoo();
  const run = useRunner();
  const finder = useFinder();
  const [asked, setAsked] = useState([]);
  const text = playText(code);
  const friends = (social?.people || []).filter((p) => p.kind === 'friend');
  const shown = ARCADE.filter(finder.fits);
  const copy = () => navigator.clipboard?.writeText(text).then(() => toast('Copied')).catch(() => toast(code));
  async function share() {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ text });
    } catch (e) { if (!/cancel|abort/i.test(`${e?.name} ${e?.message}`)) copy(); }
  }
  const ask = (p) => run(async () => {
    const id = await ensureChat(p);
    await sendMessage({ id, members: p.members, disappear: p.chat?.disappear || 0 }, uid, { text });
    setAsked((l) => [...l, p.uid]);
  }, { ok: `Sent to ${p.name}` });

  if (room.closed || ['full', 'moved'].includes(room.link)) {
    return (
      <div className="room-card" role="status">
        <DeerMoon size={84} />
        <h2>{room.closed ? `${room.rival || 'Your friend'} closed the room` : room.link === 'full' ? 'This room is full' : 'Open on another phone'}</h2>
        <button type="button" className="toon-btn toon-go" onClick={onBack}>OK</button>
      </div>
    );
  }
  const say = room.both ? `${room.rival || 'Your friend'} is here!`
    : room.link === 'lost' ? 'No connection. Trying again…'
      : room.link === 'nobody' ? 'Nobody is in this room yet. Check the code, and ask your friend to open maamOo.'
        : room.link === 'joining' ? 'Connecting…' : room.host ? 'Waiting for your friend…' : `Waiting for ${room.rival || 'your friend'} to come back…`;
  return (
    <>
      <div className="room-card">
        <p className="room-small">Room code</p>
        <strong className="room-big" aria-label={`Room code ${code}`}>{code}</strong>
        <p role="status" className={room.both ? 'room-on' : ''}>{say}</p>
        {room.host && !room.both ? (
          <div className="row">
            <button type="button" className="toon-btn toon-go grow" onClick={() => { buzz(); share(); }}><Share2 size={19} /> Share</button>
            <button type="button" className="toon-btn grow" onClick={() => { buzz(); copy(); }}><Copy size={19} /> Copy</button>
          </div>
        ) : null}
        {!room.host && room.both ? (room.game
          ? <button type="button" className="toon-btn toon-go" onClick={() => { buzz(); onRejoin(); }}><Play size={20} fill="currentColor" /> Join {ARCADE.find((g) => g.id === room.game.id)?.title || 'the game'}</button>
          : <p>{room.rival || 'Your friend'} picks the game. It opens here by itself.</p>) : null}
        <button type="button" className="toon-btn" onClick={() => { buzz(); onBack(); }}><DoorOpen size={19} /> Leave room</button>
      </div>
      {room.host && !room.both && friends.length ? (
        <>
          <h2 className="zone-title">Ask a friend</h2>
          {friends.map((p) => (
            <div key={p.uid} className="far-row">
              <span className="far-emoji">🙂</span><span className="grow"><strong>{p.name}</strong></span>
              <button type="button" className="toon-btn toon-sm" disabled={asked.includes(p.uid)} onClick={() => { buzz(); ask(p); }}>{asked.includes(p.uid) ? 'Sent' : <><Send size={16} /> Send code</>}</button>
            </div>
          ))}
        </>
      ) : null}
      {room.host && room.both ? (
        <>
          <h2 className="zone-title">Pick a game</h2>
          <Finder finder={finder} count={shown.length} />
          <div className="zone-grid far-grid">
            {shown.map((g, i) => (
              <button key={g.id} type="button" className="zone-tile" style={{ '--tile': TILE_COLORS[i % TILE_COLORS.length], '--i': Math.min(i, 8) }} onClick={() => { buzz(); room.pick(g.id); }}>
                <Preview game={g} names={['', '']} /><strong>{g.title}</strong>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}

export function RoomStage({ room, me, onExit }) {
  const [end, setEnd] = useState(null);
  const engine = ARCADE.find((g) => g.id === room.game.id);
  const rival = room.rival || 'Friend';
  const side = room.host ? 0 : 1;
  if (!engine) {
    return (
      <div className="far-stage"><div className="zone-pop"><div className="zone-card" role="status">
        <h2>Update maamOo</h2><p>{rival} picked a game that this version does not have.</p>
        <button type="button" className="toon-btn" onClick={onExit}>Back</button>
      </div></div></div>
    );
  }
  return (
    <LiveStage engine={engine} connect={room.connect} side={side} names={side ? [rival, me] : [me, rival]} onExit={onExit}
      onOver={(e) => { setEnd(e); room.count(e.w, side); }}>
      {end ? (
        <div className="zone-pop"><div className="zone-card" role="status">
          <h2>{end.w === 'draw' ? "It's a draw!" : end.w === side ? 'You won! 🎉' : `${rival} won!`}</h2>
          <p>Games won: you {room.wins[0]}, {rival} {room.wins[1]}</p>
          {room.host ? <button type="button" className="toon-btn toon-go" disabled={!room.both} onClick={() => { buzz(); room.pick(engine.id); }}><RotateCcw size={20} /> Play again</button> : <p>{rival} picks what comes next.</p>}
          <button type="button" className="toon-btn" onClick={onExit}>{room.host ? 'All games' : 'Back to the room'}</button>
        </div></div>
      ) : null}
    </LiveStage>
  );
}
