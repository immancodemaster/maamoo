import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Clock, FlipHorizontal2, Heart as HeartIcon, ImagePlus, Lock, Mic, Moon, Music, Pause, Play, RefreshCw, Trash2, Video } from 'lucide-react';
import { localDay, nameOf } from '../lib/couple.js';
import {
  begDelete, canDelete, cleanupExpired, dareFor, drawToJpeg, dareState, deleteSnap, heartSnap, isExpired, isLocked, loadMedia, moonState, MOON_CYCLE,
  nextNightDrop, openCamera, postSnap, compressImage, captureFrame, flipPhoto, MAX_MEDIA_CHARS, recordTwoSeconds, VIDEO_MS,
  watchJar, watchSnaps
} from '../lib/snaps.js';
import { plainVoice, recordVoice, singVoice, TUNES, VOICE_MS, wavDataUrl } from '../lib/singVoice.js';
import { surpriseFilter } from '../lib/photoFilters.js';
import { screenshotsBlocked, secureOff, secureOn } from '../lib/secureScreen.js';
import { Avatar, Button, EmptyState, Glass, PageHeader, Pill, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';

// Re-render every `ms` so countdowns and locks update on their own.
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(id); }, [ms]);
  return now;
}

// Android: FLAG_SECURE blocks screenshots and screen recording.
// Web: can't block screenshots, so media blurs whenever the tab/window isn't in front, and on Print Screen.
export function useSecureScreen() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { secureOn(); return () => { secureOff(); }; }, []);
  useEffect(() => {
    if (screenshotsBlocked()) return undefined;
    const hide = () => setHidden(true);
    const show = () => setHidden(document.visibilityState !== 'visible' || !document.hasFocus());
    const onKey = (e) => { if (e.key === 'PrintScreen' || (e.metaKey && e.shiftKey)) { setHidden(true); window.setTimeout(show, 1500); } };
    window.addEventListener('blur', hide);
    window.addEventListener('focus', show);
    document.addEventListener('visibilitychange', show);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('blur', hide);
      window.removeEventListener('focus', show);
      document.removeEventListener('visibilitychange', show);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, []);
  return hidden;
}

const blockEvent = (e) => e.preventDefault();

// NPPT tag: tap to see the full form.
function NpptTag() {
  const [full, setFull] = useState(false);
  return (
    <button type="button" className="nppt-tag" onClick={(e) => { e.stopPropagation(); setFull((v) => !v); }} aria-label="NPPT full form">
      🎤 {full ? 'Nee Pesunaaley Paatu Thaan' : 'NPPT'}
    </button>
  );
}

const clock = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function left(ms) {
  if (ms <= 0) return '0m';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return h ? `${h}h ${m}m` : m ? `${m}m ${s}s` : `${s}s`;
}

// ---------- moon ----------
export function MoonGlyph({ phase = 0, size = 56 }) {
  // phase 0 = new moon (amavasai), MOON_CYCLE = full moon
  const f = phase / MOON_CYCLE;
  const r = 24;
  // Lit part grows from the right: an ellipse "terminator" sweeps across the disc.
  const rx = Math.abs(1 - 2 * f) * r;
  const sweep = f > 0.5 ? 1 : 0;
  const d = f <= 0 ? '' : f >= 1
    ? `M28 4 a24 24 0 1 1 0 48 a24 24 0 1 1 0 -48z`
    : `M28 4 A${r} ${r} 0 0 1 28 52 A${rx} ${r} 0 0 ${sweep} 28 4z`;
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden="true" className={phase === MOON_CYCLE ? 'anim-beat' : ''}>
      <circle cx="28" cy="28" r="24" fill="#2a1650" opacity=".85" />
      {d ? <path d={d} fill="#ffd36e" /> : null}
      <circle cx="28" cy="28" r="24" fill="none" stroke="#ffd36e" strokeOpacity=".5" strokeWidth="1.5" />
    </svg>
  );
}

