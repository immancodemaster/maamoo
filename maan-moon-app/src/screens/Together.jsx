import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Video } from 'lucide-react';
import { localDay, nameOf, weekOf } from '../lib/couple.js';
import { bothIn, CHEERS, memoryFor, movieQuestions, NEWS_ASKS, ritualDone, TALK_CARDS, TALK_MS } from '../lib/together.js';
import { loadMemories } from '../lib/memories.js';
import { Button, EmptyState, Field, Glass, IconButton, PageHeader, Pill, Segmented, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';
import { SnapMedia } from './Snaps.jsx';

const PARTS = [
  { value: 'talk', label: 'Talk' },
  { value: 'news', label: 'Good news' },
  { value: 'rituals', label: 'Habits' },
  { value: 'memory', label: 'On this day' }
];

// "Our time": the small weekly and daily things for two. Nothing here has a penalty.
export default function Together({ onBack }) {
  const { intent, actions } = useMaamoo();
  const [part, setPart] = useState(PARTS.some((p) => p.value === intent) ? intent : 'talk');
  useEffect(() => { actions.markNotificationsRead('together'); }, [actions]);
  return (
    <div className="screen">
      <PageHeader title="Our time" subtitle="A little time for you two. No penalties." onBack={onBack} />
      <Segmented value={part} onChange={setPart} options={PARTS} />
      {part === 'talk' ? <><WeekTalk /><MovieTalks /></> : part === 'news' ? <News /> : part === 'rituals' ? <Rituals /> : <Memory />}
    </div>
  );
}

function useClock(on) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!on) return undefined; const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, [on]);
  return now;
}
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

// Keeps what I'm typing on this phone until it is sent.
function useDraft(key, empty) {
  const [value, setValue] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) || empty; } catch { return empty; } });
  const set = (v) => { setValue(v); try { if (v === empty) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };
  return [value, set];
}

