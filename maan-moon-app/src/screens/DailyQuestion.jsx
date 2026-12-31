import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { localDay, nameOf, togetherStreak } from '../lib/couple.js';
import { promptFor } from '../lib/dailyQuestions.js';
import { packFor, packInfo, QUESTION_PACKS } from '../lib/questionPacks.js';
import { cardStyle } from '../lib/chatStyles.js';
import { Button, Glass, Pill, Sheet, useMaamoo, useRunner } from '../ui/kit.jsx';
import DateDeck from './DateDeck.jsx';

// The one Home card that changes every day: a question most days, a thank-you on
// Wednesday and Sunday. Your partner's answer stays
// hidden until you answer too, and days you both answer build the together streak.
export default function DailyQuestion({ delay = 0 }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState('');
  const day = localDay();
  const [packOpen, setPackOpen] = useState(false);
  const answers = couple.dailyQ?.[day] || {};
  const pack = packFor(couple);
  // The first answer fixes today's pack, so changing it later never swaps a question someone answered.
  const prompt = promptFor(day, answers.pack || pack);
  const mine = answers[me];
  const theirs = answers[partner];
  const streak = togetherStreak(couple.stats.qStreak, day);
  const partnerName = nameOf(couple, partner);
  const status = mine && theirs ? 'Both answered' : mine ? `Waiting for ${partnerName}` : theirs ? `${partnerName} answered!` : 'New';
  const hint = streak.doneToday
    ? null
    : streak.savable
      ? (streak.by === 'freeze' ? 'You missed yesterday. Both answer today and a freeze saves your streak 🧊' : 'You missed a few days. No problem, a leave saves your streak 🏖️')
      : streak.count
        ? `Both answer to make it 🔥 ${streak.count + 1}`
        : 'Both answer to start a streak 🔥';

  const style = cardStyle(couple.profiles[me]);
  const promptText = useLocalized(prompt.text, style);

  async function submit(e) {
    e.preventDefault();
    const ok = await run(() => actions.answerDailyQuestion(text), { ok: theirs ? 'Revealed! 👀' : 'Answer locked 🔒', xp: 5, celebrate: Boolean(theirs) });
    if (ok) setText('');
  }

  const freezeText = streak.freezeLeft ? '🧊 1 freeze left this week' : '🧊 Freeze used this week';
  const leaveText = `🏖️ leave ${streak.leaveLeft}/2`;
  const title = prompt.kind === 'thanks' ? '💛 Thank you day' : '💭 Question of the day';

  return (
    <Glass className="card daily-q" delay={delay}>
      <div className="row between small">
        <strong>{title}</strong>
        <span className="row tight">
          <span className="muted">{status}</span>
          <Pill tone="rose">🔥 {streak.count}</Pill>
        </span>
      </div>
      <p className="daily-q-text">{promptText}</p>
      <button type="button" className="chip pack-chip" onClick={() => setPackOpen(true)} aria-label="Change question pack">{packInfo(pack).emoji} {packInfo(pack).label} ▾</button>
      {hint && <p className="muted tiny">{hint}</p>}
      {!mine ? (
        <form className="stack" onSubmit={submit}>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={theirs ? 'Answer to see theirs…' : 'Your answer…'} aria-label="Your answer" required />
          <Button type="submit" disabled={!text.trim()}><Send size={16} /> Answer · +5 XP</Button>
        </form>
      ) : (
        <div className="stack small">
          <p><b>You:</b> {mine.text}</p>
          {theirs ? <p><b>{partnerName}:</b> {theirs.text}</p> : <p className="muted">Shows when {partnerName} answers 🔒</p>}
        </div>
      )}
      {streak.count > 0 && <p className="muted tiny">{freezeText} · {leaveText} · Best: {Math.max(streak.best, streak.count)} day{Math.max(streak.best, streak.count) === 1 ? '' : 's'}</p>}

      <Sheet open={packOpen} onClose={() => setPackOpen(false)} title="Question pack">
        <div className="stack">
          <p className="muted small">You both share one pack. {answers[me] || answers[partner] ? 'The question for today stays. The new pack starts tomorrow.' : 'Change it and you get a new question today.'}</p>
          {QUESTION_PACKS.map((p) => (
            <button type="button" key={p.id} className={`template ${p.id === pack ? 'picked' : ''}`} aria-pressed={p.id === pack}
              onClick={async () => { await run(() => actions.setQuestionPack(p.id), { ok: `${p.emoji} ${p.label} pack` }); setPackOpen(false); }}>
              <strong>{p.emoji} {p.label}</strong><span className="muted small">{p.hint}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </Glass>
  );
}

// This week's date deck, as its own card on Home.
export function DateDeckCard() {
  const { couple, me } = useMaamoo();
  return <Glass className="card daily-q"><DateDeck useLocalized={useLocalized} chatStyle={cardStyle(couple.profiles[me])} /></Glass>;
}

// Show the line in the person's chat style; keep the original until (or if) that fails.
function useLocalized(text, style) {
  const [shown, setShown] = useState({ key: '', value: text });
  const key = `${style}|${text}`;
  useEffect(() => {
    let live = true;
    import('../lib/ai.js')
      .then((m) => m.localizeText(text, style))
      .then((value) => { if (live && value) setShown({ key, value }); })
      .catch(() => {});
    return () => { live = false; };
  }, [key, text, style]);
  return shown.key === key ? shown.value : text;
}
