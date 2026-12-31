import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Video } from 'lucide-react';
import { localDay, nameOf, weekOf } from '../lib/couple.js';
import { bothIn, CHEERS, memoryFor, movieQuestions, NEWS_ASKS, ritualDone, TALK_CARDS, TALK_MS } from '../lib/together.js';
import { loadMemories } from '../lib/memories.js';
import { Button, EmptyState, Field, Glass, IconButton, PageHeader, Pill, Segmented, Sheet, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';
import { SnapMedia } from './Snaps.jsx';

const PARTS = [
  { value: 'talk', label: 'Pechu' },
  { value: 'news', label: 'Nalla news' },
  { value: 'rituals', label: 'Pazhakkam' },
  { value: 'memory', label: 'Idhe naal' }
];

// "Namma neram": the small weekly and daily things for two. Nothing here has a penalty.
export default function Together({ onBack }) {
  const { intent, actions } = useMaamoo();
  const [part, setPart] = useState(PARTS.some((p) => p.value === intent) ? intent : 'talk');
  useEffect(() => { actions.markNotificationsRead('together'); }, [actions]);
  return (
    <div className="screen">
      <PageHeader title="Namma neram" subtitle="Ungalukkaga konjam neram. Penalty illa." onBack={onBack} />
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
        <h2 className="section-title">🫶 Vaara pechu <InfoTip title="Vaara pechu">Vaarathukku oru thadava, 15 nimisham. Rendu perum 3 card ezhudhunga. Rendu perum anupina apram dhaan padikka mudiyum. Idhu AI-ku pogaadhu.</InfoTip></h2>
        {talk && !done && left > 0 ? <Pill tone="lilac">⏳ {clock(left)}</Pill> : null}
      </div>
      {!talk ? (
        <>
          <p className="muted small">15 nimisham, 3 card: oru nandri, oru vishayam, adutha vaarathukku oru aasai.</p>
          <Button onClick={() => run(() => actions.startTalk(), { ok: 'Start! 15 nimisham' })}>Start pannalaam</Button>
        </>
      ) : done ? (
        <><Answers talk={talk} /><p className="muted small">Ippo phone-a keezha vechutu idha pathi pesunga.</p></>
      ) : mine ? <p className="muted">Unnodadhu anupiyaachu 🔒 {them} ezhudhina rendum theriyum.</p> : (
        <div className="stack">
          {talk.answers[partner] ? <p className="small">{them} ezhudhitaanga. Neengalum ezhudhina paakalam.</p> : null}
          {TALK_CARDS.map((k) => (
            <Field key={k.id} label={`${k.emoji} ${k.title}`} hint="venaam-na vidu">
              <textarea rows={2} maxLength={300} placeholder={k.ask} value={cards[k.id] || ''} onChange={(e) => setDraft({ ...cards, [k.id]: e.target.value })} />
            </Field>
          ))}
          <Button disabled={!Object.values(cards).some((v) => v?.trim())} onClick={async () => { if (await run(() => actions.answerTalk(talk.id, cards), { ok: 'Anupiyaachu 🔒' })) setDraft(''); }}>Anupu</Button>
        </div>
      )}
      {old.length ? <div className="chip-wrap">{old.map((t) => <button key={t.id} className="chip" onClick={() => setOpen(t)}>{new Date(t.startedAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}</button>)}</div> : null}
      <Sheet open={Boolean(open)} onClose={() => setOpen(null)} title="Pazhaya pechu">{open ? <Answers talk={open} /> : null}</Sheet>
    </Glass>
  );
}

function Answers({ talk }) {
  const { couple, me, partner } = useMaamoo();
  return TALK_CARDS.map((k) => (
    <div key={k.id} className="qa">
      <strong className="small">{k.emoji} {k.title}</strong>
      {[partner, me].map((s) => (talk.answers[s][k.id] ? <p key={s} className="small pre"><b>{s === me ? 'Nee' : nameOf(couple, s)}:</b> {talk.answers[s][k.id]}</p> : null))}
    </div>
  ));
}

function MovieTalks() {
  const { couple } = useMaamoo();
  if (!couple.movieTalks.length) return <Glass className="card"><h2 className="section-title">🍿 Padam mudinja pechu</h2><p className="muted small">Movie Night mudinja apram 3 kelvi inga varum.</p></Glass>;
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
          {[partner, me].map((s) => (talk.answers[s].list[i] ? <p key={s} className="small pre"><b>{s === me ? 'Nee' : nameOf(couple, s)}:</b> {talk.answers[s].list[i]}</p> : null))}
        </div>
      )) : mine ? <p className="muted small">Unnodadhu anupiyaachu 🔒 {nameOf(couple, partner)}-ku wait pannurom.</p> : (
        <>
          {questions.map((q, i) => <Field key={q} label={q}><textarea rows={2} maxLength={300} value={list[i] || ''} onChange={(e) => setDraft(questions.map((_, k) => (k === i ? e.target.value : list[k] || '')))} /></Field>)}
          <div className="row">
            <Button className="grow" disabled={!list.some((v) => v?.trim())} onClick={async () => { if (await run(() => actions.answerMovieTalk(talk.id, questions.map((_, i) => list[i] || '')), { ok: 'Anupiyaachu 🔒' })) setDraft(''); }}>Anupu</Button>
            <Button variant="ghost" onClick={() => run(() => actions.skipMovieTalk(talk.id), { ok: 'Vittachu' })}>Venaam</Button>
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
          <h2 className="section-title">🎉 {them}-ku nalla news!</h2>
          <p className="daily-q-text pre">{todo.text}</p>
          <div className="chip-wrap">{NEWS_ASKS.map((q) => <button key={q} type="button" className={`chip ${note === q ? 'active' : ''}`} onClick={() => setNote(q)}>{q}</button>)}</div>
          <input value={note} maxLength={300} aria-label="Your words" placeholder="Rendu vaarthai sollu…" onChange={(e) => setNote(e.target.value)} />
          <div className="cheer-row">{CHEERS.map((e) => <button key={e} type="button" aria-label={`Celebrate with ${e}`} onClick={async () => { if (await run(() => actions.cheerNews(todo.id, e, note), { ok: 'Celebrate pannaachu!', xp: 5, celebrate: true })) setNote(''); }}>{e}</button>)}</div>
          {couple.demo ? null : <Button variant="ghost" onClick={() => go('snaps', 'video')}><Video size={16} /> 2 sec video-la celebrate</Button>}
        </Glass>
      ) : null}
      <Glass className="card">
        <h2 className="section-title">Un nalla news sollu <InfoTip title="Nalla news">Chinnadha irundhaalum paravala. {them}-ku udane pogum, avanga celebrate pannuvaanga.</InfoTip></h2>
        <textarea rows={2} value={text} maxLength={300} placeholder="Innaiku enna nalladhu nadandhuchu?" aria-label="Good news" onChange={(e) => setText(e.target.value)} />
        <Button disabled={!text.trim()} onClick={async () => { if (await run(() => actions.shareNews(text), { ok: `${them}-ku sollaachu 🎉` })) setText(''); }}>Sollu</Button>
      </Glass>
      {couple.news.filter((n) => n !== todo).map((n) => (
        <Glass key={n.id} className="card">
          <div className="row between small"><strong>{nameOf(couple, n.by)}</strong><span className="row tight muted">{timeAgo(n.at)}{n.by === me ? <IconButton label="Delete news" className="danger" onClick={() => run(() => actions.deleteNews(n.id), { ok: 'Deleted' })}><Trash2 size={14} /></IconButton> : null}</span></div>
          <p className="pre">{n.text}</p>
          {n.cheer ? <p className="small">{n.cheer.emoji} {nameOf(couple, n.by === me ? partner : me)}{n.cheer.text ? `: ${n.cheer.text}` : ''}</p> : <p className="muted small">{them} innum paakala</p>}
        </Glass>
      ))}
    </>
  );
}

