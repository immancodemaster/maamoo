import { useState } from 'react';
import { Copy, Gamepad2, Heart as HeartIcon, LogOut, Share2, Sparkles, UserPlus } from 'lucide-react';
import { createCouple, deleteMyAccount, joinWithCode, logIn, logOut, resetPassword, saveUserProfile, signUp, unpairAndDeleteRoom } from '../lib/account.js';
import { cleanRelation, MAX_CUSTOM_RELATION, relationInfo, RELATIONS } from '../lib/relations.js';
import { Button, DeerMoon, Field, Glass, Segmented, Sheet, useMaamoo, Wordmark } from '../ui/kit.jsx';
import { clearInvite, inviteText, savedInvite } from '../lib/invite.js';
import { InfoTip } from '../ui/InfoTip.jsx';

export const THEMES = [
  { value: 'rose', label: 'Rose', color: '#cf3566' },
  { value: 'lilac', label: 'Lilac', color: '#6a55ee' },
  { value: 'mint', label: 'Mint', color: '#177d5c' },
  { value: 'sunset', label: 'Sunset', color: '#c2521d' }
];

function friendlyAuthError(error) {
  const code = error?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Wrong email or password.';
  if (code.includes('email-already-in-use')) return 'This email already has an account. Log in.';
  if (code.includes('weak-password')) return 'Password needs at least 6 characters.';
  if (code.includes('invalid-email')) return 'Check the email address.';
  if (code.includes('too-many-requests')) return 'Too many tries. Wait a bit and try again.';
  if (code.includes('network')) return 'No internet. Check your connection.';
  return error?.message || 'Something went wrong.';
}

export function AuthScreen() {
  const [mode, setMode] = useState('signup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setError(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'signup') {
        if (!data.get('agree')) throw new Error('Please accept the privacy policy.');
        await signUp(data.get('email'), data.get('password'));
      } else if (mode === 'login') {
        await logIn(data.get('email'), data.get('password'));
      } else {
        await resetPassword(data.get('email'));
        setInfo('Reset link sent. Check your inbox and spam.');
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-hero pop-in">
        <DeerMoon size={104} />
        <Wordmark size={40} />
        <p className="tagline">Being cringe, personally.</p>
        <p className="muted auth-blurb">A private room for you and your special person. Set rules, file cases, give cute punishments.</p>
      </div>
      {savedInvite() ? <p className="success center">💌 Unga invite code {savedInvite()} ready. Account create pannunga, apram Join.</p> : null}
      <Glass className="auth-card" delay={0.1}>
        {mode !== 'reset' ? (
          <Segmented value={mode} onChange={(v) => { setMode(v); setError(''); }} options={[{ value: 'signup', label: 'Create account' }, { value: 'login', label: 'Login' }]} />
        ) : <h2>Reset password</h2>}
        <form className="stack" onSubmit={submit}>
          <Field label="Email"><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></Field>
          {mode !== 'reset' ? (
            <Field label="Password" hint={mode === 'signup' ? 'min 6 characters' : null}>
              <input name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required />
            </Field>
          ) : null}
          {mode === 'signup' ? (
            <label className="check">
              <input type="checkbox" name="agree" />
              <span>I am 18+ and agree to the <a href={import.meta.env.VITE_PRIVACY_URL || "/privacy.html"} target="_blank" rel="noreferrer">privacy policy</a>.</span>
            </label>
          ) : null}
          {error ? <p className="error">{error}</p> : null}
          {info ? <p className="success">{info}</p> : null}
          <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'login' ? 'Login' : 'Send reset link'}</Button>
        </form>
        {mode === 'login' ? <button className="link" onClick={() => setMode('reset')}>Forgot password?</button> : null}
        {mode === 'reset' ? <button className="link" onClick={() => setMode('login')}>Back to login</button> : null}
      </Glass>
    </div>
  );
}

export function ThemePicker({ value, onChange }) {
  return (
    <div className="theme-picker" role="radiogroup" aria-label="Theme colour">
      {THEMES.map((t) => (
        <button type="button" key={t.value} role="radio" aria-checked={value === t.value} className={value === t.value ? 'active' : ''} onClick={() => onChange(t.value)}>
          <span style={{ background: t.color }} />{t.label}
        </button>
      ))}
    </div>
  );
}

