import React, { useEffect, useMemo, useState } from 'react';
import { geminiReady, resolveFight } from './gemini.js';
import { createRoot } from 'react-dom/client';
import {
  Bell,
  Check,
  Clock3,
  Edit3,
  Gamepad2,
  Gift,
  Heart,
  HelpCircle,
  Lock,
  Menu,
  MessageCircleHeart,
  Moon,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserRound,
  X,
  Zap
} from 'lucide-react';
import {
  acceptProposal,
  addCartItem,
  addDream,
  addProfileForExistingUser,
  addStory,
  clickPickupPrompt,
  createCasualGame,
  createPickupLine,
  deleteAcceptedCrime,
  denyProposal,
  gameCatalog,
  getRoomProfile,
  giveBonus,
  loginWithEmail,
  logoutAuth,
  markTourSeen,
  markWhyMaamooQuoteSeen,
  people,
  playCasualGameMove,
  playProposalMove,
  proposeItem,
  ratePickupLine,
  reactToStory,
  redeemBonus,
  removeCartItem,
  replyPickupLine,
  resetProposalGame,
  roomStore,
  seedRoom,
  setProfileEnabled,
  signUpWithProfile,
  startProposalGame,
  starterTemplates,
  subscribeAuth,
  submitCart,
  updateDream,
  updatePresence,
  updatePunishmentStatus,
  updateWhyMaamooQuote,
  sendPanchayatMessage,
  clearPanchayat
} from './roomStore.js';
import './styles.css';

const defaultRoomId = 'maamoo_001';
const STORY_EMOJIS = ['❤️', '😂', '🥺', '🔥'];
const tabs = [
  { id: 'dashboard', label: 'Home', icon: Heart },
  { id: 'proposals', label: 'Proposals', icon: Shield },
  { id: 'cart', label: 'Crime Cart', icon: Trophy },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'pickup', label: 'Pick-Up', icon: MessageCircleHeart },
  { id: 'ai', label: 'Naatamai', icon: Zap },
  { id: 'asel', label: 'ASEL', icon: Lock },
  { id: 'feed', label: 'Stories', icon: Bell }
];