const RITUAL_IDEAS = [['☕', 'Kaalai coffee photo', 'day'], ['🌙', 'Thoongum munnadi 1 nalla vishayam', 'day'], ['🚶', 'Sunday walk', 'week'], ['📞', 'Friday night long call', 'week']];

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
            <div className="row between"><strong>{r.emoji} {r.name}</strong><IconButton label={`Delete ${r.name}`} className="danger" onClick={() => { if (window.confirm(`"${r.name}" edukkalaama?`)) run(() => actions.deleteRitual(r.id), { ok: 'Eduthaachu' }); }}><Trash2 size={14} /></IconButton></div>
            <div className="row between">
              <span className="muted small">{r.every === 'week' ? 'Vaaram oru thadava' : 'Dhinamum'} · rendu perum {r.count} thadava</span>
              {mine && theirs ? <Pill tone="mint">Rendu perum ✅</Pill> : mine ? <Pill>{them} wait</Pill> : <Button className="sm" onClick={() => run(() => actions.tickRitual(r.id), { ok: theirs ? 'Rendu perum pannitinga! 🕯️' : 'Tick ✅', celebrate: theirs })}>{theirs ? `${them} pannitaanga. Naanum!` : 'Pannitten'}</Button>}
            </div>
          </Glass>
        );
      }) : <EmptyState emoji="🕯️" title="Namma pazhakkam" text="Rendu perukku mattum oru chinna pazhakkam. Miss aanaalum paravala." />}
      <Button variant="ghost" onClick={() => setForm({ name: '', emoji: '🕯️', every: 'day' })}><Plus size={16} /> Pudhu pazhakkam</Button>
      <Sheet open={Boolean(form)} onClose={() => setForm(null)} title="Pudhu pazhakkam">
        {form ? (
          <div className="stack">
            <div className="chip-wrap">{RITUAL_IDEAS.map(([emoji, name, every]) => <button key={name} type="button" className="chip" onClick={() => setForm({ name, emoji, every })}>{emoji} {name}</button>)}</div>
            <Field label="Peru"><input value={form.name} maxLength={40} placeholder="Neengale peru vainga" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Segmented value={form.every} onChange={(every) => setForm({ ...form, every })} options={[{ value: 'day', label: 'Dhinamum' }, { value: 'week', label: 'Vaaram' }]} />
            <Button disabled={!form.name.trim()} onClick={async () => { if (await run(() => actions.addRitual(form), { ok: 'Namma pazhakkam ready 🕯️' })) setForm(null); }}>Add</Button>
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
  if (!found) return <EmptyState emoji="📼" title="Innum pazhaya nyabagam illa" text="Diary, heart potta snap, date stamp ellaam 2 vaaram kalichu inga thirumba varum." />;
  const saved = couple.songs[found.id];
  return (
    <Glass className="card">
      <div className="row between"><h2 className="section-title">📼 {found.same ? 'Idhe naal' : 'Oru pazhaya nyabagam'}</h2><span className="muted small">{new Date(`${found.day}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
      {found.author ? <strong className="small">{nameOf(couple, found.author)}{found.mood ? ` · ${found.mood}` : ''}</strong> : null}
      {found.type === 'snap' ? <SnapMedia snap={found.snap} now={Date.now()} sound /> : found.title ? <strong>{found.title}</strong> : null}
      {found.text ? <p className="pre">{found.text}</p> : null}
      {saved ? (
        <div className="row between">
          <a className="small" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(saved.name)}`} target="_blank" rel="noreferrer">🎵 {saved.name}</a>
          <Button variant="ghost" className="sm" onClick={() => run(() => actions.setMemorySong(found.id, ''), { ok: 'Paattu eduthaachu' })}>Maathu</Button>
        </div>
      ) : (
        <div className="row">
          <input className="grow" value={song} maxLength={80} placeholder="Idhukku endha paattu?" aria-label="Song" onChange={(e) => setSong(e.target.value)} />
          <Button className="sm" disabled={!song.trim()} onClick={async () => { if (await run(() => actions.setMemorySong(found.id, song), { ok: 'Paattu sethaachu 🎵' })) setSong(''); }}>🎵 Add</Button>
        </div>
      )}
    </Glass>
  );
}
