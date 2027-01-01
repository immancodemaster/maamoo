import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, DoorOpen, Pause, Play, RotateCcw } from 'lucide-react';
import '@fontsource/lilita-one/latin-400.css';
import './zone.css';
import { holdAwake } from '../lib/keepAwake.js';
import { canPlayGame } from '../lib/games.js';
import { Finder, useFinder } from './Finder.jsx';
import Preview from './Preview.jsx';
import TwoPhones from './TwoPhones.jsx';
import { nameOf } from '../lib/couple.js';
import { buzz, DeerMoon, useMaamoo } from '../ui/kit.jsx';
import { clamp, DT, H, W } from './core.js';
import { ARCADE } from './index.js';
import { listener } from './listen.js';
import { hush, play } from './sound.js';
import SoundButton from './SoundButton.jsx';

const TILE_COLORS = ['#ffd23f', '#5fd0ff', '#4fd68f', '#ff8a5c', '#ff8fc0', '#b79bff'];
const tallyKey = (id) => `maamoo_zone_${id}`;
function readTally(id) {
  try { const t = JSON.parse(localStorage.getItem(tallyKey(id))); return Array.isArray(t) && t.length === 2 ? t.map(Number) : [0, 0]; } catch { return [0, 0]; }
}

// The Games tab: its own full-screen cartoon world. It opens with the moon growing over the screen.
export default function GameZone({ onExit }) {
  const { couple, me, partner, intent } = useMaamoo();
  const [openId, setOpenId] = useState(intent); // a case can send you straight to its game
  const [leaving, setLeaving] = useState(false);
  const waitingForMe = [...couple.proposals, ...couple.gameSessions].filter((x) => canPlayGame(x.game, me)).length;
  const [side, setSide] = useState(waitingForMe || intent ? 'two' : 'one');
  const [picked, setPicked] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [tally, setTally] = useState(() => readTally(couple.id));
  const names = [nameOf(couple, me), nameOf(couple, partner)];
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
  const inGame = Boolean(playing || (side === 'two' && openId));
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
  const won = (who) => {
    if (who === 'draw') return;
    setTally((old) => {
      const next = old.map((n, i) => n + (i === who ? 1 : 0));
      try { localStorage.setItem(tallyKey(couple.id), JSON.stringify(next)); } catch { /* storage blocked: the count lasts until they leave */ }
      return next;
    });
  };

  if (playing) return <div className="zone" onClickCapture={press}><Stage key={playing.id} game={playing} names={names} onWon={won} onExit={() => setPlaying(null)} /></div>;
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
        {side === 'one' ? (
          <>
            <p className="zone-note">Sit face to face and share this phone. Bottom side: {names[0]}. Top side: {names[1]}.</p>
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
        ) : <TwoPhones openId={openId} setOpenId={openFar} />}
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

function Stage({ game, names, onWon, onExit }) {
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
        won.current(s.winner);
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
            <button type="button" className={`toon-btn ${winner === null ? '' : 'toon-go'}`} onClick={again}><RotateCcw size={20} /> {winner === null ? 'Start again' : 'Play again'}</button>
            <button type="button" className="toon-btn" onClick={onExit}>All games</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