export function ProfileSetup() {
  const { authUser, userDoc, toast } = useMaamoo();
  const [theme, setTheme] = useState(userDoc?.theme || 'rose');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveUserProfile(authUser.uid, { nickname: new FormData(e.currentTarget).get('nickname'), theme });
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen" data-theme={theme}>
      <div className="auth-hero pop-in">
        <DeerMoon size={84} />
        <h1 className="hero-title">Your name</h1>
        <p className="muted">Your partner will see this nickname everywhere.</p>
      </div>
      <Glass className="auth-card" delay={0.1}>
        <form className="stack" onSubmit={submit}>
          <Field label="Nickname"><input name="nickname" maxLength={24} placeholder="Kutty, Chellam, Bujji…" defaultValue={userDoc?.nickname || ''} required /></Field>
          <Field label="Pick your colour"><ThemePicker value={theme} onChange={setTheme} /></Field>
          <Button type="submit" disabled={busy}><Sparkles size={18} /> Continue</Button>
        </form>
        <button className="link" onClick={logOut}>Use a different account</button>
      </Glass>
    </div>
  );
}

// "Who is this person to you?" Each person answers for themselves; answers can differ.
export function RelationPicker({ value, onChange, name = 'them' }) {
  const type = value?.type || null;
  return (
    <div className="stack">
      <div className="relation-picker" role="radiogroup" aria-label={`What is ${name} to you?`}>
        {RELATIONS.map((r) => (
          <button type="button" key={r.value} role="radio" aria-checked={type === r.value} className={type === r.value ? 'active' : ''}
            onClick={() => onChange(r.value === 'custom' ? { type: 'custom', label: value?.type === 'custom' ? value.label : '' } : { type: r.value })}>
            <span className="rel-emoji">{r.emoji}</span>
            <strong>{r.label}</strong>
            <span className="muted tiny">{r.hint}</span>
          </button>
        ))}
      </div>
      {type === 'custom' ? (
        <input value={value.label || ''} maxLength={MAX_CUSTOM_RELATION} placeholder="Partner in crime, Chellakutty, Rival…" aria-label="Your own word"
          onChange={(e) => onChange({ type: 'custom', label: e.target.value })} />
      ) : null}
    </div>
  );
}

// Solo try mode entry: lets someone explore with maamOo Bot before their person joins.
function TryDemoCard({ delay = 0.2 }) {
  const { startDemo } = useMaamoo();
  if (!startDemo) return null;
  return (
    <Glass className="pair-card demo-card" delay={delay}>
      <div className="pair-icon mint"><Gamepad2 size={22} /></div>
      <h2>Try it solo 🎮</h2>
      <p className="row tight muted">Play with maamOo Bot till your person joins. <InfoTip title="Demo room">In the demo, maamOo Bot is your partner. File cases, play games and send pick-up lines. When your person joins, your real room opens.</InfoTip></p>
      <Button variant="ghost" onClick={startDemo}>Try demo</Button>
    </Glass>
  );
}

export function PairScreen({ roomGone }) {
  const { authUser, userDoc, toast } = useMaamoo();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(savedInvite);
  const [way, setWay] = useState(code ? 'join' : 'create');
  const [relation, setRelation] = useState(null);
  const ready = Boolean(cleanRelation(relation));

  async function create() {
    setBusy(true);
    try { await createCouple(authUser, userDoc, relation); clearInvite(); } catch (err) { toast(err.message, 'error'); setBusy(false); }
  }
  async function join(e) {
    e.preventDefault();
    setBusy(true);
    try { await joinWithCode(authUser, userDoc, code, relation); clearInvite(); } catch (err) { toast(err.message, 'error'); setBusy(false); }
  }

  return (
    <div className="auth-screen" data-theme={userDoc.theme}>
      <div className="auth-hero pop-in">
        <DeerMoon size={84} />
        <h1 className="hero-title">Hi {userDoc.nickname}!</h1>
        <p className="muted">{roomGone ? 'Your old room was deleted. Start a new one or join theirs.' : 'Lover, best friend, annan, thangachi, or someone you just can\'t name. Make a private room with your one special person.'}</p>
      </div>
      <Segmented value={way} onChange={setWay} options={[{ value: 'create', label: 'Pudhu room' }, { value: 'join', label: 'Code irukku' }]} />
      <Glass className="pair-card" delay={0.04}>
        <div className="pair-icon"><Sparkles size={22} /></div>
        <h2>Step 1 · Who are they to you?</h2>
        <p className="row tight small muted">Only your side <InfoTip title="Your pick">This is only your side. They pick theirs when they join. The two picks don't have to match.</InfoTip></p>
        <RelationPicker value={relation} onChange={setRelation} />
      </Glass>
      {way === 'create' ? (
        <Glass className={`pair-card ${ready ? '' : 'dim'}`} delay={0.1}>
          <div className="pair-icon"><HeartIcon size={22} /></div>
          <h2>Step 2 · Start a new room</h2>
          <p className="muted">You get an invite link to send them.</p>
          <Button onClick={create} disabled={busy || !ready}>Create our room</Button>
        </Glass>
      ) : (
        <Glass className={`pair-card ${ready ? '' : 'dim'}`} delay={0.1}>
          <div className="pair-icon lilac"><UserPlus size={22} /></div>
          <h2>Step 2 · Join with their code</h2>
          <form className="stack" onSubmit={join}>
            <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123" aria-label="Invite code" autoCapitalize="characters" />
            <Button type="submit" variant="dark" disabled={busy || !ready || code.trim().length !== 6}>Join room</Button>
          </form>
        </Glass>
      )}
      {!ready ? <p className="muted small center">Pick step 1 first.</p> : null}
      <TryDemoCard delay={0.22} />
      <button className="link" onClick={logOut}><LogOut size={14} /> Logout</button>
      <DeleteAccountLink />
    </div>
  );
}

