import { useState } from 'react';
import { Button, DeerMoon } from '../ui/kit.jsx';

const STEPS = [
  { emoji: '🏠', title: 'Home', text: 'Your crime count, XP level, streak and the latest proposal — all on one screen.' },
  { emoji: '📜', title: 'Proposals', text: 'Caught them breaking a rule? Propose a crime + punishment. They can accept… or fight it with a game.' },
  { emoji: '🎮', title: 'Games', text: '11 two-player games. Win to edit or deny a punishment, and earn +1 bonus.' },
  { emoji: '🛒', title: 'Crime cart', text: 'Accepted rules become reusable. Add repeat crimes to the cart and log them in one go.' },
  { emoji: '🎁', title: 'Bonus', text: 'Earn bonus from games and loved pick-up lines. 1 bonus skips 1 punishment.' },
  { emoji: '⚖️', title: 'Naatamai', text: 'Big fight? Both say your side and let the AI village elder judge.' },
  { emoji: '📖', title: 'Stories & dreams', text: 'A shared diary and a PIN-locked corner for future plans.' },
  { emoji: '🔥', title: 'XP & streaks', text: 'Every action earns XP. Use the app every day to keep the streak alive.' }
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
          <Button className="grow" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? 'Start the cringe 💘' : 'Next'}</Button>
        </div>
      </div>
    </div>
  );
}
