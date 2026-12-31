import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Camera, Check, Eye, EyeOff, MapPin, Mic, Trash2 } from 'lucide-react';
import { localDay, nameOf, shiftDay, weekOf } from '../lib/couple.js';
import { deckState } from '../lib/dateDeck.js';
import { packFor } from '../lib/questionPacks.js';
import { isPhotoOff, isReady, MAX_LINE, MAX_PLACE, openQuest, planTime, questMinutes, secretById } from '../lib/quest.js';
import { loadStampMedia, removeStampMedia, saveStampMedia } from '../lib/stamps.js';
import { syncReminders } from '../lib/movieReminders.js';
import { Button, EmptyState, Field, Glass, PageHeader, Pill, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import { PhotoCamera, VoicePlayer, VoiceRecorder } from './Snaps.jsx';

const DAY_NAMES = ['Nyayiru', 'Thingal', 'Sevvai', 'Budhan', 'Viyazhan', 'Velli', 'Sani'];
const dayLabel = (day) => {
  if (day === localDay()) return 'Innaiku';
  if (day === shiftDay(localDay(), 1)) return 'Naalaiku';
  const [y, m, d] = day.split('-').map(Number);
  return `${DAY_NAMES[new Date(y, m - 1, d).getDay()]} ${d}/${m}`;
};
const timeLabel = (plan) => new Date(planTime(plan)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const planLabel = (plan) => `${dayLabel(plan.day)}, ${timeLabel(plan)}`;
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  return now;
}

export default function DateQuest({ onBack }) {
  const { couple, partner, go } = useMaamoo();
  const quest = openQuest(couple);
  const { chosen, done } = deckState(couple, weekOf(localDay()), packFor(couple));
  // When the last answer closes the quest, stay here and show its new stamp.
  const lastId = useRef(null);
  if (quest) lastId.current = quest.id;
  const fresh = quest ? null : couple.passport.find((s) => s.id === lastId.current);
  const card = quest?.card || (done.partnerA && done.partnerB ? null : chosen);

  if (fresh) {
    return (
      <div className="screen">
        <PageHeader title="Passport stamp! 🛂" subtitle="Rendu perum serndhu mudichitteenga" onBack={onBack} />
        <Glass className="card"><StampView stamp={fresh} /></Glass>
        <Button onClick={() => go('passport')}>Namma Passport paaru</Button>
      </div>
    );
  }
  if (!card) {
    return (
      <div className="screen">
        <PageHeader title="Date Quest 🗺️" onBack={onBack} />
        <Glass className="card"><EmptyState emoji="🃏" title="Innum date fix aagala" text="Home-la indha vaara date-la rendu perum ore card pick pannunga." action={<Button onClick={() => go('home')}>Home-ku po</Button>} /></Glass>
      </div>
    );
  }
  const step = quest?.step || 0;
  return (
    <div className="screen">
      <PageHeader title="Date Quest 🗺️" subtitle={`${card.emoji} ${card.title}`} onBack={onBack} />
      {step ? (
        <ol className="quest-steps" aria-label="Quest steps">
          {['Vaarthai', 'Mission', 'Mudivu'].map((label, i) => <li key={label} className={step > i + 1 ? 'done' : step === i + 1 ? 'on' : ''} aria-current={step === i + 1 ? 'step' : undefined}><b>{step > i + 1 ? '✓' : i + 1}</b>{label}</li>)}
        </ol>
      ) : null}
      {step === 0 ? <PlanStep quest={quest} card={card} /> : null}
      {step === 1 ? <WordStep key={quest.id} quest={quest} /> : null}
      {step === 2 ? <MissionStep quest={quest} card={card} /> : null}
      {step === 3 ? <EndStep quest={quest} /> : null}
      {step > 0 && step < 3 ? <p className="muted small center">Rendu phone-um venum. {nameOf(couple, partner)} kooda pakkathula illa call-la irunga.</p> : null}
      {quest ? <StopQuest quest={quest} onDone={() => go('home')} /> : null}
    </div>
  );
}

function PlanStep({ quest, card }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(localDay());
  const [time, setTime] = useState('18:00');
  const name = nameOf(couple, partner);
  const plan = quest?.plan;
  const mineReady = isReady(quest, me, now);
  const theirsReady = isReady(quest, partner, now);

  return (
    <>
      <Glass className="card">
        <p>{card.text}</p>
        <p className="row wrap tight"><Pill>{card.cost ? `₹${card.cost} varai` : '₹0'}</Pill><Pill>⏱️ {questMinutes(card.id)} nimisham</Pill><Pill tone="butter">+15 XP each</Pill></p>
        {card.where === 'far' ? <p className="muted small">Video call-la pannalaam.</p> : card.where === 'near' ? <p className="muted small">Public place, safe-ana neram choose pannunga.</p> : null}
      </Glass>

      <Glass className="card">
        <h2 className="section-title"><CalendarDays size={18} /> Eppo?</h2>
        {plan && !open ? (
          <>
            <p><strong>{planLabel(plan)}</strong> {plan.ok ? <Pill tone="mint">Fix ✓</Pill> : <Pill>{plan.by === me ? `Waiting for ${name}` : `${name} kekkuraanga`}</Pill>}</p>
            <div className="row">
              {!plan.ok && plan.by !== me ? <Button className="grow" onClick={async () => { if (await run(() => actions.okQuestPlan(), { ok: 'Date fix 📅' })) remind(quest.id, card, plan); }}>OK</Button> : null}
              <Button variant="ghost" className="grow" onClick={() => { setDay(plan.day >= localDay() ? plan.day : localDay()); setTime(plan.time); setOpen(true); }}>Neram maathu</Button>
            </div>
          </>
        ) : open ? (
          <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await run(() => actions.planQuest({ day, time }), { ok: `${name}-ku anuppiyaachu` })) setOpen(false); }}>
            <div className="chip-wrap" role="group" aria-label="Naal">
              {Array.from({ length: 7 }, (_, i) => shiftDay(localDay(), i)).map((d) => <button type="button" key={d} className={`chip ${d === day ? 'active' : ''}`} aria-pressed={d === day} onClick={() => setDay(d)}>{dayLabel(d)}</button>)}
            </div>
            <Field label="Neram"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></Field>
            <div className="row"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Venaam</Button><Button type="submit" className="grow">Kelu</Button></div>
          </form>
        ) : <Button variant="ghost" onClick={() => setOpen(true)}>Naal, neram podu</Button>}
      </Glass>

      <Glass className="card" tone={theirsReady && !mineReady ? 'rose' : ''}>
        <h2 className="section-title">Ippo onnaa irukeengala?</h2>
        <p className="small">{mineReady ? `${name} ready tap pannanum. Avanga phone-la Date Quest open panna sollunga.` : theirsReady ? `${name} ready! Neenga tap panna start aagum.` : 'Rendu perum ready tap panna step 1 open aagum.'}</p>
        <Button disabled={mineReady} onClick={() => run(() => actions.readyQuest(), { ok: theirsReady ? 'Start! 🗺️' : 'Ready 👍', celebrate: theirsReady })}>{mineReady ? 'Waiting…' : 'Naan ready'}</Button>
      </Glass>
    </>
  );
}

