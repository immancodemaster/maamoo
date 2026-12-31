import { useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import { currentStreak } from '../lib/couple.js';
import { recapOf } from '../lib/together.js';
import { monthKey, monthName, shiftMonth } from '../lib/small.js';
import { drawRecap, recapBlob } from '../lib/recapCard.js';
import { shareFile } from '../lib/saveFile.js';
import { Button, EmptyState, Glass, PageHeader, Segmented, useMaamoo, useRunner } from '../ui/kit.jsx';

export default function Recap({ onBack }) {
  const { couple } = useMaamoo();
  const run = useRunner();
  const now = monthKey();
  const last = shiftMonth(now, -1);
  const [month, setMonth] = useState(() => (new Date().getDate() <= 7 && recapOf(couple, last).length ? last : now));
  const rows = useMemo(() => recapOf(couple, month), [couple, month]);
  const streak = month === now ? currentStreak(couple.stats.streak) : 0;
  const share = () => run(async () => { await shareFile(`maamOo-${month}.png`, await recapBlob(drawRecap({ title: monthName(month), rows, streak }))); });
  return (
    <div className="screen">
      <PageHeader title="Maasa recap" subtitle="Number mattum. Yaar ezhudhinadhum varaadhu." onBack={onBack} />
      <Segmented value={month} onChange={setMonth} options={[{ value: last, label: monthName(last) }, { value: now, label: 'Indha maasam' }]} />
      {rows.length ? (
        <Glass className="card">
          <div className="recap-grid">{rows.map((r) => <div key={r.key}><span aria-hidden="true">{r.emoji}</span><strong className="big">{r.n}</strong><span className="muted small">{r.label}</span></div>)}</div>
          {streak ? <p className="center">🔥 {streak} naal streak</p> : null}
          <Button onClick={share}><Share2 size={16} /> Picture share pannu</Button>
          <p className="muted small center">Picture-la peru, photo, message edhuvum irukaadhu.</p>
        </Glass>
      ) : <EmptyState emoji="📊" title="Innum edhuvum illa" text="Date, game, snap pannunga. Maasa kadaisila inga count theriyum." />}
    </div>
  );
}
