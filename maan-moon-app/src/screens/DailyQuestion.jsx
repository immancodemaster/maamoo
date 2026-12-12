import { useState } from 'react';
import { Send } from 'lucide-react';
import { localDay, nameOf } from '../lib/couple.js';
import { questionFor } from '../lib/dailyQuestions.js';
import { Button, Glass, useMaamoo, useRunner } from '../ui/kit.jsx';

// Home card: today's question. Your partner's answer stays hidden until you answer too.
export default function DailyQuestion({ delay = 0 }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState('');
  const day = localDay();
  const answers = couple.dailyQ?.[day] || {};
  const mine = answers[me];
  const theirs = answers[partner];

  async function submit(e) {
    e.preventDefault();
    const ok = await run(() => actions.answerDailyQuestion(text), { ok: theirs ? 'Revealed! 👀' : 'Answer locked 🔒', xp: 5, celebrate: Boolean(theirs) });
    if (ok) setText('');
  }

  return (
    <Glass className="card daily-q" delay={delay}>
      <div className="row between small">
        <strong>💭 Question of the day</strong>
        <span className="muted">{mine && theirs ? 'Both answered' : mine ? `Waiting for ${nameOf(couple, partner)}` : theirs ? `${nameOf(couple, partner)} answered!` : 'New'}</span>
      </div>
      <p className="daily-q-text">{questionFor(day)}</p>
      {!mine ? (
        <form className="stack" onSubmit={submit}>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={theirs ? 'Answer pannunga, appo dhaan reveal aagum…' : 'Un answer…'} aria-label="Your answer" required />
          <Button type="submit" disabled={!text.trim()}><Send size={16} /> Answer · +5 XP</Button>
        </form>
      ) : (
        <div className="stack small">
          <p><b>You:</b> {mine.text}</p>
          {theirs ? <p><b>{nameOf(couple, partner)}:</b> {theirs.text}</p> : <p className="muted">{nameOf(couple, partner)} answer pannadhum reveal aagum 🔒</p>}
        </div>
      )}
    </Glass>
  );
}
