import { useState } from 'react';
import { logOut } from '../lib/account.js';
import { ADULT, ageAnswer, ageOn, keepAge, MIN_AGE, saveAge } from '../lib/age.js';
import { Button, DeerMoon, Field, Glass, useMaamoo } from '../ui/kit.jsx';
import { DeleteAccountLink } from './Auth.jsx';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const range = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + (b > a ? i : -i));

// Asked once per account, before anything else. It does not say which age is needed, so nobody is led to a false answer.
export default function AgeGate({ couple = null, onPass }) {
  const { authUser, userDoc } = useMaamoo();
  const [born, setBorn] = useState({ d: '', m: '', y: '' });
  const [young, setYoung] = useState(() => ageAnswer(authUser.uid) === 'young');
  const [error, setError] = useState('');
  const thisYear = new Date().getFullYear();
  const set = (k) => (e) => { setBorn({ ...born, [k]: e.target.value }); setError(''); };
  const submit = (e) => {
    e.preventDefault();
    const age = ageOn(Number(born.y), Number(born.m), Number(born.d));
    if (age === null) { setError('Check the date.'); return; }
    if (age < MIN_AGE) { keepAge(authUser.uid, 'young'); setYoung(true); return; }
    keepAge(authUser.uid, ADULT);
    if (userDoc?.nickname) saveAge(authUser.uid).catch(() => {}); // tried again at the next start if this fails
    onPass();
  };
  if (young) return (
    <div className="auth-screen">
      <div className="auth-hero"><DeerMoon size={84} /><h1 className="hero-title">Not open for you yet</h1><p className="muted">maamOo is not open for your age group now. You can delete your account and everything in it here.</p></div>
      <Button variant="ghost" onClick={logOut}>Logout</Button>
      <DeleteAccountLink couple={couple} />
      <p className="muted small center">Wrong date? Write to maamoo.support@gmail.com</p>
    </div>
  );
  return (
    <div className="auth-screen">
      <div className="auth-hero"><DeerMoon size={84} /><h1 className="hero-title">When were you born?</h1><p className="muted">We only check your age. The date is not saved.</p></div>
      <Glass className="auth-card">
        <form className="stack" onSubmit={submit}>
          <div className="born-row">
            <Field label="Day"><select value={born.d} onChange={set('d')} required><option value="" />{range(1, 31).map((n) => <option key={n}>{n}</option>)}</select></Field>
            <Field label="Month"><select value={born.m} onChange={set('m')} required><option value="" />{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></Field>
            <Field label="Year"><select value={born.y} onChange={set('y')} required><option value="" />{range(thisYear, thisYear - 100).map((n) => <option key={n}>{n}</option>)}</select></Field>
          </div>
          {error ? <p className="error" role="alert">{error}</p> : null}
          <Button type="submit" disabled={!born.d || !born.m || !born.y}>Continue</Button>
        </form>
        <button className="link" onClick={logOut}>Use a different account</button>
      </Glass>
    </div>
  );
}
