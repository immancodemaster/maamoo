import { nameOf } from '../lib/couple.js';
import { timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';

const DAY = 86400000;
const REPLIES = ['❤️', '😘', '🤗', '🥹'];

// One-tap "thinking of you" on Home, and a one-emoji reply to your partner's tap.
export default function PingStrip() {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const name = nameOf(couple, partner);
  const theirs = couple.pings?.[partner];
  const mine = couple.pings?.[me];
  const fresh = (p) => p && Date.now() - p.at < DAY;

  return (
    <div className="ping-strip small">
      {fresh(theirs) && !theirs.reply ? (
        <>
          <span>{name} unna ninaichaanga 💭 · {timeAgo(theirs.at)}</span>
          {REPLIES.map((e) => (
            <button key={e} className="emoji" aria-label={`Reply ${e}`} onClick={() => run(() => actions.replyPing(e), { ok: `Sent ${e}` })}>{e}</button>
          ))}
        </>
      ) : (
        <button className="chip glass-chip" onClick={() => run(() => actions.pingPartner(), { ok: `${name}-ku solliyaachu 💭` })}>💭 Ninaichen</button>
      )}
      {fresh(mine) && mine.reply && <span className="muted">{name}: {mine.reply}</span>}
    </div>
  );
}
