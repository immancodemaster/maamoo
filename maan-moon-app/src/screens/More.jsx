import { BadgeCheck, BarChart3, Bell, BookHeart, BookOpen, Camera, ChevronRight, Clapperboard, Gavel, HeartHandshake, House, Hourglass, MessageCircleHeart, Moon, Settings as Cog, ShoppingCart, Trophy, UserRound, Users, UsersRound } from 'lucide-react';
import { levelInfo, LEVEL_TITLES, nameOf, XP_PER_LEVEL } from '../lib/couple.js';
import { needsMyAnswer } from '../lib/movies.js';
import { Glass, PageHeader, Pill, useMaamoo, XPBar } from '../ui/kit.jsx';

export default function More() {
  const { couple, me, partner, go, unread, openTour, movies, friendships = [], pokeSeen = 0, uid, gangs } = useMaamoo();
  const gangNews = friendships.filter((f) => (f.status === 'pending' && f.requestedBy !== uid) || Object.entries(f.pokes || {}).some(([k, p]) => k !== uid && p.at > pokeSeen)).length;
  const count = (type) => unread.filter((n) => n.type === type).length;
  const items = [
    { id: 'snaps', label: 'Snaps', sub: 'Daily dare, moon streak, keep jar', icon: Camera, tone: 'rose', badge: count('snap') },
    { id: 'movies', label: 'Movie Night', sub: 'Watch together', icon: Clapperboard, tone: 'butter', badge: movies.filter((x) => needsMyAnswer(x, me)).length },
    { id: 'punishments', label: 'Thandanai', sub: 'Punishments, reviews, escape pass', icon: ShoppingCart, tone: 'lilac', badge: count('crime') + count('punishment') + count('bonus') },
    { id: 'pickup', label: 'Pick-up lines', sub: 'Make them blush, win escape passes', icon: MessageCircleHeart, tone: '', badge: count('pickup') },
    { id: 'naatamai', label: 'Naatamai', sub: 'AI panchayat for fights', icon: Gavel, tone: 'butter', badge: count('naatamai') },
    { id: 'together', label: 'Namma neram', sub: 'Vaara pechu, nalla news, idhe naal', icon: Hourglass, tone: 'rose', badge: count('together') },
    { id: 'veedu', label: 'Namma veedu', sub: 'Innaiku eppadi, velai, maasa plan', icon: House, tone: '' },
    { id: 'dreams', label: 'ASEL corner', sub: 'Future dreams, just you two', icon: Moon, tone: 'mint', badge: count('asel') }
  ];
  const rows = [
    { id: 'profile', label: 'Un profile', sub: 'Photo, bio', icon: UserRound },
    { id: 'stories', label: 'Diary', sub: 'Namma shared diary', icon: BookHeart, badge: count('story') },
    { id: 'passport', label: 'Namma Passport', sub: `${couple.passport.length} date stamp${couple.passport.length === 1 ? '' : 's'}`, icon: BadgeCheck },
    { id: 'recap', label: 'Maasa recap', sub: 'Indha maasam enna panninom', icon: BarChart3 },
    { id: 'friends', label: 'Friends gang', sub: 'Add friends, compare levels, poke', icon: Users, badge: gangNews },
    { id: 'gang', label: 'Gang room', sub: '3 to 8 friends: rules, vote, dare', icon: UsersRound, badge: gangs?.asked.length },
    { id: 'notifications', label: 'Notifications', sub: `${unread.length} unread`, icon: Bell, badge: unread.length },
    { id: 'settings', label: 'Settings', sub: 'Profile, relationship, love note', icon: Cog }
  ];

  return (
    <div className="screen">
      <PageHeader title="More" subtitle="Everything else" />
      <div className="more-grid">
        {items.map((it, i) => {
          const Icon = it.icon;
          return (
            <button key={it.id} className={`glass ${it.tone ? `glass-${it.tone}` : ''} more-tile pop-in`} style={{ animationDelay: `${i * 0.05}s` }} onClick={() => go(it.id)}>
              <span className="action-ic"><Icon size={20} /></span>
              <strong>{it.label}</strong>
              <span className="muted small">{it.sub}</span>
              {it.badge ? <b className="tile-badge anim-beat">{it.badge}</b> : null}
            </button>
          );
        })}
      </div>

      <Glass className="menu-list" delay={0.3}>
        {rows.map((it) => {
          const Icon = it.icon;
          return (
            <button key={it.id} className="menu-row" onClick={() => go(it.id)}>
              <Icon size={20} /><span className="grow"><strong>{it.label}</strong><span className="muted small">{it.sub}</span></span>
              {it.badge ? <b className="seg-badge">{it.badge}</b> : null}<ChevronRight size={18} className="muted" />
            </button>
          );
        })}
      </Glass>

      <Glass className="card" delay={0.35}>
        <h2 className="section-title"><Trophy size={18} /> Our leaderboard</h2>
        {[me, partner].map((slot) => {
          const l = levelInfo(couple.stats[slot]?.xp || 0);
          return (
            <div key={slot} className="leader">
              <div className="row between"><strong>{nameOf(couple, slot)}</strong><span className="row tight"><Pill tone={slot === me ? 'lilac' : 'rose'}>LV {l.level}</Pill><span className="muted small">{couple.stats[slot]?.xp || 0} XP</span></span></div>
              <p className="muted small">{l.title}</p>
              <XPBar pct={l.pct} />
            </div>
          );
        })}
        <p className="muted tiny">Best streak: {couple.stats.streak?.best || couple.stats.streak?.count || 0} day{(couple.stats.streak?.best || couple.stats.streak?.count) === 1 ? '' : 's'} · {XP_PER_LEVEL} XP per level · {LEVEL_TITLES.length} titles to unlock</p>
      </Glass>

      <div className="row">
        <button className="glass more-mini grow" onClick={openTour}><BookOpen size={16} /> App tour</button>
        <a className="glass more-mini grow" href={import.meta.env.VITE_PRIVACY_URL || '/privacy.html'} target="_blank" rel="noreferrer"><HeartHandshake size={16} /> Privacy</a>
      </div>
    </div>
  );
}
