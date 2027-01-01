import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { ArrowLeft, DoorOpen, Pause, Play, RotateCcw } from 'lucide-react';
import '@fontsource/lilita-one/latin-400.css';
import './zone.css';
import { holdAwake } from '../lib/keepAwake.js';
import { keepCaseResult, sendCaseResults } from '../lib/caseResults.js';
import { auth } from '../lib/firebase.js';
import { canPlayGame } from '../lib/games.js';
import { clearPlay, newPlayCode, phoneKey, savedPlay } from '../lib/invite.js';
import { openRoomLink } from '../lib/liveLink.js';
import { PlayRoom } from '../lib/playRoom.js';
import { Finder, useFinder } from './Finder.jsx';
import Preview from './Preview.jsx';
import TwoPhones from './TwoPhones.jsx';
import { nameOf } from '../lib/couple.js';
import { buzz, DeerMoon, useMaamoo } from '../ui/kit.jsx';
import { clamp, DT, H, W } from './core.js';
import { ARCADE } from './index.js';
import { listener } from './listen.js';
import { liveType } from './list.js';
import { RoomDoor, RoomLobby, RoomStage } from './OpenRoom.jsx';
import { hush, play } from './sound.js';
import SoundButton from './SoundButton.jsx';

const TILE_COLORS = ['#ffd23f', '#5fd0ff', '#4fd68f', '#ff8a5c', '#ff8fc0', '#b79bff'];
const tallyKey = (id) => `maamoo_zone_${id}`;
function readTally(id) {
  try { const t = JSON.parse(localStorage.getItem(tallyKey(id))); return Array.isArray(t) && t.length === 2 ? t.map(Number) : [0, 0]; } catch { return [0, 0]; }
}

const NAME_KEY = 'maamoo_zone_names';
function readNames() {
  try { const t = JSON.parse(localStorage.getItem(NAME_KEY)); return Array.isArray(t) ? [0, 1].map((i) => String(t[i] || '').slice(0, 16)) : ['', '']; } catch { return ['', '']; }
}

// Two phones in one open room (see lib/playRoom.js). It lives as long as the Game Zone is open.
function useRoom(myName) {
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [room, setRoom] = useState(null); // { code, play }
  const current = useRef(null);
  const close = () => { current.current?.play.leave(); current.current = null; setRoom(null); };
  useEffect(() => () => current.current?.play.leave(), []);
  const open = (code, host) => {
    close();
    const key = phoneKey();
    const mine = { code };
    mine.play = new PlayRoom({ host, name: myName, open: (h) => openRoomLink(code, host, key, h), changed: () => { if (current.current === mine) redraw(); } });
    current.current = mine;
    setRoom(mine);
  };
  return { room, open, close };
}