const remind = (id, card, plan) => syncReminders([{ id, status: 'accepted', startAt: planTime(plan), title: card.title }], { ask: true, type: 'quest' });

// One phone shows the word, the other phone has the options. Both people take a turn.
function WordStep({ quest }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [show, setShow] = useState(false);
  const name = nameOf(couple, partner);
  // partnerA acts first, then partnerB
  const actor = !quest.solved.partnerB ? 'partnerA' : 'partnerB';
  const word = quest.words[actor];
  useEffect(() => { setShow(false); }, [word.word]);

  async function guess(w) {
    const right = w === word.word;
    if (await run(() => actions.guessQuestWord(quest.id, w), { ok: right ? 'Correct! 🎉' : null })) { if (!right) run(async () => { throw new Error('Thappu 😄 Pudhu vaarthai vandhurukku.'); }); }
  }

  if (actor === me) {
    return (
      <Glass className="card quest-main">
        <h2>Un turn: sollaama kaattu</h2>
        <p className="small">Vaarthaiya sollaama acting mattum pannu. {name} phone-la 4 option irukku.</p>
        <button type="button" className="quest-word" onClick={() => setShow((v) => !v)} aria-expanded={show}>
          {show ? <strong>{word.word}</strong> : <span>Tap panni paaru</span>}{show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
        <p className="muted small">{name}-ku kaattidaadha 🤫</p>
      </Glass>
    );
  }
  return (
    <Glass className="card quest-main">
      <h2>{name} enna kaatraanga?</h2>
      <p className="small">Acting paathu correct-ana vaarthaiya tap pannu.</p>
      <div className="quest-options">{word.options.map((w) => <Button key={w} variant="ghost" onClick={() => guess(w)}>{w}</Button>)}</div>
    </Glass>
  );
}

function MissionStep({ quest, card }) {
  const { actions } = useMaamoo();
  const run = useRunner();
  const now = useNow();
  const minutes = questMinutes(card.id);
  const left = quest.timerAt ? Math.min(minutes * 60000, quest.timerAt + minutes * 60000 - now) : null;
  return (
    <>
      <SecretCard quest={quest} />
      <Glass className="card quest-main">
        <h2>{card.emoji} {card.title}</h2>
        <p>{card.text}</p>
        {left === null ? (
          <Button onClick={() => run(() => actions.startQuestTimer(quest.id), { ok: 'Start! Phone-a keezha vainga 📵' })}>{minutes} nimisham start</Button>
        ) : (
          <>
            <p className="quest-clock" role="timer">{left > 0 ? mmss(left) : 'Neram mudinjadhu 🎉'}</p>
            <p className="muted small">{left > 0 ? 'Phone-a keezha vainga. Screen off aanaalum timer odum.' : 'Mudicha apram adutha step-ku ponga.'}</p>
            <Button variant={left > 0 ? 'ghost' : 'primary'} onClick={() => run(() => actions.finishQuestMission(quest.id), { ok: 'Kadaisi step!' })}><Check size={16} /> Mudichitom</Button>
          </>
        )}
      </Glass>
      <ProofCard quest={quest} />
    </>
  );
}

function SecretCard({ quest }) {
  const { couple, me, partner } = useMaamoo();
  const [show, setShow] = useState(false);
  return (
    <Glass className="card" tone="lilac">
      <div className="row between"><strong>🤫 Un rahasya task</strong><Button variant="ghost" className="sm" aria-expanded={show} onClick={() => setShow((v) => !v)}>{show ? 'Marai' : 'Paaru'}</Button></div>
      <p className="small">{show ? secretById(quest.secrets[me].id)?.text : `${nameOf(couple, partner)}-ku theriyaama pannu. Kadaisila avanga kandupidikkanum.`}</p>
    </Glass>
  );
}

function ProofCard({ quest }) {
  const { couple, me, uid, actions } = useMaamoo();
  const run = useRunner();
  const [cam, setCam] = useState(false);
  const [mic, setMic] = useState(false);
  if (couple.demo) return null;
  const noPhoto = isPhotoOff(couple);
  const mine = quest.proof?.[me];
  const save = (kind) => async (data) => run(async () => { await saveStampMedia(couple.id, quest.id, me, uid, kind, data); await actions.addQuestProof(quest.id, kind); }, { ok: 'Passport-la serum ✅' });
  return (
    <Glass className="card">
      <strong>Passport-ku oru memory</strong>
      <p className="muted small">{mine ? `${mine === 'photo' ? 'Photo' : 'Voice'} save aachu. Vera onnu potta adhu maarum.` : `Aalukku onnu, venum na podunga.${noPhoto ? ' Photo venaam list-la irukku, so voice mattum.' : ''}`}</p>
      <div className="row">
        {noPhoto ? null : <Button variant="ghost" className="grow" onClick={() => setCam(true)}><Camera size={16} /> Photo</Button>}
        <Button variant="ghost" className="grow" onClick={() => setMic(true)}><Mic size={16} /> 3 sec voice</Button>
      </div>
      <PhotoCamera open={cam} title="Passport photo" onClose={() => setCam(false)} onSend={save('photo')} />
      <VoiceRecorder open={mic} onClose={() => setMic(false)} onSend={save('voice')} />
    </Glass>
  );
}

function EndStep({ quest }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [guess, setGuess] = useState('');
  const [line, setLine] = useState('');
  const [place, setPlace] = useState('');
  const name = nameOf(couple, partner);
  if (quest.end[me]) return <Glass className="card"><EmptyState emoji="⏳" title={`Waiting for ${name}`} text="Avanga mudicha udane stamp varum." /></Glass>;
  return (
    <>
      <Glass className="card">
        <h2 className="section-title">{name}-oda rahasya task enna?</h2>
        <div className="stack" role="group" aria-label="Rahasya task">
          {quest.secrets[partner].options.map((id) => <button type="button" key={id} className={`template date-card ${guess === id ? 'picked' : ''}`} aria-pressed={guess === id} onClick={() => setGuess(id)}>{secretById(id)?.text}</button>)}
        </div>
        <Field label="Best moment oru line-la" hint="optional"><input value={line} onChange={(e) => setLine(e.target.value)} maxLength={MAX_LINE} placeholder="Andha tea kadai uncle 😂" /></Field>
        {quest.place ? null : <Field label="Endha idam?" hint="optional"><input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={MAX_PLACE} placeholder="Marina beach" /></Field>}
        <Button disabled={!guess} onClick={() => run(() => actions.endQuest(quest.id, { guess, line, place }), { ok: quest.end[partner] ? 'Stamp vandhaachu 🛂' : 'Save aachu', xp: quest.end[partner] ? 15 : undefined, celebrate: Boolean(quest.end[partner]) })}>Mudi</Button>
      </Glass>
      <ProofCard quest={quest} />
    </>
  );
}

function StopQuest({ quest, onDone }) {
  const { couple, actions } = useMaamoo();
  const run = useRunner();
  const [ask, setAsk] = useState(false);
  async function stop() {
    if (!await run(() => actions.stopQuest(quest.id), { ok: 'Sari, quest stop 👍' })) return;
    if (!couple.demo) Object.entries(quest.proof || {}).forEach(([slot, kind]) => { if (kind) removeStampMedia(couple.id, quest.id, slot).catch(() => {}); });
    onDone();
  }
  return (
    <>
      <button type="button" className="link" onClick={() => setAsk(true)}>Indha quest venaam</button>
      <Sheet open={ask} onClose={() => setAsk(false)} title="Quest stop pannava?">
        <p>Penalty illa. {quest.proof && Object.values(quest.proof).some(Boolean) ? 'Pota photo, voice delete aagum. ' : ''}Apram vera card pick pannalaam.</p>
        <div className="row"><Button variant="ghost" className="grow" onClick={() => setAsk(false)}>Thodaru</Button><Button className="grow" onClick={stop}>Stop</Button></div>
      </Sheet>
    </>
  );
}

// ---------- Passport ----------
export function Passport({ onBack }) {
  const { couple, go } = useMaamoo();
  const [openId, setOpenId] = useState(null);
  const stamps = couple.passport;
  const open = stamps.find((s) => s.id === openId);
  return (
    <div className="screen">
      <PageHeader title="Namma Passport 🛂" subtitle={`${stamps.length} date stamp${stamps.length === 1 ? '' : 's'}`} onBack={onBack} />
      {stamps.length ? (
        <div className="stamp-grid">
          {stamps.map((s, i) => (
            <button type="button" key={s.id} className="stamp" style={{ '--tilt': `${[-4, 3, -2, 5][i % 4]}deg` }} onClick={() => setOpenId(s.id)}>
              <span className="stamp-emoji" aria-hidden="true">{s.emoji}</span><strong>{s.title}</strong><span className="tiny">{s.place ? `${s.place} · ` : ''}{s.day.split('-').reverse().join('/')}</span>
            </button>
          ))}
        </div>
      ) : <Glass className="card"><EmptyState emoji="🛂" title="Innum stamp illa" text="Oru date mudicha mudhal stamp inga varum." action={<Button onClick={() => go('quest')}>Date Quest</Button>} /></Glass>}
      <Sheet open={Boolean(open)} onClose={() => setOpenId(null)} title={open ? `${open.emoji} ${open.title}` : ''}>{open ? <StampView stamp={open} /> : null}</Sheet>
    </div>
  );
}

function StampView({ stamp }) {
  const { couple, me, partner } = useMaamoo();
  return (
    <div className="stack">
      <p className="row wrap tight"><Pill>{stamp.emoji} {stamp.title}</Pill><Pill>{stamp.day.split('-').reverse().join('/')}</Pill>{stamp.place ? <Pill><MapPin size={12} /> {stamp.place}</Pill> : null}</p>
      {[me, partner].map((slot) => {
        const end = stamp.end?.[slot];
        const other = slot === me ? partner : me;
        const secret = stamp.secrets?.[slot];
        const found = secret && stamp.end?.[other]?.guess === secret.id;
        return (
          <div key={slot} className="stamp-side">
            <strong>{nameOf(couple, slot)}</strong>
            {end?.line ? <p>“{end.line}”</p> : null}
            {secret ? <p className="muted small">🤫 {secretById(secret.id)?.text} · {found ? `${nameOf(couple, other)} kandupidichaachu` : 'Yaarum kandupidikkala 😎'}</p> : null}
            {stamp.media?.[slot] && !couple.demo ? <StampMedia stamp={stamp} slot={slot} /> : null}
          </div>
        );
      })}
    </div>
  );
}

function StampMedia({ stamp, slot }) {
  const { couple, actions } = useMaamoo();
  const run = useRunner();
  const [media, setMedia] = useState(undefined);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    let live = true;
    loadStampMedia(couple.id, stamp.id, slot).then((d) => { if (live) setMedia(d); }).catch(() => { if (live) setMedia(null); });
    return () => { live = false; };
  }, [couple.id, stamp.id, slot]);
  if (media === undefined) return <div className="snap-locked shimmer" />;
  if (!media) return <p className="muted small">Memory open aagala.</p>;
  const remove = () => run(async () => { await removeStampMedia(couple.id, stamp.id, slot); await actions.stampMediaGone(stamp.id, slot); }, { ok: 'Delete aachu' });
  return (
    <>
      {media.kind === 'photo' ? <img className="snap-media" src={media.data} alt={`${stamp.title} photo`} /> : <VoicePlayer src={media.data} />}
      {ask ? <div className="row small"><span className="grow">Rendu perukkum delete aagum. OK-va?</span><Button variant="ghost" className="sm" onClick={() => setAsk(false)}>Venaam</Button><Button className="sm" onClick={remove}>Delete</Button></div>
        : <button type="button" className="link" onClick={() => setAsk(true)}><Trash2 size={14} /> Delete</button>}
    </>
  );
}
