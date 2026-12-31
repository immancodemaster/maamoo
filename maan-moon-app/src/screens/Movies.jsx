import { useEffect, useState } from 'react';
import { CalendarClock, Clapperboard, Download, Plus, Radio, Square, Trash2, Users } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { addVideo, answerMovie, backToLibrary, cancelMovie, deleteMovie, endMovie, isLibrary, isOpen, MODES, needsMyAnswer, startsLater, suggestTime, watchAt, watchNow } from '../lib/movies.js';
import { checkVideo, stopUpload, videoUrl } from '../lib/movieUpload.js';
import { UploadBox, VideoInput, uploadFor } from './MovieUpload.jsx';
import { syncReminders } from '../lib/movieReminders.js';
import { Button, EmptyState, Field, Glass, IconButton, PageHeader, Pill, Segmented, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import MovieRoom from './MovieRoom.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';

const pad = (n) => String(n).padStart(2, '0');
const toInput = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Tonight 9 PM, or an hour from now when it's already past that.
function defaultStart(now = Date.now()) {
  const d = new Date(now);
  d.setHours(21, 0, 0, 0);
  return d.getTime() > now ? d.getTime() : now + 3600000;
}

function whenText(startAt) {
  if (!startAt) return 'Now, when you are both ready';
  const d = new Date(startAt);
  const day = d.toDateString() === new Date().toDateString() ? 'Today' : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

function useNow(ms) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(id); }, [ms]);
  return now;
}

function untilText(startAt, now) {
  const m = Math.ceil((startAt - now) / 60000);
  if (m <= 0) return 'Now';
  return m < 60 ? `in ${m} min` : m < 1440 ? `in ${Math.floor(m / 60)}h ${m % 60}m` : `in ${Math.floor(m / 1440)} days`;
}

function WhenPicker({ value, onChange }) {
  return (
    <>
      <Segmented value={value.now ? 'now' : 'time'} onChange={(v) => onChange({ ...value, now: v === 'now' })} options={[{ value: 'time', label: 'Set a time' }, { value: 'now', label: 'Now' }]} />
      {value.now
        ? <p className="muted small">Starts 5 seconds after you are both ready.</p>
        : <Field label="When"><input type="datetime-local" value={value.at} min={toInput(Date.now())} onChange={(e) => onChange({ ...value, at: e.target.value })} /></Field>}
    </>
  );
}

function readWhen(when) {
  if (when.now) return null;
  const ts = new Date(when.at).getTime();
  if (!Number.isFinite(ts)) throw new Error('Pick a time.');
  return ts;
}

const freshWhen = (startAt) => ({ now: false, at: toInput(startAt || defaultStart()) });

// Add a video to the list: title + file. Watching (now or at a time) is picked later on its card.
function AddVideoForm({ onDone }) {
  const { couple, me } = useMaamoo();
  const run = useRunner();
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    const ok = await run(async () => {
      checkVideo(file);
      const id = await addVideo(couple.id, me, title);
      uploadFor(couple.id, id, me, file).catch(() => {}); // the card shows a failed upload
    }, { ok: 'Upload started' });
    setBusy(false);
    if (ok) onDone();
  };

  return (
    <div className="stack">
      <p className="row tight small muted">Add a video <InfoTip title="Adding a video">Upload once. Then pick Download, Live stream or Watch together on its card. Upload on Wi-Fi. The video stays until one of you deletes it.</InfoTip></p>
      <Field label="Title"><input value={title} maxLength={80} placeholder="Movie name" onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Video" hint="MP4, up to 2 GB"><VideoInput file={file} onFile={setFile} /></Field>
      <label className="check"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} /><span>This is my own video, or I have permission to share it</span></label>
      <Button disabled={busy || !title.trim() || !file || !own} onClick={send}>Upload</Button>
    </div>
  );
}

