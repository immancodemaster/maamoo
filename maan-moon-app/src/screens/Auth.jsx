import { useEffect, useState } from 'react';
import { Copy, Gamepad2, Heart as HeartIcon, LogOut, Share2, Sparkles, UserPlus } from 'lucide-react';
import { clearHeldRooms, createCouple, deleteMyAccount, joinWithCode, logIn, logOut, openHeldRoom, resetPassword, saveUserProfile, signUp, unpairAndDeleteRoom } from '../lib/account.js';
import { cleanRelation, MAX_CUSTOM_RELATION, relationInfo, RELATIONS } from '../lib/relations.js';
import { Button, DeerMoon, Field, Glass, Segmented, Sheet, useMaamoo, Wordmark } from '../ui/kit.jsx';
import { clearInvite, inviteText, savedInvite } from '../lib/invite.js';
import { InfoTip } from '../ui/InfoTip.jsx';
import { googleCancelled, googleReady, googleSignIn, usesPassword } from '../lib/googleLogin.js';

export const THEMES = [
  { value: 'rose', label: 'Rose', color: '#cf3566' },
  { value: 'lilac', label: 'Lilac', color: '#6a55ee' },
  { value: 'mint', label: 'Mint', color: '#177d5c' },
  { value: 'sunset', label: 'Sunset', color: '#c2521d' }
];

function friendlyAuthError(error) {
  const code = error?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return googleReady ? 'Wrong email or password. If you used Google before, tap Continue with Google.' : 'Wrong email or password.';
  if (code.includes('email-already-in-use')) return googleReady ? 'This email already has an account. Log in, or tap Continue with Google.' : 'This email already has an account. Log in.';
  if (code.includes('weak-password')) return 'Password needs at least 6 characters.';
  if (code.includes('invalid-email')) return 'Check the email address.';
  if (code.includes('too-many-requests')) return 'Too many tries. Wait a bit and try again.';
  if (code.includes('operation-not-allowed')) return 'Google login is not on yet. Use your email.';
  if (code.includes('popup-blocked')) return 'Your browser blocked the Google window. Allow it and try again.';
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

  async function withGoogle() {
    setError(''); setInfo(''); setBusy(true);
    try { await googleSignIn(); } catch (err) { if (!googleCancelled(err)) setError(friendlyAuthError(err)); } finally { setBusy(false); }
  }

  return (
    <div className="auth-screen">
      <div className="auth-hero pop-in">
        <DeerMoon size={104} />
        <Wordmark size={40} />
        <p className="tagline">Being cringe, personally.</p>
        <p className="muted auth-blurb">A private room for you and your special person. Set rules, file cases, give cute punishments.</p>
      </div>
      {savedInvite() ? <p className="success center">💌 Your invite code {savedInvite()} is ready. Create an account, then tap Join.</p> : null}
      <Glass className="auth-card" delay={0.1}>
        {mode !== 'reset' ? (
          <Segmented value={mode} onChange={(v) => { setMode(v); setError(''); }} options={[{ value: 'signup', label: 'Create account' }, { value: 'login', label: 'Login' }]} />
        ) : <h2>Reset password</h2>}
        {googleReady && mode !== 'reset' ? (
          <>
            <Button variant="ghost" disabled={busy} onClick={withGoogle}><GoogleMark /> Continue with Google</Button>
            <p className="muted tiny center">By using Google you confirm you are 18+ and agree to the <a href={import.meta.env.VITE_PRIVACY_URL || '/privacy.html'} target="_blank" rel="noreferrer">privacy policy</a>.</p>
            <p className="or-line muted small"><span>or use email</span></p>
          </>
        ) : null}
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
      <TryDemoCard guest />
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" />
      <path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.7 24c0-1.6.3-3.1.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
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
        <input value={value.label || ''} maxLength={MAX_CUSTOM_RELATION} placeholder="Partner in crime, Cousin, Rival…" aria-label="Your own word"
          onChange={(e) => onChange({ type: 'custom', label: e.target.value })} />
      ) : null}
    </div>
  );
}

