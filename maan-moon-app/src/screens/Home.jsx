import { useMemo, useState } from 'react';
import { Bell, ChevronDown, Gamepad2, MessageCircleHeart, PenLine, Plus, ShoppingCart } from 'lucide-react';
import { currentStreak, isActivePunishment, levelInfo, localDay, nameOf, weekOf } from '../lib/couple.js';
import { Avatar, Button, Coin, DeerMoon, Flame, Glass, Heart, IconButton, isOnline, presenceText, Sheet, timeAgo, useMaamoo, useRunner, Wordmark, XPBar } from '../ui/kit.jsx';
import { bondTitle, relationInfo } from '../lib/relations.js';
import { CaseGameSheet } from './Games.jsx';
import { ComposeProposal } from './Proposals.jsx';
import DailyQuestion, { DateDeckCard } from './DailyQuestion.jsx';
import { deckState } from '../lib/dateDeck.js';
import { openQuest } from '../lib/quest.js';
import { packFor } from '../lib/questionPacks.js';
import { isOpen, needsMyAnswer } from '../lib/movies.js';
import PingStrip from './PingStrip.jsx';
import { MovieHomeCard } from './Movies.jsx';
import { DareCard, MoonCard } from './Snaps.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';
import PushCard from '../ui/PushCard.jsx';
import { getGameMeta, inviteExpired, isLiveGame } from '../lib/games.js';

const WEEK = 7 * 86400000;

// One quiet line on Home that opens its full card.
function Fold({ emoji, title, status, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fold">
      <button type="button" className="menu-row" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="fold-emoji" aria-hidden="true">{emoji}</span>
        <span className="grow"><strong>{title}</strong><span className="muted small">{status}</span></span>
        <ChevronDown size={18} className={`muted ${open ? 'flip' : ''}`} />
      </button>
      {open ? <div className="fold-body">{children}</div> : null}
    </div>
  );
}

