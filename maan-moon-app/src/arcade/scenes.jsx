// Cartoon scenes for the games played on two phones.
import { useCallback, useEffect, useRef, useState } from 'react';
import { LUDO_FINISH } from '../lib/games.js';
import { colorOf, inCheck, legalFrom, PIECE_NAMES, PIECE_PATHS } from '../lib/chess.js';
import { penaltyKicks, SPOTS, TABLES } from '../lib/farGames.js';
import { InfoTip } from '../ui/InfoTip.jsx';
import { buzz } from '../ui/kit.jsx';
import { clamp, DT, H, W } from './core.js';

const LINE = '#251b3b';

// A round cartoon head with a mood.
export function Head({ color = 'hot', mood = 'happy', size = 64 }) {
  const fill = color === 'hot' ? '#ff4f87' : '#4f86ff';
  return (
    <svg className={`head head-${mood}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="14" cy="14" r="8" fill={fill} stroke={LINE} strokeWidth="3.5" /><circle cx="50" cy="14" r="8" fill={fill} stroke={LINE} strokeWidth="3.5" />
      <circle cx="32" cy="35" r="25" fill={fill} stroke={LINE} strokeWidth="3.5" />
      <g className="head-eyes">
        {[23, 41].map((x) => <g key={x}><ellipse cx={x} cy="31" rx="6.5" ry="8" fill="#fff" stroke={LINE} strokeWidth="2.5" /><circle cx={x} cy={mood === 'sad' ? 34 : 31} r="3.4" fill={LINE} /></g>)}
      </g>
      {mood === 'wow' ? <ellipse cx="32" cy="48" rx="4" ry="5" fill={LINE} />
        : mood === 'win' ? <path d="M22 44h20a10 10 0 0 1-20 0z" fill="#fff" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
          : <path d={mood === 'sad' ? 'M25 51q7-7 14 0' : 'M25 46q7 7 14 0'} fill="none" stroke={LINE} strokeWidth="3.5" strokeLinecap="round" />}
      {mood === 'sad' ? <path d="M19 41c-3 4-3 7 0 7s3-3 0-7z" fill="#9fdcff" stroke={LINE} strokeWidth="1.5" /> : null}
    </svg>
  );
}

export function Fighter({ color, name, mood, say, active = false, mine = false }) {
  return (
    <div className={`fighter fighter-${color} ${mine ? 'mine' : ''} ${active ? 'active' : ''}`}>
      <Head color={color} mood={mood} />
      <strong>{name}</strong>
      {say ? <span className="bubble-say" key={say}>{say}</span> : null}
    </div>
  );
}

// ---------- small things people throw on the table ----------
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const Die = ({ value, className = '' }) => <span className={`die ${className}`} role="img" aria-label={`Dice ${value}`}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[value]?.includes(i) ? 'on' : ''} />)}</span>;
const RANK = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
const PlayingCard = ({ value, suit = '♥' }) => <span className={`pcard ${suit === '♥' ? 'red' : ''}`}><b>{RANK[value] || value}</b><i>{suit}</i></span>;
const HANDS = { rock: '✊', paper: '✋', scissors: '✌️' };
const PAIRS = { heart: '💗', ring: '💍', coffee: '☕', star: '⭐' };
const Coin = ({ side, flip = false }) => <span className={`tcoin ${flip ? 'flip-in' : ''}`}>{side === 'heads' ? '😀' : '🌙'}</span>;

// What a finished move looks like.
function Thing({ game, slot, index }) {
  const value = game.revealed?.[slot];
  const move = game.moves?.[slot];
  if (game.type === 'dice') return <Die value={value} className="roll-in" />;
  if (game.type === 'cards') return <PlayingCard value={value} suit={index ? '♠' : '♥'} />;
  if (game.type === 'coin') return <Coin side={value === 2 ? move : move === 'heads' ? 'tails' : 'heads'} flip />;
  if (game.type === 'rps') return <span className={`hand ${index ? 'hand-down' : ''}`}>{HANDS[move]}</span>;
  if (game.type === 'memory') return <span className="pcard"><i className="big-i">{PAIRS[move]}</i></span>;
  if (game.type === 'loveguess') return <span className="love">{move}%</span>;
  if (game.type === 'number') return <span className="ball">{move}</span>;
  if (game.type === 'scramble') return <span className="word">{move}</span>;
  return <span className="hand">⚡</span>;
}

const ASK = {
  rps: 'Pick your hand', dice: 'Tap the dice to roll', cards: 'Tap the deck to draw a card', number: 'Which ball is the secret one?',
  coin: 'Call it: heads or tails?', quicktap: 'Tap first to win!', loveguess: 'How full is the love meter?', scramble: 'Which word is hidden?', memory: 'Which pair is hidden?'
};

// Games where each person makes one hidden move.
function Duel({ game, me, rival, players, myTurn, onMove }) {
  const [sent, setSent] = useState(null);
  const pick = (move) => {
    if (sent) return;
    buzz();
    setSent(move);
    Promise.resolve(onMove(move)).then((ok) => { if (ok === false) setSent(null); });
  };
  if (game.finished) {
    const secret = game.targetNumber ? (game.type === 'loveguess' ? <span className="love">{game.targetNumber}%</span> : <span className="ball">{game.targetNumber}</span>)
      : game.targetWord ? <span className="word">{game.targetWord}</span> : game.targetPair ? <span className="pcard"><i className="big-i">{PAIRS[game.targetPair]}</i></span> : null;
    const row = (slot) => <div className={`throw ${slot === me ? 'mine' : ''} ${game.winner === slot ? 'won' : ''}`}>{game.moves?.[slot] ? <Thing game={game} slot={slot} index={players.indexOf(slot)} /> : <span className="late">Too late!</span>}</div>;
    return <div className="table-duel">{row(rival)}{secret ? <div className="secret"><small>Secret</small>{secret}</div> : <span className="clash">VS</span>}{row(me)}</div>;
  }
  const theirs = <div className="throw">{game.moves?.[rival] ? <span className="pback">✓</span> : <span className="pback wait">?</span>}</div>;
  if (!myTurn) return <div className="table-duel">{theirs}<span className="clash">VS</span><div className="throw mine"><span className="pback">✓</span></div></div>;
  const button = (move, child, label) => <button key={move} type="button" className={`pick ${sent === move ? 'sent' : ''}`} disabled={Boolean(sent)} aria-label={label} onClick={() => pick(move)}>{child}</button>;
  const options = {
    rps: () => Object.entries(HANDS).map(([k, v]) => button(k, <span className="hand">{v}</span>, k === 'rock' ? 'Stone' : k)),
    dice: () => button('roll', <Die value={5} className="wobble" />, 'Roll the dice'),
    cards: () => button('draw', <span className="deck"><span className="pback">🌙</span></span>, 'Draw a card'),
    number: () => ['1', '2', '3', '4', '5'].map((n) => button(n, <span className="ball">{n}</span>, `Number ${n}`)),
    coin: () => ['heads', 'tails'].map((s) => button(s, <><Coin side={s} /><b>{s === 'heads' ? 'Heads' : 'Tails'}</b></>, s)),
    quicktap: () => button('tap', <span className="bigred">TAP!</span>, 'Tap'),
    loveguess: () => ['25', '50', '75', '100'].map((n) => button(n, <span className="meter"><i style={{ height: `${n}%` }} /><b>{n}%</b></span>, `${n} percent`)),
    scramble: () => ['cringe', 'cuddle', 'forever', 'silly'].map((w) => button(w, <span className="word">{w}</span>, w)),
    memory: () => Object.entries(PAIRS).map(([k, v]) => button(k, <span className="pcard"><i className="big-i">{v}</i></span>, k))
  };
  return <div className="table-duel">{game.type === 'quicktap' ? null : theirs}<p className="ask">{ASK[game.type]}</p><div className={`picks picks-${game.type}`}>{options[game.type]?.()}</div></div>;
}

function TicTacToe({ game, myTurn, onMove }) {
  return (
    <div className="far-ttt" role="grid" aria-label="Tic tac toe board">
      {(game.board || Array(9).fill(null)).map((cell, i) => (
        <button key={i} type="button" disabled={!myTurn || Boolean(cell)} onClick={() => { buzz(); onMove(String(i)); }} aria-label={`Box ${i + 1} ${cell || 'empty'}`}>
          {cell ? <span className="ttt-mark"><Head color={cell === 'X' ? 'hot' : 'sky'} size={74} /></span> : null}
        </button>
      ))}
    </div>
  );
}

// The road goes left to right, then right to left, from the bottom up.
const COLS = 5;
const ROWS = LUDO_FINISH / COLS;
const spot = (step) => {
  const i = Math.max(step, 1) - 1;
  const row = Math.floor(i / COLS);
  return { left: (row % 2 ? COLS - 1 - (i % COLS) : i % COLS) * (100 / COLS), top: (ROWS - 1 - row) * (100 / ROWS) };
};
function Ludo({ game, players, myTurn, onMove }) {
  const [busy, setBusy] = useState(false);
  const last = game.lastRoll || {};
  return (
    <div className="stack">
      <div className="road">
        {Array.from({ length: LUDO_FINISH }, (_, i) => i + 1).map((n) => <span key={n} className={`stone ${n === LUDO_FINISH ? 'end' : n % 2 ? 'odd' : ''}`} style={{ left: `${spot(n).left}%`, top: `${spot(n).top}%` }}>{n === LUDO_FINISH ? '🏁' : n}</span>)}
        {players.map((slot, i) => {
          const at = game.positions?.[slot] || 0;
          const p = spot(at);
          return <span key={slot} className={`runner runner-${i} ${at ? '' : 'home'}`} style={{ left: `${p.left}%`, top: `${p.top}%` }}><Head color={i ? 'sky' : 'hot'} size={40} /></span>;
        })}
      </div>
      <div className="row between rolls">
        {players.map((slot) => <span key={`${slot}${game.positions?.[slot]}`}>{last[slot] ? <Die value={last[slot]} className="small-die roll-in" /> : <small>At start</small>}</span>)}
      </div>
      {myTurn ? <button type="button" className="toon-btn toon-go" disabled={busy} onClick={() => { buzz(); setBusy(true); Promise.resolve(onMove('roll')).finally(() => setBusy(false)); }}>🎲 Roll the dice</button> : null}
    </div>
  );
}

const SHELLS = [[50, 50], [28, 32], [72, 68], [72, 30], [28, 70], [50, 20], [50, 80], [18, 50], [82, 50]];
// My pits are always the row near me, sown left to right; theirs run the other way.
function Shells({ game, players, me, myTurn, onMove }) {
  const side = players.indexOf(me);
  const mine = Array.from({ length: 7 }, (_, i) => side * 7 + i);
  const theirs = Array.from({ length: 7 }, (_, i) => (1 - side) * 7 + 6 - i);
  const pit = (i, own) => (
    <button key={i} type="button" disabled={!own || !myTurn || !game.pits[i]} className={game.lastPit === i ? 'last' : ''} aria-label={`${own ? 'My' : 'Their'} pit, ${game.pits[i]} shells`} onClick={() => { buzz(); onMove(String(i)); }}>
      {SHELLS.slice(0, game.pits[i]).map(([x, y], k) => <i key={k} style={{ left: `${x}%`, top: `${y}%` }} />)}
      {game.pits[i] ? <b>{game.pits[i]}</b> : null}
    </button>
  );
  return (
    <div className="far-sozhi">
      <p>Won: <b>{game.won[1 - side]}</b></p>
      <div className="wood"><div>{theirs.map((i) => pit(i, false))}</div><div className="own">{mine.map((i) => pit(i, true))}</div></div>
      <p>Won: <b>{game.won[side]}</b> <InfoTip title="Pallanguzhi">Tap a pit on your side. Its shells drop one by one into the next pits. If the pit after your last shell is empty, you win the shells in the pit after that. When a pit gets exactly 4 shells, its owner wins them.</InfoTip></p>
    </div>
  );
}

function ChessBoard({ game, me, myTurn, onMove }) {
  const [pick, setPick] = useState(null);
  const [sure, setSure] = useState(false);
  const mine = game.white === me ? 'w' : 'b';
  const { chess } = game;
  const targets = myTurn && pick !== null ? legalFrom(chess, pick) : [];
  const check = inCheck(chess);
  const tap = (sq) => {
    if (targets.includes(sq)) { buzz(); setPick(null); onMove(`${pick}-${sq}`); return; }
    setPick(colorOf(chess.b[sq]) === mine && sq !== pick ? sq : null);
  };
  return (
    <div className="stack">
      <div className="chess" role="grid" aria-label="Chess board">
        {Array.from({ length: 64 }, (_, i) => (mine === 'w' ? i : 63 - i)).map((sq) => {
          const p = chess.b[sq];
          const kind = p.toLowerCase();
          const color = colorOf(p);
          const where = `${'abcdefgh'[sq % 8]}${8 - (sq >> 3)}`;
          const cls = [(sq + (sq >> 3)) % 2 ? 'dark' : '', sq === pick || game.lastMove?.includes(sq) ? 'lit' : '', targets.includes(sq) ? 'goal' : '', check && kind === 'k' && color === chess.t ? 'check' : ''].join(' ');
          return (
            <button key={sq} type="button" className={cls} disabled={!myTurn} onClick={() => tap(sq)} aria-label={`${where} ${color ? `${color === mine ? 'my' : 'their'} ${PIECE_NAMES[kind]}` : 'empty'}`}>
              {color ? <svg viewBox="0 0 24 24" className={color === 'w' ? 'first' : 'second'}><path d={PIECE_PATHS[kind]} /></svg> : null}
            </button>
          );
        })}
      </div>
      {game.finished ? <p className="ask">{game.endedBy}</p> : check ? <p className="ask">{myTurn ? 'Check! Save your king.' : 'Check!'}</p> : null}
      {myTurn ? <button type="button" className="toon-btn toon-sm give-up" onClick={() => (sure ? onMove('giveup') : setSure(true))}>{sure ? 'Sure? Tap again' : 'Give up'}</button> : null}
    </div>
  );
}

const BOARDS = { tictactoe: TicTacToe, ludo: Ludo, pallanguzhi: Shells, chess: ChessBoard };
export function Scene(props) {
  const Board = BOARDS[props.game.type] || Duel;
  return <Board {...props} />;
}

// ---------- Penalty Kicks: pick 5 kicks and 5 saves, then both watch the same show ----------
const X = { L: 62, C: 150, R: 238 };
function Goal({ ball, keeper, keeperColor, kick = null, children }) {
  return (
    <div className="goal-wrap">
      <svg viewBox="0 0 300 250" className="goal" aria-hidden="true">
        <rect width="300" height="250" rx="18" fill="#7fdb7a" /><path d="M0 125h300v42H0zM0 209h300v41H0z" fill="#6fcf6c" />
        <rect x="18" y="20" width="264" height="100" fill="rgba(255,255,255,.5)" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <path key={i} d={`M${42 + i * 24} 20v100`} stroke="rgba(37,27,59,.13)" strokeWidth="2" />)}
        {[40, 60, 80, 100].map((y) => <path key={y} d={`M18 ${y}h264`} stroke="rgba(37,27,59,.13)" strokeWidth="2" />)}
        <path d="M18 122V20h264v102" fill="none" stroke={LINE} strokeWidth="13" strokeLinejoin="round" strokeLinecap="round" /><path d="M18 122V20h264v102" fill="none" stroke="#fff" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
        <g className="mover" style={{ transform: `translate(${X[keeper] || 150}px, 88px) rotate(${keeper === 'L' ? -38 : keeper === 'R' ? 38 : 0}deg)` }}>
          <rect x="-15" y="4" width="30" height="32" rx="9" fill={keeperColor === 'hot' ? '#ff4f87' : '#4f86ff'} stroke={LINE} strokeWidth="3.5" />
          <circle cx="-24" cy="2" r="8" fill="#ffd23f" stroke={LINE} strokeWidth="3" /><circle cx="24" cy="2" r="8" fill="#ffd23f" stroke={LINE} strokeWidth="3" />
          <circle cy="-10" r="17" fill="#ffdcc2" stroke={LINE} strokeWidth="3.5" /><circle cx="-6" cy="-12" r="3" fill={LINE} /><circle cx="6" cy="-12" r="3" fill={LINE} /><path d="M-5 -4q5 5 10 0" fill="none" stroke={LINE} strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g className="mover" key={kick} style={{ transform: ball ? `translate(${X[ball]}px, 76px) scale(.75)` : 'translate(150px, 212px)' }}>
          <circle r="17" fill="#fff" stroke={LINE} strokeWidth="3.5" /><circle cx="-5" cy="-3" r="2.8" fill={LINE} /><circle cx="6" cy="-3" r="2.8" fill={LINE} /><circle cy="6" r="3" fill={LINE} />
        </g>
      </svg>
      {children}
    </div>
  );
}

const SIDE_NAME = { L: 'Left', C: 'Middle', R: 'Right' };
export function PenaltyScene({ game, me, rival, players, myTurn, onMove, onSettled }) {
  const [picks, setPicks] = useState('');
  const [beat, setBeat] = useState(0); // each kick is two beats: ready, then kick
  const settle = useRef(onSettled);
  useEffect(() => { settle.current = onSettled; });
  const finished = game.finished;
  useEffect(() => {
    if (!finished) return undefined;
    if (beat >= 20) { settle.current(); return undefined; }
    const id = window.setTimeout(() => setBeat(beat + 1), beat % 2 ? 1100 : 550);
    return () => window.clearTimeout(id);
  }, [finished, beat]);
  const color = (slot) => (players.indexOf(slot) ? 'sky' : 'hot');

  if (finished) {
    const show = players.map((slot, i) => penaltyKicks(game.moves[slot], game.moves[players[1 - i]]));
    const n = Math.min(Math.floor(beat / 2), 9);
    const kicker = n % 2;
    const kicked = beat % 2 === 1 || beat >= 20;
    const now = show[kicker][Math.floor(n / 2)];
    const shown = (i) => show[i].slice(0, Math.floor((Math.floor((beat + 1) / 2) + (i ? 0 : 1)) / 2));
    const dots = (slot) => { const i = players.indexOf(slot); const list = shown(i); return <p className={`dots dots-${color(slot)}`}>{Array.from({ length: 5 }, (_, k) => <i key={k} className={list[k] ? (list[k].goal ? 'in' : 'out') : ''} />)}<b>{list.filter((k) => k.goal).length}</b></p>; };
    return (
      <div className="stack penalty" onClick={() => setBeat(20)}>
        {dots(rival)}
        <Goal ball={kicked ? now.kick : null} keeper={kicked ? now.dive : 'C'} keeperColor={players[1 - kicker] === players[1] ? 'sky' : 'hot'} kick={n}>
          {kicked ? <span className="shout" key={beat}>{now.goal ? 'GOAL!' : 'SAVED!'}</span> : null}
        </Goal>
        {dots(me)}
        {beat < 20 ? <p className="zone-note center">Tap to skip</p> : null}
      </div>
    );
  }
  if (!myTurn) return <div className="stack penalty"><Goal keeper="C" keeperColor={color(rival)} /><p className="ask">Your kicks are in. The show starts when both of you are ready.</p></div>;
  const kicking = picks.length < 5;
  const choose = (s) => {
    buzz();
    const next = picks + s;
    setPicks(next);
    if (next.length === 10) Promise.resolve(onMove(`${next.slice(0, 5)}-${next.slice(5)}`)).then((ok) => { if (ok === false) setPicks(next.slice(0, 9)); });
  };
  return (
    <div className="stack penalty">
      <p className="ask">{picks.length >= 10 ? 'Sending…' : kicking ? `Kick ${picks.length + 1} of 5: where do you shoot?` : `Save ${picks.length - 4} of 5: where do you jump?`}</p>
      <Goal keeper={kicking ? 'C' : picks.length > 5 ? picks.at(-1) : 'C'} keeperColor={color(kicking ? rival : me)}>
        <div className="zones">{SPOTS.map((s) => <button key={s} type="button" disabled={picks.length >= 10} aria-label={`${kicking ? 'Kick' : 'Jump'} ${SIDE_NAME[s]}`} onClick={() => choose(s)}><span>{kicking ? '⚽' : '🧤'}</span></button>)}</div>
      </Goal>
      <p className="dots">{Array.from({ length: 5 }, (_, k) => <i key={k} className={(kicking ? picks : picks.slice(5))[k] ? 'set' : ''} />)}</p>
    </div>
  );
}

// ---------- Pool and Mini Golf ----------
const copy = (v) => JSON.parse(JSON.stringify(v));
export function TableScene({ game, me, players, myTurn, onMove, names, onSettled }) {
  const engine = TABLES[game.type];
  const side = players.indexOf(me);
  const wrap = useRef(null);
  const canvas = useRef(null);
  const live = useRef(null); // { s, goal, sent }: what is on screen, the table it must end on, my shot still on its way
  const [moving, setMoving] = useState(false);
  const n = game.shot?.n || 0;
  const latest = useRef(game);
  useEffect(() => { latest.current = game; }, [game]);
  const settle = useRef(onSettled);
  useEffect(() => { settle.current = onSettled; });

  // A new shot came in: roll it from the table before it. My own shot is already rolling here.
  const seen = useRef(-1);
  useEffect(() => {
    if (seen.current === n) return;
    const first = seen.current === -1;
    seen.current = n;
    const g = latest.current;
    if (live.current?.sent) { live.current.sent = false; live.current.goal = copy(g.table); return; }
    if (!n || (first && g.shot.side === side && !g.finished)) { live.current = { s: copy(g.table), goal: null, sent: false }; return; }
    const s = copy(g.before);
    engine.shoot(s, g.shot.vx, g.shot.vy);
    live.current = { s, goal: copy(g.table), sent: false };
    setMoving(true);
  }, [n, engine, side]);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    ctx.viewer = side;
    const fit = () => {
      if (!wrap.current) return;
      const { clientWidth: w, clientHeight: h } = wrap.current;
      const scale = Math.max(0.2, Math.min(w / W, h / H));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      Object.assign(canvas.current.style, { width: `${W * scale}px`, height: `${H * scale}px` });
      canvas.current.width = Math.round(W * scale * dpr);
      canvas.current.height = Math.round(H * scale * dpr);
      const k = scale * dpr;
      // The second player sees the table from the other end.
      ctx.setTransform(side ? -k : k, 0, 0, side ? -k : k, side ? W * k : 0, side ? H * k : 0);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(wrap.current);
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    const tick = (now) => {
      const t = live.current;
      if (t) {
        const busy = t.s.winner === null && (t.s.rolling || t.s.wait);
        if (busy) {
          owed = Math.min(owed + (now - last) / 1000, 0.1);
          while (owed >= DT && t.s.winner === null) { engine.step(t.s, DT); owed -= DT; }
        } else {
          owed = 0;
          if (t.goal) {
            t.s = t.goal;
            t.goal = null;
            setMoving(false);
          }
          if (t.s.winner !== null && !t.sent && !t.told && latest.current.finished) { t.told = true; settle.current(); }
        }
        engine.draw(ctx, t.s, names);
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- names only change the labels
  }, [engine, side]);

  const point = useCallback((e) => {
    const r = canvas.current.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width, 0, 1) * W;
    const y = clamp((e.clientY - r.top) / r.height, 0, 1) * H;
    return { id: e.pointerId, x: side ? W - x : x, y: side ? H - y : y, side };
  }, [side]);
  const down = (e) => {
    const t = live.current;
    if (!myTurn || moving || !t || t.sent || t.goal) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    engine.down(t.s, point(e));
  };
  const move = (e) => { if (live.current?.s.aim) engine.move(live.current.s, point(e)); };
  const up = (e) => {
    const t = live.current;
    if (!t?.s.aim) return;
    const shoot = engine.shoot;
    let shot = null;
    // Catch the speed the game works out, so both phones play the very same shot.
    engine.up.call({ shoot: (s, vx, vy) => { shot = { vx, vy }; shoot(s, vx, vy); } }, t.s, { ...point(e), cancel: e.type !== 'pointerup' });
    if (!shot) return;
    buzz('heavy');
    t.sent = true;
    setMoving(true);
    Promise.resolve(onMove(JSON.stringify(shot))).then((ok) => {
      if (ok !== false) return;
      live.current = { s: copy(latest.current.table), goal: null, sent: false }; // not sent: put the balls back
      setMoving(false);
    });
  };
  return (
    <div className="far-table" ref={wrap} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvas} role="img" aria-label={`${game.title}. Pull back and let go to shoot.`} />
    </div>
  );
}
