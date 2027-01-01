import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { canPlayGame, displayGameValue, gameCatalog, getGameMeta, LUDO_FINISH, PROPOSAL_GAMES, TURN_GAMES } from '../lib/games.js';
import { colorOf, inCheck, legalFrom, PIECE_NAMES, PIECE_PATHS } from '../lib/chess.js';
import { InfoTip } from '../ui/InfoTip.jsx';
import { Button, EmptyState, Glass, Pill, Segmented, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';

// Games for two phones: each person plays on their own. Shown inside the Game Zone (arcade/GameZone.jsx).
export default function Games() {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const recent = (g) => g && (!g.finished || Date.now() - (g.finishedAt || 0) < 10 * 60000);
  const live = [
    ...couple.proposals.filter((p) => recent(p.game)).map((p) => ({ id: p.id, kind: 'proposal', title: `For "${p.crimeName}"`, game: p.game, players: [p.proposedBy, p.proposedFor], at: p.createdAt })),
    ...couple.gameSessions.filter((s) => recent(s.game)).map((s) => ({ id: s.id, kind: 'casual', title: 'Just for fun', game: s.game, players: s.players, at: s.createdAt }))
  ].sort((a, b) => Number(canPlayGame(b.game, me)) - Number(canPlayGame(a.game, me)));
  const history = couple.gameSessions.filter((s) => s.game?.finished);
  const wins = (slot) => [...couple.gameSessions, ...couple.proposals].filter((x) => x.game?.finished && x.game.winner === slot).length;
  const [view, setView] = useState(live.length ? 'live' : 'new');

  const move = (item) => (mv) => run(() => (item.kind === 'proposal' ? actions.playProposalMove(item.id, mv) : actions.playCasualMove(item.id, mv)));

  return (
    <div className="stack">
      <Glass className="scoreboard" delay={0.05}>
        <div><span className="muted small">{nameOf(couple, me)}</span><strong className="big">{wins(me)}</strong></div>
        <span className="vs anim-beat">VS</span>
        <div><span className="muted small">{nameOf(couple, partner)}</span><strong className="big">{wins(partner)}</strong></div>
      </Glass>
      <Segmented value={view} onChange={setView} options={[{ value: 'live', label: 'Live', badge: live.filter((l) => canPlayGame(l.game, me)).length }, { value: 'new', label: 'New game' }, { value: 'history', label: 'History' }]} />

      {view === 'new' ? (
        <>
          <p className="muted small">Pick a game. {nameOf(couple, partner)} gets an invite. Winner gets +1 escape pass & +15 XP.</p>
          <GameChooser onChoose={(type) => { run(() => actions.inviteGame(type), { ok: 'Game invite sent' }); setView('live'); }} />
        </>
      ) : null}

      {view === 'live' ? (
        live.length === 0 ? <EmptyState emoji="🎮" title="No live games" text="Start one and pretend it's serious." action={<Button onClick={() => setView('new')}>New game</Button>} /> : (
          <div className="stack">
            {live.map((item, i) => (
              <Glass key={item.id} className="card" delay={i * 0.05}>
                <div className="row between"><Pill tone={item.kind === 'proposal' ? 'rose' : 'lilac'}>{item.title}</Pill><span className="muted small">{timeAgo(item.at)}</span></div>
                <GamePlayer game={item.game} players={item.players} onMove={move(item)} onReplay={item.kind === 'proposal' ? () => run(() => actions.replayProposalGame(item.id)) : () => run(() => actions.inviteGame(item.game.type), { ok: 'Rematch sent!' })} />
              </Glass>
            ))}
          </div>
        )
      ) : null}

      {view === 'history' ? (
        history.length === 0 ? <EmptyState emoji="🏆" title="No finished games yet" /> : (
          <Glass className="card">
            <ul className="history">
              {history.map((s) => (
                <li key={s.id}><span>{getGameMeta(s.game.type).emoji}</span><span className="grow">{s.game.title}</span><strong>{s.game.winner ? `${nameOf(couple, s.game.winner)} won` : 'Draw'}</strong><span className="muted small">{timeAgo(s.createdAt)}</span></li>
              ))}
            </ul>
          </Glass>
        )
      ) : null}
    </div>
  );
}

export function GameChooser({ onChoose, forProposal = false }) {
  const list = forProposal ? gameCatalog.filter((g) => PROPOSAL_GAMES.includes(g.type)) : gameCatalog;
  return (
    <div className="game-grid">
      {list.map((g, i) => (
        <button key={g.type} className="glass game-tile pop-in" style={{ animationDelay: `${i * 0.03}s` }} onClick={() => onChoose(g.type)}>
          <span className="game-emoji anim-bob" style={{ animationDelay: `${i * 0.2}s` }}>{g.emoji}</span>
          <strong>{g.title}</strong>
          <span className="muted small">{g.blurb}</span>
        </button>
      ))}
    </div>
  );
}

const CHOICE_LABEL = { rock: '✊ Rock', paper: '✋ Paper', scissors: '✌️ Scissors', heads: '🙂 Heads', tails: '🪙 Tails', heart: '💗', ring: '💍', coffee: '☕', star: '⭐', roll: '🎲 Roll', draw: '🃏 Draw', tap: '⚡ TAP!' };

export function GamePlayer({ game, players, onMove, onReplay }) {
  const { couple, me, celebrate } = useMaamoo();
  const cheered = useRef(false);
  useEffect(() => {
    if (game.finished && game.winner === me && !cheered.current && Date.now() - (game.finishedAt || 0) < 20000) {
      cheered.current = true;
      celebrate();
    }
  }, [game.finished, game.winner, game.finishedAt, me, celebrate]);
  const opponent = players.find((p) => p !== me);
  const meta = getGameMeta(game.type);
  const myTurn = canPlayGame(game, me);
  const iPlayed = Boolean(game.moves?.[me]);

  let result = null;
  if (game.finished) {
    if (game.draw || !game.winner) result = { text: "It's a draw! Play again 🔁", tone: 'draw' };
    else if (game.winner === me) result = { text: 'You won! 🎉', tone: 'win' };
    else result = { text: `${nameOf(couple, game.winner)} won. Sorry, you lose 😭`, tone: 'lose' };
  }

  return (
    <div className={`game-box ${myTurn ? 'my-turn' : ''}`}>
      <div className="row between"><strong>{meta.emoji} {game.title}</strong>{!game.finished ? <Pill tone={myTurn ? 'rose' : ''}>{myTurn ? 'Your move!' : 'Their move'}</Pill> : null}</div>

      {game.type === 'tictactoe' ? (
        <div className="ttt" role="grid" aria-label="Tic tac toe board">
          {(game.board || Array(9).fill(null)).map((cell, i) => (
            <button key={i} className={cell ? `ttt-${cell}` : ''} disabled={!myTurn || Boolean(cell)} onClick={() => onMove(String(i))} aria-label={`Cell ${i + 1} ${cell || 'empty'}`}>{cell || ''}</button>
          ))}
        </div>
      ) : game.type === 'ludo' ? (
        <Ludo game={game} me={me} opponent={opponent} myTurn={myTurn} onMove={onMove} />
      ) : game.type === 'pallanguzhi' ? (
        <Sozhi game={game} side={players.indexOf(me)} opponent={opponent} myTurn={myTurn} onMove={onMove} />
      ) : game.type === 'chess' ? (
        <ChessBoard game={game} me={me} myTurn={myTurn} onMove={onMove} />
      ) : (
        <div className="duel">
          <div><span className="muted small">You</span><strong>{iPlayed ? displayGameValue(game, game.revealed?.[me]) : '…'}</strong></div>
          <span className="vs">vs</span>
          <div><span className="muted small">{nameOf(couple, opponent)}</span><strong>{game.finished ? displayGameValue(game, game.revealed?.[opponent]) : game.moves?.[opponent] ? '✓ played' : '…'}</strong></div>
        </div>
      )}

      {game.finished && game.targetNumber ? <p className="muted small">Secret was {game.targetNumber}</p> : null}
      {game.finished && game.targetWord ? <p className="muted small">Hidden word: {game.targetWord}</p> : null}
      {game.finished && game.targetPair ? <p className="muted small">Secret pair: {CHOICE_LABEL[game.targetPair]}</p> : null}

      {myTurn && !TURN_GAMES.includes(game.type) ? (
        <div className={`choices ${game.type === 'quicktap' ? 'quick' : ''}`}>
          {meta.choices.map((c) => <button key={c} className="choice pop-in" onClick={() => onMove(c)}>{CHOICE_LABEL[c] || c}</button>)}
        </div>
      ) : null}

      {result ? <div className={`result result-${result.tone} pop-in`}>{result.text}</div> : null}
      {game.finished && game.draw && onReplay ? <Button variant="ghost" onClick={onReplay}><RefreshCw size={15} /> Play again</Button> : null}
    </div>
  );
}

// My pits are always the row near me, sown left to right; theirs run the other way.
function Sozhi({ game, side, opponent, myTurn, onMove }) {
  const { couple } = useMaamoo();
  const mine = Array.from({ length: 7 }, (_, i) => side * 7 + i);
  const theirs = Array.from({ length: 7 }, (_, i) => (1 - side) * 7 + 6 - i);
  const pit = (i, own) => <button key={i} type="button" disabled={!own || !myTurn || !game.pits[i]} className={game.lastPit === i ? 'last' : ''} aria-label={`${own ? 'My' : 'Their'} pit, ${game.pits[i]} shells`} onClick={() => onMove(String(i))}>{game.pits[i] || ''}</button>;
  return (
    <div className="stack">
      <div className="row between small"><span>{nameOf(couple, opponent)}: <b>{game.won[1 - side]}</b></span><InfoTip title="Pallanguzhi">Tap a pit on your side. Its shells drop one by one into the next pits. If the pit after your last shell is empty, you win the shells in the pit after that. When a pit gets exactly 4 shells, its owner wins them.</InfoTip></div>
      <div className="sozhi"><div>{theirs.map((i) => pit(i, false))}</div><div className="own">{mine.map((i) => pit(i, true))}</div></div>
      <p className="small">You: <b>{game.won[side]}</b></p>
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
    if (targets.includes(sq)) { setPick(null); onMove(`${pick}-${sq}`); return; }
    setPick(colorOf(chess.b[sq]) === mine && sq !== pick ? sq : null);
  };
  return (
    <div className="stack">
      <div className="chess" role="grid" aria-label="Chess board">
        {Array.from({ length: 64 }, (_, i) => (mine === 'w' ? i : 63 - i)).map((sq) => {
          const p = chess.b[sq];
          const kind = p.toLowerCase();
          const color = colorOf(p);
          const spot = `${'abcdefgh'[sq % 8]}${8 - (sq >> 3)}`;
          const cls = [(sq + (sq >> 3)) % 2 ? 'dark' : '', sq === pick || game.lastMove?.includes(sq) ? 'lit' : '', targets.includes(sq) ? 'goal' : '', check && kind === 'k' && color === chess.t ? 'check' : ''].join(' ');
          return (
            <button key={sq} type="button" className={cls} disabled={!myTurn} onClick={() => tap(sq)} aria-label={`${spot} ${color ? `${color === mine ? 'my' : 'their'} ${PIECE_NAMES[kind]}` : 'empty'}`}>
              {color ? <svg viewBox="0 0 24 24" className={color === mine ? 'mine' : 'theirs'}><path d={PIECE_PATHS[kind]} /></svg> : null}
            </button>
          );
        })}
      </div>
      {game.finished ? <p className="small center">{game.endedBy}</p> : check ? <p className="small center"><b>{myTurn ? 'Check! Save your king.' : 'Check!'}</b></p> : null}
      {myTurn ? <button type="button" className="link" onClick={() => (sure ? onMove('giveup') : setSure(true))}>{sure ? 'Sure? Tap again to give up' : 'Give up'}</button> : null}
    </div>
  );
}

function Ludo({ game, me, opponent, myTurn, onMove }) {
  const { couple } = useMaamoo();
  const mine = game.positions?.[me] || 0;
  const theirs = game.positions?.[opponent] || 0;
  return (
    <div className="ludo">
      <div className="ludo-track">
        {Array.from({ length: LUDO_FINISH }, (_, i) => i + 1).map((step) => (
          <div key={step} className={`ludo-cell ${step % 5 === 0 ? 'milestone' : ''}`}>
            <span>{step}</span>
            {mine === step ? <i className="token me" /> : null}
            {theirs === step ? <i className="token them" /> : null}
          </div>
        ))}
      </div>
      <p className="muted small">You: {mine}/{LUDO_FINISH} {game.lastRoll?.[me] ? `(rolled ${game.lastRoll[me]})` : ''} · {nameOf(couple, opponent)}: {theirs}/{LUDO_FINISH} {game.lastRoll?.[opponent] ? `(rolled ${game.lastRoll[opponent]})` : ''}</p>
      {myTurn ? <Button onClick={() => onMove('roll')}>🎲 Roll — your turn!</Button> : null}
    </div>
  );
}
