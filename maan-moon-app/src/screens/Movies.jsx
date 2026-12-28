import { useEffect, useState } from 'react';
import { CalendarClock, Clapperboard, Download, Plus, Radio, Square, Trash2, Users } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { addVideo, answerMovie, backToLibrary, cancelMovie, deleteMovie, endMovie, isLibrary, isOpen, MODES, needsMyAnswer, startsLater, suggestTime, watchAt, watchNow } from '../lib/movies.js';
import { checkVideo, stopUpload, videoUrl } from '../lib/movieUpload.js';
import { UploadBox, VideoInput, uploadFor } from './MovieUpload.jsx';
import { syncReminders } from '../lib/movieReminders.js';
import { Button, EmptyState, Field, Glass, IconButton, PageHeader, Pill, Segmented, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import MovieRoom from './MovieRoom.jsx';

const pad = (n) => String(n).padStart(2, '0');
const toInput = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Tonight 9 PM, or an hour from now when it's already past that.
function defaultStart(now = Date.now()) {
  const d = new Date(now);
  d.setHours(21, 0, 0, 0);
  return d.getTime() > now ? d.getTime() : now + 3600000;
}

function whenText(startAt) {
  if (!startAt) return 'Ippove, rendu perum ready aana udane';
  const d = new Date(startAt);
  const day = d.toDateString() === new Date().toDateString() ? 'Innaiku' : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

function useNow(ms) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(id); }, [ms]);
  return now;
}