// An uploaded video in the list: Download, Live stream (together, now), Watch together (at a time).
function VideoCard({ movie, onPlan }) {
  const { couple, me, actions, openMovie } = useMaamoo();
  const run = useRunner();
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  const ready = Boolean(movie.video);
  useEffect(() => {
    if (!ready) return undefined;
    let off = false;
    videoUrl(couple.id, movie.id).then((u) => { if (!off) setUrl(u); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [ready, couple.id, movie.id]);

  const live = () => run(async () => {
    if (!await watchNow(couple.id, movie.id, me)) return false;
    await actions.movieNotice('Live now 🔴', `"${movie.title}" has started. Join now.`);
    openMovie(movie.id);
    return true;
  });
  const remove = () => { if (window.confirm(`Delete "${movie.title}"? The video will be removed.`)) run(() => deleteMovie(couple.id, movie.id, movie.mode), { ok: 'Deleted' }); };

  return (
    <Glass className="card">
      <div className="row between"><h3>{movie.title}</h3><IconButton label={`Delete ${movie.title}`} className="danger" onClick={remove}><Trash2 size={16} /></IconButton></div>
      {!ready ? <UploadBox movie={movie} /> : (
        <div className="stack">
          {failed ? <p className="error small">This video can't be opened right now. Check your internet, or try again later.</p> : null}
          <Button disabled={failed} onClick={live}><Radio size={16} /> Live stream</Button>
          <div className="row">
          <Button variant="dark" className="grow" disabled={failed} onClick={() => onPlan(movie)}><Users size={16} /> Watch together</Button>
          {url ? <a className="btn btn-ghost grow" href={url} download target="_blank" rel="noreferrer"><Download size={16} /> Download</a> : <Button variant="ghost" className="grow" disabled><Download size={16} /> Download</Button>}
          </div>
        </div>
      )}
    </Glass>
  );
}

// Watch together: pick a time. At that time it starts and runs, even if one of you is late.
function WatchTogetherSheet({ movie, onClose }) {
  const { couple, me, actions, movies } = useMaamoo();
  const run = useRunner();
  const [at, setAt] = useState(() => toInput(defaultStart()));
  const send = async () => {
    const ok = await run(async () => {
      const startAt = new Date(at).getTime();
      if (!await watchAt(couple.id, movie.id, me, startAt)) return false;
      await actions.movieNotice('Movie night set 🍿', `"${movie.title}" · ${whenText(startAt)}`);
      syncReminders(movies.map((m) => (m.id === movie.id ? { ...m, status: 'accepted', startAt, play: null } : m)), { ask: true });
      return true;
    }, { ok: 'Time set. You both get a reminder.' });
    if (ok) onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Watch together">
      <p className="row tight small muted">Pick a time <InfoTip title="Watch together">At this time the movie starts for both of you. If one of you is late, they join where it is playing. Pause and rewind work for both.</InfoTip></p>
      <Field label="When"><input type="datetime-local" value={at} min={toInput(Date.now())} onChange={(e) => setAt(e.target.value)} /></Field>
      <Button onClick={send}>Set time</Button>
    </Sheet>
  );
}

// A planned or playing uploaded video.
function UploadPlanCard({ movie }) {
  const { couple, me, actions, openMovie } = useMaamoo();
  const run = useRunner();
  const now = useNow(20000);
  const later = startsLater(movie, now);
  const cancel = () => run(async () => {
    if (!await backToLibrary(couple.id, movie.id, me)) return false;
    await actions.movieNotice('Movie Night cancel', `"${movie.title}" plan cancelled`);
    return true;
  }, { ok: 'Cancelled' });
  const stop = () => {
    if (!window.confirm(`Stop "${movie.title}" for both? The video stays in your list.`)) return;
    run(async () => {
      if (!await endMovie(couple.id, movie.id, me)) return false;
      await actions.movieNotice('Stopped ⏹', `"${movie.title}" was stopped`);
      return true;
    }, { ok: 'Stopped' });
  };
  return (
    <Glass className="card" tone={later ? '' : 'butter'}>
      <div className="row between"><h3>{movie.title}</h3>{later && movie.startAt ? <span className="small muted">{untilText(movie.startAt, now)}</span> : null}</div>
      <p className="row tight small"><CalendarClock size={16} /> {later && movie.startAt ? whenText(movie.startAt) : 'Live now 🔴'}</p>
      <Button onClick={() => openMovie(movie.id)}>Open</Button>
      {later ? <Button variant="ghost" className="sm" onClick={cancel}>Cancel plan</Button> : <Button variant="danger-ghost" className="sm" onClick={stop}><Square size={14} /> Stop</Button>}
    </Glass>
  );
}

function PlanCard({ movie, onTime }) {
  const { couple, me, partner, actions, openMovie, movies } = useMaamoo();
  const run = useRunner();
  const now = useNow(20000);
  const mine = needsMyAnswer(movie, me);
  const them = nameOf(couple, partner);
  const accepted = movie.status === 'accepted';

  const answer = (yes) => run(async () => {
    const done = await answerMovie(couple.id, movie.id, me, yes);
    if (!done) return false;
    await actions.movieNotice(yes ? 'Movie night confirmed 🎬' : 'Not today 🙈', `"${movie.title}" ${yes ? 'is on' : 'another day'}`);
    if (yes) syncReminders(movies.map((m) => (m.id === movie.id ? { ...m, status: 'accepted' } : m)), { ask: true });
    return true;
  }, { ok: yes ? 'Confirmed 🍿' : 'Solliyachu', celebrate: yes });

  const cancel = () => run(async () => {
    if (!await cancelMovie(couple.id, movie.id)) return false;
    stopUpload(movie.id);
    await actions.movieNotice('Movie Night cancel', `"${movie.title}" cancelled`);
    return true;
  }, { ok: 'Cancelled' });

  return (
    <Glass className="card" tone={mine ? 'butter' : ''}>
      <div className="row between"><Pill tone="lilac">{MODES[movie.mode].emoji} {MODES[movie.mode].label}</Pill>{movie.startAt && accepted && !movie.play ? <span className="small muted">{untilText(movie.startAt, now)}</span> : null}</div>
      <h3>{movie.title}</h3>
      <p className="row tight small"><CalendarClock size={16} /> {movie.play && !startsLater(movie, now) ? 'Playing' : whenText(movie.startAt)}</p>
      {mine ? <p className="small">{them} kekuraanga: sendhu paklama?</p> : null}
      {movie.status === 'invited' && !mine ? <p className="small muted">{them} badhil ku wait pannurom…</p> : null}
      {mine ? <div className="row"><Button className="grow" onClick={() => answer(true)}>Paakalam!</Button><Button variant="ghost" onClick={() => answer(false)}>Vendam</Button></div> : null}
      {movie.mode === 'upload' && !movie.video ? <UploadBox movie={movie} /> : null}
      {accepted ? <Button onClick={() => openMovie(movie.id)}>Open</Button> : null}
      {!movie.play ? (
        <div className="row">
          <Button variant="ghost" className="grow sm" onClick={() => onTime(movie)}>Other time</Button>
          {!mine ? <Button variant="ghost" className="sm" onClick={cancel}>Cancel</Button> : null}
        </div>
      ) : null}
    </Glass>
  );
}

function TimeSheet({ movie, onClose }) {
  const { couple, me, actions } = useMaamoo();
  const run = useRunner();
  const [when, setWhen] = useState(() => freshWhen(movie.startAt > Date.now() ? movie.startAt : 0));
  const send = async () => {
    const ok = await run(async () => {
      const startAt = readWhen(when);
      if (!await suggestTime(couple.id, movie.id, me, startAt)) return false;
      await actions.movieNotice('How about another time? ⏰', `"${movie.title}" · ${whenText(startAt)}`);
      return true;
    }, { ok: 'New time sent' });
    if (ok) onClose();
  };
  return <Sheet open onClose={onClose} title="Another time"><WhenPicker value={when} onChange={setWhen} /><Button onClick={send}>Suggest</Button></Sheet>;
}

export default function Movies({ onBack }) {
  const { couple, movies, moviesError, movieOpen, setMovieOpen, openMovie } = useMaamoo();
  useEffect(() => { markMoviesSeen(); }, []);
  const run = useRunner();
  const [asking, setAsking] = useState(false);
  const [timeFor, setTimeFor] = useState(null);
  const [planFor, setPlanFor] = useState(null);
  const current = movies.find((m) => m.id === movieOpen && ['accepted', 'ended'].includes(m.status));
  if (current) return <MovieRoom key={current.id} movie={current} onBack={() => setMovieOpen(null)} />;

  const open = movies.filter(isOpen).sort((a, b) => (a.startAt || 0) - (b.startAt || 0));
  const library = movies.filter(isLibrary);
  const past = movies.filter((m) => m.status === 'ended');
  return (
    <div className="screen">
      <PageHeader title="Movie Night" subtitle="Watch together, even far apart" onBack={onBack} right={<IconButton label="Video upload" onClick={() => setAsking(true)}><Plus size={20} /></IconButton>} />
      {moviesError ? <p className="error">Could not load Movie Night. Check your internet.</p> : null}
      {open.map((m) => (m.mode === 'upload' ? <UploadPlanCard key={m.id} movie={m} /> : <PlanCard key={m.id} movie={m} onTime={setTimeFor} />))}
      {library.map((m) => <VideoCard key={m.id} movie={m} onPlan={setPlanFor} />)}
      {!open.length && !library.length ? <EmptyState emoji="🍿" title="No videos yet" text="Upload a video, then watch it live or at a set time." action={<Button onClick={() => setAsking(true)}><Plus size={16} /> Video upload</Button>} /> : null}
      {past.length ? (
        <Glass className="card">
          <h2 className="section-title">Watched</h2>
          <ul className="history">
            {past.map((m) => (
              <li key={m.id}>
                <button className="movie-past grow" onClick={() => openMovie(m.id)}><strong>{m.title}</strong><span className="muted small">{new Date(m.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short' })} · comments paaru</span></button>
                <IconButton label={`Delete ${m.title}`} className="danger" onClick={() => run(() => deleteMovie(couple.id, m.id, m.mode), { ok: 'Deleted' })}><Trash2 size={16} /></IconButton>
              </li>
            ))}
          </ul>
        </Glass>
      ) : null}
      <Sheet open={asking} onClose={() => setAsking(false)} title="Video upload"><AddVideoForm onDone={() => setAsking(false)} /></Sheet>
      {timeFor ? <TimeSheet movie={timeFor} onClose={() => setTimeFor(null)} /> : null}
      {planFor ? <WatchTogetherSheet movie={planFor} onClose={() => setPlanFor(null)} /> : null}
    </div>
  );
}

// The next thing that needs attention: an invite for me first, then the nearest plan.
function nextMovie(movies, me) {
  const open = movies.filter(isOpen);
  return open.find((m) => needsMyAnswer(m, me)) || open.filter((m) => m.status === 'accepted').sort((a, b) => (a.startAt || 0) - (b.startAt || 0))[0] || open[0];
}

// A red "New" on the home card until Movie Night is opened once on this phone.
const NEW_KEY = 'maamoo.movieNightSeen.v2';
const seenMovies = () => { try { return localStorage.getItem(NEW_KEY) === '1'; } catch { return true; } };
const markMoviesSeen = () => { try { localStorage.setItem(NEW_KEY, '1'); } catch { /* private mode */ } };

export function MovieHomeCard({ delay = 0 }) {
  const { couple, me, partner, movies, go, openMovie } = useMaamoo();
  const now = useNow(20000);
  const m = nextMovie(movies, me);
  const line = !m ? 'Watch a movie together'
    : needsMyAnswer(m, me) ? `${nameOf(couple, partner)} asks: watch "${m.title}"?`
      : m.status === 'invited' ? `"${m.title}" · waiting for reply`
        : startsLater(m, now) ? `"${m.title}" · ${untilText(m.startAt || m.play.at, now)}`
          : m.play ? `"${m.title}" is playing. Join now.`
          : `"${m.title}" · ${m.startAt ? untilText(m.startAt, now) : 'starts when you are both ready'}`;
  return (
    <button className={`glass ${m && needsMyAnswer(m, me) ? 'glass-butter' : ''} movie-home pop-in`} style={{ animationDelay: `${delay}s` }} onClick={() => (m?.status === 'accepted' ? openMovie(m.id) : go('movies'))}>
      <span className="action-ic"><Clapperboard size={18} /></span>
      <span className="grow"><strong>Movie Night</strong><span className="small muted">{line}</span></span>
      {!seenMovies() ? <span className="new-badge">New</span> : null}
    </button>
  );
}

// Shown over any screen from 5 minutes before the start, so nobody misses it while the app is open.
export function MovieBanner() {
  const { movies, openMovie } = useMaamoo();
  const now = useNow(5000);
  const m = movies.find((x) => x.status === 'accepted' && x.startAt && x.startAt - now < 5 * 60000 && now - x.startAt < 30 * 60000);
  if (!m) return null;
  return <button className="movie-banner" onClick={() => openMovie(m.id)}>🍿 <span className="grow">{m.title} · {m.startAt > now ? untilText(m.startAt, now) : 'has started'}</span><b>Open</b></button>;
}