function WeekTalk() {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const them = nameOf(couple, partner);
  const talk = couple.talks.find((t) => t.week === weekOf(localDay()));
  const old = couple.talks.filter((t) => t !== talk && bothIn(t));
  const [open, setOpen] = useState(null);
  const [draft, setDraft] = useDraft(`maamoo.talk.${talk?.id || 'new'}`, '');
  const cards = draft || {};
  const mine = talk?.answers[me];
  const done = bothIn(talk);
  const now = useClock(Boolean(talk && !done));
  const left = talk ? talk.startedAt + TALK_MS - now : 0;

  return (
    <Glass className="card">
      <div className="row between">
        <h2 className="section-title">🫶 Weekly talk <InfoTip title="Weekly talk">Once a week, 15 minutes. You both write 3 cards. You can read them only after you both send. This never goes to the AI.</InfoTip></h2>
        {talk && !done && left > 0 ? <Pill tone="lilac">⏳ {clock(left)}</Pill> : null}
      </div>
      {!talk ? (
        <>
          <p className="muted small">15 minutes, 3 cards: one thank you, one thing on your mind, one wish for next week.</p>
          <Button onClick={() => run(() => actions.startTalk(), { ok: 'Started! 15 minutes' })}>Start</Button>
        </>
      ) : done ? (
        <><Answers talk={talk} /><p className="muted small">Now put the phone down and talk about it.</p></>
      ) : mine ? <p className="muted">Yours is sent 🔒 You see both when {them} writes too.</p> : (
        <div className="stack">
          {talk.answers[partner] ? <p className="small">{them} wrote theirs. Write yours to see it.</p> : null}
          {TALK_CARDS.map((k) => (
            <Field key={k.id} label={`${k.emoji} ${k.title}`} hint="optional">
              <textarea rows={2} maxLength={300} placeholder={k.ask} value={cards[k.id] || ''} onChange={(e) => setDraft({ ...cards, [k.id]: e.target.value })} />
            </Field>
          ))}
          <Button disabled={!Object.values(cards).some((v) => v?.trim())} onClick={async () => { if (await run(() => actions.answerTalk(talk.id, cards), { ok: 'Sent 🔒' })) setDraft(''); }}>Send</Button>
        </div>
      )}
      {old.length ? <div className="chip-wrap">{old.map((t) => <button key={t.id} className="chip" onClick={() => setOpen(t)}>{new Date(t.startedAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}</button>)}</div> : null}
      <Sheet open={Boolean(open)} onClose={() => setOpen(null)} title="Past talks">{open ? <Answers talk={open} /> : null}</Sheet>
    </Glass>
  );
}

function Answers({ talk }) {
  const { couple, me, partner } = useMaamoo();
  return TALK_CARDS.map((k) => (
    <div key={k.id} className="qa">
      <strong className="small">{k.emoji} {k.title}</strong>
      {[partner, me].map((s) => (talk.answers[s][k.id] ? <p key={s} className="small pre"><b>{s === me ? 'You' : nameOf(couple, s)}:</b> {talk.answers[s][k.id]}</p> : null))}
    </div>
  ));
}

function MovieTalks() {
  const { couple } = useMaamoo();
  if (!couple.movieTalks.length) return <Glass className="card"><h2 className="section-title">🍿 Movie talk</h2><p className="muted small">After a Movie Night, 3 questions show up here.</p></Glass>;
  return couple.movieTalks.map((t) => <MovieTalk key={t.id} talk={t} />);
}

export function MovieTalk({ talk }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [draft, setDraft] = useDraft(`maamoo.movietalk.${talk.id}`, '');
  const list = draft || [];
  const questions = movieQuestions(talk.id);
  const mine = talk.answers[me];
  const done = bothIn(talk);
  return (
    <Glass className="card">
      <div className="row between"><h2 className="section-title">🍿 {talk.title}</h2><span className="muted small">{timeAgo(talk.at)}</span></div>
      {done ? questions.map((q, i) => (
        <div key={q} className="qa"><strong className="small">{q}</strong>
          {[partner, me].map((s) => (talk.answers[s].list[i] ? <p key={s} className="small pre"><b>{s === me ? 'You' : nameOf(couple, s)}:</b> {talk.answers[s].list[i]}</p> : null))}
        </div>
      )) : mine ? <p className="muted small">Yours is sent 🔒 Waiting for {nameOf(couple, partner)}.</p> : (
        <>
          {questions.map((q, i) => <Field key={q} label={q}><textarea rows={2} maxLength={300} value={list[i] || ''} onChange={(e) => setDraft(questions.map((_, k) => (k === i ? e.target.value : list[k] || '')))} /></Field>)}
          <div className="row">
            <Button className="grow" disabled={!list.some((v) => v?.trim())} onClick={async () => { if (await run(() => actions.answerMovieTalk(talk.id, questions.map((_, i) => list[i] || '')), { ok: 'Sent 🔒' })) setDraft(''); }}>Send</Button>
            <Button variant="ghost" onClick={() => run(() => actions.skipMovieTalk(talk.id), { ok: 'Skipped' })}>Skip</Button>
          </div>
        </>
      )}
    </Glass>
  );
}

function News() {
  const { couple, me, partner, actions, go } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const them = nameOf(couple, partner);
  const todo = couple.news.find((n) => n.by === partner && !n.cheer);
  return (
    <>
      {todo ? (
        <Glass className="card" tone="butter">
          <h2 className="section-title">🎉 {them} has good news!</h2>
          <p className="daily-q-text pre">{todo.text}</p>
          <div className="chip-wrap">{NEWS_ASKS.map((q) => <button key={q} type="button" className={`chip ${note === q ? 'active' : ''}`} onClick={() => setNote(q)}>{q}</button>)}</div>
          <input value={note} maxLength={300} aria-label="Your words" placeholder="Say a few words…" onChange={(e) => setNote(e.target.value)} />
          <div className="cheer-row">{CHEERS.map((e) => <button key={e} type="button" aria-label={`Celebrate with ${e}`} onClick={async () => { if (await run(() => actions.cheerNews(todo.id, e, note), { ok: 'Celebrated!', xp: 5, celebrate: true })) setNote(''); }}>{e}</button>)}</div>
          {couple.demo ? null : <Button variant="ghost" onClick={() => go('snaps', 'video')}><Video size={16} /> Celebrate with a 2 sec video</Button>}
        </Glass>
      ) : null}
      <Glass className="card">
        <h2 className="section-title">Share your good news <InfoTip title="Good news">Small things count too. {them} gets it right away and can celebrate with you.</InfoTip></h2>
        <textarea rows={2} value={text} maxLength={300} placeholder="What good thing happened today?" aria-label="Good news" onChange={(e) => setText(e.target.value)} />
        <Button disabled={!text.trim()} onClick={async () => { if (await run(() => actions.shareNews(text), { ok: `Told ${them} 🎉` })) setText(''); }}>Share</Button>
      </Glass>
      {couple.news.filter((n) => n !== todo).map((n) => (
        <Glass key={n.id} className="card">
          <div className="row between small"><strong>{nameOf(couple, n.by)}</strong><span className="row tight muted">{timeAgo(n.at)}{n.by === me ? <IconButton label="Delete news" className="danger" onClick={() => run(() => actions.deleteNews(n.id), { ok: 'Deleted' })}><Trash2 size={14} /></IconButton> : null}</span></div>
          <p className="pre">{n.text}</p>
          {n.cheer ? <p className="small">{n.cheer.emoji} {nameOf(couple, n.by === me ? partner : me)}{n.cheer.text ? `: ${n.cheer.text}` : ''}</p> : <p className="muted small">{them} has not seen it yet</p>}
        </Glass>
      ))}
    </>
  );
}

const RITUAL_IDEAS = [['☕', 'Morning coffee photo', 'day'], ['🌙', 'One good thing before sleep', 'day'], ['🚶', 'Sunday walk', 'week'], ['📞', 'Friday night long call', 'week']];

function Rituals() {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [form, setForm] = useState(null);
  const day = localDay();
  const them = nameOf(couple, partner);
  return (
    <>
      {couple.rituals.length ? couple.rituals.map((r) => {
        const period = r.every === 'week' ? weekOf(day) : day;
        const [mine, theirs] = [ritualDone(r, me, period), ritualDone(r, partner, period)];
        return (
          <Glass key={r.id} className="card">
            <div className="row between"><strong>{r.emoji} {r.name}</strong><IconButton label={`Delete ${r.name}`} className="danger" onClick={() => { if (window.confirm(`Remove "${r.name}"?`)) run(() => actions.deleteRitual(r.id), { ok: 'Removed' }); }}><Trash2 size={14} /></IconButton></div>
            <div className="row between">
              <span className="muted small">{r.every === 'week' ? 'Once a week' : 'Every day'} · both did it {r.count} times</span>
              {mine && theirs ? <Pill tone="mint">Both ✅</Pill> : mine ? <Pill>Waiting for {them}</Pill> : <Button className="sm" onClick={() => run(() => actions.tickRitual(r.id), { ok: theirs ? 'You both did it! 🕯️' : 'Tick ✅', celebrate: theirs })}>{theirs ? `${them} did it. Me too!` : 'I did it'}</Button>}
            </div>
          </Glass>
        );
      }) : <EmptyState emoji="🕯️" title="Our habits" text="A small habit for just you two. It is fine to miss a day." />}
      <Button variant="ghost" onClick={() => setForm({ name: '', emoji: '🕯️', every: 'day' })}><Plus size={16} /> New habit</Button>
      <Sheet open={Boolean(form)} onClose={() => setForm(null)} title="New habit">
        {form ? (
          <div className="stack">
            <div className="chip-wrap">{RITUAL_IDEAS.map(([emoji, name, every]) => <button key={name} type="button" className="chip" onClick={() => setForm({ name, emoji, every })}>{emoji} {name}</button>)}</div>
            <Field label="Name"><input value={form.name} maxLength={40} placeholder="Give it a name" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Segmented value={form.every} onChange={(every) => setForm({ ...form, every })} options={[{ value: 'day', label: 'Every day' }, { value: 'week', label: 'Every week' }]} />
            <Button disabled={!form.name.trim()} onClick={async () => { if (await run(() => actions.addRitual(form), { ok: 'Your habit is ready 🕯️' })) setForm(null); }}>Add</Button>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

function Memory() {
  const { couple, me, actions } = useMaamoo();
  const run = useRunner();
  const [items, setItems] = useState(couple.demo ? [] : null);
  const [song, setSong] = useState('');
  useEffect(() => { if (couple.demo) return undefined; let off = false; loadMemories(couple.id).then((x) => { if (!off) setItems(x); }).catch(() => { if (!off) setItems([]); }); return () => { off = true; }; }, [couple.id, couple.demo]);
  const all = useMemo(() => [...(items || []), ...couple.passport.map((s) => ({ id: s.id, day: s.day, type: 'date', title: `${s.emoji} ${s.title}`, text: s.end?.[me]?.line || '' }))], [items, couple.passport, me]);
  const found = memoryFor(localDay(), all);
  if (items === null) return <p className="muted center">Loading…</p>;
  if (!found) return <EmptyState emoji="📼" title="No old memories yet" text="Diary pages, saved snaps and date stamps come back here after 2 weeks." />;
  const saved = couple.songs[found.id];
  return (
    <Glass className="card">
      <div className="row between"><h2 className="section-title">📼 {found.same ? 'On this day' : 'An old memory'}</h2><span className="muted small">{new Date(`${found.day}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
      {found.author ? <strong className="small">{nameOf(couple, found.author)}{found.mood ? ` · ${found.mood}` : ''}</strong> : null}
      {found.type === 'snap' ? <SnapMedia snap={found.snap} now={Date.now()} sound /> : found.title ? <strong>{found.title}</strong> : null}
      {found.text ? <p className="pre">{found.text}</p> : null}
      {saved ? (
        <div className="row between">
          <a className="small" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(saved.name)}`} target="_blank" rel="noreferrer">🎵 {saved.name}</a>
          <Button variant="ghost" className="sm" onClick={() => run(() => actions.setMemorySong(found.id, ''), { ok: 'Song removed' })}>Change</Button>
        </div>
      ) : (
        <div className="row">
          <input className="grow" value={song} maxLength={80} placeholder="Which song fits this?" aria-label="Song" onChange={(e) => setSong(e.target.value)} />
          <Button className="sm" disabled={!song.trim()} onClick={async () => { if (await run(() => actions.setMemorySong(found.id, song), { ok: 'Song added 🎵' })) setSong(''); }}>🎵 Add</Button>
        </div>
      )}
    </Glass>
  );
}
