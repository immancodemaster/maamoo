import { useMemo, useState } from 'react';
import { Bell, Gamepad2, MessageCircleHeart, PenLine, Plus, ShoppingCart } from 'lucide-react';
import { currentStreak, isActivePunishment, levelInfo, nameOf } from '../lib/couple.js';
import { Avatar, Button, Coin, DeerMoon, Flame, Glass, Heart, IconButton, isOnline, presenceText, Sheet, timeAgo, useMaamoo, useRunner, Wordmark, XPBar } from '../ui/kit.jsx';
import { bondTitle, relationInfo } from '../lib/relations.js';
import { GameChooser } from './Games.jsx';
import { ComposeProposal } from './Proposals.jsx';
import DailyQuestion from './DailyQuestion.jsx';
import PingStrip from './PingStrip.jsx';
import { MovieHomeCard } from './Movies.jsx';
import { DareCard, MoonCard } from './Snaps.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';

const WEEK = 7 * 86400000;

export default function Home() {
  const { couple, me, partner, actions, go, unread } = useMaamoo();
  const run = useRunner();
  const [composeOpen, setComposeOpen] = useState(false);
  const [fightFor, setFightFor] = useState(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [shakeId, setShakeId] = useState(null);
  const [writeOpen, setWriteOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const myXp = couple.stats[me]?.xp || 0;
  const lvl = levelInfo(myXp);
  const streak = currentStreak(couple.stats.streak);

  const stats = useMemo(() => {
    const againstMe = couple.loggedCrimes.filter((l) => l.against === me);
    const active = againstMe.filter(isActivePunishment);
    const thisWeek = againstMe.filter((l) => Date.now() - l.createdAt < WEEK).length;
    const toReview = couple.loggedCrimes.filter((l) => l.loggedBy === me && l.status === 'claimed').length;
    const whenWeMeet = active.filter((l) => l.status === 'meet_pending' || l.punishmentType === 'offline').length;
    const partnerActive = couple.loggedCrimes.filter((l) => l.against === partner && isActivePunishment(l)).length;
    return { active: active.length, thisWeek, toReview, whenWeMeet, partnerActive };
  }, [couple.loggedCrimes, me, partner]);

  const proposal = couple.proposals.find((p) => p.proposedFor === me && p.status === 'pending');
  const partnerNote = couple.loveNotes?.[partner];
  const freshNote = partnerNote?.text && !partnerNote.seen;
  const segments = Math.min(5, stats.active);
  const myRel = relationInfo(couple.profiles[me]?.relation);
  const theirRel = relationInfo(couple.profiles[partner]?.relation);
  const bond = bondTitle(couple.profiles[me]?.relation, couple.profiles[partner]?.relation);

  const loveNote = (
    <Glass className="note-card" delay={freshNote ? 0.1 : 0.4}>
      <button className="note-btn" disabled={!partnerNote?.text} onClick={() => { setNoteOpen(true); if (freshNote) actions.markLoveNoteSeen(); }} aria-label="Open love note">
        <Heart size={30} className={freshNote ? 'anim-beat' : ''} />
      </button>
      <div className="grow">
        <strong>{freshNote ? `${nameOf(couple, partner)} left you a love note!` : 'Love notes'}</strong>
        <p className="muted small">{freshNote ? 'Tap the heart to open it.' : partnerNote?.text ? 'Tap the heart to read it again.' : `Leave a secret note for ${nameOf(couple, partner)}.`}</p>
      </div>
      <Button variant="ghost" className="sm" onClick={() => { setDraft(couple.loveNotes?.[me]?.text || ''); setWriteOpen(true); }}><PenLine size={15} /> Write</Button>
    </Glass>
  );

  return (
    <div className="screen home">
      <header className="home-top pop-in">
        <div className="brand"><DeerMoon size={40} /><Wordmark /></div>
        <div className="row tight">
          <span className="chip glass-chip" title="Days in a row you two used maamOo"><Flame /> {streak} day{streak === 1 ? '' : 's'}</span>
          <IconButton label="Notifications" badge={unread.length} onClick={() => go('notifications')}><Bell size={19} /></IconButton>
        </div>
      </header>

      <section className="greet pop-in" style={{ animationDelay: '.06s' }}>
        <h1>Hi {nameOf(couple, me)}</h1>
        <p className="muted row tight">
          <span className={`dot ${isOnline(couple.presence?.[partner]) ? 'dot-on' : ''}`} />
          {nameOf(couple, partner)} · {presenceText(couple.presence?.[partner])}
        </p>
        <div className="row wrap tight greet-chips">
          <PingStrip />
          <button className="chip glass-chip" onClick={() => go('settings')} aria-label="Change what they are to you">{myRel ? <>{bond.emoji} {bond.title}</> : <>Set what {nameOf(couple, partner)} is to you</>}</button>
        </div>
        {myRel || theirRel ? (
          <p className="muted small">
            {myRel ? <>{nameOf(couple, partner)} is your <b>{myRel.emoji} {myRel.label}</b></> : null}{myRel && theirRel ? ' · ' : ''}
            {theirRel ? <>you are their <b>{theirRel.emoji} {theirRel.label}</b></> : null}
          </p>
        ) : null}
      </section>

      {proposal ? (
        <div className={`glass glass-ink tile-wide proposal-hero pop-in ${shakeId === proposal.id ? 'anim-shake' : ''}`} style={{ animationDelay: '.08s' }}>
          <div className="row between small"><span className="row tight"><span className="new-badge anim-wiggle">NEW</span>Case · {nameOf(couple, proposal.proposedBy)}</span><span>{timeAgo(proposal.createdAt)}</span></div>
          <h3>{proposal.crimeName}</h3>
          <p>Thandanai: {proposal.punishment}</p>
          <div className="row">
            <Button className="grow pulse-ring" onClick={() => run(() => actions.acceptProposal(proposal.id), { ok: 'Accepted', xp: 20, celebrate: true })}>Accept · +20 XP</Button>
            <Button variant="glass-dark" className="grow" onClick={() => { setShakeId(proposal.id); setTimeout(() => setShakeId(null), 600); setFightFor(proposal); }}>Play to escape</Button>
          </div>
        </div>
      ) : null}

      {freshNote ? loveNote : null}

      <Glass className="xp-card" delay={0.12}>
        <div className="row between">
          <span className="row tight"><span className="lv">LV {lvl.level}</span><strong>{lvl.title}</strong></span>
          <span className="muted small">{lvl.inLevel} / 200 XP</span>
        </div>
        <XPBar pct={lvl.pct} />
      </Glass>

      <div className="bento">
        <button className="glass glass-lilac action pop-in" style={{ animationDelay: '.42s' }} onClick={() => setComposeOpen(true)}><span className="action-ic"><Plus size={18} /></span>Case போடு</button>
        <button className="glass glass-mint action pop-in" style={{ animationDelay: '.46s' }} onClick={() => go('games')}><span className="action-ic anim-wiggle-slow"><Gamepad2 size={18} /></span>Games</button>
        <button className="glass action pop-in" style={{ animationDelay: '.5s' }} onClick={() => go('punishments', 'cart')}><span className="action-ic"><ShoppingCart size={18} /></span>Repeat cases</button>
        <button className="glass action pop-in" style={{ animationDelay: '.54s' }} onClick={() => go('pickup')}><span className="action-ic"><MessageCircleHeart size={18} /></span>Pick-up lines</button>
      </div>

      <DailyQuestion delay={0.16} />
      <MoonCard delay={0.14} onOpen={() => go('snaps')} />
      <DareCard delay={0.15} onSnap={(kind) => go('snaps', kind)} />
      <MovieHomeCard delay={0.155} />

      <div className="bento">
        <button className="glass glass-rose tile tile-crime pop-in" style={{ animationDelay: '.18s' }} onClick={() => go('punishments', 'mine')}>
          <Heart size={14} color="#fff" className="float-heart h1" />
          <Heart size={11} color="#fff" className="float-heart h2" />
          <Heart size={9} color="#fff" className="float-heart h3" />
          <span className="tile-label">Active cases</span>
          <span>
            <span className={`big-num ${stats.active ? 'anim-beat' : ''}`}>{stats.active}</span>
            <span className="tile-sub">{stats.active ? `${stats.thisWeek} logged this week` : 'All clear 😇'} · {nameOf(couple, partner)}: {stats.partnerActive}</span>
            <span className="segments" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < segments ? 'on' : ''} style={{ animationDelay: `${0.5 + i * 0.12}s` }} />)}
            </span>
          </span>
        </button>
        <button className="glass tile pop-in" style={{ animationDelay: '.24s' }} onClick={() => go('punishments', 'review')}>
          <span className="tile-label muted">To review</span>
          <span className="mid-num anim-bob">{stats.toReview}</span>
          <span className="tile-sub muted">{stats.whenWeMeet} when-we-meet</span>
        </button>
        <button className="glass glass-butter tile pop-in" style={{ animationDelay: '.3s' }} onClick={() => go('punishments')}>
          <span className="tile-label">Escape pass</span>
          <span className="row tight"><span className="mid-num">{couple.bonus[me] ? `+${couple.bonus[me]}` : 0}</span><Coin /></span>
          <span className="tile-sub">1 pass = 1 thandanai skip</span>
        </button>
      </div>

      {freshNote ? null : loveNote}

      {couple.activities.length ? (
        <Glass className="activity" delay={0.64}>
          <h2 className="section-title">Recent activity</h2>
          <ul>
            {couple.activities.slice(0, 5).map((a) => (
              <li key={a.id}><Avatar name={nameOf(couple, a.actor)} tone={a.actor === me ? 'ink' : 'rose'} size={26} /><span className="grow">{a.text}</span><span className="muted small">{timeAgo(a.createdAt)}</span></li>
            ))}
          </ul>
        </Glass>
      ) : null}

      <Sheet open={composeOpen} onClose={() => setComposeOpen(false)} title={`${nameOf(couple, partner)} mela Case போடு`}>
        <ComposeProposal onDone={() => setComposeOpen(false)} />
      </Sheet>
      <Sheet open={Boolean(fightFor)} onClose={() => setFightFor(null)} title="Pick a game">
        <p className="row tight small muted">Pick a game <InfoTip title="Play to escape">Win and you can change or cancel the punishment. Lose and the case is accepted.</InfoTip></p>
        <GameChooser forProposal onChoose={(type) => { run(() => actions.challengeProposal(fightFor.id, type), { ok: 'Game on! Waiting for their move' }); setFightFor(null); go('games'); }} />
      </Sheet>
      <Sheet open={writeOpen} onClose={() => setWriteOpen(false)} title={`Love note for ${nameOf(couple, partner)}`}>
        <p className="muted small">They see a beating heart on Home until they open it.</p>
        <textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder="maamOo happens when…" aria-label="Love note" />
        <Button disabled={!draft.trim()} onClick={async () => { if (await run(() => actions.writeLoveNote(draft), { ok: 'Note hidden 💌' })) setWriteOpen(false); }}>Save note</Button>
      </Sheet>
      <Sheet open={noteOpen} onClose={() => setNoteOpen(false)} title={`From ${nameOf(couple, partner)} 💌`}>
        {partnerNote?.text ? <p className="love-note">{partnerNote.text}</p> : <p className="muted">No note yet. Drop a hint 😉</p>}
      </Sheet>
    </div>
  );
}