export function MoonCard({ delay = 0, onOpen }) {
  const { couple, me, partner } = useMaamoo();
  const moon = moonState(couple.moon, localDay());
  const label = moon.count === 0 ? 'Amavasai 🌑' : moon.full ? 'Full moon! 🌕' : `${moon.count} day${moon.count === 1 ? '' : 's'}`;
  const hint = moon.doneToday
    ? `Done today. Snap again tomorrow.`
    : moon.postedToday[me]
      ? `Waiting for ${nameOf(couple, partner)}'s snap`
      : moon.postedToday[partner]
        ? `${nameOf(couple, partner)} snapped. Your turn.`
        : moon.count ? 'Both snap today. Maasathukku 2 naal miss aanaalum moon pogaadhu.' : 'Both snap daily to grow the moon. 30 days = full moon.';
  const Tag = onOpen ? 'button' : 'section';
  return (
    <Tag className="glass glass-ink moon-card pop-in" style={{ animationDelay: `${delay}s` }} onClick={onOpen} aria-label={onOpen ? 'Open snaps' : undefined}>
      <MoonGlyph phase={moon.phase} />
      <span className="grow">
        <span className="row between small"><strong>Moon streak</strong><span>{label}</span></span>
        <span className="moon-bar" aria-hidden="true"><i style={{ width: `${(moon.phase / MOON_CYCLE) * 100}%` }} /></span>
        <span className="tiny">{hint}{moon.fullMoons ? ` · ${moon.fullMoons} full moon${moon.fullMoons === 1 ? '' : 's'}` : ''}</span>
      </span>
    </Tag>
  );
}

// ---------- daily dare ----------
export function DareCard({ delay = 0, onSnap }) {
  const { couple, me, partner } = useMaamoo();
  const now = useNow(1000);
  const today = localDay(now);
  const dare = dareFor(couple.id, today);
  const state = dareState(dare, now);
  const mine = couple.dareDone?.[me];
  const done = mine?.day === today ? { dare: mine } : null;
  const theirs = couple.dareDone?.[partner]?.day === today ? couple.dareDone[partner] : null;
  return (
    <Glass className={`card dare ${state === 'open' && !done ? 'dare-open' : ''}`} tone={state === 'open' && !done ? 'rose' : ''} delay={delay}>
      <div className="row between small">
        <strong>🎲 Daily dare</strong>
        {done ? <Pill tone="mint">{done.dare.late ? 'Done · late' : 'Done on time'}</Pill> : state === 'open' ? <Pill tone="rose">{left(dare.closesAt - now)} left</Pill> : state === 'late' ? <Pill>Late tag</Pill> : <Pill>Surprise time</Pill>}
      </div>
      {state === 'waiting' ? (
        <p className="row tight small muted">Coming at a surprise time <InfoTip title="Daily dare">At a random time today you both get the same dare. Snap within 5 minutes.</InfoTip></p>
      ) : (
        <>
          <h3 className="dare-prompt">{dare.prompt}</h3>
          {theirs ? <p className="tiny">{nameOf(couple, partner)} did the dare {theirs.late ? 'late' : 'on time'} ✅</p> : null}
          {done ? null : (
            <>
              <p className="muted tiny">{state === 'open' ? 'Snap now!' : `Dare came at ${clock(dare.at)}. Snapping now adds a "late" tag.`}</p>
              {onSnap ? <div className="row"><Button className="grow" onClick={() => onSnap('photo')}><Camera size={16} /> Photo</Button><Button variant={state === 'open' ? 'glass-dark' : 'ghost'} className="grow" onClick={() => onSnap('video')}><Video size={16} /> 2 sec</Button></div> : null}
            </>
          )}
        </>
      )}
    </Glass>
  );
}

// ---------- media ----------
export function SnapMedia({ snap, now, sound = false, thumb = false }) {
  const { couple } = useMaamoo();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const locked = isLocked(snap, now);
  useEffect(() => {
    if (locked) return undefined;
    let live = true;
    loadMedia(couple.id, snap.id, snap.unlockAt).then((d) => { if (live) setData(d); }).catch(() => { if (live) setErr(true); });
    return () => { live = false; };
  }, [couple.id, snap.id, snap.unlockAt, locked]);

  if (locked) return <div className="snap-locked"><Lock size={22} /><strong>Night drop</strong><span className="small">Opens at {clock(snap.unlockAt)} · {left(snap.unlockAt - now)}</span></div>;
  if (err) return <div className="snap-locked"><span className="small">Could not open</span></div>;
  if (!data) return <div className="snap-locked shimmer" />;
  const block = (e) => e.preventDefault();
  if (snap.kind === 'voice') return thumb ? <div className="voice-snap voice-thumb"><Music size={26} /></div> : <VoicePlayer src={data} />;
  return snap.kind === 'video'
    ? <video className="snap-media" src={data} loop playsInline muted={!sound} controls={false} onContextMenu={block} ref={autoPlay} />
    : <img className="snap-media" src={data} alt="" draggable={false} onContextMenu={block} />;
}

