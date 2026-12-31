import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, X } from 'lucide-react';

// ---------- app context ----------
export const MaamooContext = createContext(null);
export const useMaamoo = () => useContext(MaamooContext);

// ---------- haptics (no-op on web) ----------
let hapticsMod = null;
export async function buzz(kind = 'light') {
  try {
    if (!hapticsMod) hapticsMod = await import('@capacitor/haptics');
    const { Haptics, ImpactStyle, NotificationType } = hapticsMod;
    if (kind === 'success') await Haptics.notification({ type: NotificationType.Success });
    else if (kind === 'heavy') await Haptics.impact({ style: ImpactStyle.Heavy });
    else await Haptics.impact({ style: ImpactStyle.Light });
  } catch { /* web or unsupported */ }
}

// ---------- brand ----------
// The maamOo mascot: a sleepy deer (maan) resting in a crescent moon.
export function DeerMoon({ size = 34, className = '', animate = true }) {
  const id = `cres${size}`;
  return (
    <svg className={`${animate ? 'anim-bob' : ''} ${className}`} width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="maamOo mascot">
      <mask id={id}><rect width="200" height="200" fill="#fff" /><circle cx="132" cy="70" r="66" fill="#000" /></mask>
      <circle cx="100" cy="104" r="84" fill="#ffd36e" mask={`url(#${id})`} />
      <path d="M158 34 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z" fill="#ffd36e" />
      <path d="M106 72 q-6 -22 -18 -32 M96 56 q-12 -2 -18 -12 M134 72 q6 -22 18 -32 M144 56 q12 -2 18 -12" stroke="#b98a6a" strokeWidth="7" strokeLinecap="round" fill="none" />
      <ellipse cx="94" cy="96" rx="16" ry="9" fill="#c8794a" transform="rotate(-28 94 96)" />
      <ellipse cx="146" cy="96" rx="16" ry="9" fill="#c8794a" transform="rotate(28 146 96)" />
      <ellipse cx="95" cy="96" rx="9" ry="4.5" fill="#ff9ec7" transform="rotate(-28 95 96)" />
      <ellipse cx="145" cy="96" rx="9" ry="4.5" fill="#ff9ec7" transform="rotate(28 145 96)" />
      <path d="M120 76 c22 0 32 18 30 40 c-2 22 -14 38 -30 38 c-16 0 -28 -16 -30 -38 c-2 -22 8 -40 30 -40z" fill="#d98a57" />
      <ellipse cx="120" cy="134" rx="17" ry="14" fill="#f4e6d4" />
      <path d="M104 108 q5 -5 10 0 M126 108 q5 -5 10 0" stroke="#2a1650" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <ellipse cx="100" cy="122" rx="6" ry="4" fill="#ff7fb4" opacity=".8" />
      <ellipse cx="140" cy="122" rx="6" ry="4" fill="#ff7fb4" opacity=".8" />
      <ellipse cx="120" cy="128" rx="6" ry="4.5" fill="#2a1650" />
      <path d="M114 139 q6 5 12 0" stroke="#2a1650" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M156 150 c-4 -6 -14 -4 -12 4 c1 5 12 11 12 11 s11 -6 12 -11 c2 -8 -8 -10 -12 -4z" fill="#ff4fa3" className="anim-beat" style={{ transformOrigin: '156px 156px' }} />
    </svg>
  );
}

export function Heart({ size = 18, color = 'var(--rose)', className = '' }) {
  return (
    <svg className={className} width={size} height={size * 0.92} viewBox="0 0 24 22" aria-hidden="true">
      <path d="M12 21.5s-10.5-6.3-10.5-13A5.6 5.6 0 0 1 12 5.2a5.6 5.6 0 0 1 10.5 3.3c0 6.7-10.5 13-10.5 13z" fill={color} />
    </svg>
  );
}

export function Wordmark({ size = 22 }) {
  return (
    <span className="wordmark" style={{ fontSize: size }} aria-label="maamOo">
      maam<Heart size={size * 0.8} className="anim-beat wordmark-o" />o
    </span>
  );
}

export function Flame({ size = 20 }) {
  return (
    <svg className="anim-flick" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-5 0-9z" fill="#ff7a3d" />
      <path d="M12 12c1 2 3 3 3 5a3 3 0 0 1-6 0c0-1.5 1-2.5 3-5z" fill="#ffd36e" />
    </svg>
  );
}

export function Coin({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#f2c14e" />
      <circle cx="12" cy="12" r="6.5" fill="none" stroke="#c9952a" strokeWidth="2" />
    </svg>
  );
}

export function Blobs() {
  return (
    <div className="blobs" aria-hidden="true">
      <span className="blob blob-a" />
      <span className="blob blob-b" />
      <span className="blob blob-c" />
    </div>
  );
}

export function Avatar({ name = '?', tone = 'ink', size = 36 }) {
  return <span className={`avatar avatar-${tone}`} style={{ width: size, height: size, fontSize: size * 0.4 }}>{String(name).slice(0, 1).toUpperCase()}</span>;
}