function untilText(startAt, now) {
  const m = Math.ceil((startAt - now) / 60000);
  if (m <= 0) return 'Time aagiduchu!';
  return m < 60 ? `${m} nimisham iruku` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m iruku` : `${Math.floor(m / 1440)} naal iruku`;
}

function WhenPicker({ value, onChange }) {
  return (
    <>
      <Segmented value={value.now ? 'now' : 'time'} onChange={(v) => onChange({ ...value, now: v === 'now' })} options={[{ value: 'time', label: 'Time fix' }, { value: 'now', label: 'Ippove' }]} />
      {value.now
        ? <p className="muted small">Rendu perum Ready thotta 5 second la start aagum.</p>
        : <Field label="Eppo?"><input type="datetime-local" value={value.at} min={toInput(Date.now())} onChange={(e) => onChange({ ...value, at: e.target.value })} /></Field>}
    </>
  );
}

function readWhen(when) {
  if (when.now) return null;
  const ts = new Date(when.at).getTime();
  if (!Number.isFinite(ts)) throw new Error('Time podunga.');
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
    }, { ok: 'Upload start aagiduchu. App ah open la vainga.' });
    setBusy(false);
    if (ok) onDone();
  };

  return (
    <div className="stack">
      <p className="muted small">{MODES.upload.emoji} Video upload pannunga. Apram Download, Live stream, illa Watch together, unga choice.</p>
      <Field label="Video peru"><input value={title} maxLength={80} placeholder="Enna video?" onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Video" hint="MP4, 2 GB varaikum"><VideoInput file={file} onFile={setFile} /></Field>
      <label className="check"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} /><span>Idhu en sondha video, illa share panna enakku permission iruku. Cinema padam illa.</span></label>
      <p className="muted small">Wi-Fi la upload pannunga, mudiyura varaikum app ah open la vainga. Neenga delete pannura varaikum video irukkum.</p>
      <Button disabled={busy || !title.trim() || !file || !own} onClick={send}>Upload pannu</Button>
    </div>
  );
}

// An uploaded video in the list: Download, Live stream (together, now), Watch together (at a time).
function VideoCard({ movie, onPlan }) {
  const { couple, me, actions, openMovie } = useMaamoo();
  const run = useRunner();
  const [url, setUrl] = useState(null);
  const ready = Boolean(movie.video);
  useEffect(() => {
    if (!ready) return undefined;
    let off = false;
    videoUrl(couple.id, movie.id).then((u) => { if (!off) setUrl(u); }).catch(() => {});
    return () => { off = true; };
  }, [ready, couple.id, movie.id]);

  const live = () => run(async () => {
    if (!await watchNow(couple.id, movie.id, me)) return false;
    await actions.movieNotice('Live ah paakalam 🔴', `"${movie.title}" ippo start aaguthu, ulla vaanga!`);
    openMovie(movie.id);
    return true;
  });
  const remove = () => { if (window.confirm(`"${movie.title}" delete pannanuma? Video poidum.`)) run(() => deleteMovie(couple.id, movie.id, movie.mode), { ok: 'Delete aagiduchu' }); };

  return (
    <Glass className="card">
      <div className="row between"><h3>{movie.title}</h3><IconButton label={`Delete ${movie.title}`} className="danger" onClick={remove}><Trash2 size={16} /></IconButton></div>
      {!ready ? <UploadBox movie={movie} /> : (
        <div className="row wrap">
          {url ? <a className="btn btn-ghost grow" href={url} download target="_blank" rel="noreferrer"><Download size={16} /> Download</a> : <Button variant="ghost" className="grow" disabled><Download size={16} /> Download</Button>}
          <Button className="grow" onClick={live}><Radio size={16} /> Live stream</Button>
          <Button variant="dark" className="grow" onClick={() => onPlan(movie)}><Users size={16} /> Watch together</Button>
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
      await actions.movieNotice('Movie Night fix 🍿', `"${movie.title}" · ${whenText(startAt)}`);
      syncReminders(movies.map((m) => (m.id === movie.id ? { ...m, status: 'accepted', startAt, play: null } : m)), { ask: true });
      return true;
    }, { ok: 'Time fix aagiduchu. Andha time ku notification varum.' });
    if (ok) onClose();
  };
  return (
    <Sheet open onClose={onClose} title="Watch together">
      <p className="muted small">Andha time ku padam start aagi odum. Yaaru late-aa vandhaalum odura idathula irundhu paappaanga. Pause, rewind rendu perukum.</p>
      <Field label="Eppo?"><input type="datetime-local" value={at} min={toInput(Date.now())} onChange={(e) => setAt(e.target.value)} /></Field>
      <Button onClick={send}>Time fix pannu</Button>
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
    await actions.movieNotice('Movie Night cancel', `"${movie.title}" plan cancel pannitaanga`);
    return true;
  }, { ok: 'Cancel aagiduchu' });
  const stop = () => {
    if (!window.confirm(`"${movie.title}" live ah stop pannanuma? Rendu perukum nikkum, video list la irukum.`)) return;
    run(async () => {
      if (!await endMovie(couple.id, movie.id, me)) return false;
      await actions.movieNotice('Live stop ⏹', `"${movie.title}" live ah stop pannitaanga`);
      return true;
    }, { ok: 'Live stop aagiduchu' });
  };
  return (
    <Glass className="card" tone={later ? '' : 'butter'}>
      <div className="row between"><h3>{movie.title}</h3>{later && movie.startAt ? <span className="small muted">{untilText(movie.startAt, now)}</span> : null}</div>
      <p className="row tight small"><CalendarClock size={16} /> {later && movie.startAt ? whenText(movie.startAt) : 'Odikitu iruku 🔴'}</p>
      <Button onClick={() => openMovie(movie.id)}>Ulla po 🎬</Button>
      {later ? <Button variant="ghost" className="sm" onClick={cancel}>Plan cancel</Button> : <Button variant="danger-ghost" className="sm" onClick={stop}><Square size={14} /> Live stop</Button>}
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
    await actions.movieNotice(yes ? 'Movie Night confirm! 🎬' : 'Innaiku vendam 🙈', `"${movie.title}" ${yes ? 'paakalam!' : 'vera naal paakalam'}`);
    if (yes) syncReminders(movies.map((m) => (m.id === movie.id ? { ...m, status: 'accepted' } : m)), { ask: true });
    return true;
  }, { ok: yes ? 'Confirm! Popcorn ready pannunga 🍿' : 'Solliyachu', celebrate: yes });

  const cancel = () => run(async () => {
    if (!await cancelMovie(couple.id, movie.id)) return false;
    stopUpload(movie.id);
    await actions.movieNotice('Movie Night cancel', `"${movie.title}" cancel pannitaanga`);
    return true;
  }, { ok: 'Cancel aagiduchu' });

  return (
    <Glass className="card" tone={mine ? 'butter' : ''}>
      <div className="row between"><Pill tone="lilac">{MODES[movie.mode].emoji} {MODES[movie.mode].label}</Pill>{movie.startAt && accepted && !movie.play ? <span className="small muted">{untilText(movie.startAt, now)}</span> : null}</div>
      <h3>{movie.title}</h3>
      <p className="row tight small"><CalendarClock size={16} /> {movie.play && !startsLater(movie, now) ? 'Odikitu iruku' : whenText(movie.startAt)}</p>
      {mine ? <p className="small">{them} kekuraanga: sendhu paklama?</p> : null}
      {movie.status === 'invited' && !mine ? <p className="small muted">{them} badhil ku wait pannurom…</p> : null}
      {mine ? <div className="row"><Button className="grow" onClick={() => answer(true)}>Paakalam!</Button><Button variant="ghost" onClick={() => answer(false)}>Vendam</Button></div> : null}
      {movie.mode === 'upload' && !movie.video ? <UploadBox movie={movie} /> : null}
      {accepted ? <Button onClick={() => openMovie(movie.id)}>Ulla po 🎬</Button> : null}
      {!movie.play ? (
        <div className="row">
          <Button variant="ghost" className="grow sm" onClick={() => onTime(movie)}>Vera time</Button>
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
      await actions.movieNotice('Vera time ok va? ⏰', `"${movie.title}" · ${whenText(startAt)}`);
      return true;
    }, { ok: 'Pudhu time anupiyachu' });
    if (ok) onClose();
  };
  return <Sheet open onClose={onClose} title="Vera time"><WhenPicker value={when} onChange={setWhen} /><Button onClick={send}>Idhu ok va nu kelu</Button></Sheet>;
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
      <PageHeader title="Movie Night" subtitle="Thooramaa irundhaalum sendhu paakalam" onBack={onBack} right={<IconButton label="Video upload" onClick={() => setAsking(true)}><Plus size={20} /></IconButton>} />
      {moviesError ? <p className="error">Movie Night load aagala. Net check pannitu thirumba open pannunga.</p> : null}
      {open.map((m) => (m.mode === 'upload' ? <UploadPlanCard key={m.id} movie={m} /> : <PlanCard key={m.id} movie={m} onTime={setTimeFor} />))}
      {library.map((m) => <VideoCard key={m.id} movie={m} onPlan={setPlanFor} />)}
      {!open.length && !library.length ? <EmptyState emoji="🍿" title="Innum video illa" text="Oru video upload pannunga. Live-aa illa oru time fix panni rendu perum sendhu paakalam." action={<Button onClick={() => setAsking(true)}><Plus size={16} /> Video upload</Button>} /> : null}
      {past.length ? (
        <Glass className="card">
          <h2 className="section-title">Sendhu paathadhu</h2>
          <ul className="history">
            {past.map((m) => (
              <li key={m.id}>
                <button className="movie-past grow" onClick={() => openMovie(m.id)}><strong>{m.title}</strong><span className="muted small">{new Date(m.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short' })} · comments paaru</span></button>
                <IconButton label={`Delete ${m.title}`} className="danger" onClick={() => run(() => deleteMovie(couple.id, m.id, m.mode), { ok: 'Delete aagiduchu' })}><Trash2 size={16} /></IconButton>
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
  const line = !m ? 'Sendhu oru padam paklama?'
    : needsMyAnswer(m, me) ? `${nameOf(couple, partner)} kekuraanga: "${m.title}" paklama?`
      : m.status === 'invited' ? `"${m.title}" · badhil ku waiting`
        : startsLater(m, now) ? `"${m.title}" · ${untilText(m.startAt || m.play.at, now)}`
          : m.play ? `"${m.title}" odikitu iruku, ulla vaa!`
          : `"${m.title}" · ${m.startAt ? untilText(m.startAt, now) : 'ready aana udane start'}`;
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
  return <button className="movie-banner" onClick={() => openMovie(m.id)}>🍿 <span className="grow">{m.title} · {m.startAt > now ? untilText(m.startAt, now) : 'start aagiduchu'}</span><b>Ulla po</b></button>;
}