// Play with sound where allowed; if the browser blocks it, play muted instead.
function autoPlay(el) {
  if (!el || el.dataset.started) return;
  el.dataset.started = '1';
  el.play?.().catch(() => { el.muted = true; el.play?.().catch(() => {}); });
}

// ---------- paatu voice player ----------
export function VoicePlayer({ src, compact = false }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  function toggle(e) {
    e.stopPropagation();
    const el = ref.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {}); else el.pause();
  }
  return (
    <div className={`voice-snap ${compact ? 'compact' : ''} ${playing ? 'on' : ''}`} onContextMenu={blockEvent}>
      <audio ref={ref} src={src} preload="auto" controlsList="nodownload" onContextMenu={blockEvent} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setPos(0); }} onTimeUpdate={(e) => setPos(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} />
      <button type="button" className="voice-play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? <Pause size={compact ? 16 : 22} /> : <Play size={compact ? 16 : 22} />}
      </button>
      {compact ? null : (
        <div className="voice-bars" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--h': `${30 + ((i * 37) % 70)}%`, opacity: i / 24 <= pos ? 1 : 0.35 }} />)}
        </div>
      )}
      {compact ? null : <Music size={16} className="muted" />}
    </div>
  );
}

// ---------- photo camera (in-app, so the photo is never mirrored by surprise) ----------
// `extra` shows under the photo before sending (caption, who gets it…).
export function PhotoCamera({ open, onClose, onSend, title = 'Photo', extra = null, canSend = true }) {
  const ref = useRef(null);
  const galleryRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [facing, setFacing] = useState('user');
  const [shot, setShot] = useState(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!open || shot) return undefined;
    let s = null;
    let live = true;
    setError('');
    openCamera(facing, { audio: false, photo: true })
      .then((st) => { if (!live) { st.getTracks().forEach((t) => t.stop()); return; } s = st; setStream(st); })
      .catch(() => setError('Camera did not open. Pick from gallery, or allow camera in Settings.'));
    return () => { live = false; s?.getTracks().forEach((t) => t.stop()); setStream(null); };
  }, [open, facing, shot]);
  useEffect(() => { if (!open) setShot(null); }, [open]);
  useEffect(() => { if (ref.current && stream) ref.current.srcObject = stream; }, [stream]);

  function take() {
    try { setShot(captureFrame(ref.current)); } catch (e) { setError(e.message); }
  }
  async function fromGallery(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setWorking(true);
    try { setShot(await compressImage(file)); } catch (err) { setError(err.message); } finally { setWorking(false); }
  }
  async function flip() {
    setWorking(true);
    try { setShot(await flipPhoto(shot)); } catch (err) { setError(err.message); } finally { setWorking(false); }
  }
  async function send() {
    setWorking(true);
    const ok = await onSend(shot);
    setWorking(false);
    if (ok) onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={fromGallery} />
      {error ? <p className="error small">{error}</p> : null}
      <div className="cam-frame">
        {shot
          ? <img className="snap-media" src={shot} alt="" />
          : <video ref={ref} className={`snap-media ${facing === 'user' ? 'mirror' : ''}`} autoPlay playsInline muted />}
      </div>
      {shot ? (
        <>
          <p className="muted tiny center">This is how they will see it. Tap Flip if it looks mirrored.</p>
          {extra}
          <div className="row">
            <Button variant="ghost" onClick={() => setShot(null)}>Retake</Button>
            <Button variant="ghost" disabled={working} onClick={flip} aria-label="Flip photo"><FlipHorizontal2 size={16} /> Flip</Button>
            <Button className="grow" disabled={working || !canSend} onClick={send}>{working ? 'Sending…' : 'Send'}</Button>
          </div>
        </>
      ) : (
        <div className="row">
          <Button variant="ghost" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} aria-label="Switch camera"><RefreshCw size={16} /></Button>
          <Button className="grow" disabled={!stream} onClick={take}><Camera size={16} /> Click</Button>
          <Button variant="ghost" disabled={working} onClick={() => galleryRef.current?.click()}><ImagePlus size={16} /> Gallery</Button>
        </div>
      )}
    </Sheet>
  );
}

