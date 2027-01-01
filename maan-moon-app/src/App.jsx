import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gamepad2, Home as HomeIcon, LayoutGrid, Lock, MessageCircle, MessagesSquare, Send } from 'lucide-react';
import { firebaseReady } from './lib/firebase.js';
import { watchAuth, watchUserDoc } from './lib/account.js';
import { currentStreak, levelInfo, makeActions, nameOf, otherSlot, slotForUid, subscribeCouple } from './lib/couple.js';
import { bondIsShared, ensureFriendCode, publishBond, publishPublicProfile, watchFriendships } from './lib/friends.js';
import { bondTitle } from './lib/relations.js';
import { applyDemoChange, BOT, clearDemo, createDemoCouple, DEMO_LOCKED, loadDemo, nextBotStep, saveDemo, setPath } from './lib/demo.js';
import { Blobs, Button, buzz, Confetti, DeerMoon, Glass, MaamooContext, PageHeader, ToastRack, useMaamoo, useToasts, Wordmark } from './ui/kit.jsx';
import { AuthScreen, PairScreen, ProfileSetup, WaitingForPartner } from './screens/Auth.jsx';
import ClosedRoom from './screens/ClosedRoom.jsx';
import Home from './screens/Home.jsx';
import Proposals from './screens/Proposals.jsx';
import Stories from './screens/Stories.jsx';
import More from './screens/More.jsx';
import Punishments from './screens/Punishments.jsx';
import Pickup from './screens/Pickup.jsx';
import Naatamai from './screens/Naatamai.jsx';
import Dreams from './screens/Dreams.jsx';
import { Notifications, OPENS, Settings } from './screens/Settings.jsx';
import Friends, { pokesSeenAt } from './screens/Friends.jsx';
import Tour from './screens/Tour.jsx';
import Movies, { MovieBanner } from './screens/Movies.jsx';
import { syncReminders } from './lib/movieReminders.js';
import { startPush } from './lib/push.js';
import { resumeNativeUploads } from './lib/nativeUpload.js';
import { isOpen, needsMyAnswer, watchMovies } from './lib/movies.js';
import DateQuest, { Passport } from './screens/DateQuest.jsx';
import { canPlayGame } from './lib/games.js';
import { sendCaseResults } from './lib/caseResults.js';
import { savedPlay } from './lib/invite.js';
import { AppLockGate } from './ui/AppLock.jsx';
import Together from './screens/Together.jsx';
import Veedu from './screens/Veedu.jsx';
import Gang from './screens/Gang.jsx';
import { watchGangs } from './lib/gangs.js';
import Recap from './screens/Recap.jsx';
import { openQuest, planTime } from './lib/quest.js';
import Chat from './screens/Chat.jsx';
import ChatRoom from './screens/ChatRoom.jsx';
import Profile from './screens/Profile.jsx';
import { useSocial } from './lib/useSocial.js';
import { cleanupMoments } from './lib/moments.js';
import Snaps, { KeepJar } from './screens/Snaps.jsx';

const loadZone = () => import('./arcade/GameZone.jsx');
const GameZone = lazy(loadZone);

const TABS = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'proposals', label: 'Cases', icon: MessagesSquare },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'more', label: 'More', icon: LayoutGrid }
];

const SUBPAGES = { stories: Stories, profile: Profile, punishments: Punishments, pickup: Pickup, naatamai: Naatamai, dreams: Dreams, notifications: Notifications, settings: Settings, friends: Friends, movies: Movies, snaps: Snaps, jar: KeepJar, quest: DateQuest, passport: Passport, together: Together, veedu: Veedu, recap: Recap, gang: Gang };

const GUEST = 'guest';

