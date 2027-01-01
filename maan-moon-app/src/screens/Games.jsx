import { gameCatalog, PROPOSAL_GAMES } from '../lib/games.js';

// The list shown when someone fights a case. Playing happens in the Game Zone (arcade/GameZone.jsx).
export function GameChooser({ onChoose, forProposal = false }) {
  const list = forProposal ? gameCatalog.filter((g) => PROPOSAL_GAMES.includes(g.type)) : gameCatalog;
  return (
    <div className="game-grid">
      {list.map((g, i) => (
        <button key={g.type} className="glass game-tile pop-in" style={{ animationDelay: `${i * 0.03}s` }} onClick={() => onChoose(g.type)}>
          <span className="game-emoji anim-bob" style={{ animationDelay: `${i * 0.2}s` }}>{g.emoji}</span>
          <strong>{g.title}</strong>
          <span className="muted small">{g.blurb}</span>
        </button>
      ))}
    </div>
  );
}