export default function Home() {
  const { couple, me, partner, actions, go, unread, movies } = useMaamoo();
  const run = useRunner();
  const [composeOpen, setComposeOpen] = useState(false);
  const [fightFor, setFightFor] = useState(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [shakeId, setShakeId] = useState(null);
  const [writeOpen, setWriteOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const myXp = couple.stats[me]?.xp || 0;
  const lvl = levelInfo(myXp);
  // Something of theirs that waits for me under "Our time".
  const talkNow = couple.talks.find((t) => t.week === weekOf(localDay()));
  const togetherTask = couple.news.some((n) => n.by === partner && !n.cheer) ? { part: 'news', emoji: '🎉', title: `${nameOf(couple, partner)} has good news!`, text: 'Come, celebrate together.' }
    : talkNow?.answers[partner] && !talkNow.answers[me] ? { part: 'talk', emoji: '🫶', title: 'Weekly talk', text: `${nameOf(couple, partner)} wrote theirs.` }
      : couple.movieTalks.some((t) => t.answers[partner] && !t.answers[me]) ? { part: 'talk', emoji: '🍿', title: 'Movie talk', text: `${nameOf(couple, partner)} answered. Your turn!` } : null;
  const seenOff = couple.hideSeen[me] || couple.hideSeen[partner];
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
  const myRel = relationInfo(couple.profiles[me]?.relation);
  const bond = bondTitle(couple.profiles[me]?.relation, couple.profiles[partner]?.relation);

  // A live game they started just now. It comes first, because they are waiting on the other side.
  const liveInvite = couple.gameSessions.find((g) => g.invitedBy === partner && g.game && isLiveGame(g.game.type) && !g.game.finished && !inviteExpired(g.game));

  const caseInvite = couple.proposals.find((p) => p.proposedBy === me && p.status === 'game' && p.game && !p.claim && isLiveGame(p.game.type) && !p.game.finished);
  const claim = couple.proposals.find((p) => p.status === 'game' && p.claim?.by === partner);

  // The one thing to do now. Everything else stays a single line under "More for you".
  const day = localDay();
  const answers = couple.dailyQ?.[day] || {};
  const movieAsk = movies.some((m) => needsMyAnswer(m, me));
  const movieOn = movies.some(isOpen);
  const [askAtOpen] = useState(!answers[me]); // keeps the card up after answering, so their reply can be read
  const main = proposal ? 'case' : freshNote ? 'note' : movieAsk ? 'movie' : stats.toReview ? 'review' : togetherTask ? 'together' : !answers[me] || askAtOpen ? 'question' : stats.active ? 'thandanai' : 'done';
  const deck = deckState(couple, weekOf(day), packFor(couple));
  const quest = openQuest(couple);
  const dateStatus = quest?.step ? `${quest.card.emoji} Quest is on` : quest?.plan && !quest.plan.ok && quest.plan.by !== me ? `${nameOf(couple, partner)} asked for a time` : deck.chosen ? (deck.done[me] ? 'You did it ✅' : `${deck.chosen.emoji} ${deck.chosen.title}`) : deck.picks[me] ? `Waiting for ${nameOf(couple, partner)}` : deck.picks[partner] ? `${nameOf(couple, partner)} picked!` : 'Pick one';
  const questionStatus = answers[me] ? (answers[partner] ? 'Both answered' : `Waiting for ${nameOf(couple, partner)}`) : answers[partner] ? `${nameOf(couple, partner)} answered!` : 'Not answered yet';
  const dareDone = couple.dareDone?.[me]?.day === day;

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
          {seenOff ? nameOf(couple, partner) : <><span className={`dot ${isOnline(couple.presence?.[partner]) ? 'dot-on' : ''}`} />{nameOf(couple, partner)} · {presenceText(couple.presence?.[partner])}</>}
        </p>
        <div className="row wrap tight greet-chips">
          <PingStrip />
          <button className="chip glass-chip" onClick={() => go('settings')} aria-label="Change what they are to you">{myRel ? <>{bond.emoji} {bond.title}</> : <>Set what {nameOf(couple, partner)} is to you</>}</button>
        </div>
      </section>

      {couple.demo ? null : <PushCard home partnerName={nameOf(couple, partner)} />}
      {liveInvite ? <NowCard emoji={getGameMeta(liveInvite.game.type).emoji} title={`${nameOf(couple, partner)} wants to play ${liveInvite.game.title}`} text={`Live, on both phones · ${timeAgo(liveInvite.createdAt)}`} button="Join" onClick={() => go('games', liveInvite.id)} /> : null}
      {caseInvite ? <NowCard emoji={getGameMeta(caseInvite.game.type).emoji} title={`${nameOf(couple, partner)} plays ${caseInvite.game.title} to escape`} text={`Live, for "${caseInvite.crimeName}"`} button="Play" onClick={() => go('games', caseInvite.id)} /> : null}
      {claim ? <NowCard emoji="🤔" title={`Did ${nameOf(couple, partner)} win ${getGameMeta(claim.claim.type).title}?`} text={`On one phone, for "${claim.crimeName}"`} button="Answer" onClick={() => go('proposals')} /> : null}
      <h2 className="section-title">Do this today</h2>
      {main === 'case' ? (
        <div className={`glass glass-ink tile-wide proposal-hero pop-in ${shakeId === proposal.id ? 'anim-shake' : ''}`} style={{ animationDelay: '.08s' }}>
          <div className="row between small"><span className="row tight"><span className="new-badge anim-wiggle">NEW</span>Case · {nameOf(couple, proposal.proposedBy)}</span><span>{timeAgo(proposal.createdAt)}</span></div>
          <h3>{proposal.crimeName}</h3>
          <p>Thandanai: {proposal.punishment}</p>
          <div className="row">
            <Button className="grow pulse-ring" busyText="Sending…" onClick={() => run(() => actions.acceptProposal(proposal.id), { ok: 'Accepted. It is in your thandanai list', xp: 20, celebrate: true })}>Accept · +20 XP</Button>
            <Button variant="glass-dark" className="grow" onClick={() => { setShakeId(proposal.id); setTimeout(() => setShakeId(null), 600); setFightFor(proposal); }}>Play to escape</Button>
          </div>
        </div>
      ) : null}

      {main === 'note' ? loveNote : null}
      {main === 'movie' ? <MovieHomeCard delay={0.08} /> : null}
      {main === 'review' ? <NowCard emoji="🧐" title={`${stats.toReview} thandanai to check`} text={`${nameOf(couple, partner)} says it is done.`} button="Check" onClick={() => go('punishments', 'review')} /> : null}
      {main === 'together' ? <NowCard emoji={togetherTask.emoji} title={togetherTask.title} text={togetherTask.text} button="Open" onClick={() => go('together', togetherTask.part)} /> : null}
      {main === 'question' ? <DailyQuestion delay={0.08} /> : null}
      {main === 'thandanai' ? <NowCard emoji="🎁" title={`${stats.active} thandanai pending`} text="Finish it, then tap 'I did it'." button="Open" onClick={() => go('punishments', 'mine')} /> : null}
      {main === 'done' ? <NowCard emoji="🎉" title="All done for today" text={`Play a game with ${nameOf(couple, partner)}?`} button="Play a game" onClick={() => go('games')} /> : null}

      <div className="bento">
        <button className="glass glass-lilac action pop-in" style={{ animationDelay: '.42s' }} onClick={() => setComposeOpen(true)}><span className="action-ic"><Plus size={18} /></span>File a case</button>
        <button className="glass glass-mint action pop-in" style={{ animationDelay: '.46s' }} onClick={() => go('games')}><span className="action-ic anim-wiggle-slow"><Gamepad2 size={18} /></span>Games</button>
        <button className="glass action pop-in" style={{ animationDelay: '.5s' }} onClick={() => go('punishments', 'cart')}><span className="action-ic"><ShoppingCart size={18} /></span>Repeat cases</button>
        <button className="glass action pop-in" style={{ animationDelay: '.54s' }} onClick={() => go('pickup')}><span className="action-ic"><MessageCircleHeart size={18} /></span>Pick-up lines</button>
      </div>

      {movieOn && main !== 'movie' ? <MovieHomeCard delay={0.12} /> : null}
      <h2 className="section-title">More for you</h2>
      <Glass className="menu-list" delay={0.2}>
        {main === 'question' ? null : <Fold emoji="💭" title="Question of the day" status={questionStatus}><DailyQuestion /></Fold>}
        <Fold emoji="🃏" title="This week's date" status={dateStatus}><DateDeckCard /></Fold>
        <button type="button" className="menu-row" onClick={() => go('together')}>
          <span className="fold-emoji" aria-hidden="true">🫶</span>
          <span className="grow"><strong>Our time</strong><span className="muted small">Weekly talk, good news, habits</span></span>
        </button>
        <Fold emoji="🎲" title="Daily dare" status={dareDone ? 'Done ✅' : 'A new surprise every day'}><DareCard onSnap={(kind) => go('snaps', kind)} /></Fold>
        <Fold emoji="🌙" title="Moon streak" status="Both post a snap every day"><MoonCard onOpen={() => go('snaps')} /></Fold>
        {movieOn ? null : <Fold emoji="🍿" title="Movie Night" status="Watch a movie together"><MovieHomeCard /></Fold>}
        <Fold emoji="⚖️" title="Thandanai, passes" status={`${stats.active} pending · ${stats.toReview} to review · ${couple.bonus[me] || 0} pass`}>
          <div className="bento">
            <button className="glass glass-rose tile" onClick={() => go('punishments', 'mine')}><span className="tile-label">Active cases</span><span className="mid-num">{stats.active}</span><span className="tile-sub">{nameOf(couple, partner)}: {stats.partnerActive}</span></button>
            <button className="glass tile" onClick={() => go('punishments', 'review')}><span className="tile-label muted">To review</span><span className="mid-num">{stats.toReview}</span><span className="tile-sub muted">{stats.whenWeMeet} when-we-meet</span></button>
            <button className="glass glass-butter tile" onClick={() => go('punishments')}><span className="tile-label">Escape pass</span><span className="row tight"><span className="mid-num">{couple.bonus[me] || 0}</span><Coin /></span><span className="tile-sub">1 pass = 1 thandanai skip</span></button>
          </div>
        </Fold>
        {main === 'note' ? null : <Fold emoji="💌" title="Love notes" status={freshNote ? `${nameOf(couple, partner)} left you a love note!` : 'Write a secret note'}>{loveNote}</Fold>}
        <Fold emoji="⭐" title={`Level ${lvl.level} · ${lvl.title}`} status={`${lvl.inLevel} / 200 XP`}><XPBar pct={lvl.pct} /></Fold>
        {couple.activities.length ? (
          <Fold emoji="🕘" title="Recent activity" status={couple.activities[0].text}>
            <div className="activity"><ul>
              {couple.activities.slice(0, 5).map((a) => (
                <li key={a.id}><Avatar name={nameOf(couple, a.actor)} tone={a.actor === me ? 'ink' : 'rose'} size={26} /><span className="grow">{a.text}</span><span className="muted small">{timeAgo(a.createdAt)}</span></li>
              ))}
            </ul></div>
          </Fold>
        ) : null}
      </Glass>

      <Sheet open={composeOpen} onClose={() => setComposeOpen(false)} title={`File a case on ${nameOf(couple, partner)}`}>
        <ComposeProposal onDone={() => setComposeOpen(false)} />
      </Sheet>
      <CaseGameSheet proposal={fightFor} open={Boolean(fightFor)} onClose={() => setFightFor(null)} />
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

function NowCard({ emoji, title, text, button, onClick }) {
  return (
    <Glass className="card now-card" delay={0.08}>
      <span className="now-emoji" aria-hidden="true">{emoji}</span>
      <div className="grow"><strong>{title}</strong><p className="muted small">{text}</p></div>
      <Button className="sm" onClick={onClick}>{button}</Button>
    </Glass>
  );
}
