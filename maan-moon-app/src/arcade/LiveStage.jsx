// A live game on two phones: both play at the same moment.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { holdAwake } from '../lib/keepAwake.js';
import { openLink } from '../lib/liveLink.js';
import { buzz, DeerMoon } from '../ui/kit.jsx';
import { clamp, H, W } from './core.js';
import { listener } from './listen.js';
import { Guest, Host } from './netplay.js';
import { play } from './sound.js';
import SoundButton from './SoundButton.jsx';

// connect: the link of an open room, in place of the couple's own. invited: I asked the other one to come.
// onBegin, onOver: told to the phone that runs the game (side 0), and to both in an open room. children: shown over the finished game.
export default function LiveStage({ engine, connect, coupleId, gameId, side, slotSide = side, invited = side === 0, forCase, names, onBegin, onOver, onExit, children }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const net = useRef(null);
  const tap = useRef('tap');
  const [link, setLink] = useState('joining');
  const [here, setHere] = useState(false); // the other person is in this game too
  const [phase, setPhase] = useState('wait');
  const [count, setCount] = useState(0);
  const [begun, setBegun] = useState(false); // the two of you have played already
  const [lag, setLag] = useState(null);
  const over = useRef(onOver);
  const began = useRef(onBegin);
  useEffect(() => { over.current = onOver; began.current = onBegin; });
  useEffect(() => holdAwake(), []);

  useEffect(() => {
    const box = { link: null };
    const send = (m) => box.link?.send(m);
    const game = side === 0 ? new Host(engine, send) : new Guest(engine, send);
    net.current = game;
    let inRoom = false;
    let away = false;
    let told = false;
    let rang = false;
    const sync = () => { const both = inRoom && !away && !document.hidden; setHere(inRoom && !away); game.ready(both); };
    box.link = (connect || ((h) => openLink(coupleId, gameId, h)))({
      state: (s) => { setLink(s); if (s !== 'open') { inRoom = false; sync(); } },
      room: (on) => {
        const was = inRoom;
        inRoom = on[1 - slotSide];
        if (inRoom && !was) away = false;
        send({ t: 'eye', on: !document.hidden });
        sync();
      },
      message: (m) => {
        if (m.t === 'ping') send({ t: 'pong', at: m.at });
        else if (m.t === 'pong') { const ms = performance.now() - m.at; game.rtt = game.rtt ? game.rtt * 0.7 + ms / 1000 * 0.3 : ms / 1000; setLag(Math.round(game.rtt * 1000)); }
        else if (m.t === 'eye') { away = !m.on; sync(); }
        else game.receive(m);
      }
    });
    const onVis = () => { send({ t: 'eye', on: !document.hidden }); sync(); };
    document.addEventListener('visibilitychange', onVis);
    const pinger = window.setInterval(() => send({ t: 'ping', at: performance.now() }), 1000);

    const ctx = canvas.current.getContext('2d');
    ctx.viewer = side;
    const fit = () => {
      if (!wrap.current) return;
      const { clientWidth: w, clientHeight: h } = wrap.current;
      const scale = Math.max(0.2, Math.min(w / W, h / H));
      const k = scale * Math.min(window.devicePixelRatio || 1, 2);
      Object.assign(canvas.current.style, { width: `${W * scale}px`, height: `${H * scale}px` });
      canvas.current.width = Math.round(W * k);
      canvas.current.height = Math.round(H * k);
      // Each person sees their own side at the bottom.
      ctx.setTransform(side ? -k : k, 0, 0, side ? -k : k, side ? W * k : 0, side ? H * k : 0);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(wrap.current);
    let frame = 0;
    let last = performance.now();
    let points = 0;
    let counted = 0;
    const ears = listener(engine, side);
    tap.current = ears.tap;
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.25);
      game.frame(dt);
      last = now;
      const s = game.view;
      const total = s.score[0] + s.score[1];
      if (total !== points) { points = total; buzz(); }
      if (game.phase === 'play' || game.phase === 'over') ears.hear(s, dt).forEach(([name, loud]) => play(name, loud));
      const left = game.phase === 'count' ? Math.ceil(game.count) : 0;
      if (left && left !== counted) play('count');
      if (!left && counted && game.phase === 'play') { play('go'); setBegun(true); if (side === 0) began.current?.(); }
      counted = left;
      if (game.phase === 'over' && !rang) { rang = true; play(s.winner === 'draw' ? 'draw' : s.winner === side ? 'win' : 'lose'); }
      setPhase(game.phase);
      setCount(Math.ceil(game.count));
      engine.draw(ctx, s, names);
      if ((side === 0 || connect) && game.phase === 'over' && !told) { told = true; over.current({ s: s.score, w: s.winner }); }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.clearInterval(pinger);
      document.removeEventListener('visibilitychange', onVis);
      box.link.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- names only change the labels; a new game gets a new key
  }, [engine, connect, coupleId, gameId, side, slotSide]);

  const finger = useRef(null);
  const point = (e) => {
    const r = canvas.current.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width, 0, 1) * W;
    const y = clamp((e.clientY - r.top) / r.height, 0, 1) * H;
    return { id: 1, x: side ? W - x : x, y: side ? H - y : y, cancel: e.type === 'pointercancel' };
  };
  const down = (e) => {
    if (finger.current !== null) return;
    finger.current = e.pointerId;
    if (phase === 'play') play(tap.current);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    net.current.input('d', point(e));
  };
  const move = (e) => { if (finger.current === e.pointerId) net.current.input('m', point(e)); };
  const up = (e) => { if (finger.current === e.pointerId) { finger.current = null; net.current.input('u', point(e)); } };

  const rival = names[1 - side];
  const wait = link === 'moved' ? ['You opened this game on another screen', 'Play there, or go back and open it here again.']
    : link === 'joining' ? ['Getting ready…', '']
      : link === 'lost' ? ['No connection', 'Trying again. Check your internet.']
        : begun && !here ? [`${rival} left the game`, 'The game waits here. It goes on when they come back.']
        : !here || phase === 'wait' ? [`Waiting for ${rival}`, invited && !connect ? `${rival} got an invite. The game starts when both of you are here. Ask them to open Games.` : 'The game starts when both of you are here.'] : null;
  return (
    <div className="far-stage live-stage">
      <div className="stage-bar">
        <button type="button" className="toon-btn toon-sm" data-back aria-label="All games" onClick={() => { buzz(); onExit(); }}><ArrowLeft size={20} /></button>
        <strong className="grow">{engine.title}</strong>
        {here && lag !== null ? <span className={`lag ${lag > 220 ? 'slow' : ''}`}>{lag > 220 ? 'Slow net' : 'Live'}</span> : null}
        <SoundButton />
      </div>
      {forCase ? <p className="zone-note center">For the case "{forCase}"</p> : null}
      <div className="far-table" ref={wrap} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
        <canvas ref={canvas} role="img" aria-label={`${engine.title}, live with ${rival}. You play from the bottom.`} />
        {!wait && phase === 'count' ? <div className="stage-count" key={count}><b>{count}</b></div> : null}
      </div>
      {wait && phase !== 'over' ? (
        <div className="zone-pop"><div className="zone-card" role="status">
          <DeerMoon size={96} /><h2>{wait[0]}</h2>{wait[1] ? <p>{wait[1]}</p> : null}
          {link === 'open' ? <p className="how">{engine.how}</p> : null}
          <button type="button" className="toon-btn" onClick={onExit}>All games</button>
        </div></div>
      ) : null}
      {phase === 'over' ? children : null}
    </div>
  );
}