export default function App() {
  const [authUser, setAuthUser] = useState(undefined);
  const [userDoc, setUserDoc] = useState(undefined);
  const [couple, setCouple] = useState(undefined);
  const [toasts, toast] = useToasts();
  const [burst, setBurst] = useState(0);
  const celebrate = useCallback(() => { setBurst(Date.now()); buzz('success'); }, []);

  useEffect(() => watchAuth((user) => { setAuthUser(user); if (!user) { setUserDoc(undefined); setCouple(undefined); } }), []);
  useEffect(() => (authUser ? watchUserDoc(authUser.uid, setUserDoc) : undefined), [authUser]);
  useEffect(() => { if (authUser) clearDemo(GUEST); }, [authUser]); // the try-out room is over once there is an account
  // Get the Game Zone ready early, so it opens at once.
  useEffect(() => { const id = window.setTimeout(() => loadZone().catch(() => {}), 1500); return () => window.clearTimeout(id); }, []);
  const coupleId = userDoc?.coupleId || null;
  const hasUserDoc = Boolean(userDoc);
  useEffect(() => {
    if (!coupleId) { setCouple(hasUserDoc ? null : undefined); return undefined; }
    setCouple(undefined);
    return subscribeCouple(coupleId, setCouple, () => setCouple(null));
  }, [coupleId, hasUserDoc]);

  const shell = (child) => (
    <div className="app-shell">
      <Blobs />
      <AppLockGate>{child}</AppLockGate>
      <ToastRack toasts={toasts} />
      <Confetti burstKey={burst} />
    </div>
  );

  const demo = useDemoRoom(authUser?.uid || GUEST, userDoc);
  const paired = Boolean(userDoc?.coupleId && couple?.slots?.partnerB);
  // Their person joined: the real room takes over and the demo is thrown away.
  useEffect(() => { if (paired && demo.couple) demo.exit(); }, [paired, demo]);

  // The Game Zone without a room: before login, before your person joins, without internet, or from a friend's link.
  const [solo, setSolo] = useState(() => Boolean(savedPlay()));
  const openGames = useCallback(() => setSolo(true), []);
  const ctxBase = useMemo(() => ({ toast, celebrate, authUser, userDoc, startDemo: demo.start, openGames }), [toast, celebrate, authUser, userDoc, demo.start, openGames]);

  if (!firebaseReady) return shell(<SetupNeeded />);
  if (solo) return shell(<MaamooContext.Provider value={ctxBase}><Suspense fallback={<Splash />}><GameZone solo onExit={() => setSolo(false)} /></Suspense></MaamooContext.Provider>);
  if (authUser === undefined || (authUser && userDoc === undefined)) return shell(<Splash onGames={openGames} />);
  // "Login illaama try pannu": the demo room without an account, only on this phone.
  if (!authUser && demo.couple) return shell(<Room key="guest" couple={demo.couple} base={{ ...ctxBase, authUser: { uid: GUEST } }} demo={demo} />);
  if (!authUser) return shell(<MaamooContext.Provider value={ctxBase}><AuthScreen /></MaamooContext.Provider>);
  if (!userDoc?.nickname) return shell(<MaamooContext.Provider value={ctxBase}><ProfileSetup /></MaamooContext.Provider>);
  if (userDoc.coupleId && couple === undefined) return shell(<Splash text="Opening your room…" onGames={openGames} />);
  if (demo.couple && !paired) return shell(<Room key="demo" couple={demo.couple} base={ctxBase} demo={demo} />);
  if (!userDoc.coupleId || !couple) return shell(<MaamooContext.Provider value={ctxBase}><PairScreen roomGone={Boolean(userDoc.coupleId && couple === null)} /></MaamooContext.Provider>);
  if (!couple.slots.partnerB) return shell(<MaamooContext.Provider value={{ ...ctxBase, couple }}><WaitingForPartner couple={couple} /></MaamooContext.Provider>);

  if (!slotForUid(couple, authUser.uid)) return shell(<MaamooContext.Provider value={ctxBase}><PairScreen roomGone /></MaamooContext.Provider>);
  if (couple.closed) return shell(<MaamooContext.Provider value={ctxBase}><ClosedRoom couple={couple} /></MaamooContext.Provider>);
  return shell(<Room couple={couple} base={ctxBase} />);
}

// Solo try mode: a local demo room with maamOo Bot as the partner (see lib/demo.js).
function useDemoRoom(uid, userDoc) {
  const [room, setRoom] = useState(() => loadDemo(uid));
  const ref = useRef(room);
  useEffect(() => { const saved = loadDemo(uid); ref.current = saved; setRoom(saved); }, [uid]);

  const commit = useCallback((next) => { ref.current = next; setRoom(next); if (uid) saveDemo(uid, next); }, [uid]);
  const store = useMemo(() => ({
    mutate: async (producer) => {
      if (!ref.current) return false;
      const next = applyDemoChange(ref.current, producer);
      if (!next) return false;
      commit(next);
      return true;
    },
    setField: async (path, value) => { if (ref.current) commit(setPath(ref.current, path, value)); }
  }), [commit]);
  const start = useCallback(() => { if (uid) commit(createDemoCouple(uid, userDoc)); }, [uid, userDoc, commit]);
  const exit = useCallback(() => { if (uid) clearDemo(uid); ref.current = null; setRoom(null); }, [uid]);
  return useMemo(() => ({ couple: room, store, start, exit, guest: uid === GUEST }), [room, store, start, exit, uid]);
}