// The Games tab: its own full-screen cartoon world. It opens with the moon growing over the screen.
// solo: without a couple's room, so also before login and without internet. Then there is only "Someone else".
// intent: a case's id (its two-phone game), 'here:case:game' (a case on this phone) or 'room:CODE'.
export default function GameZone({ onExit, solo = false }) {
  const ctx = useMaamoo();
  const { me, partner, actions, toast } = ctx;
  const couple = solo ? null : ctx.couple;
  const intent = (solo ? null : ctx.intent) || '';
  const [hereCase, hereGame] = intent.startsWith('here:') ? intent.slice(5).split(':') : [];
  const [givenCode] = useState(() => (intent.startsWith('room:') ? intent.slice(5) : solo ? savedPlay() : ''));
  const [openId, setOpenId] = useState(intent.includes(':') ? null : intent || null);
  const [who, setWho] = useState(solo || givenCode ? 'other' : 'partner');
  const [typed, setTyped] = useState(readNames);
  const [away, setAway] = useState(0); // the game in the open room that I stepped out of
  const [leaving, setLeaving] = useState(false);
  const waitingForMe = couple ? [...couple.proposals, ...couple.gameSessions].filter((x) => canPlayGame(x.game, me)).length : 0;
  const [side, setSide] = useState(waitingForMe || openId || givenCode ? 'two' : 'one');
  const [picked, setPicked] = useState(null);
  const [playing, setPlaying] = useState(() => ARCADE.find((g) => g.id === hereGame) || null);
  const [theCase, setTheCase] = useState(() => (hereCase && couple?.proposals.find((p) => p.id === hereCase)) || null); // what the game on this phone is for
  const [tallies, setTallies] = useState(() => ({ partner: couple ? readTally(couple.id) : [0, 0], other: [0, 0] }));
  const tally = tallies[who];
  const ownName = couple ? nameOf(couple, me) : ctx.userDoc?.nickname || '';
  const names = who === 'partner' ? [nameOf(couple, me), nameOf(couple, partner)] : [ownName || typed[0] || 'You', typed[1] || 'Friend'];
  const nameIt = (i) => (e) => {
    const next = typed.map((n, k) => (k === i ? e.target.value.slice(0, 16) : n));
    setTyped(next);
    try { localStorage.setItem(NAME_KEY, JSON.stringify(next)); } catch { /* storage off */ }
  };
  const { room, open: openRoom, close: closeRoom } = useRoom(ownName || typed[0] || 'Friend');
  const play2 = room?.play;
  useEffect(() => { clearPlay(); }, []);
  // Somebody else already has this code: take another one.
  const taken = Boolean(play2?.host && play2.link === 'full');
  useEffect(() => { if (taken) openRoom(newPlayCode(), true); }, [taken]); // eslint-disable-line react-hooks/exhaustive-deps
  const finder = useFinder();
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setFresh(false), 2000);
    return () => window.clearTimeout(t);
  }, []);
  const shown = ARCADE.filter(finder.fits);
  // After a game you are back at the same place in the list.
  const scroller = useRef(null);
  const place = useRef(0);
  const roomGame = Boolean(play2?.game && play2.game.n !== away && !play2.closed && !['full', 'moved'].includes(play2.link));
  const inGame = Boolean(playing || roomGame || (side === 'two' && openId));
  useLayoutEffect(() => { if (!inGame && scroller.current) scroller.current.scrollTop = place.current; }, [inGame]);
  const keepPlace = () => { place.current = scroller.current?.scrollTop || 0; };
  const openFar = (id) => { if (id && !inGame) keepPlace(); setOpenId(id); };
  useEffect(() => {
    const onVis = () => { if (document.hidden) hush(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); hush(); };
  }, []);
  const press = (e) => { if (e.target.closest('button')) play('tap'); };

  const leave = () => {
    if (leaving) return;
    buzz();
    setLeaving(true);
    window.setTimeout(onExit, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
  };
  const won = (winner, score) => {
    if (winner === 'draw') return;
    if (theCase) {
      keepCaseResult(couple.id, { caseId: theCase.id, type: liveType(playing.id), winner: winner ? partner : me, score });
      sendCaseResults(couple.id, actions).then((ok) => toast(!ok ? 'No internet. The result is kept and saved later.' : winner ? 'Result saved' : `Saved. ${names[1]} has to say it is true.`));
      return;
    }
    const next = tally.map((n, i) => n + (i === winner ? 1 : 0));
    setTallies({ ...tallies, [who]: next });
    if (who === 'partner') try { localStorage.setItem(tallyKey(couple.id), JSON.stringify(next)); } catch { /* storage blocked: the count lasts until they leave */ }
  };
  const openLobby = (code, host) => { setAway(0); openRoom(code, host); };

  if (playing) {
    return (
      <div className="zone" onClickCapture={press}>
        <Stage key={playing.id} game={playing} names={names} forCase={theCase?.crimeName} onWon={won} onExit={() => { setPlaying(null); setTheCase(null); }} />
      </div>
    );
  }
  if (roomGame) {
    return (
      <div className="zone" onClickCapture={press}>
        <RoomStage key={play2.game.n} room={play2} me={names[0]} onExit={() => { buzz(); if (play2.host) play2.pick(null); else setAway(play2.game.n); }} />
      </div>
    );
  }
  return (
    <div className={`zone ${leaving ? 'zone-out' : fresh ? 'zone-in zone-fresh' : ''}`} onClickCapture={press}>
      {fresh ? <div className="zone-splash" aria-hidden="true"><DeerMoon size={150} /><b>Game Zone</b></div> : null}
      <div className="zone-scroll" ref={scroller}>
        <header className="zone-head">
          <button type="button" className="toon-btn toon-sm" data-back onClick={leave}><DoorOpen size={20} /> Exit</button>
          <h1 className="grow">Game Zone</h1>
          <SoundButton />
        </header>
        <div className="zone-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={side === 'one'} onClick={() => { buzz(); setSide('one'); }}>📱 One phone</button>
          <button type="button" role="tab" aria-selected={side === 'two'} onClick={() => { buzz(); setSide('two'); }}>📱📱 Two phones{waitingForMe ? <i>{waitingForMe}</i> : null}</button>
        </div>
        {couple && !room ? (
          <div className="zone-who" role="group" aria-label="Play with">
            <span>Play with</span>
            <button type="button" aria-pressed={who === 'partner'} onClick={() => { buzz(); setWho('partner'); }}>{nameOf(couple, partner)}</button>
            <button type="button" aria-pressed={who === 'other'} onClick={() => { buzz(); setWho('other'); }}>Someone else</button>
          </div>
        ) : null}
        {who === 'other' && !room && (side === 'one' || !ownName) ? (
          <div className="zone-names">
            {ownName ? null : <label>Your name<input value={typed[0]} onChange={nameIt(0)} placeholder="You" autoComplete="off" /></label>}
            {side === 'one' ? <label>Their name<input value={typed[1]} onChange={nameIt(1)} placeholder="Friend" autoComplete="off" /></label> : null}
          </div>
        ) : null}
        {side === 'one' ? (
          <>
            <p className="zone-note">Sit face to face and share this phone. Works without internet. Bottom side: {names[0]}. Top side: {names[1]}.</p>
            <div className="zone-score"><span>{names[0]}</span><b>{tally[0]} : {tally[1]}</b><span>{names[1]}</span></div>
            <Finder finder={finder} count={shown.length} />
            <div className="zone-grid">
              {shown.map((g, i) => (
                <button key={g.id} type="button" className="zone-tile" style={{ '--tile': TILE_COLORS[i % TILE_COLORS.length], '--i': Math.min(i, 8) }} onClick={() => { buzz(); setPicked(g); }}>
                  <Preview game={g} names={names} />
                  <strong>{g.title}</strong>
                </button>
              ))}
            </div>
          </>
        ) : room ? <RoomLobby room={play2} code={room.code} onBack={closeRoom} onRejoin={() => setAway(0)} />
          : who === 'other' ? <RoomDoor canHost={Boolean(auth?.currentUser)} code={givenCode} onMake={() => openLobby(newPlayCode(), true)} onJoin={(code) => openLobby(code, false)} />
            : <TwoPhones openId={openId} setOpenId={openFar} />}
      </div>
      {picked ? (
        <div className="zone-pop" onClick={(e) => { if (e.target === e.currentTarget) setPicked(null); }} data-back>
          <div className="zone-card" role="dialog" aria-modal="true" aria-label={picked.title}>
            <h2>{picked.emoji} {picked.title}</h2>
            <p>{picked.how}</p>
            <button type="button" className="toon-btn toon-go" onClick={() => { buzz(); keepPlace(); setPlaying(picked); setPicked(null); }}><Play size={22} fill="currentColor" /> Play</button>
            <button type="button" className="toon-btn" onClick={() => setPicked(null)}>Back</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Stage({ game, names, forCase, onWon, onExit }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const state = useRef(null);
  const starter = useRef(0);
  const [round, setRound] = useState(0);
  const [count, setCount] = useState(game.live ? 3 : 0);
  const [paused, setPaused] = useState(false);
  const [winner, setWinner] = useState(null);
  const running = useRef(false);
  const tap = useRef('tap');
  const won = useRef(onWon);
  useEffect(() => { won.current = onWon; }, [onWon]);
  useEffect(() => { running.current = !paused && !count && winner === null; }, [paused, count, winner]);

  useEffect(() => holdAwake(), []);
  useEffect(() => {
    const onVis = () => { if (document.hidden) setPaused(true); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => {
    if (!count || paused) return undefined;
    play('count');
    const id = window.setTimeout(() => { if (count === 1) play('go'); setCount(count - 1); }, 700);
    return () => window.clearTimeout(id);
  }, [count, paused]);

  // the game loop
  useEffect(() => {
    state.current = game.create(starter.current);
    const ears = listener(game);
    tap.current = ears.tap;
    const ctx = canvas.current.getContext('2d');
    const fit = () => {
      if (!wrap.current) return;
      const { clientWidth: w, clientHeight: h } = wrap.current;
      const scale = Math.min(w / W, h / H);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.current.style.width = `${W * scale}px`;
      canvas.current.style.height = `${H * scale}px`;
      canvas.current.width = Math.round(W * scale * dpr);
      canvas.current.height = Math.round(H * scale * dpr);
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(wrap.current);
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let points = 0;
    const tick = (now) => {
      const s = state.current;
      if (running.current) {
        owed = Math.min(owed + (now - last) / 1000, 0.1);
        while (owed >= DT && s.winner === null) { game.step(s, DT); owed -= DT; }
        ears.hear(s, (now - last) / 1000).forEach(([name, loud]) => play(name, loud));
      } else owed = 0;
      last = now;
      const total = s.score[0] + s.score[1];
      if (total !== points) { points = total; buzz(); }
      game.draw(ctx, s, names);
      if (s.winner !== null && running.current) {
        running.current = false;
        setWinner(s.winner);
        won.current(s.winner, [...s.score]);
        buzz('success');
        play(s.winner === 'draw' ? 'draw' : 'win');
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- names only change the labels; a new round restarts the loop
  }, [game, round]);

  // fingers: each one belongs to the half it first touched
  const fingers = useRef(new Map());
  const point = (e, side) => {
    const r = canvas.current.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width * W, 0, W);
    const y = clamp((e.clientY - r.top) / r.height * H, 0, H);
    return { id: e.pointerId, x, y, side: side ?? (y > H / 2 ? 0 : 1) };
  };
  const down = (e) => {
    if (!running.current) return;
    // At a shared board whoever's turn it is may touch anywhere.
    const p = point(e, game.shared ? state.current.turn : undefined);
    fingers.current.set(e.pointerId, p.side);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    play(tap.current);
    game.down?.(state.current, p);
  };
  const move = (e) => { if (fingers.current.has(e.pointerId) && running.current) game.move?.(state.current, point(e, fingers.current.get(e.pointerId))); };
  const up = (e) => {
    if (!fingers.current.has(e.pointerId)) return;
    const p = { ...point(e, fingers.current.get(e.pointerId)), cancel: e.type !== 'pointerup' || !running.current };
    fingers.current.delete(e.pointerId);
    game.up?.(state.current, p);
  };

  const again = () => {
    buzz();
    starter.current = 1 - starter.current;
    fingers.current.clear();
    setWinner(null);
    setPaused(false);
    setCount(game.live ? 3 : 0);
    setRound(round + 1);
  };
  const open = paused || winner !== null;
  const headline = winner === null ? 'Paused' : winner === 'draw' ? "It's a draw!" : `Winner: ${names[winner]}!`;

  return (
    <div className="stage">
      <div className="stage-bar">
        <button type="button" className="toon-btn toon-sm" data-back aria-label={open ? 'All games' : 'Pause'} onClick={() => { if (open) onExit(); else { buzz(); setPaused(true); } }}>{open ? <ArrowLeft size={20} /> : <Pause size={20} fill="currentColor" />}</button>
        <strong className="grow">{game.title}</strong>
        <SoundButton />
      </div>
      <div className="stage-field" ref={wrap} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
        <canvas ref={canvas} role="img" aria-label={`${game.title}. ${names[0]} plays from the bottom, ${names[1]} from the top.`} />
        {count ? <div className="stage-count" key={count}><b className="flip">{count}</b><b>{count}</b></div> : null}
      </div>
      {open ? (
        <div className="zone-pop">
          <div className="zone-card" role="dialog" aria-modal="true" aria-label={headline}>
            {winner !== null ? <h2 className="flip">{headline}</h2> : null}
            <DeerMoon size={96} />
            <h2>{headline}</h2>
            {winner === null ? <p>{game.how}</p> : null}
            {winner === null ? <button type="button" className="toon-btn toon-go" onClick={() => { buzz(); setPaused(false); }}><Play size={22} fill="currentColor" /> Keep playing</button> : null}
            {forCase && winner !== null && winner !== 'draw' ? <p>This decides the case "{forCase}".</p> : <button type="button" className={`toon-btn ${winner === null ? '' : 'toon-go'}`} onClick={again}><RotateCcw size={20} /> {winner === null ? 'Start again' : 'Play again'}</button>}
            <button type="button" className="toon-btn" onClick={onExit}>All games</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
