import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileVideo, Gauge, Maximize, Pause, Play, RotateCcw, RotateCw, Send, Trash2 } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import {
  addNote, deleteNote, endMovie, formatTime, isWatching, MAX_NOTE, MODES, parseTime, RATES, REACTIONS, saveViewer, sendPlay, serverNow, setReady,
  splitTimestamps, syncClock, targetAt, watchNotes, watchViewer
} from '../lib/movies.js';
import { videoUrl } from '../lib/movieUpload.js';
import { UploadBox } from './MovieUpload.jsx';
import { SyncEngine } from '../lib/movieSync.js';
import { filePlayer, ottPlayer, youtubePlayer } from '../lib/moviePlayers.js';
import { Button, buzz, Glass, PageHeader, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import { Capacitor } from '@capacitor/core';
import { controlsVisible, HIDE_AFTER_MS, isImmersive } from '../lib/immersive.js';

const TICK_MS = 500;
const HEARTBEAT_MS = 30000;
const LONG_FILM_S = 5 * 3600; // without a known length, past this nobody is still watching
const REWARD_AFTER_S = 600;

export default function MovieRoom({ movie, onBack }) {
  const { couple, me, partner, uid, actions, toast, celebrate } = useMaamoo();
  const run = useRunner();
  const live = movie.status === 'accepted';
  const isVideo = movie.mode === 'file' || movie.mode === 'upload'; // our own <video>, not YouTube or OTT
  const them = nameOf(couple, partner);

  const stageRef = useRef(null);
  const holderRef = useRef(null);
  const videoRef = useRef(null);
  const engineRef = useRef(null);
  const [fileUrl, setFileUrl] = useState(null);
  const [playerReady, setPlayerReady] = useState(movie.mode === 'ott');
  const [problem, setProblem] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [joined, setJoined] = useState(false);
  const [clockReady, setClockReady] = useState(false);
  const [theirs, setTheirs] = useState(null);
  const [mine, setMine] = useState(null);
  const [notes, setNotes] = useState([]);
  const [floats, setFloats] = useState([]);
  // Full-screen watching (sideways phone or full-screen button): video fills, controls hide till a touch.
  const readScreen = () => ({ fullscreen: Boolean(document.fullscreenElement), width: window.innerWidth, height: window.innerHeight });
  const [screenNow, setScreenNow] = useState(readScreen);
  const [lastTouch, setLastTouch] = useState(Date.now());
  const [, setTick] = useState(0);
  useEffect(() => {
    const on = () => setScreenNow(readScreen());
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    document.addEventListener('fullscreenchange', on);
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on); document.removeEventListener('fullscreenchange', on); };
  }, []);
  const immersive = isImmersive(screenNow);
  const hideable = isVideo; // a YouTube frame swallows taps, so its controls stay
  useEffect(() => {
    document.body.classList.toggle('movie-immersive', immersive);
    return () => document.body.classList.remove('movie-immersive');
  }, [immersive]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    import('@capacitor/status-bar').then(({ StatusBar }) => (immersive ? StatusBar.hide() : StatusBar.show())).catch(() => {});
    return () => { import('@capacitor/status-bar').then(({ StatusBar }) => StatusBar.show()).catch(() => {}); };
  }, [immersive]);
  useEffect(() => {
    if (!immersive) return undefined;
    const t = setTimeout(() => setTick((n) => n + 1), HIDE_AFTER_MS + 50);
    return () => clearTimeout(t);
  }, [immersive, lastTouch]);
  const touch = () => setLastTouch(Date.now());
  const [sheet, setSheet] = useState(null);
  const [doneSeq, setDoneSeq] = useState(0);
  // What the screen shows about the film, refreshed twice a second.
  const [view, setView] = useState(() => ({ now: serverNow(), target: targetAt(movie.play, serverNow()), duration: 0, state: 'idle', by: null, seq: 0 }));

  // Latest values for timers and player callbacks.
  const latest = useRef({});
  useEffect(() => { latest.current = { joined, theirs, movie, live }; });

  const finish = useCallback(async (pos) => {
    const patch = await endMovie(couple.id, movie.id, me);
    if (!patch) return false;
    if (pos >= REWARD_AFTER_S) { await actions.rewardMovie(movie.title); celebrate(); }
    return true;
  }, [couple.id, movie.id, movie.title, me, actions, celebrate]);

  const reportMe = useCallback((extra = {}) => {
    const engine = engineRef.current;
    if (!engine || !latest.current.joined || !latest.current.live) return;
    const t = engine.target();
    const p = engine.player;
    const pos = Math.floor(p.ready ? p.time() : movie.mode === 'ott' && t.pos < LONG_FILM_S ? t.pos : 0);
    saveViewer(couple.id, movie.id, me, {
      away: document.hidden, buffering: p.ready && p.state() === 'buffering', dur: Math.round(p.ready ? p.duration() : 0),
      ...(pos > 0 ? { pos } : {}), ...extra
    }).catch(() => {});
  }, [couple.id, movie.id, movie.mode, me]);

  // ---------- player + sync engine ----------
  useEffect(() => {
    if (!live || (isVideo && !fileUrl)) return undefined;
    let engine = null;
    const on = {
      onReady: () => { setPlayerReady(true); setProblem(''); engine?.tick(true); },
      onError: (text) => { setPlayerReady(false); setProblem(text); },
      onBlocked: () => setBlocked(true),
      onState: (state) => {
        if (!latest.current.joined) return;
        if (state === 'playing') setBlocked(false);
        if (state === 'ended') finish(engine.player.duration()).catch(() => {});
        else engine.onPlayerState(state);
      }
    };
    const player = movie.mode === 'youtube' ? youtubePlayer(holderRef.current, movie.videoId, on)
      : isVideo ? filePlayer(videoRef.current, on) : ottPlayer();
    engine = new SyncEngine({
      player, now: serverNow, isHidden: () => document.hidden,
      send: (next) => sendPlay(couple.id, movie.id, me, next),
      onError: () => toast('Net illa, adhu partner ku pogala. Thirumba try pannunga.', 'error')
    });
    engineRef.current = engine;
    engine.play = latest.current.movie.play;
    return () => {
      // Leaving with nobody else watching: hold the film where it is.
      const alone = !isWatching(latest.current.theirs, serverNow());
      if (latest.current.joined && alone && latest.current.live && engine.target().playing) engine.command({ playing: false });
      player.destroy();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [live, movie.id, movie.mode, isVideo, movie.videoId, fileUrl, couple.id, me, toast, finish]);

  useEffect(() => { if (joined) engineRef.current?.setPlay(movie.play); else if (engineRef.current) engineRef.current.play = movie.play; }, [movie.play, joined, fileUrl]);
  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);

  useEffect(() => {
    if (!live) return undefined;
    let last = '';
    const id = window.setInterval(() => {
      const engine = engineRef.current;
      const now = serverNow();
      if (engine && latest.current.joined) engine.tick();
      const p = engine?.player;
      const play = engine?.desired || latest.current.movie.play;
      const state = p?.ready ? p.state() : 'idle';
      setView({ now, target: targetAt(play, now), duration: p?.ready ? p.duration() : 0, state, by: play?.by || null, seq: play?.seq || 0 });
      const key = state === 'buffering' ? 'buffering' : 'ok';
      if (key !== last) { last = key; reportMe(); }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [live, reportMe]);

  const uploaded = movie.mode === 'upload' && Boolean(movie.video);
  useEffect(() => {
    if (!uploaded) return undefined;
    let off = false;
    videoUrl(couple.id, movie.id).then((url) => { if (!off) setFileUrl(url); }).catch(() => { if (!off) setProblem('Video open aagala. Net check pannitu thirumba ulla vaanga.'); });
    return () => { off = true; };
  }, [uploaded, couple.id, movie.id]);

  // ---------- clock, partner, comments ----------
  useEffect(() => {
    if (!live) return undefined;
    let off = false;
    const sync = () => syncClock(couple.id, movie.id, me).then(() => { if (!off) setClockReady(true); }).catch((e) => { console.warn('movie clock', e); if (!off) window.setTimeout(() => { if (!off) sync(); }, 5000); });
    sync();
    return () => { off = true; };
  }, [live, couple.id, movie.id, me]);

  useEffect(() => watchViewer(couple.id, movie.id, partner, setTheirs), [couple.id, movie.id, partner]);
  useEffect(() => watchViewer(couple.id, movie.id, me, setMine), [couple.id, movie.id, me]);

  const seenNotes = useRef(null);
  useEffect(() => watchNotes(couple.id, movie.id, (list) => {
    const seen = seenNotes.current;
    if (seen) {
      const fresh = list.filter((n) => n.kind === 'reaction' && !seen.has(n.id)).map((n) => ({ id: n.id, text: n.text, x: 8 + Math.random() * 78 }));
      if (fresh.length) {
        setFloats((f) => [...f, ...fresh].slice(-12));
        window.setTimeout(() => setFloats((f) => f.filter((x) => !fresh.some((y) => y.id === x.id))), 3000);
      }
    }
    seenNotes.current = new Set(list.map((n) => n.id));
    setNotes(list);
  }, () => toast('Comments load aagala.', 'error')), [couple.id, movie.id, toast]);

  // ---------- "I'm here" for the other person ----------
  useEffect(() => {
    if (!joined || !live) return undefined;
    reportMe();
    const id = window.setInterval(() => reportMe(), HEARTBEAT_MS);
    const onVis = () => { reportMe(); if (!document.hidden) engineRef.current?.tick(true); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      saveViewer(couple.id, movie.id, me, { away: true }).catch(() => {});
    };
  }, [joined, live, reportMe, couple.id, movie.id, me]);

  // Keep the screen on while watching.
  useEffect(() => {
    if (!joined || !live || !navigator.wakeLock) return undefined;
    let lock = null;
    let off = false;
    const get = () => { if (!document.hidden) navigator.wakeLock.request('screen').then((l) => { if (off) l.release(); else lock = l; }).catch(() => {}); };
    get();
    document.addEventListener('visibilitychange', get);
    return () => { off = true; document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}); };
  }, [joined, live]);

  // OTT: the partner pressed something, so this phone has to tell me loudly.
  const { target, duration } = view;
  const askMe = movie.mode === 'ott' && live && joined && target.started && view.seq > doneSeq && (view.by !== me || view.seq === 1);
  useEffect(() => { if (askMe) { buzz('heavy'); navigator.vibrate?.([200, 100, 200]); } }, [askMe, view.seq]);

  // ---------- my buttons ----------
  const command = (patch) => { buzz(); engineRef.current?.command(patch); };
  const jump = (s) => command({ pos: Math.max(0, (engineRef.current?.target().pos || 0) + s) });
  const join = () => run(async () => {
    const engine = engineRef.current;
    if (!movie.play && engine?.player.ready) engine.act(() => engine.player.unlock(), 1000);
    setJoined(true);
    await setReady(couple.id, movie.id, me);
    return true;
  });
  const pickFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPlayerReady(false); setProblem(''); setFileUrl(URL.createObjectURL(file));
  };
  const fullscreen = async () => {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    try { await stageRef.current.requestFullscreen(); await window.screen.orientation?.lock?.('landscape'); } catch { /* not supported here */ }
  };
  const react = (emoji) => addNote(couple.id, movie.id, me, uid, { kind: 'reaction', text: emoji, t: target.started ? target.pos : null }).catch(() => toast('Anupa mudiyala.', 'error'));

  const over = target.started && target.playing && target.pos >= (duration ? duration + 5 : LONG_FILM_S);
  const resumeAt = Math.max(mine?.pos || 0, theirs?.pos || 0);
  const theyWatch = isWatching(theirs, view.now);
  const lengthsDiffer = movie.mode === 'file' && theirs?.dur > 0 && duration > 0 && Math.abs(theirs.dur - duration) > 3;
  const canControl = live && joined && target.started && !over;

  const status = !target.started
    ? target.startsIn != null
      ? target.startsIn <= 10 ? `${Math.ceil(target.startsIn)}…` : `${formatTime(target.startsIn)} la start`
      : joined ? `${them} Ready thodanum, apo start aagum` : 'Ready thotta start aagum'
    : over ? 'Neram mudinjiduchu'
      : view.state === 'buffering' ? 'Net slow, load aaguthu…'
        : `${target.playing ? 'Odikitu iruku' : 'Pause'}${view.seq > 1 && view.by ? ` · ${view.by === me ? 'neenga' : nameOf(couple, view.by)}` : ''}`;
  const partnerLine = theyWatch ? (theirs.buffering ? `${them} ku load aaguthu` : `${them} inga irukaanga`) : movie.ready?.[partner] ? `${them} ippo inga illa` : `${them} innum varala`;

  return (
    <div className="screen movie-room">
      <PageHeader title={movie.title} subtitle={`${MODES[movie.mode].emoji} ${MODES[movie.mode].label}`} onBack={onBack} />

      {live ? (
        <>
          <div className={`movie-stage mode-${movie.mode} ${immersive ? 'immersive' : ''} ${controlsVisible({ immersive: immersive && hideable, playing: target.playing, lastTouch, now: Date.now() }) ? '' : 'bar-hidden'}`}
            ref={stageRef} onPointerDown={touch}>
            {movie.mode === 'youtube' ? <div className="movie-screen" ref={holderRef} /> : null}
            {isVideo ? (
              <div className="movie-screen">
                <video ref={videoRef} src={fileUrl || undefined} playsInline preload="auto" />
                {movie.mode === 'upload' && !playerReady ? <div className="movie-pick">{uploaded ? <strong>{problem ? '🙈' : 'Open aaguthu…'}</strong> : <UploadBox movie={movie} />}</div> : null}
                {movie.mode === 'file' && !playerReady ? (
                  <label className="movie-pick"><FileVideo size={30} /><strong>{fileUrl && !problem ? 'Open aaguthu…' : 'Unga phone la irukra padam file'}</strong><span className="tiny">Upload aagathu, phone la ye irukum</span><input type="file" accept="video/*,.mkv" onChange={pickFile} /></label>
                ) : null}
              </div>
            ) : null}
            {movie.mode === 'ott' ? (
              <div className={`movie-screen movie-clock ${askMe ? 'alert' : ''}`} aria-live="assertive">
                {askMe
                  ? <><strong>{target.playing ? '▶ Play pannunga' : '⏸ Pause pannunga'}</strong><span className="big">{formatTime(target.pos)}</span><Button variant="dark" onClick={() => setDoneSeq(view.seq)}>Panniten</Button></>
                  : <><span className="big">{target.started ? formatTime(target.pos) : target.startsIn != null ? formatTime(Math.ceil(target.startsIn)) : '🍿'}</span><span className="small">{target.started ? 'OTT la indha neram irukanum' : 'OTT app la padatha open panni 0:00 la vachukonga'}</span></>}
              </div>
            ) : null}

            <div className="movie-bar">
              <div className="movie-floats" aria-hidden="true">{floats.map((f) => <span key={f.id} style={{ left: `${f.x}%` }}>{f.text}</span>)}</div>
              <div className="row between small"><strong aria-live="polite">{status}</strong><span className="row tight"><span className={`dot ${theyWatch ? 'dot-on' : ''}`} />{partnerLine}</span></div>
              {canControl ? (
                <>
                  {duration ? <Scrubber pos={target.pos} duration={duration} onSeek={(pos) => command({ pos })} /> : null}
                  <div className="movie-controls">
                    <button aria-label="Speed" onClick={() => setSheet('rate')}><Gauge size={18} /><span className="tiny">{target.rate}x</span></button>
                    <button aria-label="10 second pinnadi" onClick={() => jump(-10)}><RotateCcw size={20} /></button>
                    <button className="main" aria-label={target.playing ? 'Pause' : 'Play'} onClick={() => command({ playing: !target.playing })}>{target.playing ? <Pause size={24} /> : <Play size={24} />}</button>
                    <button aria-label="10 second munnadi" onClick={() => jump(10)}><RotateCw size={20} /></button>
                    {movie.mode === 'ott' ? <button aria-label="Time ku po" onClick={() => setSheet('goto')}><span className="tiny">0:00</span></button>
                      : <button aria-label="Full screen" onClick={fullscreen}><Maximize size={18} /></button>}
                  </div>
                </>
              ) : null}
              {joined ? <div className="movie-reacts">{REACTIONS.map((e) => <button key={e} aria-label={`React ${e}`} onClick={() => react(e)}>{e}</button>)}</div> : null}
            </div>
          </div>

          {problem ? <p className="error">{problem}</p> : null}
          {!joined ? <Button className="pulse-ring" disabled={!playerReady || !clockReady} onClick={join}>{movie.play ? 'Ulla vaa, sendhu paakalam' : 'Naan ready ✋'}</Button> : null}
          {joined && blocked ? <Button onClick={() => { setBlocked(false); engineRef.current?.tick(true); }}>Phone play ah block panniduchu. Inga thodunga ▶</Button> : null}
          {lengthsDiffer ? <p className="error">Rendu file um vera vera length ({formatTime(duration)} / {formatTime(theirs.dur)}). Scene konjam maari varalam.</p> : null}
          {over && joined ? (
            <Glass className="card">
              <p>Yaarum illadha neram padam odi mudinjiduchu.</p>
              <Button onClick={() => command({ playing: true, pos: resumeAt })}>{formatTime(resumeAt)} la irundhu paakalam</Button>
            </Glass>
          ) : null}
        </>
      ) : <Glass className="card"><strong>Sendhu paathachu 🍿</strong><p className="muted small">Unga comments ellam inga iruku.</p></Glass>}

      <Comments notes={notes} me={me} couple={couple} canWrite={live} pos={target.started && live && !over ? target.pos : null}
        onJump={canControl ? (t) => command({ pos: t }) : null}
        onSend={(text, t) => addNote(couple.id, movie.id, me, uid, { kind: 'comment', text, t })}
        onDelete={(id) => run(() => deleteNote(couple.id, movie.id, id))} />

      {movie.play ? <Button variant="danger-ghost" onClick={() => setSheet('end')}>{movie.mode === 'upload' ? '⏹ Live stop' : 'Padam mudichachu'}</Button> : null}

      <Sheet open={sheet === 'rate'} onClose={() => setSheet(null)} title="Speed (rendu perukum)">
        <div className="choices">{RATES.map((r) => <button key={r} className={`chip ${r === target.rate ? 'active' : ''}`} onClick={() => { command({ rate: r }); setSheet(null); }}>{r}x</button>)}</div>
      </Sheet>
      {sheet === 'goto' ? <GoTo onClose={() => setSheet(null)} onGo={(pos) => command({ pos })} /> : null}
      <Sheet open={sheet === 'end'} onClose={() => setSheet(null)} title={movie.mode === 'upload' ? 'Live stop pannanuma?' : 'Padam mudicha?'}>
        <p className="muted small">{movie.mode === 'upload' ? 'Rendu perukum nikkum. Video list la irukum, apram thirumba paakalam.' : 'Rendu perukum Movie Night mudiyum. Comments irukum.'}</p>
        <Button variant={movie.mode === 'upload' ? 'danger' : 'primary'} onClick={() => { setSheet(null); run(() => finish(over ? 0 : target.pos)); }}>{movie.mode === 'upload' ? 'Aama, stop' : 'Aama, mudichachu'}</Button>
      </Sheet>
    </div>
  );
}

