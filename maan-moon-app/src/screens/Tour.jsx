import { useState } from 'react';
import { Button, DeerMoon } from '../ui/kit.jsx';

// Three steps only: rule → case → thandanai. Everything else (games, XP, escape pass) shows up as they use it.
const STEPS = [
  { emoji: '📜', title: '1 · Rule podunga', text: 'Unga rendu perukkum oru jolly rule. Eg: "Good night sollaama thoongakoodaadhu."' },
  { emoji: '⚖️', title: '2 · Thappu pannaa, Case போடு', text: 'Rule-a meerinaa oru tap-la case podunga. Avanga accept pannalam, illa game-la jeyichu escape aagalam.' },
  { emoji: '🎁', title: '3 · Cute thandanai', text: '3 voice notes, oru selfie, oru treat… Games-um pick-up lines-um jeyichaa escape pass kidaikkum.' }
];

export default function Tour({ onClose }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <div className="tour-backdrop" onClick={onClose}>
      <div className="tour glass pop-in" role="dialog" aria-label="App tour" onClick={(e) => e.stopPropagation()}>
        {i === 0 ? <DeerMoon size={64} /> : null}
        <div className="tour-emoji anim-bob" key={step.title}>{step.emoji}</div>
        <h2>{step.title}</h2>
        <p>{step.text}</p>
        <div className="dots" aria-hidden="true">{STEPS.map((s, k) => <i key={s.title} className={k === i ? 'on' : ''} />)}</div>
        <div className="row">
          <Button variant="ghost" className="grow" onClick={onClose}>Skip</Button>
          <Button className="grow" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? 'Start pannalaam 💘' : 'Next'}</Button>
        </div>
      </div>
    </div>
  );
}