function Room({ couple, base, demo = null }) {
  const uid = base.authUser.uid;
  const me = slotForUid(couple, uid);
  const partner = otherSlot(me);
  const store = demo?.store || null;
  const actions = useMemo(() => makeActions(couple.id, me, store), [couple.id, me, store]);

  // Demo: maamOo Bot answers whatever the user just did (accepts cases, plays its move, rates lines…).
  const botActions = useMemo(() => (store ? makeActions(couple.id, BOT, store) : null), [couple.id, store]);
  useEffect(() => {
    if (!botActions) return undefined;
    const step = nextBotStep(couple);
    if (!step) return undefined;
    const id = window.setTimeout(() => { step.run(botActions).catch(() => {}); }, step.delay);
    return () => window.clearTimeout(id);
  }, [couple, botActions]);
  const [tab, setTab] = useState('home');
  const [sub, setSub] = useState(null);
  const [intent, setIntent] = useState(null); // what a page should open on, e.g. the dare camera or the cart
  const [tourOpen, setTourOpen] = useState(false);
  const [levelUp, setLevelUp] = useState(null);
  const scrollRef = useRef(null);

  const [chatWith, setChatWith] = useState(null); // chat id of the open conversation
  const openChat = useCallback((id) => { buzz(); setSub(null); setTab('chat'); setChatWith(id); }, []);

  const go = useCallback((target, why = null) => {
    buzz();
    setChatWith(null);
    setIntent(why);
    if (SUBPAGES[target]) setSub(target);
    else { setSub(null); setTab(target); }
    scrollRef.current?.scrollTo({ top: 0 });
  }, []);

  // phone notifications: a tap opens the page it is about
  useEffect(() => (demo ? undefined : startPush(uid, (type, data) => { go(OPENS[type] || 'home'); setChatWith(type === 'chat' ? data?.chatId || null : null); })), [uid, demo, go]);

  // Movie Night: invites and plans, plus the phone reminders for them
  const [movies, setMovies] = useState([]);
  const [moviesError, setMoviesError] = useState(false);
  const [movieOpen, setMovieOpen] = useState(null);
  useEffect(() => (demo ? undefined : watchMovies(couple.id, (list) => { setMovies(list); setMoviesError(false); }, () => setMoviesError(true))), [couple.id, demo]);
  const planKey = JSON.stringify(movies.filter((m) => m.status === 'accepted').map((m) => [m.id, m.startAt, m.title, Boolean(m.play)]));
  const moviesRef = useRef(movies);
  useEffect(() => { moviesRef.current = movies; }, [movies]);
  useEffect(() => { syncReminders(moviesRef.current); }, [planKey]);
  const quest = openQuest(couple);
  const questKey = quest?.plan?.ok && !quest.step ? JSON.stringify([{ id: quest.id, status: 'accepted', startAt: planTime(quest.plan), title: quest.card.title }]) : '[]';
  useEffect(() => { if (!demo) syncReminders(JSON.parse(questKey), { type: 'quest' }); }, [questKey, demo]);
  useEffect(() => { resumeNativeUploads(); }, []);
  // A case played on one phone without internet is saved as soon as there is some.
  useEffect(() => {
    const send = () => { sendCaseResults(couple.id, actions); };
    send();
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [couple.id, actions]);
  const openMovie = useCallback((id) => { setMovieOpen(id); setSub('movies'); scrollRef.current?.scrollTo({ top: 0 }); }, []);

  // presence heartbeat
  const hideSeen = Boolean(couple.hideSeen[me]);
  useEffect(() => {
    if (hideSeen) return undefined;
    actions.touchPresence();
    const id = window.setInterval(() => actions.touchPresence(), 60000);
    const onVis = () => { if (!document.hidden) actions.touchPresence(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [actions, hideSeen]);

  // friends: my friend code + the small public card my friends can see
  const [friendships, setFriendships] = useState([]);
  const [pokeSeen, setPokeSeen] = useState(() => pokesSeenAt(uid));
  useEffect(() => (demo ? undefined : watchFriendships(uid, setFriendships)), [uid, demo]);
  const social = useSocial({ uid, couple, partner, friendships, off: Boolean(demo) });
  const chatPerson = social.people.find((p) => p.chatId === chatWith) || null;
  useEffect(() => { cleanupMoments(uid, social.myStories).catch(() => {}); }, [uid, social.myStories]);
  const [gangs, setGangs] = useState({ mine: [], asked: [] });
  useEffect(() => (demo ? undefined : watchGangs(uid, setGangs)), [uid, demo]);
  const friendCode = base.userDoc?.friendCode || null;
  useEffect(() => { if (!demo && !friendCode) ensureFriendCode(uid, base.userDoc).catch(() => {}); }, [friendCode, uid, base.userDoc, demo]);
  const card = useMemo(() => {
    const xp = couple.stats?.[me]?.xp || 0;
    return JSON.stringify({
      nickname: nameOf(couple, me), theme: couple.profiles?.[me]?.theme || 'rose', friendCode,
      hideSeen: Boolean(couple.hideSeen[me]),
      xp, level: levelInfo(xp).level, streak: currentStreak(couple.stats?.streak), bestStreak: couple.stats?.streak?.best || 0
    });
  }, [couple, me, friendCode]);
  useEffect(() => { if (!demo) publishPublicProfile(uid, JSON.parse(card)).catch(() => {}); }, [card, uid, demo]);

  // "Couple with X" goes to friends only after both of you said yes.
  const bondCard = !demo && bondIsShared(couple) ? JSON.stringify({ coupleId: couple.id, ...bondTitle(couple.profiles?.[me]?.relation, couple.profiles?.[partner]?.relation), partnerNickname: nameOf(couple, partner) }) : '';
  useEffect(() => { if (!demo) publishBond(uid, bondCard ? JSON.parse(bondCard) : null).catch(() => {}); }, [bondCard, uid, demo]);

  // colour theme from my profile
  const myTheme = couple.profiles?.[me]?.theme || 'rose';
  useEffect(() => { document.documentElement.dataset.theme = myTheme; }, [myTheme]);

  // first-time tour
  useEffect(() => { if (!couple.tourSeen?.[uid]) setTourOpen(true); }, [couple.tourSeen, uid]);

  // level-up celebration
  const myXp = couple.stats?.[me]?.xp || 0;
  const lastLevel = useRef(levelInfo(myXp).level);
  useEffect(() => {
    const { level, title } = levelInfo(myXp);
    if (level > lastLevel.current) { setLevelUp({ level, title }); base.celebrate(); }
    lastLevel.current = level;
  }, [myXp, base]);

  // Android hardware back button
  useEffect(() => {
    let handle = null;
    let disposed = false;
    import('@capacitor/app').then(async ({ App: CapApp }) => {
      const h = await CapApp.addListener('backButton', () => {
        const backdrop = [...document.querySelectorAll('.sheet-backdrop, .levelup-backdrop, .tour-backdrop, [data-back]')].at(-1); // the one on top
        if (backdrop) { backdrop.click(); return; }
        if (chatWith) { setChatWith(null); return; }
        if (sub === 'jar') { setSub('snaps'); return; }
        if (sub === 'movies' && movieOpen) { setMovieOpen(null); return; }
        if (sub) { setSub(null); return; }
        if (tab !== 'home') { setTab('home'); return; }
        CapApp.minimizeApp();
      });
      if (disposed) h.remove(); else handle = h;
    }).catch(() => {});
    return () => { disposed = true; handle?.remove(); };
  }, [sub, tab, movieOpen, chatWith]);

  const unread = couple.notifications.filter((n) => (n.target === 'both' || n.target === me) && !n.readBy?.includes(me));
  const badges = {
    proposals: couple.proposals.filter((p) => (p.proposedFor === me && ['pending', 'receiver_won'].includes(p.status)) || (p.status === 'game' && p.claim?.by === partner)).length,
    games: [...couple.proposals.filter((p) => p.status === 'game' && p.game && !p.game.finished), ...couple.gameSessions.filter((s) => s.game && !s.game.finished)]
      .filter((x) => canPlayGame(x.game, me)).length,
    chat: social.unread,
    more: unread.filter((n) => !['proposal', 'game'].includes(n.type)).length
      + movies.filter((m) => isOpen(m) && needsMyAnswer(m, me)).length
      + friendships.filter((f) => (f.status === 'pending' && f.requestedBy !== uid) || Object.entries(f.pokes || {}).some(([k, p]) => k !== uid && p.at > pokeSeen)).length + gangs.asked.length
  };

  const ctx = { ...base, couple, me, partner, uid, actions, go, intent, unread, social, openChat, friendships, gangs, pokeSeen, setPokeSeen, movies, moviesError, movieOpen, setMovieOpen, openMovie, openTour: () => setTourOpen(true) };
  const locked = (id) => Boolean(demo) && DEMO_LOCKED.has(id);
  const SubPage = sub ? (locked(sub) ? DemoLocked : SUBPAGES[sub]) : null;
  const screens = { home: Home, proposals: Proposals, games: null, chat: Chat, more: More };
  const zone = tab === 'games' && !sub; // a world of its own over the whole screen, without the menu
  const Screen = locked(tab) ? DemoLocked : screens[tab];

  return (
    <MaamooContext.Provider value={ctx}>
      <main className="room" ref={scrollRef} onScroll={(e) => e.currentTarget.closest('.app-shell')?.classList.toggle('scrolled', e.currentTarget.scrollTop > 8)}>
        {demo ? (
          <div className="demo-banner pop-in">
            <span className="grow">🎮 <b>Demo room</b> · maamOo Bot is your partner</span>
            <button className="demo-banner-btn" onClick={demo.exit}>{demo.guest ? 'Create an account' : <><Send size={14} /> Invite</>}</button>
          </div>
        ) : null}
        <div className="room-inner" key={sub ? `${sub}:${intent || ''}` : tab}>
          {SubPage ? <SubPage onBack={() => setSub(null)} feature={sub} onExit={demo?.exit} /> : zone ? null : <Screen feature={tab} onExit={demo?.exit} />}
        </div>
      </main>
      {sub === 'movies' && movieOpen ? null : <MovieBanner />}
      {zone ? <Suspense fallback={null}><GameZone onExit={() => go('home')} /></Suspense> : null}
      {zone ? null : <nav className="bottom-nav" aria-label="Main">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = !sub && tab === t.id;
          return (
            <button key={t.id} className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => go(t.id)}>
              <Icon size={19} className={active ? 'anim-bob' : ''} />
              <span>{t.label}</span>
              {badges[t.id] ? <b className="nav-badge anim-beat">{badges[t.id]}</b> : null}
            </button>
          );
        })}
      </nav>}
      {chatPerson ? <ChatRoom key={chatWith} person={chatPerson} onClose={() => setChatWith(null)} /> : null}
      {tourOpen ? <Tour onClose={() => { setTourOpen(false); actions.markTourSeen(uid); }} /> : null}
      {levelUp ? (
        <div className="levelup-backdrop" onClick={() => setLevelUp(null)}>
          <div className="levelup pop-in" role="dialog" aria-label="Level up">
            <div className="levelup-badge anim-beat">LV {levelUp.level}</div>
            <h2>Level up!</h2>
            <p>You are now a <strong>{levelUp.title}</strong></p>
            <button className="btn btn-primary" onClick={() => setLevelUp(null)}>Nice 🎉</button>
          </div>
        </div>
      ) : null}
    </MaamooContext.Provider>
  );
}