// Follows the film, but stays under the finger while dragging; seeks once, on release.
function Scrubber({ pos, duration, onSeek }) {
  const [drag, setDrag] = useState(null);
  const value = drag ?? Math.min(pos, duration);
  const drop = () => { if (drag != null) { onSeek(drag); setDrag(null); } };
  return (
    <div className="row tight tiny">
      <span>{formatTime(value)}</span>
      <input className="movie-scrub" type="range" aria-label="Padam position" aria-valuetext={formatTime(value)} min={0} max={Math.floor(duration)} step={1} value={Math.floor(value)}
        onChange={(e) => setDrag(Number(e.target.value))} onPointerUp={drop} onPointerCancel={() => setDrag(null)} onKeyUp={drop} onBlur={drop} />
      <span>{formatTime(duration)}</span>
    </div>
  );
}

function GoTo({ onClose, onGo }) {
  const [text, setText] = useState('');
  const pos = parseTime(text);
  return (
    <Sheet open onClose={onClose} title="Endha neram?">
      <p className="muted small">Unga OTT la irukra neram podunga (12:45 illa 1:02:30). Rendu perukum maarum.</p>
      <input value={text} placeholder="12:45" onChange={(e) => setText(e.target.value)} />
      <Button disabled={pos == null} onClick={() => { onGo(pos); onClose(); }}>Po</Button>
    </Sheet>
  );
}

