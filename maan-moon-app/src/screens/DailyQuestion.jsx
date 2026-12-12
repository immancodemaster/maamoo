import { useState } from 'react';
import { Send } from 'lucide-react';
import { localDay, nameOf, togetherStreak } from '../lib/couple.js';
import { questionFor } from '../lib/dailyQuestions.js';
import { Button, Glass, Pill, useMaamoo, useRunner } from '../ui/kit.jsx';

// Home card: today's question. Your partner's answer stays hidden until you answer too.
export default function DailyQuestion({ delay = 0 }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState('');
  const day = localDay();
  const answers = couple.dailyQ?.[day] || {};
  const mine = answers[me];
  const theirs = answers[partner];
  const streak = togetherStreak(couple.stats.qStreak, day);
  const partnerName = nameOf(couple, partner);
  const status = mine && theirs ? 'Both answered' : mine ? `Waiting for ${partnerName}` : theirs ? `${partnerName} answered!` : 'New';
  const hint = streak.doneToday
    ? null
    : streak.savable
      ? `Nethu miss aachu. Rendu perum innaiku answer panna, intha vaara freeze 🧊 vechu streak save aagum.`
      : streak.count
        ? `Rendu perum answer panna 🔥 ${streak.count + 1} aagum.`
        : 'Rendu perum answer panna together streak start aagum 🔥';

  async function submit(e) {
    e.preventDefault();
    const ok = await run(() => actions.answerDailyQuestion(text), { ok: theirs ? 'Revealed! 👀' : 'Answer locked 🔒', xp: 5, celebrate: Boolean(theirs) });
    if (ok) setText('');
  }

  const freezeText = streak.freezeLeft ? '🧊 1 freeze left this week' : '🧊 Freeze used this week';

  return (
    <Glass className="card daily-q" delay={delay}>
      <div className="row between small">
        <strong>💭 Question of the day</strong>
        <span className="row tight">
          <span className="muted">{status}</span>
          <Pill tone="rose">🔥 {streak.count}</Pill>
        </span>
      </div>
      <p className="daily-q-text">{questionFor(day)}</p>
      {hint && <p className="muted tiny">{hint}</p>}
      {!mine ? (
        <form className="stack" onSubmit={submit}>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={theirs ? 'Answer pannunga, appo dhaan reveal aagum…' : 'Un answer…'} aria-label="Your answer" required />
          <Button type="submit" disabled={!text.trim()}><Send size={16} /> Answer · +5 XP</Button>
        </form>
      ) : (
        <div className="stack small">
          <p><b>You:</b> {mine.text}</p>
          {theirs ? <p><b>{partnerName}:</b> {theirs.text}</p> : <p className="muted">{partnerName} answer pannadhum reveal aagum 🔒</p>}
        </div>
      )}
      {streak.count > 0 && <p className="muted tiny">{freezeText} · Best: {Math.max(streak.best, streak.count)} days</p>}
    </Glass>
  );
}