const LOCKED_NAMES = { movies: 'Movie Night', stories: 'Diary', chat: 'Chat', profile: 'Profile', snaps: 'Snaps', jar: 'Keep jar', naatamai: 'Naatamai', friends: 'Friends', gang: 'Gang room', settings: 'Settings' };

function DemoLocked({ feature, onBack, onExit }) {
  const { authUser } = useMaamoo();
  const name = LOCKED_NAMES[feature] || 'This';
  return (
    <>
      {onBack ? <PageHeader title={name} subtitle="Demo room" onBack={onBack} /> : null}
      <Glass className="demo-locked" delay={0.04}>
        <div className="demo-locked-icon"><Lock size={22} /></div>
        <h2>{name} is in the real room</h2>
        <p className="muted">Unlocks when your person joins. Try Cases, Games and Pick-up lines now.</p>
        <Button onClick={onExit}><Send size={16} /> {authUser?.email ? 'Invite your person' : 'Create an account'}</Button>
      </Glass>
    </>
  );
}

function Splash({ text = 'Loading…', onGames = null }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setSlow(true), 4000); return () => window.clearTimeout(id); }, []);
  return (
    <div className="center-screen">
      <DeerMoon size={96} />
      <Wordmark size={34} />
      <p className="muted">{text}</p>
      {slow && onGames ? <><p className="muted small">Slow or no internet?</p><Button variant="ghost" onClick={onGames}><Gamepad2 size={17} /> Play games on this phone</Button></> : null}
    </div>
  );
}

function SetupNeeded() {
  return (
    <div className="center-screen">
      <DeerMoon size={80} />
      <Wordmark size={30} />
      <div className="glass setup-card">
        <h2>Firebase setup needed</h2>
        <p>Copy <code>.env.example</code> to <code>.env</code>, fill in your Firebase web config, then restart <code>npm run dev</code>.</p>
      </div>
    </div>
  );
}