// ---------- NPPT: Nee Pesunaaley Paatu Thaan (3 sec voice) ----------
export function VoiceRecorder({ open, onClose, onSend }) {
  const [phase, setPhase] = useState('idle'); // idle | rec | making | review | sending
  const [raw, setRaw] = useState(null);
  const [mode, setMode] = useState('song'); // song | plain
  const [tune, setTune] = useState(0);
  const [clips, setClips] = useState({}); // { song: {url, name}, plain: {url} }
  const [error, setError] = useState('');
  const [left3, setLeft3] = useState(3);

  useEffect(() => { if (!open) { setPhase('idle'); setRaw(null); setClips({}); setError(''); } }, [open]);

  function build(samples, nextMode, t) {
    setPhase('making');
    // let the "making" screen paint before the number crunching
    window.setTimeout(() => {
      try {
        if (nextMode === 'plain') {
          const r = plainVoice(samples);
          setClips((c) => ({ ...c, plain: { url: wavDataUrl(r.samples, r.sr) } }));
        } else {
          let max = 11;
          let url = '';
          let r = null;
          do { r = singVoice(samples, { tune: t, maxSeconds: max }); url = wavDataUrl(r.samples, r.sr); max -= 2; } while (url.length > MAX_MEDIA_CHARS && max > 3);
          if (r.syllables === 0) throw new Error('Could not hear you. Speak a little louder.');
          setClips((c) => ({ ...c, song: { url, name: r.tune } }));
        }
        setPhase('review');
      } catch (e) {
        setError(e.message || 'Not ready');
        setPhase('idle');
      }
    }, 60);
  }

  async function record() {
    setError('');
    setClips({});
    setPhase('rec');
    setLeft3(3);
    const tick = window.setInterval(() => setLeft3((n) => Math.max(1, n - 1)), 1000);
    try {
      const samples = await recordVoice(VOICE_MS);
      setRaw(samples);
      build(samples, mode, tune);
    } catch (e) {
      setError(e.message || 'Recording failed');
      setPhase('idle');
    } finally {
      window.clearInterval(tick);
    }
  }

  function pickMode(next) {
    setMode(next);
    if (raw && !clips[next]) build(raw, next, tune);
  }

  function nextTune() {
    const t = (tune + 1) % TUNES.length;
    setTune(t);
    setClips((c) => ({ ...c, song: null }));
    build(raw, 'song', t);
  }

  async function send() {
    setPhase('sending');
    const ok = await onSend(clips[mode].url, mode);
    if (ok) onClose(); else setPhase('review');
  }

  const clip = clips[mode];
  return (
    <Sheet open={open} onClose={onClose} title="NPPT 🎤">
      <p className="center"><NpptTag /></p>
      {error ? <p className="error small">{error}</p> : null}
      <div className="seg" role="radiogroup" aria-label="Voice type">
        <button type="button" role="radio" aria-checked={mode === 'song'} className={mode === 'song' ? 'on' : ''} disabled={phase === 'rec' || phase === 'making'} onClick={() => pickMode('song')}>🎶 Paatu</button>
        <button type="button" role="radio" aria-checked={mode === 'plain'} className={mode === 'plain' ? 'on' : ''} disabled={phase === 'rec' || phase === 'making'} onClick={() => pickMode('plain')}>🗣️ Plain voice</button>
      </div>
      <div className="voice-stage">
        {phase === 'rec' ? <><span className="rec-dot anim-beat">● REC</span><strong className="voice-count">{left3}</strong><span className="small">Speak now…</span></>
          : phase === 'making' || phase === 'sending' ? <><Music size={28} className="anim-beat" /><span className="small">{phase === 'sending' ? 'Sending…' : mode === 'song' ? 'Making the song…' : 'Getting ready…'}</span></>
            : phase === 'review' && clip ? <><VoicePlayer src={clip.url} />{mode === 'song' ? <span className="small muted">Tune: {clip.name}</span> : <span className="small muted">Un voice, apdiye</span>}</>
              : <><Mic size={30} /><span className="small">3 sec ethavadhu pesu. {mode === 'song' ? 'Adha paatu maathiri paadi anupuven 🎶' : 'Apdiye anupuven.'}</span></>}
      </div>
      {phase === 'review' && clip ? (
        <div className="row">
          <Button variant="ghost" onClick={() => { setClips({}); setRaw(null); setPhase('idle'); }}>Retake</Button>
          {mode === 'song' ? <Button variant="ghost" onClick={nextTune}><Music size={16} /> Another tune</Button> : null}
          <Button className="grow" onClick={send}>Send</Button>
        </div>
      ) : (
        <Button className="grow" disabled={phase !== 'idle'} onClick={record}><Mic size={16} /> {phase === 'rec' ? 'Recording…' : 'Record 3 sec'}</Button>
      )}
    </Sheet>
  );
}

