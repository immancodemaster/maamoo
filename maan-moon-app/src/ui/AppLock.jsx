import { useCallback, useEffect, useRef, useState } from 'react';
import { LockOpen, Lock } from 'lucide-react';
import { clearLock, hasLock, lockKind, RELOCK_MS, setLock, setPhoneLock, tryPin, waitLeft } from '../lib/appLock.js';
import { askPhoneLock, phoneLockReady } from '../lib/phoneLock.js';
import { logOut } from '../lib/account.js';
import { quietNotifications } from '../lib/quiet.js';
import { Button, DeerMoon, Field, Glass, Sheet, useMaamoo, useRunner } from './kit.jsx';

// Covers everything until the phone lock or the PIN is right: at start, and after a minute away.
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
  const open = useCallback(() => { away.current = 0; setLocked(false); }, []);
  if (!locked) return children;
  return lockKind() === 'phone' ? <PhoneScreen onOpen={open} /> : <PinScreen onOpen={open} />;
}

// The phone asks for its own fingerprint, face, pattern or PIN by itself, once each time the lock comes up.
function PhoneScreen({ onOpen }) {
  const asked = useRef(false);
  const ask = useCallback(async () => { if (await askPhoneLock()) onOpen(); }, [onOpen]);
  useEffect(() => { if (!asked.current) { asked.current = true; ask(); } }, [ask]);
  return (
    <div className="auth-screen lock-screen">
      <div className="auth-hero"><DeerMoon size={84} /><h1 className="hero-title">App is locked</h1></div>
      <Glass className="auth-card">
        <Button onClick={ask}><LockOpen size={18} /> Unlock with phone lock</Button>
        <button className="link" onClick={() => logOutAndOpen("Can't unlock? We log you out. The lock is gone after you log in again. Log out now?", onOpen)}>I can't unlock</button>
      </Glass>
    </div>
  );
}

async function logOutAndOpen(question, onOpen) {
  if (!window.confirm(question)) return;
  await logOut();
  clearLock();
  onOpen();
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
    else { setPin(''); setWait(waitLeft()); setError('Wrong PIN'); }
  };
  const forgot = () => logOutAndOpen('If you forgot your PIN, we log you out. The lock is gone after you log in again. Log out now?', onOpen);
  return (
    <div className="auth-screen lock-screen">
      <div className="auth-hero"><DeerMoon size={84} /><h1 className="hero-title">App is locked</h1></div>
      <Glass className="auth-card">
        <form className="stack" onSubmit={submit}>
          <input className="code-input" type="password" inputMode="numeric" autoFocus autoComplete="off" value={pin} onChange={(e) => setPin(onlyDigits(e.target.value))} placeholder="••••" aria-label="App PIN" />
          {wait ? <p className="error">Wait {Math.ceil(wait / 1000)} seconds</p> : error ? <p className="error">{error}</p> : null}
          <Button type="submit" disabled={pin.length < 4 || wait > 0}>Open</Button>
        </form>
        <button className="link" onClick={forgot}>I forgot my PIN</button>
      </Glass>
    </div>
  );
}

export function AppLockCard() {
  const { authUser } = useMaamoo();
  const run = useRunner();
  const [on, setOn] = useState(lockKind); // null, 'phone' or 'pin'
  const [phone, setPhone] = useState(false);
  useEffect(() => { phoneLockReady().then(setPhone); }, []);
  const [sheet, setSheet] = useState(null); // 'set' | 'off'
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const close = useCallback(() => { setSheet(null); setPin(''); setAgain(''); }, []);
  const finish = async () => {
    setOn(lockKind());
    await quietNotifications(authUser.uid, hasLock()).catch(() => {});
    close();
  };
  // The phone must say yes once before its lock can be turned on or off here.
  const withPhone = () => run(async () => {
    if (!await askPhoneLock()) return false;
    if (on) clearLock(); else setPhoneLock();
    await finish();
    return true;
  }, { ok: on ? 'Lock off' : 'Lock on 🔒' });
  const tap = () => { if (on === 'phone') withPhone(); else setSheet(on ? 'off' : phone ? 'choose' : 'set'); };
  const save = () => run(async () => {
    if (sheet === 'off') {
      if (!await tryPin(pin)) { setPin(''); throw new Error(waitLeft() ? 'Wait a little and try again' : 'Wrong PIN'); }
      clearLock();
    } else {
      if (pin !== again) throw new Error('The two PINs are not the same');
      await setLock(pin);
    }
    await finish();
  }, { ok: sheet === 'off' ? 'Lock off' : 'Lock on 🔒' });
  return (
    <>
      <div className="row between">
        <span><strong className="small">App lock</strong><span className="muted small block">{on ? `The app opens only with your ${on === 'phone' ? 'phone lock' : 'PIN'}. Notifications only say "New message".` : phone ? 'Open maamOo with your fingerprint, face, pattern or phone PIN.' : 'A PIN only for maamOo on this phone.'}</span></span>
        <Button variant="ghost" className="sm" onClick={tap}><Lock size={15} /> {on ? 'Off' : 'On'}</Button>
      </div>
      <Sheet open={Boolean(sheet)} onClose={close} title={sheet === 'off' ? 'Turn off the lock?' : sheet === 'choose' ? 'App lock' : 'App PIN'}>
        {sheet === 'choose' ? (
          <>
            <p>Use the lock you already have on this phone: fingerprint, face, pattern or PIN.</p>
            <Button onClick={withPhone}><Lock size={16} /> Use my phone lock</Button>
            <Button variant="ghost" onClick={() => setSheet('set')}>Use a separate PIN</Button>
            <p className="muted small">Does someone else know your phone lock? Then a separate PIN is safer.</p>
          </>
        ) : (
          <>
            <Field label="PIN" hint="4 to 6 numbers"><input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(onlyDigits(e.target.value))} /></Field>
            {sheet === 'set' ? <Field label="Type it again"><input type="password" inputMode="numeric" autoComplete="off" value={again} onChange={(e) => setAgain(onlyDigits(e.target.value))} /></Field> : null}
            <Button disabled={pin.length < 4 || (sheet === 'set' && again.length < 4)} onClick={save}>{sheet === 'off' ? 'Turn off' : 'Turn on lock'}</Button>
          </>
        )}
      </Sheet>
    </>
  );
}