function Comments({ notes, me, couple, canWrite, pos, onJump, onSend, onDelete }) {
  const { toast } = useMaamoo();
  const [text, setText] = useState('');
  const [at, setAt] = useState(null); // film time when I started typing
  const listRef = useRef(null);
  const count = notes.length;
  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, [count]);
  const rows = useMemo(() => notes.map((n) => ({ ...n, parts: n.kind === 'comment' ? splitTimestamps(n.text) : null })), [notes]);

  const send = async () => {
    const clean = text.trim();
    if (!clean) return;
    setText(''); setAt(null);
    try { await onSend(clean, at); } catch { setText(clean); toast('Comment pogala. Thirumba try pannunga.', 'error'); }
  };
  const stamp = (t, label = formatTime(t)) => <button className="movie-stamp" disabled={!onJump} onClick={() => onJump(t)} aria-label={`${formatTime(t)} ku po`}>{label}</button>;

  return (
    <>
      <Glass className="chat movie-chat"><div className="movie-notes" ref={listRef}>
        {!rows.length ? <p className="muted small center">Padam paathukitte pesunga. "12:45" nu type panna andha scene ku pogalam.</p> : null}
        {rows.map((n) => (n.kind === 'reaction'
          ? <p key={n.id} className={`tiny muted movie-react-line ${n.author === me ? 'mine' : ''}`}>{nameOf(couple, n.author)} {n.text} {n.t != null ? stamp(n.t) : null}</p>
          : (
            <div key={n.id} className={`bubble ${n.author === me ? 'mine' : 'theirs'}`}>
              <span className="who row between">{nameOf(couple, n.author)}<span className="row tight">{n.t != null ? stamp(n.t) : null}{n.author === me ? <button className="movie-del" aria-label="Delete comment" onClick={() => onDelete(n.id)}><Trash2 size={12} /></button> : null}</span></span>
              <span>{n.parts.map((p, i) => (p.time != null ? <span key={i}>{stamp(p.time, p.text)}</span> : p.text))}</span>
            </div>
          )))}
      </div></Glass>
      {canWrite ? (
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input value={text} maxLength={MAX_NOTE} aria-label="Comment" placeholder={pos != null ? `${formatTime(at ?? pos)} la comment…` : 'Comment…'}
            onChange={(e) => { if (!text) setAt(pos); setText(e.target.value); }} />
          <button className="send" aria-label="Send" disabled={!text.trim()}><Send size={18} /></button>
        </form>
      ) : null}
    </>
  );
}