// ---------- surprise filter reveal (only the person who posted sees this) ----------
function FilterReveal({ result, onClose, onBeg }) {
  const [begging, setBegging] = useState(false);
  if (!result) return null;
  const { filter, data } = result;
  return (
    <Sheet open onClose={onClose} title={`Surprise! ${filter.emoji} ${filter.name}`}>
      <div className="cam-frame"><img className="snap-media" src={data} alt="" draggable={false} onContextMenu={blockEvent} /></div>
      <p className="small center">Your photo got the "{filter.name}" filter 😂 This is what they will get. You can't delete it.</p>
      <div className="row">
        <Button variant="ghost" className="grow" onClick={onClose}>Sari, irukattum 😂</Button>
        <Button className="grow" disabled={begging} onClick={async () => { setBegging(true); await onBeg(); setBegging(false); onClose(); }}>🙏 Enkitta kenji</Button>
      </div>
    </Sheet>
  );
}

// ---------- 2-second camera ----------
export function VideoCamera({ open, onClose, onSend, title = '2 sec video', ms = VIDEO_MS }) {
  const ref = useRef(null);
  const [stream, setStream] = useState(null);
  const [facing, setFacing] = useState('user');
  const [phase, setPhase] = useState('idle'); // idle | rec | review
  const [clip, setClip] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let s = null;
    let live = true;
    setError(''); setClip(null); setPhase('idle');
    openCamera(facing).then((st) => { if (!live) { st.getTracks().forEach((t) => t.stop()); return; } s = st; setStream(st); })
      .catch(() => setError('Camera did not open. Allow camera in Settings.'));
    return () => { live = false; s?.getTracks().forEach((t) => t.stop()); setStream(null); };
  }, [open, facing]);

  useEffect(() => { if (ref.current && stream) ref.current.srcObject = stream; }, [stream, phase]);

  async function record() {
    if (!stream) return;
    setPhase('rec');
    try {
      const data = await recordTwoSeconds(stream, ms);
      setClip(data);
      setPhase('review');
    } catch (e) {
      setError(e.message || 'Recording failed');
      setPhase('idle');
    }
  }

  async function send() {
    setSending(true);
    const ok = await onSend(clip);
    setSending(false);
    if (ok) onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {error ? <p className="error small">{error}</p> : null}
      <div className="cam-frame">
        {phase === 'review' && clip
          ? <video className="snap-media" src={clip} autoPlay loop playsInline />
          : <video ref={ref} className={`snap-media ${facing === 'user' ? 'mirror' : ''}`} autoPlay playsInline muted />}
        {phase === 'rec' ? <span className="rec-dot anim-beat">● REC</span> : null}
      </div>
      {phase === 'review' ? (
        <div className="row"><Button variant="ghost" className="grow" onClick={() => { setClip(null); setPhase('idle'); }}>Retake</Button><Button className="grow" disabled={sending} onClick={send}>{sending ? 'Sending…' : 'Send'}</Button></div>
      ) : (
        <div className="row">
          <Button variant="ghost" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} aria-label="Flip camera"><RefreshCw size={16} /></Button>
          <Button className="grow" disabled={!stream || phase === 'rec'} onClick={record}>{phase === 'rec' ? 'Recording…' : `Record ${ms / 1000} sec`}</Button>
        </div>
      )}
    </Sheet>
  );
}