// Google Play: account deletion must be reachable even before pairing.
export function DeleteAccountLink({ couple = null }) {
  const { toast } = useMaamoo();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    try { await deleteMyAccount(password, couple); } catch (err) {
      toast(err?.code?.includes('credential') || err?.code?.includes('password') ? 'Wrong password.' : err.message, 'error');
      setBusy(false);
    }
  }
  return (
    <>
      <button className="link" onClick={() => setOpen(true)}>Delete my account</button>
      <Sheet open={open} onClose={() => { setOpen(false); setPassword(''); }} title="Delete account?">
        <div className="stack">
          <p>This permanently deletes your login and profile{couple ? ' and this room' : ''}. This cannot be undone.</p>
          <Field label="Confirm with your password"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
          <Button variant="danger" disabled={busy || password.length < 6} onClick={confirm}>{busy ? 'Deleting…' : 'Yes, delete permanently'}</Button>
        </div>
      </Sheet>
    </>
  );
}

export function WaitingForPartner({ couple }) {
  const { authUser, toast } = useMaamoo();
  const code = couple.inviteCode;
  const rel = relationInfo(couple.profiles.partnerA?.relation);
  const shareText = inviteText(code, rel?.emoji);

  async function share() {
    try {
      const { Share } = await import('@capacitor/share').catch(() => ({}));
      if (Share) { await Share.share({ text: shareText }); return; }
    } catch { /* fall through */ }
    if (navigator.share) { navigator.share({ text: shareText }).catch(() => {}); return; }
    copy();
  }
  function copy() {
    navigator.clipboard?.writeText(shareText).then(() => toast('Invite copied!')).catch(() => toast(code));
  }

  return (
    <div className="auth-screen" data-theme={couple.profiles.partnerA?.theme}>
      <div className="auth-hero pop-in">
        <DeerMoon size={84} />
        <h1 className="hero-title">Waiting for your {rel ? rel.label.toLowerCase() : 'partner'}…</h1>
        <p className="row tight muted">Share pannunga, link-um code-um pogum <InfoTip title="Invite">They open the link, create an account, pick what you are to them and tap Join. The code is filled in for them.</InfoTip></p>
      </div>
      <Glass className="code-card" delay={0.1}>
        <div className="code-display anim-beat-soft" aria-label={`Invite code ${code}`}>{code || '······'}</div>
        <div className="row">
          <Button onClick={share}><Share2 size={18} /> Share</Button>
          <Button variant="ghost" onClick={copy}><Copy size={18} /> Copy</Button>
        </div>
      </Glass>
      <p className="muted small center">This screen opens your room automatically when they join.</p>
      <TryDemoCard delay={0.16} />
      <button className="link" onClick={async () => { await unpairAndDeleteRoom(authUser.uid, couple); }}>Cancel and delete this room</button>
      <button className="link" onClick={logOut}><LogOut size={14} /> Logout</button>
      <DeleteAccountLink couple={couple} />
    </div>
  );
}
