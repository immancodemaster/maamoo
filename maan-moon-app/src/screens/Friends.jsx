import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Share2, Trophy, UserMinus, UserPlus } from 'lucide-react';
import { levelInfo, nameOf } from '../lib/couple.js';
import { acceptFriend, cleanCode, POKES, pokeFriend, removeFriend, sendFriendRequest, watchPublicProfile } from '../lib/friends.js';
import { Avatar, Button, EmptyState, Flame, Glass, PageHeader, Pill, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';

const SEEN_KEY = (uid) => `maamoo.pokesSeen.${uid}`;
export function pokesSeenAt(uid) {
  try { return Number(localStorage.getItem(SEEN_KEY(uid))) || 0; } catch { return 0; }
}

export default function Friends({ onBack }) {
  const { uid, couple, me, userDoc, friendships = [], pokeSeen, setPokeSeen, toast } = useMaamoo();
  const run = useRunner();
  const myName = nameOf(couple, me);
  const code = userDoc?.friendCode;
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [cards, setCards] = useState({});
  const seenBefore = useRef(pokeSeen);

  // Opening this screen marks pokes as seen.
  useEffect(() => {
    const now = Date.now();
    try { localStorage.setItem(SEEN_KEY(uid), String(now)); } catch { /* private mode */ }
    setPokeSeen?.(now);
  }, [uid, setPokeSeen, friendships.length]);

  const otherOf = (f) => f.members.find((m) => m !== uid);
  const accepted = friendships.filter((f) => f.status === 'accepted');
  const incoming = friendships.filter((f) => f.status === 'pending' && f.requestedBy !== uid);
  const outgoing = friendships.filter((f) => f.status === 'pending' && f.requestedBy === uid);

  // Live public cards (level, streak, bond) for me + every accepted friend.
  const friendUids = accepted.map(otherOf).sort().join(',');
  useEffect(() => {
    const uids = [uid, ...friendUids.split(',').filter(Boolean)];
    const unsubs = uids.map((u) => watchPublicProfile(u, (card) => setCards((prev) => ({ ...prev, [u]: card }))));
    return () => unsubs.forEach((fn) => fn());
  }, [uid, friendUids]);

  const board = useMemo(() => {
    const rows = [{ uid, me: true }, ...accepted.map((f) => ({ uid: otherOf(f), friendship: f }))];
    return rows.map((r) => ({ ...r, card: cards[r.uid] })).sort((a, b) => (b.card?.xp || 0) - (a.card?.xp || 0));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, friendships, uid]);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    await run(async () => {
      const r = await sendFriendRequest(uid, myName, input);
      toast(r.status === 'accepted' ? 'Friends aagiteenga! 🎉' : 'Request anuppiyachu');
      setInput('');
    });
    setBusy(false);
  }

  const shareText = `Add me on maamOo 🫶 My friend code: ${code}`;
  async function share() {
    try {
      const { Share } = await import('@capacitor/share').catch(() => ({}));
      if (Share) { await Share.share({ text: shareText }); return; }
    } catch { /* fall through */ }
    if (navigator.share) { navigator.share({ text: shareText }).catch(() => {}); return; }
    copy();
  }
  function copy() { navigator.clipboard?.writeText(code).then(() => toast('Code copied!')).catch(() => toast(code)); }

  return (
    <div className="screen">
      <PageHeader title="Friends gang" subtitle="Your room stays private. Friends only see your level, streak and bond." onBack={onBack} />

      <Glass className="card" delay={0.04}>
        <h2 className="section-title">Your friend code</h2>
        <div className="friend-code" aria-label={`Friend code ${code || ''}`}>{code || '······'}</div>
        <div className="row">
          <Button className="grow" onClick={share} disabled={!code}><Share2 size={16} /> Share</Button>
          <Button className="grow" variant="ghost" onClick={copy} disabled={!code}><Copy size={16} /> Copy</Button>
        </div>
      </Glass>

      <Glass className="card" delay={0.08}>
        <h2 className="section-title"><UserPlus size={18} /> Add a friend</h2>
        <form className="row" onSubmit={add}>
          <input className="code-input grow" value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} maxLength={6} placeholder="FRIEND" aria-label="Friend code" autoCapitalize="characters" />
          <Button type="submit" disabled={busy || cleanCode(input).length !== 6}>Add</Button>
        </form>
      </Glass>

      {incoming.length || outgoing.length ? (
        <Glass className="card" delay={0.12}>
          <h2 className="section-title">Requests</h2>
          {incoming.map((f) => (
            <div key={f.id} className="friend-row">
              <Avatar name={f.names?.[otherOf(f)] || '?'} tone="rose" size={34} />
              <div className="grow"><strong>{f.names?.[otherOf(f)] || 'Someone'}</strong><p className="muted small">wants to be friends · {timeAgo(f.createdAt)}</p></div>
              <Button className="sm" onClick={() => run(() => acceptFriend(f.id, uid, myName), { ok: 'Friends aagiteenga! 🎉', celebrate: true })}>Accept</Button>
              <Button className="sm" variant="ghost" onClick={() => run(() => removeFriend(f.id))}>No</Button>
            </div>
          ))}
          {outgoing.map((f) => (
            <div key={f.id} className="friend-row">
              <Avatar name="?" size={34} />
              <div className="grow"><strong>Request sent</strong><p className="muted small">Waiting for them to accept · {timeAgo(f.createdAt)}</p></div>
              <Button className="sm" variant="ghost" onClick={() => run(() => removeFriend(f.id))}>Cancel</Button>
            </div>
          ))}
        </Glass>
      ) : null}

      <Glass className="card" delay={0.16}>
        <h2 className="section-title"><Trophy size={18} /> Gang leaderboard</h2>
        {accepted.length === 0 ? (
          <EmptyState emoji="🫶" title="No friends yet" text="Share your code with your gang. Whoever has the highest level wins bragging rights." />
        ) : board.map((row, i) => {
          const c = row.card;
          const name = row.me ? `${myName} (you)` : c?.nickname || row.friendship?.names?.[row.uid] || 'Friend';
          const theirPoke = row.friendship?.pokes?.[row.uid];
          const myPoke = row.friendship?.pokes?.[uid];
          return (
            <div key={row.uid} className="friend-row">
              <span className="muted small">#{i + 1}</span>
              <Avatar name={name} tone={row.me ? 'ink' : 'rose'} size={34} />
              <div className="grow stack" style={{ gap: 4 }}>
                <div className="row between">
                  <strong>{name}</strong>
                  <span className="row tight"><Pill tone={row.me ? 'lilac' : 'rose'}>LV {c?.level || levelInfo(c?.xp).level}</Pill><span className="small"><Flame size={14} /> {c?.streak || 0}</span></span>
                </div>
                <p className="muted small">{c?.bond?.partnerNickname ? `${c.bond.emoji} ${c.bond.title} with ${c.bond.partnerNickname}` : 'No room yet'} · {c?.xp || 0} XP</p>
                {theirPoke ? <p className={`small ${theirPoke.at > seenBefore.current ? '' : 'muted'}`}>{theirPoke.emoji} poked you {timeAgo(theirPoke.at)}</p> : null}
                {!row.me ? (
                  <div className="row between">
                    <div className="poke-row" aria-label={`Poke ${name}`}>
                      {POKES.map((p) => <button key={p} type="button" aria-label={`Poke with ${p}`} onClick={() => run(() => pokeFriend(row.friendship.id, uid, p), { ok: `${p} sent` })}>{p}</button>)}
                    </div>
                    <button className="icon-btn" aria-label={`Remove ${name}`} onClick={() => { if (window.confirm(`Remove ${name} from friends?`)) run(() => removeFriend(row.friendship.id)); }}><UserMinus size={16} /></button>
                  </div>
                ) : null}
                {myPoke && !row.me ? <p className="muted tiny">You sent {myPoke.emoji} {timeAgo(myPoke.at)}</p> : null}
              </div>
            </div>
          );
        })}
      </Glass>
    </div>
  );
}
