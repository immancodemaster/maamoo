import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { askPush, pushAvailable, pushPermission } from '../lib/push.js';
import { Button, Glass } from './kit.jsx';

const LATER = 'maamoo.pushLater';
const isLater = () => { try { return localStorage.getItem(LATER) === '1'; } catch { return false; } };

// Asks once on Home; the Notifications page keeps showing it until notifications are on.
export default function PushCard({ partnerName, home = false }) {
  const [state, setState] = useState(null);
  const [hidden, setHidden] = useState(() => home && isLater());
  useEffect(() => {
    if (!pushAvailable()) return undefined;
    let off = false;
    const check = () => pushPermission().then((s) => { if (!off) setState(s); }).catch(() => {});
    check();
    document.addEventListener('visibilitychange', check);
    return () => { off = true; document.removeEventListener('visibilitychange', check); };
  }, []);
  if (hidden || !state || state === 'granted' || state === 'unavailable' || (home && state === 'denied')) return null;
  const later = () => { try { localStorage.setItem(LATER, '1'); } catch { /* private mode */ } setHidden(true); };
  return (
    <Glass className="card">
      <h2 className="section-title"><Bell size={18} /> Turn on notifications?</h2>
      <p className="small muted">{state === 'denied'
        ? 'Turn them on in phone Settings > Apps > maamOo > Notifications.'
        : `Know right away when ${partnerName} files a case or asks for a game.`}</p>
      {state === 'denied' ? null : (
        <div className="row">
          <Button className="grow" onClick={() => askPush().then(setState).catch(() => {})}>Turn on</Button>
          {home ? <Button variant="ghost" onClick={later}>Later</Button> : null}
        </div>
      )}
    </Glass>
  );
}
