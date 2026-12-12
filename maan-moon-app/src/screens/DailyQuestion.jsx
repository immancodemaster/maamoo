import { useEffect, useState } from 'react';
import { Check, Send } from 'lucide-react';
import { localDay, nameOf, togetherStreak, weekOf } from '../lib/couple.js';
import { challengeFor, promptFor } from '../lib/dailyQuestions.js';
import { effectiveChatStyle } from '../lib/chatStyles.js';
import { Button, Glass, Pill, useMaamoo, useRunner } from '../ui/kit.jsx';

// The one Home card that changes every day: a question most days, a thank-you on
// Wednesday and Sunday, plus this week's challenge. Your partner's answer stays
// hidden until you answer too, and days you both answer build the together streak.
export default function DailyQuestion({ delay = 0 }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const [text, setText] = useState('');
  const day = localDay();
  const prompt = promptFor(day);
  const answers = couple.dailyQ?.[day] || {};
  const mine = answers[me];
  const theirs = answers[partner];
  const streak = togetherStreak(couple.stats.qStreak, day);
  const partnerName = nameOf(couple, partner);
  const status = mine && theirs ? 'Both answered' : mine ? `Waiting for ${partnerName}` : theirs ? `${partnerName} answered!` : 'New';
  const hint = streak.doneToday
    ? null
    : streak.savable
      ? 'Nethu miss aachu. Rendu perum innaiku answer panna, intha vaara freeze 🧊 vechu streak save aagum.'
      : streak.count
        ? `Rendu perum answer panna 🔥 ${streak.count + 1} aagum.`
        : 'Rendu perum answer panna together streak start aagum 🔥';

  const week = weekOf(day);
  const challenge = challengeFor(week);
  const weekDone = couple.weekly?.[week] || {};
  const style = effectiveChatStyle(couple.profiles[me]);
  const promptText = useLocalized(prompt.text, style);
  const challengeText = useLocalized(challenge, style);

  async function submit(e) {
    e.preventDefault();
    const ok = await run(() => actions.answerDailyQuestion(text), { ok: theirs ? 'Revealed! 👀' : 'Answer locked 🔒', xp: 5, celebrate: Boolean(theirs) });
    if (ok) setText('');
  }

  const freezeText = streak.freezeLeft ? '🧊 1 freeze left this week' : '🧊 Freeze used this week';
  const title = prompt.kind === 'thanks' ? '💛 Nandri day' : '💭 Question of the day';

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

      <div className="daily-q-week">
        <div className="row between small">
          <strong>🎯 This week</strong>
          <span className="muted tiny">{weekDone[me] && weekDone[partner] ? 'Both done 🎉' : weekDone[partner] ? `${partnerName} done` : weekDone[me] ? `Waiting for ${partnerName}` : '+15 XP each'}</span>
        </div>
        <p className="small">{challengeText}</p>
        {!weekDone[me] && (
          <Button variant="ghost" onClick={() => run(() => actions.markChallengeDone(), { ok: weekDone[partner] ? 'Both done! 🎉' : 'Marked done ✅', xp: weekDone[partner] ? 15 : undefined, celebrate: Boolean(weekDone[partner]) })}>
            <Check size={16} /> We did it
          </Button>
        )}
      </div>
    </Glass>
  );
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