// ---------- layout primitives ----------
export function Glass({ as: Tag = 'section', tone = '', className = '', delay = 0, children, ...rest }) {
  return (
    <Tag className={`glass ${tone ? `glass-${tone}` : ''} pop-in ${className}`} style={{ animationDelay: `${delay}s`, ...(rest.style || {}) }} {...rest}>
      {children}
    </Tag>
  );
}

// busyText: while onClick's promise runs, the button locks and shows this instead.
export function Button({ variant = 'primary', className = '', children, onClick, busyText, disabled, ...rest }) {
  const [busy, setBusy] = useState(false);
  async function press(e) {
    buzz();
    if (!busyText) { onClick?.(e); return; }
    setBusy(true);
    try { await onClick?.(e); } finally { setBusy(false); }
  }
  return (
    <button
      className={`btn btn-${variant} ${className}`}
      onClick={press}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy ? busyText : children}
    </button>
  );
}

export function IconButton({ label, children, className = '', badge, ...rest }) {
  return (
    <button className={`icon-btn ${className}`} aria-label={label} title={label} {...rest}>
      {children}
      {badge ? <span className="badge anim-beat">{badge > 9 ? '9+' : badge}</span> : null}
    </button>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}{hint ? <small> · {hint}</small> : null}</span>
      {children}
    </label>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} className={value === o.value ? 'active' : ''} onClick={() => { buzz(); onChange(o.value); }}>
          {o.label}{o.badge ? <span className="seg-badge">{o.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, right, onBack }) {
  return (
    <header className="page-header pop-in">
      {onBack ? <IconButton label="Back" onClick={onBack} className="back-btn"><ChevronLeft size={22} /></IconButton> : null}
      <div className="page-header-text">
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {right}
    </header>
  );
}

export function EmptyState({ emoji = '🌙', title, text, action }) {
  return (
    <div className="empty pop-in">
      <div className="empty-emoji anim-bob">{emoji}</div>
      <strong>{title}</strong>
      {text ? <p>{text}</p> : null}
      {action}
    </div>
  );
}

export function Pill({ tone = '', children }) {
  return <span className={`pill ${tone ? `pill-${tone}` : ''}`}>{children}</span>;
}

export function XPBar({ pct }) {
  return <div className="xpbar"><div className="xpbar-fill" style={{ width: `${Math.max(3, pct)}%` }} /></div>;
}

// ---------- bottom sheet ----------
export function Sheet({ open, onClose, title, children }) {
  const sheetRef = useRef(null);
  // Focus goes into the sheet, and back to the button that opened it.
  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    if (!sheetRef.current?.contains(opener)) sheetRef.current?.focus();
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" ref={sheetRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <IconButton label="Close" onClick={onClose}><X size={18} /></IconButton>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}

// ---------- toasts + confetti ----------
export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((text, tone = '') => {
    const id = `${Date.now()}${Math.random()}`;
    setToasts((list) => [...list.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 2600);
  }, []);
  return [toasts, push];
}

export function ToastRack({ toasts }) {
  return (
    <div className="toast-rack" role="status" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className={`toast ${t.tone ? `toast-${t.tone}` : ''}`}>{t.text}</div>)}
    </div>
  );
}

const CONFETTI_COLORS = ['#e8577e', '#f2c14e', '#a99bff', '#3bb27a', '#ff8fb1', '#2b2340'];
export function Confetti({ burstKey }) {
  const [pieces, setPieces] = useState([]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (!burstKey) return undefined;
    setPieces(Array.from({ length: 36 }, (_, i) => ({
      id: `${burstKey}-${i}`,
      dx: `${Math.round((Math.random() - 0.5) * 520)}px`,
      dy: `${Math.round(-180 - Math.random() * 420)}px`,
      rot: `${Math.round(Math.random() * 900)}deg`,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: i % 3 === 0,
      delay: `${Math.random() * 0.15}s`
    })));
    const t = window.setTimeout(() => setPieces([]), 1700);
    return () => window.clearTimeout(t);
  }, [burstKey]);
  if (!pieces.length) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p) => (
        <span key={p.id} style={{ '--dx': p.dx, '--dy': p.dy, '--rot': p.rot, background: p.color, borderRadius: p.round ? '50%' : '2px', animationDelay: p.delay }} />
      ))}
    </div>
  );
}

// ---------- misc helpers ----------
export function timeAgo(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

export function presenceText(ts) {
  if (!ts) return 'not seen yet';
  return Date.now() - ts < 120000 ? 'online now' : `last seen ${timeAgo(ts)}`;
}

export const isOnline = (ts) => Boolean(ts) && Date.now() - ts < 120000;

// Run an action, show friendly errors, optional success toast + celebration.
export function useRunner() {
  const ctx = useMaamoo();
  return useCallback(async (fn, { ok, celebrate = false, xp } = {}) => {
    try {
      const changed = await fn();
      if (changed === false) return false;
      if (ok) ctx.toast(xp ? `${ok} · +${xp} XP` : ok, celebrate ? 'party' : '');
      if (celebrate) ctx.celebrate();
      return true;
    } catch (error) {
      ctx.toast(error?.message || 'Something went wrong. Try again.', 'error');
      return false;
    }
  }, [ctx]);
}
