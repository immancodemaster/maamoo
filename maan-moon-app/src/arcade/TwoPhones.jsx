// "Two phones" in the Game Zone: each person plays on their own phone, moves go through the room.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Play, RotateCcw } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { canPlayGame, gameCatalog, getGameMeta, inviteExpired, isKnownGame, isLiveGame, TURN_GAMES } from '../lib/games.js';
import { TABLES } from '../lib/farGames.js';
import { buzz, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { Finder, useFinder } from './Finder.jsx';
import { engineOf } from './index.js';
import { GAMES } from './list.js';
import LiveStage from './LiveStage.jsx';
import { play } from './sound.js';
import SoundButton from './SoundButton.jsx';
import Preview from './Preview.jsx';
import { Fighter, PenaltyScene, Scene, TableScene } from './scenes.jsx';

const OLD_AFTER = 10 * 60000;
const recent = (g) => g && !inviteExpired(g) && (!g.finished || Date.now() - (g.finishedAt || 0) < OLD_AFTER);

export default function TwoPhones({ openId, setOpenId }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [picked, setPicked] = useState(null);
  const [since, setSince] = useState(null); // newest game id before my invite, until the new one shows up
  const names = [nameOf(couple, me), nameOf(couple, partner)];
  const all = [
    ...couple.proposals.filter((p) => p.game && isKnownGame(p.game.type) && !p.game.here && !p.claim).map((p) => ({ id: p.id, forCase: p.crimeName, game: p.game, players: [p.proposedBy, p.proposedFor], at: p.createdAt })),
    ...couple.gameSessions.filter((s) => s.game && isKnownGame(s.game.type)).map((s) => ({ id: s.id, game: s.game, players: s.players, at: s.createdAt }))
  ];
  // Of several open live invites to the same game only the newest is shown.
  const old = (x) => isLiveGame(x.game.type) && !x.game.finished && all.some((y) => y.game.type === x.game.type && !y.game.finished && y.at > x.at);
  const live = all.filter((x) => recent(x.game) && !old(x)).sort((a, b) => Number(canPlayGame(b.game, me)) - Number(canPlayGame(a.game, me)) || b.at - a.at);
  const history = couple.gameSessions.filter((s) => s.game?.finished && isKnownGame(s.game.type)).slice(0, 8);
  const wins = (slot) => all.filter((x) => x.game.finished && x.game.winner === slot).length;

  const newest = couple.gameSessions[0]?.id || '';
  useEffect(() => { if (since !== null && newest !== since) { setSince(null); setOpenId(newest); } }, [since, newest, setOpenId]);

  const invite = (type) => {
    setPicked(null);
    setSince(newest);
    run(() => actions.inviteGame(type), { ok: 'Game invite sent' }).then((ok) => { if (!ok) setSince(null); });
  };
  const finder = useFinder();
  // The short games from lib/games.js have no kind of their own.
  const shown = gameCatalog.filter((g) => (!couple.demo || g.mode !== 'live') && finder.fits({ title: g.title, kind: g.kind || GAMES.find((k) => k.id === g.type)?.kind || 'quick' }));
  const item = all.find((x) => x.id === openId);
  // The other one already asked for another round of the same game.
  const again = item?.game.finished ? couple.gameSessions.find((s) => s.invitedBy === partner && s.game?.type === item.game.type && !s.game.finished && s.createdAt > item.game.finishedAt - 5000) : null;
  if (item && isLiveGame(item.game.type) && !item.game.finished) {
    return (
      <LiveStage
        key={item.id} engine={engineOf(item.game.type)} coupleId={couple.id} gameId={item.id}
        side={item.players.indexOf(me)} slotSide={me === 'partnerA' ? 0 : 1} names={item.players.map((p) => nameOf(couple, p))}
        invited={item.game.startedBy === me} forCase={item.forCase}
        onBegin={item.forCase && !item.game.begun ? () => actions.playProposalMove(item.id, 'begin').catch(() => {}) : null}
        onOver={(end) => run(() => (item.forCase ? actions.playProposalMove : actions.playCasualMove)(item.id, JSON.stringify(end)))} onExit={() => setOpenId(null)}
      />
    );
  }
  if (item) {
    return (
      <FarStage
        key={item.id} item={item} onExit={() => setOpenId(null)}
        againLabel={again ? `Join ${names[1]} again` : 'Play again'}
        onMove={(mv) => run(() => (item.forCase ? actions.playProposalMove(item.id, mv) : actions.playCasualMove(item.id, mv)))}
        onReplay={again ? () => setOpenId(again.id) : !item.forCase ? () => invite(item.game.type) : item.game.draw ? () => run(() => actions.replayProposalGame(item.id)) : null}
      />
    );
  }

  return (
    <>
      <p className="zone-note">Play from anywhere, each on your own phone. {names[1]} gets an invite. Winner gets +1 escape pass & +15 XP.</p>
      <div className="zone-score"><span>{names[0]}</span><b>{wins(me)} : {wins(partner)}</b><span>{names[1]}</span></div>
      {live.length ? <h2 className="zone-title">Playing now</h2> : null}
      {live.map((x) => {
        const mine = canPlayGame(x.game, me);
        return (
          <button key={x.id} type="button" className={`far-row ${mine ? 'mine' : ''}`} onClick={() => { buzz(); setOpenId(x.id); }}>
            <span className="far-emoji">{getGameMeta(x.game.type).emoji}</span>
            <span className="grow"><strong>{x.game.title}</strong><small>{x.forCase ? `For "${x.forCase}"` : timeAgo(x.at)}</small></span>
            <em>{x.game.finished ? 'See result' : isLiveGame(x.game.type) ? 'Play live' : mine ? 'Your move!' : 'Waiting'}</em>
          </button>
        );
      })}
      <h2 className="zone-title">New game</h2>
      <Finder finder={finder} count={shown.length} />
      <div className="zone-grid far-grid">
        {shown.map((g, i) => <FarTile key={g.type} meta={g} i={i} names={names} onPick={() => { buzz(); setPicked(g); }} />)}
      </div>
      {history.length ? (
        <>
          <h2 className="zone-title">Last games</h2>
          <ul className="far-history">{history.map((s) => <li key={s.id}><span>{getGameMeta(s.game.type).emoji}</span><span className="grow">{s.game.title}</span><strong>{s.game.winner ? `${nameOf(couple, s.game.winner)} won` : 'Draw'}</strong></li>)}</ul>
        </>
      ) : null}
      {picked ? (
        <div className="zone-pop zone-pop-fixed" data-back onClick={(e) => { if (e.target === e.currentTarget) setPicked(null); }}>
          <div className="zone-card" role="dialog" aria-modal="true" aria-label={picked.title}>
            <h2>{picked.emoji} {picked.title}</h2>
            <p>{picked.blurb}</p>
            {picked.mode === 'live' ? <p>{engineOf(picked.type).how}</p> : null}
            <button type="button" className="toon-btn toon-go" onClick={() => { buzz(); invite(picked.type); }}><Play size={22} fill="currentColor" /> Invite {names[1]}</button>
            <button type="button" className="toon-btn" onClick={() => setPicked(null)}>Back</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

const TILE_COLORS = ['#ff8fc0', '#ffd23f', '#5fd0ff', '#b79bff', '#4fd68f', '#ff8a5c'];
function FarTile({ meta, i, names, onPick }) {
  const drawn = engineOf(meta.type);
  return (
    <button type="button" className="zone-tile" style={{ '--tile': TILE_COLORS[i % TILE_COLORS.length], '--i': Math.min(i, 8) }} onClick={onPick}>
      {drawn ? <span className="tile-pic"><Preview game={drawn} names={names} />{meta.mode === 'live' ? <i>LIVE</i> : null}</span> : <span className="far-art" aria-hidden="true">{meta.emoji}</span>}
      <strong>{meta.title}</strong>
    </button>
  );
}

// One game over the whole screen: the other person on top, me below, like sitting face to face.
function FarStage({ item, onMove, onReplay, onExit, againLabel }) {
  const { couple, me, partner, celebrate } = useMaamoo();
  const { game, players } = item;
  const meta = getGameMeta(game.type);
  const myTurn = canPlayGame(game, me);
  const turns = TURN_GAMES.includes(game.type);
  // The result waits until the dice, balls or kicks have been shown.
  const [settled, setSettled] = useState(isLiveGame(game.type));
  const watches = game.type === 'penalty' || Boolean(TABLES[game.type]);
  useEffect(() => {
    if (!game.finished) { setSettled(false); return undefined; }
    if (watches) return undefined;
    const id = window.setTimeout(() => setSettled(true), turns ? 700 : 1700);
    return () => window.clearTimeout(id);
  }, [game.finished, watches, turns]);
  const done = game.finished && settled;
  const cheered = useRef(false);
  // A live game has already played its ending sound.
  const rang = useRef(Boolean(game.finished));
  useEffect(() => {
    if (!game.finished) rang.current = false;
    else if (done && !rang.current) { rang.current = true; play(!game.winner ? 'draw' : game.winner === me ? 'win' : 'lose'); }
  }, [done, game.finished, game.winner, me]);
  useEffect(() => {
    if (done && game.winner === me && !cheered.current && Date.now() - (game.finishedAt || 0) < 60000) { cheered.current = true; celebrate(); }
    if (!game.finished) cheered.current = false;
  }, [done, game.finished, game.winner, game.finishedAt, me, celebrate]);

  const color = (slot) => (players.indexOf(slot) ? 'sky' : 'hot');
  const person = (slot) => {
    const own = slot === me;
    const name = nameOf(couple, slot);
    if (done) return { name, mood: !game.winner ? 'happy' : game.winner === slot ? 'win' : 'sad', say: !game.winner ? 'Draw!' : game.winner === slot ? 'Winner!' : 'Oh no…' };
    if (game.finished) return { name, mood: 'wow', say: '…' };
    if (turns) return { name, active: game.turn === slot, mood: 'happy', say: game.turn === slot ? (own ? 'Your turn!' : 'Thinking…') : '' };
    return { name, active: !game.moves?.[slot], mood: 'happy', say: game.moves?.[slot] ? 'Ready!' : own ? 'Your turn!' : 'Thinking…' };
  };
  const props = { game, me, rival: partner, players, myTurn, onMove };
  return (
    <div className="far-stage">
      <div className="stage-bar">
        <button type="button" className="toon-btn toon-sm" data-back aria-label="All games" onClick={() => { buzz(); onExit(); }}><ArrowLeft size={20} /></button>
        <strong className="grow">{meta.emoji} {game.title}</strong>
        <SoundButton />
      </div>
      {item.forCase ? <p className="zone-note center">For the case "{item.forCase}"</p> : null}
      <Fighter color={color(partner)} {...person(partner)} />
      <div className="far-scene">
        {isLiveGame(game.type) ? <p className="live-score">{!game.score || game.score[0] === game.score[1] ? '🏁' : `${game.score[players.indexOf(me)]} : ${game.score[players.indexOf(partner)]}`}</p>
          : game.type === 'penalty' ? <PenaltyScene key={game.finished ? 'show' : 'pick'} {...props} onSettled={() => setSettled(true)} />
          : TABLES[game.type] ? <TableScene {...props} names={players.map((p) => nameOf(couple, p))} onSettled={() => setSettled(true)} />
            : <Scene {...props} />}
      </div>
      <Fighter color={color(me)} {...person(me)} mine />
      {done ? (
        <div className={`far-result ${game.winner === me ? 'win' : ''}`} role="status">
          <b>{!game.winner ? "It's a draw!" : game.winner === me ? 'You won! 🎉' : `${nameOf(couple, game.winner)} won!`}</b>
          <div className="row">
            {onReplay ? <button type="button" className="toon-btn toon-go grow" onClick={() => { buzz(); setSettled(false); onReplay(); }}><RotateCcw size={20} /> {againLabel}</button> : null}
            <button type="button" className="toon-btn grow" onClick={onExit}>All games</button>
          </div>
        </div>
      ) : !myTurn && !game.finished ? <p className="zone-note center">You can leave. The game waits here.</p> : null}
    </div>
  );
}
