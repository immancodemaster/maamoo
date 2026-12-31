import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { clearLock, hasLock, RELOCK_MS, setLock, tryPin, waitLeft } from '../lib/appLock.js';
import { logOut } from '../lib/account.js';
import { quietNotifications } from '../lib/quiet.js';
import { Button, DeerMoon, Field, Glass, Sheet, useMaamoo, useRunner } from './kit.jsx';

// Covers everything until the PIN is right: at start, and after a minute away.
export function AppLockGate({ children }) {
  const [locked, setLocked] = useState(hasLock);
  const away = useRef(0);
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) away.current = Date.now();
      else if (away.current && Date.now() - away.current > RELOCK_MS && hasLock()) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  // The app is not rendered at all while locked, so nothing can be read behind the PIN screen.
  return locked ? <PinScreen onOpen={() => setLocked(false)} /> : children;
}

const onlyDigits = (v) => v.replace(/\D/g, '').slice(0, 6);

function PinScreen({ onOpen }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [wait, setWait] = useState(waitLeft);
  useEffect(() => { if (!wait) return undefined; const id = window.setInterval(() => setWait(waitLeft()), 1000); return () => window.clearInterval(id); }, [wait]);
  const submit = async (e) => {
    e.preventDefault();
    if (await tryPin(pin)) onOpen();
    else { setPin(''); setWait(waitLeft()); setError('PIN thappu'); }
  };
  const forgot = async () => {
    if (!window.confirm('PIN marandhutinga-na logout aagum. Thirumba login pannina lock pogum. Logout pannalaama?')) return;
    await logOut();
    clearLock();
    onOpen();
  };
  return (
    <div className="auth-screen lock-screen">
      <div className="auth-hero"><DeerMoon size={84} /><h1 className="hero-title">Lock-la irukku</h1></div>
      <Glass className="auth-card">
        <form className="stack" onSubmit={submit}>
          <input className="code-input" type="password" inputMode="numeric" autoFocus autoComplete="off" value={pin} onChange={(e) => setPin(onlyDigits(e.target.value))} placeholder="••••" aria-label="App PIN" />
          {wait ? <p className="error">{Math.ceil(wait / 1000)} second wait pannunga</p> : error ? <p className="error">{error}</p> : null}
          <Button type="submit" disabled={pin.length < 4 || wait > 0}>Open</Button>
        </form>
        <button className="link" onClick={forgot}>PIN marandhuten</button>
      </Glass>
    </div>
  );
}

export function AppLockCard() {
  const { authUser } = useMaamoo();
  const run = useRunner();
  const [on, setOn] = useState(hasLock);
  const [sheet, setSheet] = useState(null); // 'set' | 'off'
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const close = useCallback(() => { setSheet(null); setPin(''); setAgain(''); }, []);
  const save = () => run(async () => {
    if (sheet === 'off') {
      if (!await tryPin(pin)) { setPin(''); throw new Error(waitLeft() ? 'Konja neram kalichu try pannunga' : 'PIN thappu'); }
      clearLock();
    } else {
      if (pin !== again) throw new Error('Rendu PIN-um ore maadhiri illa');
      await setLock(pin);
    }
    setOn(hasLock());
    await quietNotifications(authUser.uid, hasLock()).catch(() => {});
    close();
  }, { ok: sheet === 'off' ? 'Lock off' : 'Lock on 🔒' });
  return (
    <>
      <div className="row between">
        <span><strong className="small">App lock</strong><span className="muted small block">{on ? 'PIN irundha dhaan app thirakkum. Notification-la "Pudhu message" mattum varum.' : 'Indha phone-la maamOo-ku mattum oru PIN.'}</span></span>
        <Button variant="ghost" className="sm" onClick={() => setSheet(on ? 'off' : 'set')}><Lock size={15} /> {on ? 'Off' : 'On'}</Button>
      </div>
      <Sheet open={Boolean(sheet)} onClose={close} title={sheet === 'off' ? 'Lock off pannalaama?' : 'App PIN'}>
        <Field label="PIN" hint="4 to 6 number"><input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(onlyDigits(e.target.value))} /></Field>
        {sheet === 'set' ? <Field label="Thirumba"><input type="password" inputMode="numeric" autoComplete="off" value={again} onChange={(e) => setAgain(onlyDigits(e.target.value))} /></Field> : null}
        <Button disabled={pin.length < 4 || (sheet === 'set' && again.length < 4)} onClick={save}>{sheet === 'off' ? 'Off pannu' : 'Lock on pannu'}</Button>
      </Sheet>
    </>
  );
}