// ---------- the Snaps page ----------
export default function Snaps({ onBack }) {
  const { couple, me, partner, uid, actions, go, intent } = useMaamoo();
  const run = useRunner();
  const now = useNow(1000);
  const [snaps, setSnaps] = useState(null);
  const [nightDrop, setNightDrop] = useState(false);
  const [camFor, setCamFor] = useState(intent === 'video' ? { dare: true } : null); // { replyTo?, dare? }
  const [photoFor, setPhotoFor] = useState(intent === 'photo' ? { dare: true } : null); // { dare? }
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [reveal, setReveal] = useState(null); // { id, data, filter } after a photo gets its surprise filter
  const cleaned = useRef(false);
  const lastFilter = useRef(null);
  const hidden = useSecureScreen();

  useEffect(() => watchSnaps(couple.id, setSnaps), [couple.id]);
  useEffect(() => { actions.markNotificationsRead('snap'); }, [actions]);
  useEffect(() => {
    if (!snaps || cleaned.current) return;
    cleaned.current = true;
    cleanupExpired(couple.id, snaps).catch(() => {});
  }, [snaps, couple.id]);

  const today = localDay(now);
  const visible = useMemo(() => (snaps || []).filter((s) => !isExpired(s, now)), [snaps, now]);
  const posts = visible.filter((s) => !s.replyTo);
  const repliesOf = (id) => visible.filter((s) => s.replyTo === id).sort((a, b) => a.createdAt - b.createdAt);
  const dare = dareFor(couple.id, today);

  async function save({ kind, data, dare: asDare = false, replyTo = null, voiceMode = null }) {
    let posted = null;
    const ok = await run(async () => {
      const drop = nightDrop && !replyTo;
      let media = data;
      let filter = null;
      if (kind === 'photo') {
        // Surprise: every photo gets a random funny filter before it goes up.
        const res = await surpriseFilter(data, { lastId: lastFilter.current, toJpeg: (c, w, h) => drawToJpeg(c, w, h) });
        media = res.data;
        filter = res.filter;
        lastFilter.current = filter.id;
      }
      const id = await postSnap(couple.id, { author: me, authorUid: uid, kind, data: media, dare: asDare, nightDrop: drop, replyTo, filter, voiceMode });
      posted = filter ? { id, data: media, filter } : null;
      const d = asDare ? { late: dareState(dareFor(couple.id, localDay()), Date.now()) === 'late' } : null;
      await actions.recordSnap({ dare: d, nightDrop: drop, reply: Boolean(replyTo) });
      if (drop) setNightDrop(false);
    }, { ok: replyTo ? 'Reply sent 🎬' : nightDrop ? `Locked till ${clock(nextNightDrop())} 🌙` : kind === 'voice' ? 'NPPT sent 🎶' : 'Snap sent 📸', xp: asDare ? 5 : 3 });
    if (ok && posted) setReveal(posted);
    return ok;
  }

  const beg = (s) => run(async () => { await begDelete(couple.id, s.id); await actions.begDelete(s.filter?.name || ''); }, { ok: `${nameOf(couple, partner)} kitta kenjiyachu 🙏` });
  const removeSnap = (s) => {
    if (!window.confirm(s.begged ? 'They are begging… delete it? 😌' : 'Delete this snap?')) return;
    run(async () => { await deleteSnap(couple.id, s.id); await actions.snapDeleted(); }, { ok: 'Snap deleted' });
  };

  const onDareSnap = (kind) => (kind === 'photo' ? setPhotoFor({ dare: true }) : setCamFor({ dare: true }));

  return (
    <div className={`screen ${hidden ? 'snaps-hidden' : ''}`} onContextMenu={blockEvent}>
      <PageHeader title="Snaps" subtitle="Photos, 2 sec videos, voice. Gone in 24 hrs." onBack={onBack} right={<Button variant="ghost" className="sm" onClick={() => go('jar')}>🫙 Jar</Button>} />

      <MoonCard delay={0.02} />
      <DareCard delay={0.06} onSnap={onDareSnap} />

      <Glass className="card" delay={0.1}>
        <div className="row">
          <Button className="grow" onClick={() => setPhotoFor({})}><Camera size={16} /> Photo</Button>
          <Button variant="ghost" className="grow" onClick={() => setCamFor({})}><Video size={16} /> 2 sec</Button>
          <Button variant="ghost" className="grow" onClick={() => setVoiceOpen(true)}><Mic size={16} /> NPPT</Button>
        </div>
        <label className="row tight small toggle-line">
          <input type="checkbox" checked={nightDrop} onChange={(e) => setNightDrop(e.target.checked)} />
          <Moon size={15} /> Night drop: {nameOf(couple, partner)} can open it only at {clock(nextNightDrop(now))}
        </label>
        <p className="muted tiny">
          <span className="row tight">{screenshotsBlocked() ? '🔒 Screenshots blocked' : 'How snaps work'} <InfoTip title="Snaps">Photos get a surprise filter 😂 The sender can't delete a snap; only {nameOf(couple, partner)} can, or it goes in 24 hrs. If you both ❤️ it, it moves to the keep jar.</InfoTip></span>
        </p>
      </Glass>

      {snaps === null ? <p className="muted center">Loading…</p> : posts.length === 0 ? (
        <EmptyState emoji="📸" title="No snaps today" text={`Send the first one. ${nameOf(couple, partner)} has 24 hrs to see it.`} />
      ) : (
        <div className="stack">
          {posts.map((s, i) => {
            const mine = s.author === me;
            const hearted = (s.hearts || []).includes(me);
            const replies = repliesOf(s.id);
            return (
              <Glass key={s.id} className="card snap" delay={Math.min(i, 6) * 0.04}>
                <div className="row between">
                  <span className="row tight"><Avatar name={nameOf(couple, s.author)} tone={mine ? 'ink' : 'rose'} size={28} /><strong>{nameOf(couple, s.author)}</strong>
                    {s.dare ? <Pill tone={s.dare.late ? '' : 'mint'}>{s.dare.late ? '🎲 late' : '🎲 dare'}</Pill> : null}
                    {s.unlockAt ? <Pill tone="lilac">🌙 drop</Pill> : null}
                    {s.kept ? <Pill tone="butter">🫙 kept</Pill> : null}
                    {s.filter ? <Pill tone="rose">{s.filter.emoji} {s.filter.name}</Pill> : null}
                    {s.kind === 'voice' ? <NpptTag /> : null}
                  </span>
                  <span className="muted small">{timeAgo(s.createdAt)}</span>
                </div>
                {s.dare ? <p className="small dare-line">{s.dare.prompt}</p> : null}
                <SnapMedia snap={s} now={now} sound={s.kind === 'video'} />
                {s.begged && !mine ? (
                  <div className="beg-line row between">
                    <span className="small">🙏 {nameOf(couple, s.author)} is begging you to delete this snap</span>
                    <Button variant="danger" className="sm" onClick={() => removeSnap(s)}>Delete</Button>
                  </div>
                ) : null}
                {replies.length ? (
                  <div className="reply-strip">
                    {replies.map((r) => (
                      <div key={r.id} className="reply-bubble">
                        <SnapMedia snap={r} now={now} />
                        <span className="tiny">{nameOf(couple, r.author)}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                <div className="row between">
                  <div className="row tight">
                    <button className={`keep-btn ${hearted ? 'on' : ''}`} disabled={hearted || isLocked(s, now)} aria-label="Keep this snap"
                      onClick={() => run(async () => { const kept = await heartSnap(couple.id, s, me); if (kept) await actions.rewardKeep(); }, { ok: (s.hearts || []).length ? 'Moved to keep jar 🫙' : '❤️ sent. Saved if they ❤️ it too' })}>
                      <HeartIcon size={15} /> {s.kept ? 'Kept' : `${(s.hearts || []).length}/2`}
                    </button>
                    {!mine && !isLocked(s, now) ? <Button variant="ghost" className="sm" onClick={() => setCamFor({ replyTo: s.id })}><Video size={14} /> 2 sec reply</Button> : null}
                  </div>
                  <span className="row tight muted tiny">
                    {s.kept ? null : <><Clock size={12} /> {left(s.expiresAt - now)}</>}
                    {canDelete(s, me, now) ? <button className="icon-btn danger" aria-label="Delete snap" onClick={() => removeSnap(s)}><Trash2 size={14} /></button> : null}
                    {mine && !s.begged ? <button className="beg-btn" onClick={() => beg(s)}>🙏 Enkitta kenji</button> : null}
                    {mine && s.begged ? <span className="tiny">🙏 Kenjiyachu</span> : null}
                  </span>
                </div>
              </Glass>
            );
          })}
        </div>
      )}

      <VideoCamera
        open={Boolean(camFor)}
        title={camFor?.replyTo ? `2 sec reply to ${nameOf(couple, partner)}` : camFor?.dare ? `Dare: ${dare.prompt}` : '2 sec video'}
        onClose={() => setCamFor(null)}
        onSend={(data) => save({ kind: 'video', data, dare: Boolean(camFor?.dare), replyTo: camFor?.replyTo || null })}
      />
      <PhotoCamera
        open={Boolean(photoFor)}
        title={photoFor?.dare ? `Dare: ${dare.prompt}` : 'Photo'}
        onClose={() => setPhotoFor(null)}
        onSend={(data) => save({ kind: 'photo', data, dare: Boolean(photoFor?.dare) })}
      />
      <VoiceRecorder open={voiceOpen} onClose={() => setVoiceOpen(false)} onSend={(data, mode) => save({ kind: 'voice', data, voiceMode: mode })} />
      <FilterReveal result={reveal} onClose={() => setReveal(null)} onBeg={() => beg({ id: reveal.id, filter: reveal.filter })} />
    </div>
  );
}

// ---------- keep jar ----------
export function KeepJar() {
  const { couple, go } = useMaamoo();
  const now = useNow(60000);
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);
  const hidden = useSecureScreen();
  useEffect(() => watchJar(couple.id, setItems), [couple.id]);

  const months = useMemo(() => {
    const map = new Map();
    (items || []).filter((s) => !s.replyTo).forEach((s) => {
      const key = s.keptMonth || localDay(s.createdAt).slice(0, 7);
      map.set(key, [...(map.get(key) || []), s]);
    });
    return [...map.entries()];
  }, [items]);

  const monthName = (key) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString([], { month: 'long', year: 'numeric' }); };

  return (
    <div className={`screen ${hidden ? 'snaps-hidden' : ''}`} onContextMenu={blockEvent}>
      <PageHeader title="Keep jar 🫙" subtitle="Snaps you both ❤️. Only you two." onBack={() => go('snaps')} />
      {items === null ? <p className="muted center">Loading…</p> : months.length === 0 ? (
        <EmptyState emoji="🫙" title="Jar empty" text="When you both ❤️ a snap, it is saved here." />
      ) : months.map(([key, list], mi) => (
        <Glass key={key} className="card" delay={mi * 0.05}>
          <div className="row between"><strong>{monthName(key)}</strong><span className="muted small">{list.length} snap{list.length === 1 ? '' : 's'}</span></div>
          <div className="jar-grid">
            {list.map((s) => (
              <button key={s.id} className="jar-item" onClick={() => setOpen(s)} aria-label={`Snap from ${nameOf(couple, s.author)}`}>
                <SnapMedia snap={s} now={now} thumb />
                {s.kind === 'video' ? <span className="jar-badge"><Video size={12} /></span> : s.kind === 'voice' ? <span className="jar-badge"><Music size={12} /></span> : null}
              </button>
            ))}
          </div>
        </Glass>
      ))}
      <Sheet open={Boolean(open)} onClose={() => setOpen(null)} title={open ? `${nameOf(couple, open.author)} · ${new Date(open.createdAt).toLocaleDateString()}` : ''}>
        {open ? <>{open.dare ? <p className="small">{open.dare.prompt}</p> : null}<SnapMedia snap={open} now={now} sound /></> : null}
      </Sheet>
    </div>
  );
}
