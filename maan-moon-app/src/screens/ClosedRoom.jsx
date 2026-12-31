import { useEffect, useState } from 'react';
import { DoorOpen, Download, LogOut, Sparkles } from 'lucide-react';
import { askReopen, leaveClosedRoom, logOut, unpairAndDeleteRoom } from '../lib/account.js';
import { exportRoom } from '../lib/exportRoom.js';
import { nameOf, otherSlot, slotForUid } from '../lib/couple.js';
import { Button, DeerMoon, Glass, useMaamoo, useRunner } from '../ui/kit.jsx';

export const dayText = (ts) => new Date(ts).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

export function DownloadRoom({ couple, variant = 'ghost' }) {
  const run = useRunner();
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); await run(() => exportRoom(couple), { ok: 'Room file ready' }); setBusy(false); };
  return <Button variant={variant} disabled={busy} onClick={save}><Download size={16} /> {busy ? 'Ready aagudhu…' : 'Download our room'}</Button>;
}

// After Unpair: nothing can be added, both can still download, and it opens again only if both want it.
export default function ClosedRoom({ couple }) {
  const { authUser } = useMaamoo();
  const run = useRunner();
  const uid = authUser.uid;
  const me = slotForUid(couple, uid);
  const partner = otherSlot(me);
  const { deleteAt, back = {} } = couple.closed;
  const over = Date.now() >= deleteAt;
  useEffect(() => { if (over) unpairAndDeleteRoom(uid, couple).catch(() => {}); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="auth-screen" data-theme={couple.profiles[me]?.theme}>
      <div className="auth-hero pop-in">
        <DeerMoon size={84} />
        <h1 className="hero-title">Room close aayiduchu</h1>
        <p className="muted">{over ? 'Old room delete aagudhu…' : `Ellaam ${dayText(deleteAt)} varaikum safe-ah irukkum. Apram rendu perukkum delete aagidum.`}</p>
      </div>
      {over ? null : (
        <>
          <Glass className="pair-card" delay={0.05}>
            <h2>Nyabagangala eduthuko</h2>
            <p className="muted small">Stories, heart potta snaps, Passport, dreams ellaam ore file-la varum.</p>
            <DownloadRoom couple={couple} variant="primary" />
          </Glass>
          <Glass className="pair-card" delay={0.1}>
            <h2>Room-a thirumba thirakkalaama?</h2>
            <p className="muted small">{back[partner] ? `${nameOf(couple, partner)} thirakkalaam nu sollirukkaanga. Neengalum OK sonna thirandhudum.` : back[me] ? `Neenga OK sollitinga. ${nameOf(couple, partner)} OK sonna mattum thirakkum.` : 'Rendu perum OK sonna mattum thirakkum.'}</p>
            {back[me]
              ? <Button variant="ghost" onClick={() => run(() => askReopen(uid, couple, false))}>OK-va thirumba edu</Button>
              : <Button variant="ghost" onClick={() => run(async () => { await askReopen(uid, couple); })}><DoorOpen size={16} /> Thirakkalaam</Button>}
          </Glass>
          <Glass className="pair-card" delay={0.15}>
            <h2>Pudhu room</h2>
            <p className="muted small">Indha room {dayText(deleteAt)} varaikum start screen-la irukkum.</p>
            <Button variant="ghost" onClick={() => run(() => leaveClosedRoom(uid, couple))}><Sparkles size={16} /> Pudhusa start pannu</Button>
          </Glass>
        </>
      )}
      <button className="link" onClick={logOut}><LogOut size={14} /> Logout</button>
    </div>
  );
}