// Solo try mode entry: lets someone explore with maamOo Bot before their person joins.
function TryDemoCard({ delay = 0.2, guest = false }) {
  const { startDemo, openGames } = useMaamoo();
  if (!startDemo) return null;
  return (
    <>
    <Glass className="pair-card demo-card" delay={delay}>
      <div className="pair-icon lilac"><Gamepad2 size={22} /></div>
      <h2>Game Zone 🎲</h2>
      <p className="muted">Play 100+ games with anyone: on this phone, or on two phones with a code.</p>
      <Button variant="ghost" onClick={openGames}>Play games</Button>
    </Glass>
    <Glass className="pair-card demo-card" delay={delay}>
      <div className="pair-icon mint"><Sparkles size={22} /></div>
      <h2>{guest ? 'Try without login 🎮' : 'Try it solo 🎮'}</h2>
      <p className="row tight muted">Play with maamOo Bot till your person joins. <InfoTip title="Demo room">In the demo, maamOo Bot is your partner. File cases, play games and send pick-up lines. When your person joins, your real room opens.</InfoTip></p>
      <Button variant="ghost" onClick={startDemo}>Try demo</Button>
    </Glass>
    </>
  );
}

export function PairScreen({ roomGone }) {
  const { authUser, userDoc, toast } = useMaamoo();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(savedInvite);
  const [way, setWay] = useState(code ? 'join' : 'create');
  const [relation, setRelation] = useState(null);
  const ready = Boolean(cleanRelation(relation));
  const held = userDoc.heldRooms || [];
  useEffect(() => { if (held.length) clearHeldRooms(authUser.uid, held).catch(() => {}); }, [held.length]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <p className="muted">{roomGone ? 'Your old room was deleted. Start a new one or join theirs.' : 'Lover, best friend, brother, sister, or someone you just can\'t name. Make a private room with your one special person.'}</p>
      </div>
      {held.filter((h) => h.deleteAt > Date.now()).map((h) => (
        <Glass key={h.id} className="pair-card">
          <h2>Your old room is still here</h2>
          <p className="muted small">You can download it until {new Date(h.deleteAt).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}.</p>
          <Button variant="ghost" onClick={() => openHeldRoom(authUser.uid, h).catch((e) => toast(e.message, 'error'))}>Open</Button>
        </Glass>
      ))}
      <Segmented value={way} onChange={setWay} options={[{ value: 'create', label: 'New room' }, { value: 'join', label: 'I have a code' }]} />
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
  const { toast, authUser } = useMaamoo();
  const needsPassword = usesPassword(authUser);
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
          {needsPassword ? <Field label="Confirm with your password"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field> : <p className="muted small">Google will ask you to sign in again.</p>}
          <Button variant="danger" disabled={busy || (needsPassword && password.length < 6)} onClick={confirm}>{busy ? 'Deleting…' : 'Yes, delete permanently'}</Button>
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
  const [cancelOpen, setCancelOpen] = useState(false);

  async function cancelRoom() {
    try { await unpairAndDeleteRoom(authUser.uid, couple); } catch (err) { toast(friendlyAuthError(err), 'error'); }
  }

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
        <p className="row tight muted">Share it. The link and the code go together <InfoTip title="Invite">They open the link, create an account, pick what you are to them and tap Join. The code is filled in for them.</InfoTip></p>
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
      <button className="link" onClick={() => setCancelOpen(true)}>Cancel and delete this room</button>
      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)} title="Delete this room?">
        <p>Invite code {code} stops working. If you already sent it, they can't join with it.</p>
        <Button variant="danger" busyText="Deleting…" onClick={cancelRoom}>Yes, delete room</Button>
        <Button variant="ghost" onClick={() => setCancelOpen(false)}>Keep room</Button>
      </Sheet>
      <button className="link" onClick={logOut}><LogOut size={14} /> Logout</button>
      <DeleteAccountLink couple={couple} />
    </div>
  );
}
