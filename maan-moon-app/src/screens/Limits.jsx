import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { cleanLimits, LIMIT_TOPICS, limitLabels, limitsOf, MAX_CUSTOM_LIMIT, MAX_CUSTOM_LIMITS } from '../lib/limits.js';
import { Button, Glass, useMaamoo, useRunner } from '../ui/kit.jsx';
import { InfoTip } from '../ui/InfoTip.jsx';

// "Idhu venaam" list in Settings: what I don't want in cases or thandanai.
export function LimitsCard({ delay = 0 }) {
  const { couple, me, partner, actions } = useMaamoo();
  const run = useRunner();
  const saved = limitsOf(couple, me);
  const [draft, setDraft] = useState(saved);
  const [word, setWord] = useState('');
  const theirs = limitLabels(limitsOf(couple, partner));
  const changed = JSON.stringify(cleanLimits(draft)) !== JSON.stringify(saved);
  const toggle = (id) => setDraft((d) => ({ ...d, topics: d.topics.includes(id) ? d.topics.filter((x) => x !== id) : [...d.topics, id] }));
  const add = () => { setDraft((d) => cleanLimits({ ...d, custom: [...d.custom, word] })); setWord(''); };

  return (
    <Glass className="card" delay={delay}>
      <h2 className="section-title">🙏 Idhu venaam list</h2>
      <p className="row tight small muted">Case, thandanai-la idhu vara koodaadhu <InfoTip title="Idhu venaam list">{nameOf(couple, partner)} idha paakalam. Andha vaarthai irundha case anuppa mudiyaadhu. Ellaa vaarthaiyum pudikaadhu, so edhaavadhu vandhaalum case-la &quot;Idhu venaam&quot; tap pannunga. Penalty illa.</InfoTip></p>
      <div className="chip-wrap">
        {LIMIT_TOPICS.map((t) => (
          <button type="button" key={t.id} className={`chip ${draft.topics.includes(t.id) ? 'active' : ''}`} aria-pressed={draft.topics.includes(t.id)} onClick={() => toggle(t.id)}>{t.emoji} {t.label}</button>
        ))}
        {draft.custom.map((x) => (
          <button type="button" key={x} className="chip active" aria-label={`Remove ${x}`} onClick={() => setDraft((d) => ({ ...d, custom: d.custom.filter((y) => y !== x) }))}>{x} <X size={12} /></button>
        ))}
      </div>
      {draft.custom.length < MAX_CUSTOM_LIMITS ? (
        <div className="row">
          <input className="grow" value={word} maxLength={MAX_CUSTOM_LIMIT} onChange={(e) => setWord(e.target.value)} placeholder="Vera edhaavadhu (eg: karappan poochi)" aria-label="Your own word" />
          <Button type="button" variant="ghost" disabled={word.trim().length < 2} onClick={add}><Plus size={16} /> Add</Button>
        </div>
      ) : null}
      <Button disabled={!changed} onClick={() => run(() => actions.setLimits(draft), { ok: 'List saved 👍' })}>Save</Button>
      <p className="muted small">{nameOf(couple, partner)}-ku venaam: {theirs.length ? theirs.join(' · ') : 'innum edhuvum podala'}</p>
    </Glass>
  );
}
