import { useEffect, useMemo, useRef, useState } from 'react';
import { Ban, Copy, Flag, MoreVertical, Share2, Trophy, UserMinus, UserPlus } from 'lucide-react';
import { levelInfo, nameOf } from '../lib/couple.js';
import { acceptFriend, blockFriend, cleanCode, POKES, pokeFriend, removeFriend, sendFriendRequest, unblockFriend, watchBlocks, watchPublicBond, watchPublicProfile } from '../lib/friends.js';
import { bondTitle } from '../lib/relations.js';
import PersonAvatar from '../ui/PersonAvatar.jsx';
import ReportSheet from '../ui/ReportSheet.jsx';
import { Avatar, Button, EmptyState, Flame, Glass, PageHeader, Pill, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';

const SEEN_KEY = (uid) => `maamoo.pokesSeen.${uid}`;
export function pokesSeenAt(uid) {
  try { return Number(localStorage.getItem(SEEN_KEY(uid))) || 0; } catch { return 0; }
}

export default function Friends({ onBack }) {
  const { uid, couple, me, partner, actions, userDoc, friendships = [], pokeSeen, setPokeSeen, toast } = useMaamoo();
  const run = useRunner();
  const myName = nameOf(couple, me);
  const code = userDoc?.friendCode;
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [cards, setCards] = useState({});
  const [bonds, setBonds] = useState({});
  const [blocks, setBlocks] = useState([]);
  const [menu, setMenu] = useState(null); // { uid, name, id }: Remove / Block / Report
  const [report, setReport] = useState(null);
  const bond = bondTitle(couple.profiles[me]?.relation, couple.profiles[partner]?.relation);
  const share = couple.shareBond;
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
    const bondSubs = uids.filter((u) => u !== uid).map((u) => watchPublicBond(u, (b) => setBonds((prev) => ({ ...prev, [u]: b }))));
    return () => [...unsubs, ...bondSubs].forEach((fn) => fn());
  }, [uid, friendUids]);
  useEffect(() => watchBlocks(uid, setBlocks), [uid]);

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
      toast(r.status === 'accepted' ? 'You are friends now 🎉' : 'Request sent');
      setInput('');
    });
    setBusy(false);
  }

  const shareText = `Add me on maamOo 🫶 My friend code: ${code}`;
  async function shareCode() {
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
      <PageHeader title="Friends" subtitle="They see only your name, level and streak" onBack={onBack} />

      <Glass className="card" delay={0.04}>
        <h2 className="section-title">Your friend code</h2>
        <div className="friend-code" aria-label={`Friend code ${code || ''}`}>{code || '······'}</div>
        <div className="row">
          <Button className="grow" onClick={shareCode} disabled={!code}><Share2 size={16} /> Share</Button>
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

      <Glass className="card" delay={0.1}>
        <h2 className="section-title">{bond.emoji} "{bond.title}" nu friends-ku kaatalaama?</h2>
        <p className="muted small">{share[me] && share[partner] ? `Friends paapaanga: ${bond.title}, unga partner peru.`
          : share[me] ? `Neenga OK. ${nameOf(couple, partner)} OK sonna mattum friends paapaanga.`
            : share[partner] ? `${nameOf(couple, partner)} OK sollitaanga. Neengalum OK sonna friends paapaanga.`
              : 'Ippo yaarukkum theriyaadhu. Rendu perum OK sonna mattum kaatuvom.'}</p>
        <label className="check"><input type="checkbox" checked={Boolean(share[me])} onChange={(e) => { const on = e.target.checked; run(() => actions.setShareBond(on), { ok: on ? 'OK sollitinga' : 'Maraichachu' }); }} /><span>Enakku OK</span></label>
      </Glass>

      {incoming.length || outgoing.length ? (
        <Glass className="card" delay={0.12}>
          <h2 className="section-title">Requests</h2>
          {incoming.map((f) => (
            <div key={f.id} className="friend-row">
              <Avatar name={f.names?.[otherOf(f)] || '?'} tone="rose" size={34} />
              <div className="grow"><strong>{f.names?.[otherOf(f)] || 'Someone'}</strong><p className="muted small">wants to be friends · {timeAgo(f.createdAt)}</p></div>
              <Button className="sm" onClick={() => run(() => acceptFriend(f.id, uid, myName), { ok: 'You are friends now 🎉', celebrate: true })}>Accept</Button>
              <Button className="sm" variant="ghost" onClick={() => run(() => removeFriend(f.id))}>No</Button>
              <button className="icon-btn" aria-label="Block or report" onClick={() => setMenu({ uid: otherOf(f), name: f.names?.[otherOf(f)] || 'Someone', id: f.id })}><MoreVertical size={16} /></button>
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
              <PersonAvatar photo={row.card?.photo} name={name} tone={row.me ? 'ink' : 'rose'} size={34} />
              <div className="grow stack" style={{ gap: 4 }}>
                <div className="row between">
                  <strong>{name}</strong>
                  <span className="row tight"><Pill tone={row.me ? 'lilac' : 'rose'}>LV {c?.level || levelInfo(c?.xp).level}</Pill><span className="small"><Flame size={14} /> {c?.streak || 0}</span></span>
                </div>
                <p className="muted small">{bonds[row.uid]?.partnerNickname ? `${bonds[row.uid].emoji} ${bonds[row.uid].title} with ${bonds[row.uid].partnerNickname} · ` : ''}{c?.xp || 0} XP</p>
                {theirPoke ? <p className={`small ${theirPoke.at > seenBefore.current ? '' : 'muted'}`}>{theirPoke.emoji} poked you {timeAgo(theirPoke.at)}</p> : null}
                {!row.me ? (
                  <div className="row between">
                    <div className="poke-row" aria-label={`Poke ${name}`}>
                      {POKES.map((p) => <button key={p} type="button" aria-label={`Poke with ${p}`} onClick={() => run(() => pokeFriend(row.friendship.id, uid, p), { ok: `${p} sent` })}>{p}</button>)}
                    </div>
                    <button className="icon-btn" aria-label={`Remove, block or report ${name}`} onClick={() => setMenu({ uid: row.uid, name, id: row.friendship.id })}><MoreVertical size={16} /></button>
                  </div>
                ) : null}
                {myPoke && !row.me ? <p className="muted tiny">You sent {myPoke.emoji} {timeAgo(myPoke.at)}</p> : null}
              </div>
            </div>
          );
        })}
      </Glass>

      {blocks.length ? (
        <Glass className="card" delay={0.2}>
          <h2 className="section-title"><Ban size={18} /> Blocked</h2>
          {blocks.map((b) => <div key={b.uid} className="friend-row"><strong className="grow">{b.name || 'Someone'}</strong><Button className="sm" variant="ghost" onClick={() => run(() => unblockFriend(uid, b.uid), { ok: 'Unblock aachu' })}>Unblock</Button></div>)}
        </Glass>
      ) : null}

      <Sheet open={Boolean(menu)} onClose={() => setMenu(null)} title={menu?.name || ''}>
        {menu ? (
          <div className="stack">
            <Button variant="ghost" onClick={() => { run(() => removeFriend(menu.id), { ok: 'Remove aachu' }); setMenu(null); }}><UserMinus size={16} /> Remove from friends</Button>
            <Button variant="ghost" onClick={() => { run(() => blockFriend(uid, menu.uid, menu.name), { ok: `${menu.name} block aachu` }); setMenu(null); }}><Ban size={16} /> Block</Button>
            <Button variant="danger-ghost" onClick={() => { setReport({ uid: menu.uid, name: menu.name, where: 'friends' }); setMenu(null); }}><Flag size={16} /> Report</Button>
            <p className="muted small">Block panna avanga unga card-a paaka mudiyaadhu, thirumba request anupavum mudiyaadhu. Avangalukku theriyaadhu.</p>
          </div>
        ) : null}
      </Sheet>
      {report ? <ReportSheet person={report} onClose={() => setReport(null)} /> : null}
    </div>
  );
}
