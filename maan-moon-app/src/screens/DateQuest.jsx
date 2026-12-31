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

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayLabel = (day) => {
  if (day === localDay()) return 'Today';
  if (day === shiftDay(localDay(), 1)) return 'Tomorrow';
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
        <PageHeader title="Passport stamp! 🛂" subtitle="You finished it together" onBack={onBack} />
        <Glass className="card"><StampView stamp={fresh} /></Glass>
        <Button onClick={() => go('passport')}>See our Passport</Button>
      </div>
    );
  }
  if (!card) {
    return (
      <div className="screen">
        <PageHeader title="Date Quest 🗺️" onBack={onBack} />
        <Glass className="card"><EmptyState emoji="🃏" title="No date picked yet" text="Go to this week's date on Home and both pick the same card." action={<Button onClick={() => go('home')}>Go to Home</Button>} /></Glass>
      </div>
    );
  }
  const step = quest?.step || 0;
  return (
    <div className="screen">
      <PageHeader title="Date Quest 🗺️" subtitle={`${card.emoji} ${card.title}`} onBack={onBack} />
      {step ? (
        <ol className="quest-steps" aria-label="Quest steps">
          {['Word', 'Mission', 'Finish'].map((label, i) => <li key={label} className={step > i + 1 ? 'done' : step === i + 1 ? 'on' : ''} aria-current={step === i + 1 ? 'step' : undefined}><b>{step > i + 1 ? '✓' : i + 1}</b>{label}</li>)}
        </ol>
      ) : null}
      {step === 0 ? <PlanStep quest={quest} card={card} /> : null}
      {step === 1 ? <WordStep key={quest.id} quest={quest} /> : null}
      {step === 2 ? <MissionStep quest={quest} card={card} /> : null}
      {step === 3 ? <EndStep quest={quest} /> : null}
      {step > 0 && step < 3 ? <p className="muted small center">You need both phones. Be next to {nameOf(couple, partner)}, or on a call.</p> : null}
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
        <p className="row wrap tight"><Pill>{card.cost ? `Up to ₹${card.cost}` : '₹0'}</Pill><Pill>⏱️ {questMinutes(card.id)} min</Pill><Pill tone="butter">+15 XP each</Pill></p>
        {card.where === 'far' ? <p className="muted small">You can do this on a video call.</p> : card.where === 'near' ? <p className="muted small">Pick a public place and a safe time.</p> : null}
      </Glass>

      <Glass className="card">
        <h2 className="section-title"><CalendarDays size={18} /> When?</h2>
        {plan && !open ? (
          <>
            <p><strong>{planLabel(plan)}</strong> {plan.ok ? <Pill tone="mint">Set ✓</Pill> : <Pill>{plan.by === me ? `Waiting for ${name}` : `${name} is asking`}</Pill>}</p>
            <div className="row">
              {!plan.ok && plan.by !== me ? <Button className="grow" onClick={async () => { if (await run(() => actions.okQuestPlan(), { ok: 'Date fix 📅' })) remind(quest.id, card, plan); }}>OK</Button> : null}
              <Button variant="ghost" className="grow" onClick={() => { setDay(plan.day >= localDay() ? plan.day : localDay()); setTime(plan.time); setOpen(true); }}>Change time</Button>
            </div>
          </>
        ) : open ? (
          <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await run(() => actions.planQuest({ day, time }), { ok: `Sent to ${name}` })) setOpen(false); }}>
            <div className="chip-wrap" role="group" aria-label="Day">
              {Array.from({ length: 7 }, (_, i) => shiftDay(localDay(), i)).map((d) => <button type="button" key={d} className={`chip ${d === day ? 'active' : ''}`} aria-pressed={d === day} onClick={() => setDay(d)}>{dayLabel(d)}</button>)}
            </div>
            <Field label="Time"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></Field>
            <div className="row"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" className="grow">Ask</Button></div>
          </form>
        ) : <Button variant="ghost" onClick={() => setOpen(true)}>Set day and time</Button>}
      </Glass>

      <Glass className="card" tone={theirsReady && !mineReady ? 'rose' : ''}>
        <h2 className="section-title">Are you together now?</h2>
        <p className="small">{mineReady ? `${name} needs to tap ready. Ask them to open Date Quest on their phone.` : theirsReady ? `${name} is ready! Tap to start.` : 'Step 1 opens when you both tap ready.'}</p>
        <Button disabled={mineReady} onClick={() => run(() => actions.readyQuest(), { ok: theirsReady ? 'Start! 🗺️' : 'Ready 👍', celebrate: theirsReady })}>{mineReady ? 'Waiting…' : "I'm ready"}</Button>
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
    if (await run(() => actions.guessQuestWord(quest.id, w), { ok: right ? 'Correct! 🎉' : null })) { if (!right) run(async () => { throw new Error('Wrong 😄 Here is a new word.'); }); }
  }

  if (actor === me) {
    return (
      <Glass className="card quest-main">
        <h2>Your turn: act it out</h2>
        <p className="small">Act the word without saying it. {name} has 4 options on their phone.</p>
        <button type="button" className="quest-word" onClick={() => setShow((v) => !v)} aria-expanded={show}>
          {show ? <strong>{word.word}</strong> : <span>Tap to see</span>}{show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
        <p className="muted small">Don't show {name} 🤫</p>
      </Glass>
    );
  }
  return (
    <Glass className="card quest-main">
      <h2>What is {name} acting?</h2>
      <p className="small">Watch them and tap the right word.</p>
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
          <Button onClick={() => run(() => actions.startQuestTimer(quest.id), { ok: 'Started! Put the phones down 📵' })}>Start {minutes} min</Button>
        ) : (
          <>
            <p className="quest-clock" role="timer">{left > 0 ? mmss(left) : 'Time is up 🎉'}</p>
            <p className="muted small">{left > 0 ? 'Put the phone down. The timer runs even with the screen off.' : 'When you are done, go to the next step.'}</p>
            <Button variant={left > 0 ? 'ghost' : 'primary'} onClick={() => run(() => actions.finishQuestMission(quest.id), { ok: 'Last step!' })}><Check size={16} /> We did it</Button>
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
      <div className="row between"><strong>🤫 Your secret task</strong><Button variant="ghost" className="sm" aria-expanded={show} onClick={() => setShow((v) => !v)}>{show ? 'Hide' : 'Show'}</Button></div>
      <p className="small">{show ? secretById(quest.secrets[me].id)?.text : `Do it without telling ${nameOf(couple, partner)}. They guess it at the end.`}</p>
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
  const save = (kind) => async (data) => run(async () => { await saveStampMedia(couple.id, quest.id, me, uid, kind, data); await actions.addQuestProof(quest.id, kind); }, { ok: 'Added to the Passport ✅' });
  return (
    <Glass className="card">
      <strong>A memory for the Passport</strong>
      <p className="muted small">{mine ? `${mine === 'photo' ? 'Photo' : 'Voice'} saved. Add another to replace it.` : `One each, only if you want.${noPhoto ? ' Photos are on a "Not for me" list, so voice only.' : ''}`}</p>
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
  if (quest.end[me]) return <Glass className="card"><EmptyState emoji="⏳" title={`Waiting for ${name}`} text="The stamp comes as soon as they finish." /></Glass>;
  return (
    <>
      <Glass className="card">
        <h2 className="section-title">What was {name}'s secret task?</h2>
        <div className="stack" role="group" aria-label="Secret task">
          {quest.secrets[partner].options.map((id) => <button type="button" key={id} className={`template date-card ${guess === id ? 'picked' : ''}`} aria-pressed={guess === id} onClick={() => setGuess(id)}>{secretById(id)?.text}</button>)}
        </div>
        <Field label="Best moment in one line" hint="optional"><input value={line} onChange={(e) => setLine(e.target.value)} maxLength={MAX_LINE} placeholder="That tea shop uncle 😂" /></Field>
        {quest.place ? null : <Field label="Which place?" hint="optional"><input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={MAX_PLACE} placeholder="Marina beach" /></Field>}
        <Button disabled={!guess} onClick={() => run(() => actions.endQuest(quest.id, { guess, line, place }), { ok: quest.end[partner] ? 'You got a stamp 🛂' : 'Saved', xp: quest.end[partner] ? 15 : undefined, celebrate: Boolean(quest.end[partner]) })}>Finish</Button>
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
    if (!await run(() => actions.stopQuest(quest.id), { ok: 'Okay, quest stopped 👍' })) return;
    if (!couple.demo) Object.entries(quest.proof || {}).forEach(([slot, kind]) => { if (kind) removeStampMedia(couple.id, quest.id, slot).catch(() => {}); });
    onDone();
  }
  return (
    <>
      <button type="button" className="link" onClick={() => setAsk(true)}>Stop this quest</button>
      <Sheet open={ask} onClose={() => setAsk(false)} title="Stop this quest?">
        <p>No penalty. {quest.proof && Object.values(quest.proof).some(Boolean) ? 'The photo and voice you added will be deleted. ' : ''}You can pick another card after this.</p>
        <div className="row"><Button variant="ghost" className="grow" onClick={() => setAsk(false)}>Keep going</Button><Button className="grow" onClick={stop}>Stop</Button></div>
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
      <PageHeader title="Our Passport 🛂" subtitle={`${stamps.length} date stamp${stamps.length === 1 ? '' : 's'}`} onBack={onBack} />
      {stamps.length ? (
        <div className="stamp-grid">
          {stamps.map((s, i) => (
            <button type="button" key={s.id} className="stamp" style={{ '--tilt': `${[-4, 3, -2, 5][i % 4]}deg` }} onClick={() => setOpenId(s.id)}>
              <span className="stamp-emoji" aria-hidden="true">{s.emoji}</span><strong>{s.title}</strong><span className="tiny">{s.place ? `${s.place} · ` : ''}{s.day.split('-').reverse().join('/')}</span>
            </button>
          ))}
        </div>
      ) : <Glass className="card"><EmptyState emoji="🛂" title="No stamps yet" text="Finish one date to get your first stamp." action={<Button onClick={() => go('quest')}>Date Quest</Button>} /></Glass>}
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
            {secret ? <p className="muted small">🤫 {secretById(secret.id)?.text} · {found ? `${nameOf(couple, other)} guessed it` : 'No one guessed it 😎'}</p> : null}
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
  if (!media) return <p className="muted small">Could not open this memory.</p>;
  const remove = () => run(async () => { await removeStampMedia(couple.id, stamp.id, slot); await actions.stampMediaGone(stamp.id, slot); }, { ok: 'Deleted' });
  return (
    <>
      {media.kind === 'photo' ? <img className="snap-media" src={media.data} alt={`${stamp.title} photo`} /> : <VoicePlayer src={media.data} />}
      {ask ? <div className="row small"><span className="grow">This deletes it for both of you. OK?</span><Button variant="ghost" className="sm" onClick={() => setAsk(false)}>Cancel</Button><Button className="sm" onClick={remove}>Delete</Button></div>
        : <button type="button" className="link" onClick={() => setAsk(true)}><Trash2 size={14} /> Delete</button>}
    </>
  );
}