function formatPresence(lastSeen) {
  if (!lastSeen) return 'Never seen';
  const diff = Date.now() - lastSeen;
  if (diff < 90000) return 'Active now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} hr ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

function generateRoomId() {
  return 'room_' + Math.random().toString(36).slice(2, 8);
}

// Prevents re-subscription on every keystroke — commits only on blur or Enter
function RoomIdInput({ value, onChange, className }) {
  const [draft, setDraft] = React.useState(value);
  useEffect(() => { setDraft(value); }, [value]);
  function commit() { if (draft.trim()) onChange(draft.trim()); }
  return (
    <input
      className={className}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }}
      placeholder="e.g. maamoo_001"
    />
  );
}
function App() {
  const [roomId, setRoomIdState] = useState(() => localStorage.getItem('maamoo-roomId') || defaultRoomId);
  function setRoomId(id) { localStorage.setItem('maamoo-roomId', id); setRoomIdState(id); }
  const [activeTab, setActiveTab] = useState('dashboard');
  const [room, setRoom] = useState(seedRoom(defaultRoomId));
  const [roomReady, setRoomReady] = useState(false);
  const [aselUnlocked, setAselUnlocked] = useState(false);
  const [authUser, setAuthUser] = useState(undefined); // undefined = Firebase not yet resolved
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [actingAs, setActingAs] = useState('');
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [whyQuoteOpen, setWhyQuoteOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [sidebarGiveOpen, setSidebarGiveOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    setRoomReady(false);
    return roomStore.subscribe(roomId, (r) => {
      setRoom(r);
      setRoomReady(true);
    });
  }, [roomId]);
  useEffect(() => subscribeAuth(setAuthUser), []);
  useEffect(() => {
    if (authUser === undefined) return; // Wait — Firebase hasn't resolved the session yet
    let cancelled = false;
    async function loadProfile() {
      if (!authUser) {
        setProfile(null);
        setActingAs('');
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      const nextProfile = await getRoomProfile(roomId, authUser.uid).catch(() => null);
      if (!cancelled) {
        setProfile(nextProfile);
        setActingAs('');
        setAuthLoading(false);
      }
    }
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [authUser, roomId]);

  const currentProfile = profile || (authUser ? room.profilesByUid?.[authUser.uid] : null);

  // Compute me + unreadCount early (before render guards) so hooks below can safely use them
  const me = actingAs || currentProfile?.partnerSlot || currentProfile?.role || '';
  const unreadCount = me
    ? room.notifications.filter((n) => (n.target === 'both' || n.target === me) && !n.readBy?.includes(me)).length
    : 0;

  useEffect(() => {
    if (!authUser || !currentProfile?.enabled) return;
    const lastSignIn = authUser.metadata?.lastSignInTime;
    const isRecentLogin = lastSignIn && (Date.now() - new Date(lastSignIn).getTime()) < 15000;
    if (!isRecentLogin) return;
    toast(setToasts, 'Login successfully');
    if (currentProfile.accountType === 'partner') {
      setWelcomeOpen(true);
      const timer = window.setTimeout(() => setWelcomeOpen(false), 2000);
      return () => window.clearTimeout(timer);
    }
  }, [authUser?.uid, currentProfile?.uid]);

  useEffect(() => {
    if (authUser && currentProfile?.enabled && !room.tourSeenByUid?.[authUser.uid]) setTourOpen(true);
  }, [authUser, currentProfile, room.tourSeenByUid]);

  useEffect(() => {
    if (!me || !activeTab) return;
    const tabTypeMap = { feed: null, cart: 'cart', pickup: 'pickup', asel: 'asel', ai: 'naatamai' };
    if (!(activeTab in tabTypeMap)) return;
    roomStore.markNotificationsByType(roomId, me, tabTypeMap[activeTab]);
  }, [activeTab]);

  // Presence heartbeat — update every 60s, also on visibility change
  useEffect(() => {
    if (!me || !roomId) return;
    updatePresence(roomId, me);
    const interval = window.setInterval(() => updatePresence(roomId, me), 60000);
    function onVisibility() { if (!document.hidden) updatePresence(roomId, me); }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [me, roomId]);

  if (authUser === undefined || authLoading) return <LoadingShell nickname={currentProfile?.nickname} />;
  if (!authUser) return <LoginScreen roomId={roomId} onRoomChange={setRoomId} />;
  if (!currentProfile && !roomReady) return <LoadingShell />;
  if (!currentProfile) return <CompleteProfileScreen roomId={roomId} onRoomChange={setRoomId} authUser={authUser} />;
  if (!currentProfile.enabled) return <PausedAccount />;
  const isAdmin = currentProfile.accountType === 'admin';
  const activeProfile = isAdmin && actingAs ? profileForSlot(room, actingAs) : currentProfile;
  const partner = people[me]?.partner;
  const auditActor = isAdmin && actingAs ? `admin_as_${actingAs}` : me;
  const pendingForMe = room.proposals.filter((item) => item.proposedFor === me && ['pending', 'receiver_won'].includes(item.status));
  const gameForMe = [
    ...room.proposals.filter((item) => {
      if (item.status !== 'game' || ![item.proposedBy, item.proposedFor].includes(me)) return false;
      const g = item.game;
      return g && !g.winner && !g.resultText;
    }),
    ...room.gameSessions.filter((item) => {
      if (item.status !== 'game' || !item.players?.includes(me)) return false;
      const g = item.game;
      return g && !g.winner && !g.resultText;
    })
  ];
  const myTurnGames = gameForMe.filter((item) => {
    const g = item.game;
    return (g.type === 'tictactoe' || g.type === 'ludo') ? g.turn === me : !g.moves?.[me];
  });
  const myPunishments = room.loggedCrimes.filter((item) => item.against === me);
  const activePunishments = myPunishments.filter(isActivePunishment);
  const crimeRate = myPunishments.length ? Math.round((activePunishments.length / myPunishments.length) * 100) : 0;
  const displayMe = personName(room, me);

  const metrics = [
    { label: 'Pending proposals', value: pendingForMe.length, icon: Clock3, tab: 'proposals' },
    { label: 'My turn games', value: myTurnGames.length, icon: Gamepad2, tab: 'games' },
    { label: 'Crime rate', value: `${crimeRate}%`, icon: Shield, tab: 'dashboard' },
    { label: 'Bonus', value: room.bonus[me] ?? '-', icon: Sparkles, tab: null }
  ];

  const getBadge = (tabId) => {
    const unreadOfType = (type) => me
      ? room.notifications.filter((n) => n.type === type && (n.target === 'both' || n.target === me) && !n.readBy?.includes(me)).length
      : 0;
    if (tabId === 'proposals') return pendingForMe.length;
    if (tabId === 'games') return myTurnGames.length;
    if (tabId === 'feed') return unreadCount;
    if (tabId === 'cart') return unreadOfType('cart');
    if (tabId === 'pickup') return unreadOfType('pickup');
    if (tabId === 'asel') return unreadOfType('asel');
    if (tabId === 'ai') return unreadOfType('naatamai');
    return 0;
  };

  return (
    <div className={`app-layout theme-${currentProfile.gender || 'neutral'} role-${me}`}>
      <FloatingHearts />
      {welcomeOpen ? <WelcomePreloader gender={currentProfile.gender} nickname={currentProfile.nickname} /> : null}
      {tourOpen ? <AppTour onClose={() => closeTour(roomId, authUser.uid, setTourOpen)} /> : null}
      {whyQuoteOpen ? <WhyMaamooModal quote={room.whyMaamooQuote?.text} onClose={() => setWhyQuoteOpen(false)} /> : null}
      <ToastRack toasts={toasts} />

      {/* ── Left sidebar ── */}
      <aside className="app-sidebar">
        {/* Brand */}
        <div className="sidebar-brand">
          <img className="app-icon-sm" src="/app-icon.png" alt="maamOo" />
          <div className="sidebar-brand-text">
            <span className="sidebar-app-name">maamOo</span>
            <span className="sidebar-user-name">{displayMe}</span>
          </div>
        </div>

        {/* Presence */}
        {partner ? (
          <div className="sidebar-presence">
            <span className="sidebar-presence-dot" style={{ background: (room.presence?.[partner] || 0) > Date.now() - 90000 ? '#22c55e' : '#d1d5db' }} />
            <span className="sidebar-presence-text">{personName(room, partner)} · {formatPresence(room.presence?.[partner])}</span>
          </div>
        ) : null}

        {/* Nav tabs */}
        <nav className="sidebar-nav">
          {tabs.map((tab) => {
            const badge = getBadge(tab.id);
            return (
              <button key={tab.id} className={`sidebar-nav-item ${activeTab === tab.id ? 'active' : ''}`} onClick={() => setActiveTab(tab.id)}>
                <tab.icon size={19} />
                <span className="sidebar-nav-label">{tab.label}</span>
                {badge > 0 ? <b className="sidebar-badge">{badge}</b> : null}
              </button>
            );
          })}
        </nav>

        {/* Sidebar widgets — compact, below nav */}
        <div className="sidebar-widgets">
          {/* Partner snapshot */}
          {partner ? (
            <div className="sidebar-partner-snap">
              <div className="sidebar-snap-row">
                <span className="sidebar-snap-dot" style={{ background: (room.presence?.[partner] || 0) > Date.now() - 90000 ? '#22c55e' : '#d1d5db' }} />
                <span className="sidebar-snap-name">{personName(room, partner)}</span>
                <span className="sidebar-snap-time">{formatPresence(room.presence?.[partner])}</span>
              </div>
              <div className="sidebar-snap-row">
                <Shield size={12} />
                <span>{room.loggedCrimes.filter(c => c.against === partner && isActivePunishment(c)).length} active crimes</span>
              </div>
              <div className="sidebar-snap-row">
                <Sparkles size={12} />
                <span>{room.bonus[partner] || 0} bonus pts</span>
              </div>
            </div>
          ) : null}

          {/* My bonus */}
          <div className="sidebar-bonus-snap">
            <div className="sidebar-snap-row">
              <Sparkles size={12} />
              <span>My bonus: <strong>{room.bonus[me] ?? 0}</strong></span>
            </div>
            {partner ? (
              <button className="sidebar-give-btn" onClick={() => setSidebarGiveOpen((v) => !v)}>
                <Gift size={13} /> Give to {personName(room, partner)}
              </button>
            ) : null}
            {sidebarGiveOpen && partner ? (
              <form className="sidebar-give-form" onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const pts = Math.max(1, parseInt(data.get('points'), 10) || 1);
                giveBonus(roomId, me, partner, pts, data.get('reason').trim());
                notify(`Gave ${pts} bonus pt${pts !== 1 ? 's' : ''} to ${personName(room, partner)}`);
                setSidebarGiveOpen(false);
                e.currentTarget.reset();
              }}>
                <input type="number" name="points" min="1" max="20" defaultValue="1" placeholder="Pts" required />
                <input name="reason" placeholder="Reason" />
                <button type="submit" className="mini-button success-fill"><Sparkles size={13} /></button>
              </form>
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-room">
            <label>Love nest
              <RoomIdInput value={roomId} onChange={setRoomId} />
            </label>
          </div>

          {isAdmin ? (
            <div className="sidebar-admin-acts">
              <button className={!actingAs ? 'active' : ''} onClick={() => setActingAs('')}><Lock size={13} /> Admin</button>
              <button className={actingAs === 'partnerA' ? 'active' : ''} onClick={() => setActingAs('partnerA')}><UserRound size={13} /> {personName(room, 'partnerA')}</button>
              <button className={actingAs === 'partnerB' ? 'active' : ''} onClick={() => setActingAs('partnerB')}><Moon size={13} /> {personName(room, 'partnerB')}</button>
            </div>
          ) : null}

          {activeProfile?.gender === 'female' ? (
            <button className={`why-button sidebar-why ${room.whyMaamooQuote?.seenBy?.includes(authUser.uid) ? '' : 'fresh'}`} onClick={() => { markWhyMaamooQuoteSeen(roomId, authUser.uid); setWhyQuoteOpen(true); }}>
              <Heart size={14} /> Why maamOo
            </button>
          ) : null}

          {activeProfile?.gender === 'male' && partner ? (
            <div className="sidebar-why-editor">
              <WhyMaamooEditor room={room} roomId={roomId} actor={me} notify={(message) => toast(setToasts, message)} />
            </div>
          ) : null}

          <div className="sidebar-actions">
            <button className="sidebar-action-btn" onClick={() => setTourOpen(true)}><HelpCircle size={15} /> Tour</button>
            <button className="sidebar-action-btn danger" onClick={logoutAuth}><X size={15} /> Logout</button>
          </div>
        </div>
      </aside>

      {/* ── Right content panel ── */}
      <div className="app-content">
        {!activeTab && (
          <div className="no-tab-state">
            <div className="no-tab-hero">
              <div className="no-tab-heart">♥</div>
              <div className="no-tab-title">maamOo</div>
              <div className="no-tab-sub">Pick a section from the left to get started</div>
            </div>
            <div className="no-tab-summary-grid">
              {metrics.map((metric) => (
                <article className="no-tab-stat" key={metric.label} style={metric.tab ? { cursor: 'pointer' } : {}} onClick={() => metric.tab && setActiveTab(metric.tab)}>
                  <metric.icon size={18} />
                  <strong>{metric.value}</strong>
                  <span>{metric.label}</span>
                </article>
              ))}
            </div>
          </div>
        )}

        {activeTab && (
          <div className="tab-page">
            {/* Per-tab summary bar */}
            <div className="tab-summary-bar">
              {activeTab === 'dashboard' && <>
                <div className="tsb-chip"><Shield size={14}/><span>{crimeRate}% trouble rate</span></div>
                <div className="tsb-chip"><Sparkles size={14}/><span>{room.bonus[me] ?? 0} bonus</span></div>
                <div className="tsb-chip"><Check size={14}/><span>{room.loggedCrimes.filter(c=>c.against===me&&c.status==='completed').length} completed</span></div>
              </>}
              {activeTab === 'proposals' && <>
                <div className="tsb-chip accent"><Clock3 size={14}/><span>{pendingForMe.length} pending for me</span></div>
                <div className="tsb-chip"><Shield size={14}/><span>{room.proposals.length} total</span></div>
              </>}
              {activeTab === 'cart' && <>
                <div className="tsb-chip accent"><Trophy size={14}/><span>{room.cartItems?.length ?? 0} items in cart</span></div>
                <div className="tsb-chip"><Sparkles size={14}/><span>{room.bonus[me] ?? 0} bonus pts</span></div>
              </>}
              {activeTab === 'games' && <>
                {myTurnGames.length > 0 && <div className="tsb-chip accent"><Gamepad2 size={14}/><span>{myTurnGames.length} need my move</span></div>}
                <div className="tsb-chip"><Gamepad2 size={14}/><span>{gameForMe.length} active games</span></div>
                <div className="tsb-chip"><Trophy size={14}/><span>{room.gameSessions?.length ?? 0} sessions</span></div>
              </>}
              {activeTab === 'pickup' && <>
                <div className="tsb-chip"><MessageCircleHeart size={14}/><span>{room.pickupLines?.length ?? 0} lines sent</span></div>
                <div className="tsb-chip"><Sparkles size={14}/><span>{room.bonus[me] ?? 0} bonus pts</span></div>
              </>}
              {activeTab === 'ai' && <>
                <div className="tsb-chip"><Zap size={14}/><span>Panchayat — AI fight resolver</span></div>
              </>}
              {activeTab === 'asel' && <>
                <div className="tsb-chip"><Lock size={14}/><span>{room.dreams?.length ?? 0} dreams tracked</span></div>
              </>}
              {activeTab === 'feed' && <>
                <div className="tsb-chip accent"><Bell size={14}/><span>{unreadCount} unread</span></div>
                <div className="tsb-chip"><Heart size={14}/><span>{room.stories?.length ?? 0} stories</span></div>
              </>}
            </div>

            {/* Main content — full width, no side column */}
            <MotionView>
              {activeTab === 'dashboard' && (isAdmin && !actingAs ? <AdminDashboard room={room} /> : <Dashboard room={room} me={me} roomId={roomId} auditActor={auditActor} notify={(message) => toast(setToasts, message)} />)}
              {activeTab === 'proposals' && <ProposalCenter room={room} me={me} roomId={roomId} auditActor={auditActor} notify={(message) => toast(setToasts, message)} />}
              {activeTab === 'cart' && <CrimeCart room={room} me={me} roomId={roomId} notify={(message) => toast(setToasts, message)} />}
              {activeTab === 'games' && <GamesHub room={room} me={me} roomId={roomId} notify={(message) => toast(setToasts, message)} />}
              {activeTab === 'pickup' && <PickupLines room={room} me={me} roomId={roomId} notify={(message) => toast(setToasts, message)} />}
              {activeTab === 'asel' && <AselCorner room={room} me={me} roomId={roomId} unlocked={aselUnlocked} onUnlock={() => setAselUnlocked(true)} />}
              {activeTab === 'ai' && <AICorner room={room} me={me} roomId={roomId} notify={(message) => toast(setToasts, message)} />}
              {activeTab === 'feed' && <StoryFeed room={room} me={me} roomId={roomId} />}
            </MotionView>

          </div>
        )}
      </div>
    </div>
  );
}

function LoadingShell({ nickname }) {
  return (
    <main className="login-shell maamoo-login">
      <section className="login-panel">
        <LoveDoodles />
        <div className="brand-lockup">
          <img className="app-icon login-mark" src="/app-icon.png" alt="maamOo app icon" />
          <div><p className="eyebrow">Just a moment</p><h1>maamOo</h1></div>
        </div>
        <p className="login-copy">{nickname ? `Hi ${nickname}, setting up your cringe kingdom...` : 'Checking your tiny cringe kingdom...'}</p>
      </section>
    </main>
  );
}

function PausedAccount() {
  return (
    <main className="login-shell">
      <section className="login-panel">
        <h1>Account paused</h1>
        <p className="login-copy">Admin disabled this login. Ask admin to enable access again.</p>
        <button className="primary-button" onClick={logoutAuth}>Logout</button>
      </section>
    </main>
  );
}

function CompleteProfileScreen({ roomId, onRoomChange, authUser }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitProfile(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      await addProfileForExistingUser(roomId, {
        uid: authUser.uid,
        email: authUser.email,
        nickname: data.get('nickname').trim(),
        gender: data.get('gender'),
      });
    } catch (err) {
      setError(err.message || 'Could not create profile. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell maamoo-login">
      <section className="login-panel">
        <LoveDoodles />
        <div className="brand-lockup">
          <img className="app-icon login-mark" src="/app-icon.png" alt="maamOo app icon" />
          <div>
            <p className="eyebrow">Almost there</p>
            <h1>maamOo</h1>
          </div>
        </div>
        <p className="login-copy">
          Signed in as <strong>{authUser.email}</strong>. No profile found here.
          Enter your details below, or type a different love nest name to join your partner's space.
        </p>
        <form className="login-form auth-form" onSubmit={submitProfile}>
          <label>
            Your love nest name
            <RoomIdInput value={roomId} onChange={onRoomChange} />
          </label>
          <button type="button" className="mini-button" style={{ marginBottom: '0.5rem' }} onClick={() => onRoomChange(generateRoomId())}>
            + Create our own space
          </button>
          <label>
            Nickname
            <input name="nickname" placeholder="What should maamOo call you?" required />
          </label>
          <label>
            Gender
            <select name="gender">
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>
          {error ? <small className="error-text">{error}</small> : null}
          <button className="primary-button" disabled={busy}>
            {busy ? 'Setting up...' : 'Enter maamOo'}
          </button>
        </form>
        <button className="mini-button" style={{ marginTop: '1rem' }} onClick={logoutAuth}>
          Sign out and use a different account
        </button>
      </section>
    </main>
  );
}

function LoginScreen({ roomId, onRoomChange }) {
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitAuth(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      if (mode === 'signup') {
        await signUpWithProfile(roomId, {
          email: data.get('email').trim(),
          password: data.get('password'),
          nickname: data.get('nickname').trim(),
          gender: data.get('gender'),
        });
      } else {
        await loginWithEmail(data.get('email').trim(), data.get('password'));
      }
    } catch (authError) {
      setError(authError.message || 'Unable to complete authentication.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell maamoo-login">
      <section className="login-panel">
        <LoveDoodles />
        <div className="brand-lockup">
          <img className="app-icon login-mark" src="/app-icon.png" alt="maamOo app icon" />
          <div>
            <p className="eyebrow">Being cringe personally</p>
            <h1>maamOo</h1>
          </div>
        </div>
        <p className="login-copy">A private place for two people, punishments, pick-up lines, tiny games, and future-dream planning. Nicknames only, drama optional.</p>

        <div className="login-choice-grid">
          <button className={`login-card ${mode === 'login' ? 'active' : ''}`} onClick={() => setMode('login')}>
            <Lock size={22} />
            <strong>Login</strong>
            <small>Email and password</small>
          </button>
          <button className={`login-card ${mode === 'signup' ? 'active' : ''}`} onClick={() => setMode('signup')}>
            <UserRound size={22} />
            <strong>Signup</strong>
            <small>Nickname, gender, email</small>
          </button>
          <div className="login-card theme-preview-card">
            <Sparkles size={22} />
            <strong>Tour included</strong>
            <small>New people get a full app walkthrough.</small>
          </div>
        </div>

        <form className="login-form auth-form" onSubmit={submitAuth}>
          <label>
            Your love nest name
            <RoomIdInput value={roomId} onChange={onRoomChange} />
          </label>
          <button type="button" className="mini-button" style={{ marginBottom: '0.5rem' }} onClick={() => onRoomChange(generateRoomId())}>
            + Create our own space
          </button>
          {mode === 'signup' ? (
            <>
              <label>
                Nickname
                <input name="nickname" placeholder="What should maamOo call you?" required />
              </label>
              <label>
                Gender
                <select name="gender">
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>
            </>
          ) : null}
          <label>
            Email
            <input name="email" type="email" placeholder="name@example.com" required />
          </label>
          <label>
            Password
            <input name="password" type="password" placeholder="Minimum 6 characters" required />
          </label>
          {error ? <small className="error-text">{error}</small> : null}
          <button className="primary-button" disabled={busy}>{busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Login'}</button>
        </form>
      </section>
    </main>
  );
}

function WelcomePreloader({ gender, nickname }) {
  const name = nickname || (gender === 'female' ? 'moon' : 'maan');
  const greeting = gender === 'female'
    ? `${name} eHhhh 🌙`
    : `${name}uu 🌟`;
  return (
    <div className={`welcome-preloader ${gender === 'female' ? 'female' : 'male'}`}>
      <strong>{greeting}</strong>
    </div>
  );
}

function WhyMaamooModal({ quote, onClose }) {
  return (
    <div className="modal-backdrop">
      <section className="modal why-modal">
        <LoveDoodles />
        <p className="eyebrow">Why maamOo</p>
        <h2>{quote}</h2>
        <button className="primary-button" onClick={onClose}>Awww okay</button>
      </section>
    </div>
  );
}

function WhyMaamooEditor({ room, roomId, actor, notify }) {
  const [quote, setQuote] = useState(room.whyMaamooQuote?.text || '');

  useEffect(() => {
    setQuote(room.whyMaamooQuote?.text || '');
  }, [room.whyMaamooQuote?.text]);

  return (
    <section className="panel compact why-editor">
      <div className="section-heading">
        <p className="eyebrow">Secret quote spawn</p>
        <h2>Why maamOo</h2>
      </div>
      <label>
        She sees this only after tapping the button
        <textarea value={quote} onChange={(event) => setQuote(event.target.value)} rows="4" />
      </label>
      <button
        className="primary-button"
        disabled={!quote.trim()}
        onClick={() => {
          updateWhyMaamooQuote(roomId, quote, actor);
          notify('Why maamOo quote updated');
        }}
      >
        Save quote
      </button>
    </section>
  );
}

function LoveDoodles() {
  return (
    <div className="love-doodles" aria-hidden="true">
      <svg viewBox="0 0 220 140">
        <path className="heart-fill" d="M52 34c0-14 17-20 28-9 11-11 28-5 28 9 0 23-28 39-28 39S52 57 52 34Z" />
        <path className="heart-line" d="M134 54c0-10 12-15 20-7 8-8 20-3 20 7 0 16-20 27-20 27s-20-11-20-27Z" />
        <path className="spark-fill" d="M30 88l5 11 11 5-11 5-5 11-5-11-11-5 11-5 5-11Z" />
        <path className="spark-fill small" d="M184 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" />
        <path className="bubble-line" d="M128 98c10-20 56-18 62 3 5 17-21 27-48 18l-20 8 8-18c-5-3-6-7-2-11Z" />
      </svg>
    </div>
  );
}

function ToastRack({ toasts }) {
  return (
    <div className="toast-rack">
      {toasts.map((item) => <div className="toast" key={item.id}>{item.message}</div>)}
    </div>
  );
}

const HEART_EMOJIS = ['❤️', '💕', '💖', '💗', '💝', '🌸', '✨', '💫'];
function FloatingHearts() {
  const hearts = useMemo(() => Array.from({ length: 8 }, (_, i) => ({
    id: i,
    left: `${10 + i * 11}%`,
    delay: `${i * 3.1}s`,
    duration: `${14 + (i % 4) * 4}s`,
    emoji: HEART_EMOJIS[i % HEART_EMOJIS.length],
  })), []);
  return (
    <div className="floating-hearts" aria-hidden="true">
      {hearts.map((h) => (
        <span key={h.id} className="floating-heart" style={{ left: h.left, animationDelay: h.delay, animationDuration: h.duration }}>{h.emoji}</span>
      ))}
    </div>
  );
}

function AppTour({ onClose }) {
  const steps = [
    ['Home', 'Touch Home to see crime rate, punishments, bonus points, and partner status.'],
    ['Proposals', 'Send a playful crime proposal. The other person can accept or choose a game.'],
    ['Crime Cart', 'Reuse accepted crimes when the same cute mistake happens again.'],
    ['Games', 'Invite your partner to a realtime two-player game, proposal-related or just for fun.'],
    ['Pick-Up', 'Post question or quote pick-up lines. Impressed ratings give bonus points.'],
    ['Stories + ASEL', 'Stories keep daily memories. ASEL keeps future dreams and edit history.']
  ];
  return (
    <div className="tour-backdrop">
      <section className="tour-card">
        <p className="eyebrow">Knowledge transfer</p>
        <h2>Welcome to maamOo</h2>
        <div className="tour-steps">
          {steps.map(([title, copy], index) => (
            <article key={title}>
              <b>{index + 1}</b>
              <div>
                <strong>{title}</strong>
                <span>{copy}</span>
              </div>
            </article>
          ))}
        </div>
        <button className="primary-button" onClick={onClose}>Start the cringe</button>
      </section>
    </div>
  );
}

function MotionView({ children }) {
  return <div className="view-enter">{children}</div>;
}

function Dashboard({ room, me, roomId, auditActor, notify }) {
  const partner = people[me].partner;
  const myPunishments = room.loggedCrimes.filter((item) => item.against === me);
  const active = myPunishments.filter(isActivePunishment);
  const completed = myPunishments.filter((item) => item.status === 'completed');
  const partnerBonus = room.bonus[partner] || 0;
  const myBonus = room.bonus[me] || 0;
  const rate = myPunishments.length ? Math.round((active.length / myPunishments.length) * 100) : 0;
  const partnerAActive = room.loggedCrimes.filter((item) => item.against === 'partnerA' && isActivePunishment(item)).length;
  const partnerBActive = room.loggedCrimes.filter((item) => item.against === 'partnerB' && isActivePunishment(item)).length;
  const recentActivity = (room.activities || []).slice(0, 4);
  const isOnline = (room.presence?.[partner] || 0) > Date.now() - 90000;
  const pendingProposals = room.proposals.filter((p) => p.proposedFor === me && ['pending', 'receiver_won'].includes(p.status)).length;
  const liveGames = [
    ...room.proposals.filter((p) => p.status === 'game' && [p.proposedBy, p.proposedFor].includes(me)),
    ...room.gameSessions.filter((g) => g.status === 'game' && g.players?.includes(me))
  ].length;

  return (
    <div className="home-page">
      {/* ── Hero header — slides in from left+right and merges ── */}
      <div className="home-hero-wrap">
        <div className="home-hero-left">
          <div className="home-avatar-pill">
            <div className="home-avatar you">{personName(room, me).slice(0, 1).toUpperCase()}</div>
            <div>
              <div className="home-avatar-name">{personName(room, me)}</div>
              <div className="home-avatar-sub">{myBonus} bonus pts</div>
            </div>
          </div>
        </div>
        <div className="home-hero-center">
          <div className="home-heart-drop">♥</div>
          <div className="home-app-label">maamOo</div>
        </div>
        <div className="home-hero-right">
          <div className="home-avatar-pill reverse">
            <div>
              <div className="home-avatar-name">{personName(room, partner)}</div>
              <div className="home-avatar-sub" style={{ textAlign: 'right' }}>
                <span className="home-online-dot" style={{ background: isOnline ? '#22c55e' : '#d1d5db' }} />
                {isOnline ? 'Active now' : formatPresence(room.presence?.[partner])}
              </div>
            </div>
            <div className="home-avatar them">{personName(room, partner).slice(0, 1).toUpperCase()}</div>
          </div>
        </div>
      </div>

      {/* ── Summary grid ── */}
      <div className="home-summary-grid">
        <div className="home-stat-card">
          <Shield size={20} />
          <div className="home-stat-value">{active.length}</div>
          <div className="home-stat-label">Active punishments</div>
        </div>
        <div className="home-stat-card">
          <Check size={20} />
          <div className="home-stat-value">{completed.length}</div>
          <div className="home-stat-label">Completed</div>
        </div>
        <div className="home-stat-card accent">
          <Gamepad2 size={20} />
          <div className="home-stat-value">{liveGames}</div>
          <div className="home-stat-label">Live games</div>
        </div>
        <div className="home-stat-card">
          <Clock3 size={20} />
          <div className="home-stat-value">{pendingProposals}</div>
          <div className="home-stat-label">Pending proposals</div>
        </div>
        <div className="home-stat-card">
          <Sparkles size={20} />
          <div className="home-stat-value">{myBonus}</div>
          <div className="home-stat-label">My bonus</div>
        </div>
        <div className="home-stat-card">
          <Gift size={20} />
          <div className="home-stat-value">{partnerBonus}</div>
          <div className="home-stat-label">{personName(room, partner)}'s bonus</div>
        </div>
      </div>

      {/* ── Crime rate bar ── */}
      <div className="home-rate-card">
        <div className="home-rate-header">
          <span className="home-rate-label">Your trouble rate</span>
          <span className="home-rate-pct">{rate}%</span>
        </div>
        <div className="home-rate-bar">
          <div className="home-rate-fill" style={{ width: `${Math.min(rate, 100)}%` }} />
        </div>
        <div className="home-rate-sub">
          {rate === 0 ? '🌟 Clean record!' : rate < 30 ? '✨ Pretty good!' : rate < 60 ? '⚠️ Keep it up' : '🔥 Sort it out!'}
        </div>
      </div>

      {/* ── Crime scale ── */}
      <div className="home-scale-card">
        <div className="home-scale-header">
          <span className="home-scale-label">Crime balance</span>
        </div>
        <div className="home-scale-row">
          <div className="home-scale-side a">
            <span className="home-scale-name">{personName(room, 'partnerA')}</span>
            <span className="home-scale-count">{partnerAActive} active</span>
          </div>
          <div className="home-scale-bar-wrap">
            <div className="home-scale-bar">
              <div className="home-scale-fill-a" style={{ width: `${partnerAActive / Math.max(1, partnerAActive + partnerBActive) * 100}%` }} />
              <div className="home-scale-fill-b" style={{ width: `${partnerBActive / Math.max(1, partnerAActive + partnerBActive) * 100}%` }} />
            </div>
          </div>
          <div className="home-scale-side b">
            <span className="home-scale-name">{personName(room, 'partnerB')}</span>
            <span className="home-scale-count">{partnerBActive} active</span>
          </div>
        </div>
      </div>

      {/* ── Recent activity ── */}
      {recentActivity.length > 0 && (
        <div className="home-activity-card">
          <div className="home-section-title">Recent activity</div>
          <div className="home-activity-list">
            {recentActivity.map((a) => (
              <div key={a.id} className="home-activity-row">
                <RefreshCw size={13} />
                <span>{a.text.replaceAll('MaaN', personName(room, 'partnerA')).replaceAll('MoON', personName(room, 'partnerB'))}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ProposalCenter({ room, me, roomId, auditActor, notify }) {
  const partner = people[me]?.partner;
  if (!partner) return <AdminOnlyCopy />;
  const pending = room.proposals.filter((p) => p.proposedFor === me && ['pending', 'receiver_won'].includes(p.status));
  const [view, setView] = useState(pending.length > 0 ? 'history' : 'form');

  return (
    <div className="stack">
      <ProposalForm room={room} me={me} target={partner} roomId={roomId} notify={notify} />

      {/* Sub-tab bar */}
      <div className="sub-tab-bar">
        <button className={`sub-tab-btn ${view === 'history' ? 'active' : ''}`} onClick={() => setView((v) => v === 'history' ? 'form' : 'history')}>
          History
          {pending.length > 0 && <b className="sub-tab-badge">{pending.length}</b>}
        </button>
      </div>

      {view === 'history' && (
        <div className="stack">
          {room.proposals.length === 0
            ? <EmptyState text="No proposals yet. Send one above." />
            : room.proposals.map((proposal) => (
                <ProposalCard key={proposal.id} proposal={proposal} room={room} me={me} roomId={roomId} auditActor={auditActor} notify={notify} />
              ))
          }
        </div>
      )}
    </div>
  );
}

function ProposalForm({ room, me, target, roomId, notify }) {
  return (
    <form
      className="composer romantic-composer"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        proposeItem(roomId, {
          type: data.get('type'),
          proposedBy: me,
          proposedFor: target,
          crimeName: data.get('crimeName').trim(),
          rule: data.get('rule').trim(),
          punishment: data.get('punishment').trim(),
          punishmentType: data.get('punishmentType'),
          severity: data.get('severity')
        });
        event.currentTarget.reset();
        notify('Proposal sent successfully');
      }}
    >
      <LoveDoodles />
      <div>
        <p className="eyebrow">Proposal</p>
        <h2>Send cute trouble to {personName(room, target)}</h2>
      </div>
      <div className="form-grid">
        <label>Proposal type<select name="type"><option value="crime">Crime + punishment</option><option value="punishment">Punishment update</option><option value="rule">Rule</option></select></label>
        <label>Crime / rule name<input name="crimeName" placeholder="Called me bro" required /></label>
        <label>Rule<input name="rule" placeholder="What should be followed?" required /></label>
        <label>Punishment<input name="punishment" placeholder="Draw us together" required /></label>
        <label>Punishment type<select name="punishmentType"><option value="online">Online</option><option value="offline">When we meet</option></select></label>
        <label>Severity<select name="severity"><option value="minor">Minor</option><option value="medium">Medium</option><option value="major">Major</option></select></label>
      </div>
      <div className="form-actions"><button className="primary-button"><Send size={16} /> Send proposal</button></div>
    </form>
  );
}

function ProposalCard({ proposal, room, me, roomId, auditActor, notify }) {
  const isReceiver = proposal.proposedFor === me;
  const isProposer = proposal.proposedBy === me;
  const canAct = isReceiver && proposal.status === 'pending';
  const receiverWon = isReceiver && proposal.status === 'receiver_won';
  const [editPunishment, setEditPunishment] = useState(proposal.punishment);
  const [editError, setEditError] = useState('');
  const [processing, setProcessing] = useState(false);
  const editedValue = editPunishment.trim();
  const canAcceptEdited = editedValue.length > 0 && editedValue !== proposal.punishment;
  useEffect(() => setEditPunishment(proposal.punishment), [proposal.punishment]);
  useEffect(() => setProcessing(false), [proposal.status]); // reset when Firestore confirms the change

  return (
    <article className="crime-card wide-card romantic-card">
      <div className="card-topline">
        <span className={`status-pill ${proposal.status}`}>{proposal.status.replace('_', ' ')}</span>
        <span>{personName(room, proposal.proposedBy)} to {personName(room, proposal.proposedFor)}</span>
      </div>
      <h3>{proposal.crimeName}</h3>
      <p>{proposal.rule}</p>
      <div className="punishment-line"><Trophy size={16} /><strong>{proposal.punishment}</strong><span className="soft-tag">{proposal.punishmentType}</span></div>

      {proposal.status === 'game' ? <GamePlayer game={proposal.game} room={room} me={me} onMove={(move) => playProposalMove(roomId, proposal.id, me, move)} onReset={() => resetProposalGame(roomId, proposal.id, me, proposal.game?.type)} /> : null}

      {canAct ? (
        <div className="stack tight">
          <div className="card-actions">
            <button className="mini-button success-fill" disabled={processing} onClick={() => { setProcessing(true); acceptProposal(roomId, proposal.id, me, {}, auditActor); notify('Accepted with tiny drama'); }}><Check size={16} /> Accept</button>
          </div>
          <GameChooser disabled={processing} onChoose={(gameType) => { setProcessing(true); startProposalGame(roomId, proposal.id, me, gameType); notify('Game invite sent'); }} />
        </div>
      ) : null}

      {receiverWon ? (
        <div className="resolution-box">
          <strong>You won. Choose the final twist.</strong>
          <label>Edit punishment before accepting<input disabled={processing} value={editPunishment} onChange={(event) => setEditPunishment(event.target.value)} /></label>
          <div className="card-actions">
            <button className="mini-button success-fill" disabled={processing} onClick={() => { setProcessing(true); acceptProposal(roomId, proposal.id, me, {}, auditActor); notify('You won'); }}>Accept original</button>
            <button className="mini-button" disabled={processing || !canAcceptEdited} onClick={() => {
              if (!canAcceptEdited) { setEditError('Edited punishment must be non-empty and different.'); return; }
              setProcessing(true);
              acceptProposal(roomId, proposal.id, me, { punishment: editedValue }, auditActor);
              notify('Edited and accepted');
            }}><Edit3 size={16} /> Accept edited</button>
            <button className="mini-button danger-fill" disabled={processing} onClick={() => { setProcessing(true); denyProposal(roomId, proposal.id, me); notify('Denied with dramatic dignity'); }}><X size={16} /> Deny</button>
          </div>
          {editError ? <small className="error-text">{editError}</small> : null}
        </div>
      ) : null}

      {proposal.status === 'pending' && isProposer ? <small>Waiting for {personName(room, proposal.proposedFor)} to accept or choose a game.</small> : null}
    </article>
  );
}

function GameChooser({ onChoose, disabled }) {
  return (
    <div className="game-choice-panel">
      <p className="eyebrow">Choose a game</p>
      <div className="game-choice-grid">
        {gameCatalog.map((game) => <button className="mini-button" key={game.type} disabled={disabled} onClick={() => onChoose(game.type)}><Gamepad2 size={15} /> {game.title}</button>)}
      </div>
    </div>
  );
}

function LudoBoard({ game, me, room, onMove }) {
  const FINISH = 20;
  const opponent = otherPartner(me);
  const myPos = game.positions?.[me] || 0;
  const oppPos = game.positions?.[opponent] || 0;
  const myRoll = game.lastRoll?.[me];
  const oppRoll = game.lastRoll?.[opponent];
  const isMyTurn = game.turn === me && !game.winner;

  return (
    <div className="ludo-wrap">
      <div className="ludo-players">
        <div className={`ludo-player ${game.turn === me ? 'active-turn' : ''}`}>
          <span className="ludo-avatar">🧡</span>
          <span className="ludo-name">{personName(room, me)}</span>
          {myRoll ? <span className="ludo-roll">rolled {myRoll}</span> : null}
        </div>
        <div className={`ludo-player ${game.turn === opponent ? 'active-turn' : ''}`}>
          <span className="ludo-avatar">💜</span>
          <span className="ludo-name">{personName(room, opponent)}</span>
          {oppRoll ? <span className="ludo-roll">rolled {oppRoll}</span> : null}
        </div>
      </div>

      <div className="ludo-track">
        {Array.from({ length: FINISH }, (_, i) => {
          const step = i + 1;
          const meHere = myPos === step;
          const oppHere = oppPos === step;
          return (
            <div key={step} className={`ludo-cell ${step % 5 === 0 ? 'ludo-milestone' : ''}`}>
              <span className="ludo-step">{step}</span>
              {meHere && <span className="ludo-token me">🧡</span>}
              {oppHere && <span className="ludo-token opp">💜</span>}
            </div>
          );
        })}
        <div className="ludo-cell ludo-finish">
          🏁
          {myPos >= FINISH && <span className="ludo-token me">🧡</span>}
          {oppPos >= FINISH && <span className="ludo-token opp">💜</span>}
        </div>
      </div>

      <div className="ludo-status">
        <span>🧡 {personName(room, me)}: step {myPos}/{FINISH}</span>
        <span>💜 {personName(room, opponent)}: step {oppPos}/{FINISH}</span>
      </div>

      {isMyTurn ? (
        <button className="primary-button ludo-roll-btn" onClick={() => onMove('roll')}>
          🎲 Roll dice — your turn!
        </button>
      ) : !game.winner ? (
        <p className="hint-line">Waiting for {personName(room, opponent)} to roll…</p>
      ) : null}
    </div>
  );
}

function GamePlayer({ game = {}, room, me, onMove, onReset }) {
  const opponent = otherPartner(me);
  const myMove = game.moves?.[me];
  const canPlay = !game.winner && (game.type === 'tictactoe' || game.type === 'ludo' ? game.turn === me : !myMove);
  const choices = game.choices || ['rock', 'paper', 'scissors'];

  return (
    <div className={`game-box ${game.type || 'rps'}-game`}>
      <div className="game-title-row"><Gamepad2 size={18} /><strong>{game.title || 'Game'}</strong><span className="soft-tag">online duel</span></div>
      {game.type === 'tictactoe' ? (
        <div className="tictactoe-board">
          {(game.board || Array(9).fill(null)).map((cell, index) => <button key={index} disabled={!canPlay || cell} onClick={() => onMove(String(index))}>{cell || ''}</button>)}
        </div>
      ) : game.type === 'ludo' ? (
        <LudoBoard game={game} me={me} room={room} onMove={onMove} />
      ) : (
        <div className="duel-grid">
          <span>You <strong>{myMove ? displayGameValue(game, game.revealed?.[me] || myMove) : 'waiting'}</strong></span>
          <span>{personName(room, opponent)} <strong>{game.moves?.[opponent] && game.resultText ? displayGameValue(game, game.revealed?.[opponent]) : game.moves?.[opponent] ? 'played' : 'waiting'}</strong></span>
        </div>
      )}
      {game.targetNumber ? <p className="hint-line">Closest to the secret number wins.</p> : null}
      {game.targetWord ? <p className="hint-line">Pick the right word before your partner does.</p> : null}
      {game.targetPair ? <p className="hint-line">Find the secret matching pair.</p> : null}
      {game.resultText ? <p className="game-result">{game.resultText}</p> : null}
      {canPlay && game.type !== 'tictactoe' && game.type !== 'ludo' ? (
        <div className="rps-grid">
          {choices.map((move) => <button className="mini-button" key={move} onClick={() => onMove(move)}>{game.mode === 'roll' ? 'Roll dice' : game.mode === 'draw' ? 'Draw card' : move}</button>)}
        </div>
      ) : null}
      {!game.winner && game.resultText && onReset ? <button className="mini-button" onClick={onReset}><RefreshCw size={16} /> Play again</button> : null}
    </div>
  );
}

function CrimeCart({ room, me, roomId, notify }) {
  const partner = people[me]?.partner;
  if (!partner) return <AdminOnlyCopy />;
  const cart = room.carts[me] || [];
  const targetRules = room.crimeLists[partner] || [];
  const quickTemplates = [...targetRules.map((rule) => ({ label: rule.crimeName, ...rule })), ...(starterTemplates[me] || [])];
  return (
    <div className="stack">
      <InfoPanel title={`Quick add against ${personName(room, partner)}`} eyebrow="adds punishment in parallel">
        <CartoonBanner title="Pick a tiny crime" text="Tap one, add the punishment, send the drama with love." />
        <div className="quick-grid">
          {quickTemplates.map((template, index) => <button className="quick-button romantic-card" key={`${template.label}-${index}`} onClick={() => { addCartItem(roomId, me, template); notify('Cart list added successfully'); }}><Plus size={16} /><span>{template.label || template.crimeName}</span><small>{template.punishment}</small></button>)}
        </div>
      </InfoPanel>
      <InfoPanel title="Crime cart" eyebrow={`${cart.length} waiting`}>
        {cart.map((item) => <div className="task-row" key={item.id}><Shield size={18} /><div><strong>{item.crimeName}</strong><span>{item.punishment}</span></div><button className="icon-button danger" onClick={() => removeCartItem(roomId, me, item.id)}><Trash2 size={16} /></button></div>)}
        <button className="primary-button" disabled={!cart.length} onClick={() => { submitCart(roomId, me); notify('Cart list added successfully'); }}>Submit all to {personName(room, partner)}</button>
      </InfoPanel>
    </div>
  );
}

function GamesHub({ room, me, roomId, notify }) {
  const partner = people[me]?.partner;
  if (!partner) return <AdminOnlyCopy />;
  const [view, setView] = useState('invite');
  const sessions = room.gameSessions.filter((item) => item.players?.includes(me));
  const proposalGames = room.proposals.filter((p) => p.status === 'game' && [p.proposedBy, p.proposedFor].includes(me));
  const totalHistory = sessions.length + proposalGames.length;

  return (
    <div className="stack">
      <InfoPanel title={`Invite ${personName(room, partner)} to play`} eyebrow="casual online games">
        <CartoonBanner title="Game date time" text="Choose a duel and let the loser act cute about it." />
        <GameChooser onChoose={(gameType) => { createCasualGame(roomId, me, gameType); notify('Game invite sent'); }} />
      </InfoPanel>

      <div className="sub-tab-bar">
        <button className={`sub-tab-btn ${view === 'history' ? 'active' : ''}`} onClick={() => setView((v) => v === 'history' ? 'invite' : 'history')}>
          History
          {totalHistory > 0 && <b className="sub-tab-badge">{totalHistory}</b>}
        </button>
      </div>

      {view === 'history' && (
        <div className="stack">
          {proposalGames.map((p) => (
            <article className="crime-card wide-card" key={p.id}>
              <div className="card-topline"><span className="status-pill game">Challenge game</span><span>{p.crimeName}</span></div>
              <GamePlayer game={p.game} room={room} me={me} onMove={(move) => playProposalMove(roomId, p.id, me, move)} onReset={() => resetProposalGame(roomId, p.id, me, p.game?.type)} />
            </article>
          ))}
          {sessions.length ? sessions.map((session) => (
            <article className="crime-card wide-card" key={session.id}>
              <div className="card-topline"><span className={`status-pill ${session.status}`}>{session.status}</span><span>{personName(room, session.invitedBy)} invited {personName(room, session.invitedFor)}</span></div>
              <GamePlayer game={session.game} room={room} me={me} onMove={(move) => playCasualGameMove(roomId, session.id, me, move)} />
            </article>
          )) : null}
          {totalHistory === 0 && <EmptyState text="No games yet. Invite them and pretend it is serious." />}
        </div>
      )}
    </div>
  );
}

function BonusPanel({ room, me, roomId, notify }) {
  const partner = people[me]?.partner;
  const [showGive, setShowGive] = useState(false);
  if (!partner) return null;
  return (
    <InfoPanel title={`${room.bonus[me] || 0} bonus points`} eyebrow="bonus rule">
      <span className="hint-line"><Sparkles size={16} /> Pick-up lines can earn bonus points.</span>
      <span className="hint-line"><Gift size={16} /> 1 bonus removes 1 pending punishment.</span>
      <button className="mini-button" onClick={() => setShowGive((v) => !v)}><Gift size={16} /> Give bonus to {personName(room, partner)}</button>
      {showGive ? (
        <form
          className="stack tight"
          style={{ marginTop: '0.5rem' }}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const pts = Math.max(1, parseInt(data.get('points'), 10) || 1);
            giveBonus(roomId, me, partner, pts, data.get('reason').trim());
            notify(`Gave ${pts} bonus point${pts !== 1 ? 's' : ''} to ${personName(room, partner)}`);
            setShowGive(false);
            e.currentTarget.reset();
          }}
        >
          <input type="number" name="points" min="1" max="20" defaultValue="1" placeholder="Points" required style={{ width: '80px' }} />
          <input name="reason" placeholder="Reason (optional)" />
          <button className="mini-button success-fill" type="submit"><Sparkles size={16} /> Give</button>
        </form>
      ) : null}
    </InfoPanel>
  );
}

function ActiveGames({ room, me, roomId }) {
  const games = room.proposals.filter((item) => item.status === 'game' && [item.proposedBy, item.proposedFor].includes(me));
  const casual = room.gameSessions.filter((item) => item.status === 'game' && item.players?.includes(me));
  const allGames = [...games.map((proposal) => ({ id: proposal.id, title: proposal.crimeName, game: proposal.game, proposal })), ...casual.map((session) => ({ id: session.id, title: session.game.title, game: session.game, session }))];
  if (!allGames.length) return null;
  return (
    <section className="panel compact">
      <div className="section-heading"><p className="eyebrow">Live games</p><h2>Play now</h2></div>
      {allGames.map((item) => (
        <div className="mini-game-card" key={item.id}>
          <strong>{item.title}</strong>
          <GamePlayer game={item.game} room={room} me={me} onMove={(move) => item.proposal ? playProposalMove(roomId, item.id, me, move) : playCasualGameMove(roomId, item.id, me, move)} onReset={item.proposal ? () => resetProposalGame(roomId, item.id, me, item.game?.type) : undefined} />
        </div>
      ))}
    </section>
  );
}

function PickupLines({ room, me, roomId, notify }) {
  const partner = people[me]?.partner;
  if (!partner) return <AdminOnlyCopy />;
  const [type, setType] = useState('question');
  const [view, setView] = useState('form');

  return (
    <div className="stack">
      <form className="composer" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        createPickupLine(roomId, { type, author: me, target: partner, text: data.get('text').trim(), punchline: data.get('punchline')?.trim() || '', promptLabel: data.get('promptLabel')?.trim() || 'Why?', positiveLabel: data.get('positiveLabel').trim() || 'Impressed', negativeLabel: data.get('negativeLabel').trim() || 'Drama' });
        event.currentTarget.reset();
        notify('Pick-up line sent');
      }}>
        <LoveDoodles />
        <div><p className="eyebrow">Pick-up line</p><h2>Make {personName(room, partner)} blush or laugh</h2></div>
        <div className="segmented inline">
          <button type="button" className={type === 'question' ? 'active' : ''} onClick={() => setType('question')}>Question</button>
          <button type="button" className={type === 'quote' ? 'active' : ''} onClick={() => setType('quote')}>Quote</button>
        </div>
        <div className="form-grid">
          <label>Text<input name="text" placeholder={type === 'question' ? 'Do you believe in love at first sight?' : 'Your quote goes here'} required /></label>
          {type === 'question' ? (
            <>
              <label>Punchline <small style={{ opacity: 0.6 }}>(revealed instantly)</small><input name="punchline" placeholder="The reveal or punchline..." /></label>
              <label>Button label<input name="promptLabel" placeholder="Why?" /></label>
            </>
          ) : null}
          <label>Positive rating<input name="positiveLabel" placeholder="Impressed" /></label>
          <label>Negative rating<input name="negativeLabel" placeholder="Drama" /></label>
        </div>
        <div className="form-actions"><button className="primary-button"><Send size={16} /> Post</button></div>
      </form>

      <div className="sub-tab-bar">
        <button className={`sub-tab-btn ${view === 'history' ? 'active' : ''}`} onClick={() => setView((v) => v === 'history' ? 'form' : 'history')}>
          History
          {room.pickupLines.length > 0 && <b className="sub-tab-badge">{room.pickupLines.length}</b>}
        </button>
      </div>

      {view === 'history' && (
        <div className="stack">
          {room.pickupLines.length === 0
            ? <EmptyState text="No pick-up lines yet. Make them blush!" />
            : room.pickupLines.map((line) => <PickupCard key={line.id} line={line} room={room} me={me} roomId={roomId} notify={notify} />)
          }
        </div>
      )}
    </div>
  );
}

function PickupCard({ line, room, me, roomId, notify }) {
  const isTarget = line.target === me;
  const isAuthor = line.author === me;
  const [reply, setReply] = useState('');
  return (
    <article className="crime-card wide-card">
      <div className="card-topline"><span className="status-pill">{line.type}</span><span>{personName(room, line.author)} to {personName(room, line.target)}</span></div>
      <h3>{line.text}</h3>
      {line.type === 'question' && line.status === 'waiting_prompt' && isTarget ? <button className="mini-button" onClick={() => clickPickupPrompt(roomId, line.id, me)}>{line.promptLabel}</button> : null}
      {line.type === 'question' && line.status === 'waiting_reply' && isAuthor ? <div className="inline-form"><input value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply with the punchline" /><button className="mini-button" onClick={() => reply && replyPickupLine(roomId, line.id, reply)}>Reply</button></div> : null}
      {line.reply ? <p><strong>Reply:</strong> {line.reply}</p> : null}
      {line.status === 'waiting_rating' && isTarget ? <div className="card-actions"><button className="mini-button success-fill" onClick={() => { ratePickupLine(roomId, line.id, 'positive', me); notify('Bonus point earned'); }}>{line.positiveLabel}</button><button className="mini-button danger-fill" onClick={() => ratePickupLine(roomId, line.id, 'negative', me)}>{line.negativeLabel}</button></div> : null}
      {line.status === 'rated' ? <span className={`status-pill ${line.rating === 'positive' ? 'accepted' : 'rejected'}`}>{line.rating === 'positive' ? line.positiveLabel : line.negativeLabel}</span> : null}
    </article>
  );
}

function AselCorner({ room, me, roomId, unlocked, onUnlock }) {
  if (!unlocked) {
    return <section className="panel lock-panel"><Lock size={34} /><h2>ASEL Corner</h2><p>Future plans stay protected. Use the shared password.</p><form className="inline-form" onSubmit={(event) => { event.preventDefault(); if (String(new FormData(event.currentTarget).get('password')).toLowerCase() === 'asel') onUnlock(); }}><input name="password" type="password" placeholder="Password: asel" /><button className="primary-button">Unlock</button></form></section>;
  }
  return (
    <div className="stack">
      <form className="composer" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        addDream(roomId, { goalName: data.get('goalName').trim(), timePeriod: data.get('timePeriod').trim(), location: data.get('location').trim(), occupation: data.get('occupation').trim(), notes: data.get('notes').trim() }, me);
        event.currentTarget.reset();
      }}>
        <div><p className="eyebrow">ASEL dream builder</p><h2>Add future goal</h2></div>
        <div className="form-grid">
          <input name="goalName" placeholder="Goal name" required />
          <input name="timePeriod" placeholder="Time period (e.g. 2027)" required />
          <input name="location" placeholder="Location" required />
          <input name="occupation" placeholder="Occupation" required />
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Plans, notes, tiny hope</span>
          <textarea name="notes" placeholder="Write anything... dreams, plans, how it'll feel, funny notes" rows={4} style={{ resize: 'vertical', fontFamily: 'inherit', fontSize: '0.95rem', padding: '10px 14px', border: '1.5px solid var(--border)', borderRadius: 12, background: 'var(--surface)', color: 'var(--text)', lineHeight: 1.55, width: '100%', boxSizing: 'border-box' }} />
        </label>
        <div className="form-actions"><button className="primary-button">Add dream</button></div>
      </form>
      <InfoPanel title="Dreams we build together" eyebrow="editable anytime">{room.dreams.map((dream) => <DreamCard key={dream.id} dream={dream} room={room} roomId={roomId} me={me} history={room.dreamHistory} />)}</InfoPanel>
    </div>
  );
}

function DreamCard({ dream, room, roomId, me, history }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <article className="crime-card wide-card">
        <form onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          updateDream(roomId, dream.id, { goalName: data.get('goalName').trim(), timePeriod: data.get('timePeriod').trim(), location: data.get('location').trim(), occupation: data.get('occupation').trim(), notes: data.get('notes').trim() }, me);
          setEditing(false);
        }}>
          <div className="form-grid"><input name="goalName" defaultValue={dream.goalName} /><input name="timePeriod" defaultValue={dream.timePeriod} /><input name="location" defaultValue={dream.location} /><input name="occupation" defaultValue={dream.occupation} /></div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Plans, notes, tiny hope</span>
            <textarea name="notes" defaultValue={dream.notes} placeholder="Write anything... dreams, plans, how it'll feel, funny notes" rows={4} style={{ resize: 'vertical', fontFamily: 'inherit', fontSize: '0.95rem', padding: '10px 14px', border: '1.5px solid var(--border)', borderRadius: 12, background: 'var(--surface)', color: 'var(--text)', lineHeight: 1.55, width: '100%', boxSizing: 'border-box' }} />
          </label>
          <div className="form-actions"><button className="mini-button" type="button" onClick={() => setEditing(false)}>Cancel</button><button className="primary-button">Save</button></div>
        </form>
      </article>
    );
  }
  return (
    <article className="crime-card wide-card">
      <div className="card-topline"><span className="status-pill accepted">{dream.timePeriod}</span><button className="icon-button" onClick={() => setEditing(true)}><Edit3 size={16} /></button></div>
      <h3>{dream.goalName}</h3><p>{dream.notes}</p>
      <div className="duel-grid"><span>Location <strong>{dream.location}</strong></span><span>Occupation <strong>{dream.occupation}</strong></span></div>
      <div className="history-list">{history.filter((item) => item.dreamId === dream.id).slice(0, 3).map((item) => <small key={item.id}>{personName(room, item.actor)} changed {item.field}</small>)}</div>
    </article>
  );
}

function StoryCard({ story, room, me, roomId }) {
  return (
    <article className="crime-card wide-card">
      <div className="card-topline">
        <span className="status-pill">{story.mood}</span>
        <span>{personName(room, story.author)}</span>
      </div>
      <p>{story.text}</p>
      <div className="story-reactions">
        {STORY_EMOJIS.map((emoji) => {
          const reactors = story.reactions?.[emoji] || [];
          const reacted = reactors.includes(me);
          return (
            <button
              key={emoji}
              className={`reaction-button${reacted ? ' reacted' : ''}`}
              onClick={() => reactToStory(roomId, story.id, me, emoji)}
            >
              {emoji}{reactors.length > 0 ? <b>{reactors.length}</b> : null}
            </button>
          );
        })}
      </div>
    </article>
  );
}

function AICorner({ room, me, roomId, notify }) {
  const partner = people[me]?.partner;
  if (!partner) return <AdminOnlyCopy />;
  if (!geminiReady) {
    return (
      <InfoPanel title="Naatamai" eyebrow="needs setup">
        <div className="stack tight" style={{ padding: '1rem 0' }}>
          <Zap size={28} style={{ color: '#a855f7' }} />
          <p style={{ fontWeight: 600 }}>Add your Gemini API key to unlock AI features.</p>
          <p className="soft-copy">1. Go to <strong>aistudio.google.com</strong> → Get API key (free)</p>
          <p className="soft-copy">2. Open <strong>.env</strong> file in project folder</p>
          <p className="soft-copy">3. Set <strong>VITE_GEMINI_API_KEY=your_key_here</strong></p>
          <p className="soft-copy">4. Restart the app</p>
        </div>
      </InfoPanel>
    );
  }
  return (
    <div className="stack">
      <Panchayat room={room} me={me} roomId={roomId} partner={partner} />
    </div>
  );
}

function Panchayat({ room, me, roomId, partner }) {
  const [text, setText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = React.useRef(null);
  const nameA = personName(room, me);
  const nameB = personName(room, partner);
  const messages = room.panchayatMessages || [];

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function send() {
    if (!text.trim()) return;
    sendPanchayatMessage(roomId, me, text.trim());
    setText('');
    setError('');
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }

  async function askNaatamai() {
    const chatMsgs = messages.filter((m) => m.type === 'chat');
    if (chatMsgs.length < 2) { setError('Rendu perum pesanum, appuram naatamai ku sollunga.'); return; }
    setError('');
    setAiLoading(true);

    const aLines = chatMsgs.filter((m) => m.actor === me).map((m) => m.text).join(' | ');
    const bLines = chatMsgs.filter((m) => m.actor === partner).map((m) => m.text).join(' | ');

    try {
      const data = await resolveFight(
        aLines || '(silent)',
        bLines || '(silent)',
        nameA,
        nameB,
        chatMsgs.map((m) => `${personName(room, m.actor)}: ${m.text}`).join('\n')
      );
      const verdict = [
        data.emoji ? data.emoji + ' ' : '⚖️ ',
        data.summary,
        data.cleanA ? `\n${nameA}: ${data.cleanA}` : '',
        data.cleanB ? `\n${nameB}: ${data.cleanB}` : '',
        data.solution ? `\n🤝 ${data.solution}` : ''
      ].join('');
      sendPanchayatMessage(roomId, 'naatamai', verdict, 'verdict');
    } catch (err) {
      setError(err?.message || 'Naatamai ku puriyala, try again.');
    } finally {
      setAiLoading(false);
    }
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  return (
    <section className="panel ai-panel" style={{ padding: 0, overflow: 'hidden' }}>
      {/* Header */}
      <div className="panchayat-header">
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>Naatamai — AI panchayat</p>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Panchayat Place ⚖️</h2>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {messages.filter(m => m.type === 'chat').length > 0 && (
            <button className="mini-button" onClick={() => clearPanchayat(roomId)} title="Clear chat">
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="panchayat-messages">
        {messages.length === 0 && (
          <div className="panchayat-empty">
            <p>⚖️</p>
            <p>Yaaraavathu pesalam — romba thappaa irundha naatamai ku sollunga.</p>
          </div>
        )}
        {messages.map((msg) => {
          const isMe = msg.actor === me;
          const isVerdict = msg.type === 'verdict';
          const isPartnerA = msg.actor === 'partnerA';
          const senderName = msg.actor === 'naatamai' ? '⚖️ Naatamai' : personName(room, msg.actor);
          const bubbleClass = isVerdict ? 'verdict-bubble' : isMe ? 'bubble-mine' : isPartnerA ? 'bubble-a' : 'bubble-b';
          return (
            <div key={msg.id} className={`panchayat-bubble-wrap ${isVerdict ? 'verdict' : isMe ? 'mine' : 'theirs'}`}>
              {!isMe && !isVerdict && <span className="panchayat-sender">{senderName}</span>}
              <div className={`panchayat-bubble ${bubbleClass}`}>
                <span style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</span>
                <span className="panchayat-time">
                  {formatTime(msg.createdAt)}
                  {isMe && <span className="panchayat-tick"> ✓</span>}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Error */}
      {error ? <div className="ai-error-box" style={{ margin: '0 12px 8px' }}><X size={15} /> {error}</div> : null}

      {/* Ask Naatamai button */}
      <div style={{ padding: '0 12px 8px' }}>
        <button className="primary-button ai-button" disabled={aiLoading} onClick={askNaatamai}>
          {aiLoading ? <><RefreshCw size={15} className="spin" /> Naatamai yosikuthu...</> : <>⚖️ Ask Naatamai to judge</>}
        </button>
      </div>

      {/* Input */}
      <div className="panchayat-input-row">
        <textarea
          className="panchayat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Unoda side sollu..."
          rows={1}
        />
        <button className="panchayat-send-btn" onClick={send} disabled={!text.trim()}>
          <Send size={17} />
        </button>
      </div>
    </section>
  );
}

function StoryFeed({ room, me, roomId }) {
  const [showNotifs, setShowNotifs] = useState(false);
  const unreadCount = room.notifications.filter(
    (n) => (n.target === 'both' || n.target === me) && !n.readBy?.includes(me)
  ).length;

  return (
    <div className="stack">
      {people[me]?.partner ? (
        <form className="composer" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          addStory(roomId, { author: me, mood: data.get('mood').trim(), text: data.get('text').trim() });
          event.currentTarget.reset();
        }}>
          <div><p className="eyebrow">Permanent story</p><h2>Daily update feed</h2></div>
          <div className="form-grid">
            <input name="mood" placeholder="Mood" required />
            <input name="text" placeholder="What happened today?" required />
          </div>
          <div className="form-actions"><button className="primary-button">Post story</button></div>
        </form>
      ) : null}

      <div className="sub-tab-bar">
        <button className={`sub-tab-btn ${showNotifs ? 'active' : ''}`} onClick={() => setShowNotifs((v) => !v)}>
          <Bell size={14} /> Notifications
          {unreadCount > 0 && <b className="sub-tab-badge">{unreadCount}</b>}
        </button>
      </div>

      {showNotifs && (
        <NotificationCenter notifications={room.notifications} room={room} me={me} roomId={roomId} />
      )}

      <InfoPanel title="Diary stories" eyebrow="stays permanent">
        {room.stories.length === 0
          ? <EmptyState text="No stories yet. Post your first one above." />
          : room.stories.map((story) => <StoryCard key={story.id} story={story} room={room} me={me} roomId={roomId} />)
        }
      </InfoPanel>
    </div>
  );
}

function PunishmentRow({ item, room, roomId, viewer, notify }) {
  const assignedToMe = item.against === viewer;
  const assignedByMe = item.loggedBy === viewer;
  return (
    <div className="task-row">
      <Trophy size={18} />
      <div><strong>{item.punishment}</strong><span>{item.crimeName} - {item.punishmentType}</span>{item.status === 'claimed_completed' ? <small>{personName(room, item.against)} says this is completed.</small> : null}{item.status === 'meet_pending' ? <small>{personName(room, item.loggedBy)} said no. We will see.</small> : null}</div>
      <span className={`status-pill ${item.status}`}>{item.status.replaceAll('_', ' ')}</span>
      {item.status === 'pending' ? <>{assignedToMe ? <button className="mini-button success-fill" onClick={() => { updatePunishmentStatus(roomId, item.id, 'claimed_completed', viewer); notify('Completion sent for review'); }}><Check size={16} /> I completed</button> : null}<button className="icon-button" disabled={!assignedToMe} onClick={() => { redeemBonus(roomId, viewer, item.id); notify('Bonus used'); }}><Gift size={16} /></button></> : null}
      {item.status === 'claimed_completed' && assignedByMe ? <><button className="mini-button success-fill" onClick={() => { updatePunishmentStatus(roomId, item.id, 'completed', viewer); notify('Punishment accepted'); }}>Yes, complete</button><button className="mini-button danger-fill" onClick={() => { updatePunishmentStatus(roomId, item.id, 'meet_pending', viewer); notify('Moved to when-we-meet'); }}>No, when we meet</button></> : null}
    </div>
  );
}

function RuleRow({ rule, owner, me, room, roomId, auditActor, notify }) {
  const canDelete = rule.createdBy === me;
  return (
    <div className="task-row">
      <Shield size={18} />
      <div><strong>{rule.crimeName}</strong><span>{rule.rule}</span><small>Punishment: {rule.punishment}</small></div>
      <span className="status-pill">{rule.punishmentType}</span>
      <small className="creator-note">{canDelete ? 'Created by you' : `Creator: ${personName(room, rule.createdBy)}`}</small>
      {canDelete ? <button className="icon-button danger" title="Delete crime template you created" onClick={() => { deleteAcceptedCrime(roomId, owner, rule.id, me, auditActor); notify('Crime template deleted'); }}><Trash2 size={16} /></button> : null}
    </div>
  );
}

function MiniCartoonScene({ room, me }) {
  const partner = people[me]?.partner;
  return (
    <div className="mini-cartoon-scene" aria-hidden="true">
      <div className="mini-avatar you">{personName(room, me).slice(0, 1).toUpperCase()}</div>
      <div className="mini-heart">♥</div>
      <div className="mini-avatar them">{personName(room, partner).slice(0, 1).toUpperCase()}</div>
    </div>
  );
}

function CartoonBanner({ title, text }) {
  return (
    <div className="cartoon-banner">
      <svg viewBox="0 0 120 80" aria-hidden="true">
        <rect x="8" y="18" width="88" height="48" rx="18" fill="#fff" stroke="#fb7185" strokeWidth="5" />
        <path d="M35 36c0-7 8-10 13-5 5-5 13-2 13 5 0 11-13 18-13 18S35 47 35 36Z" fill="#fb3f84" />
        <path d="M94 42l16 10-18 4" fill="none" stroke="#fb7185" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 8l4 8 8 4-8 4-4 8-4-8-8-4 8-4 4-8Z" fill="#fbbf24" />
      </svg>
      <div>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
    </div>
  );
}

function PartnerSnapshot({ room, partner }) {
  const active = room.loggedCrimes.filter((item) => item.against === partner && item.status === 'pending').length;
  const presenceText = formatPresence(room.presence?.[partner]);
  const isOnline = (room.presence?.[partner] || 0) > Date.now() - 90000;
  return (
    <InfoPanel title={personName(room, partner)} eyebrow="partner snapshot">
      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: isOnline ? '#22c55e' : '#d1d5db', display: 'inline-block', flexShrink: 0 }} />
        {presenceText}
      </span>
      <span><Shield size={16} /> Active punishments: {active}</span>
      <span><Sparkles size={16} /> Bonus points: {room.bonus[partner] || 0}</span>
    </InfoPanel>
  );
}


function AdminDashboard({ room }) {
  const profiles = Object.values(room.profilesByUid || {});
  const partners = ['partnerA', 'partnerB'];
  return (
    <div className="stack">
      <section className="panel dashboard-hero admin-hero"><div><p className="eyebrow">Admin control</p><h2>Two partner room</h2><p>Manage the two partner accounts without using old role names.</p></div></section>
      <section className="split-grid">
        {partners.map((slot) => {
          const item = profiles.find((profile) => profile.partnerSlot === slot);
          return <article className="panel compact profile-card" key={slot}><div className="section-heading"><p className="eyebrow">Partner account</p><h2>{item?.nickname || 'Not signed up yet'}</h2></div><div className="security-list"><span><UserRound size={16} /> {item?.email || 'Waiting for signup'}</span><span><Sparkles size={16} /> Theme: {item?.gender || 'not set'}</span><span><Shield size={16} /> Status: {item?.enabled === false ? 'Disabled' : item ? 'Enabled' : 'Empty'}</span></div>{item ? <button className="mini-button" onClick={() => setProfileEnabled(room.id, item.uid, item.enabled === false, 'admin')}>{item.enabled === false ? 'Enable login' : 'Disable login'}</button> : null}</article>;
        })}
      </section>
      <AdminSnapshot room={room} />
    </div>
  );
}

function AdminSnapshot({ room }) {
  return <InfoPanel title="Room setup" eyebrow="admin overview"><span><Shield size={16} /> Proposals: {room.proposals.length}</span><span><Trophy size={16} /> Logged crimes: {room.loggedCrimes.length}</span><span><Gamepad2 size={16} /> Game sessions: {room.gameSessions.length}</span><span><Heart size={16} /> Dreams: {room.dreams.length}</span></InfoPanel>;
}

function ActivityFeed({ room, activities }) {
  return <section className="panel compact"><div className="section-heading"><p className="eyebrow">Live feed</p><h2>Activity</h2></div><div className="activity-feed">{activities.map((activity) => <div key={activity.id}><RefreshCw size={15} /><span>{activity.text.replaceAll('MaaN', personName(room, 'partnerA')).replaceAll('MoON', personName(room, 'partnerB'))}</span></div>)}</div></section>;
}

function NotificationCenter({ notifications, room, me, roomId }) {
  const visible = notifications.filter((item) => item.target === 'both' || item.target === me);
  if (visible.length === 0) return <EmptyState text="No notifications yet." />;
  return (
    <div className="stack tight">
      {visible.map((item) => {
        const unread = !item.readBy?.includes(me);
        return (
          <button className={`notification-row ${unread ? 'unread' : ''}`} key={item.id} onClick={() => roomStore.markNotificationRead(roomId, item.id, me)}>
            <Bell size={16} />
            <span><strong>{item.title}</strong><small>{item.message}</small></span>
            {unread && <span className="notif-dot" />}
          </button>
        );
      })}
    </div>
  );
}

function InfoPanel({ title, eyebrow, children }) {
  return <section className="panel"><div className="section-heading"><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div><div className="task-list">{children}</div></section>;
}

function EmptyState({ text }) {
  return <p className="empty-state">{text}</p>;
}

function AdminOnlyCopy() {
  return <InfoPanel title="Partner-only area" eyebrow="admin"><p>Switch into a partner account to use this part.</p></InfoPanel>;
}

function CrimeScale({ room }) {
  const partnerAActive = room.loggedCrimes.filter((item) => item.against === 'partnerA' && isActivePunishment(item)).length;
  const partnerBActive = room.loggedCrimes.filter((item) => item.against === 'partnerB' && isActivePunishment(item)).length;
  const total = Math.max(1, partnerAActive + partnerBActive);
  const tilt = ((partnerBActive - partnerAActive) / total) * 12;
  const leader = partnerAActive === partnerBActive ? 'Balanced' : partnerAActive > partnerBActive ? `${personName(room, 'partnerA')} has more pending crimes` : `${personName(room, 'partnerB')} has more pending crimes`;
  return (
    <section className="panel scale-panel">
      <div className="section-heading"><p className="eyebrow">Crime comparison</p><h2>{leader}</h2></div>
      <div className="scale-stage"><div className="scale-beam" style={{ transform: `rotate(${tilt}deg)` }}><div className="scale-pan maan-pan"><strong>{personName(room, 'partnerA')}</strong><span>{partnerAActive}</span></div><div className="scale-pan moon-pan"><strong>{personName(room, 'partnerB')}</strong><span>{partnerBActive}</span></div></div><div className="scale-base" /></div>
    </section>
  );
}

function closeTour(roomId, uid, setTourOpen) {
  markTourSeen(roomId, uid);
  setTourOpen(false);
}

function toast(setToasts, message) {
  const id = `${Date.now()}_${Math.random()}`;
  setToasts((items) => [...items, { id, message }].slice(-4));
  window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 2800);
}

function isActivePunishment(item) {
  return !['completed', 'removed_by_bonus'].includes(item.status);
}

function personName(room, key) {
  const profile = Object.values(room.profilesByUid || {}).find((item) => item.partnerSlot === key || item.role === key);
  return profile?.nickname || people[key]?.label || key;
}

function profileForSlot(room, key) {
  return Object.values(room.profilesByUid || {}).find((item) => item.partnerSlot === key || item.role === key) || null;
}

function otherPartner(key) {
  return people[key]?.partner || 'partnerA';
}

function displayGameValue(game = {}, value) {
  if (!value) return 'waiting';
  if (game.type === 'cards') {
    const labels = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' };
    return labels[value] || value;
  }
  return value;
}

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
