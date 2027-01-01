// Find a game among many: type a name or pick a kind.
import { useState } from 'react';
import { Search } from 'lucide-react';
import { buzz } from '../ui/kit.jsx';
import { KINDS } from './list.js';

export function useFinder() {
  const [text, setText] = useState('');
  const [kind, setKind] = useState('all');
  const word = text.trim().toLowerCase();
  const fits = (g) => (kind === 'all' || g.kind === kind) && (!word || g.title.toLowerCase().includes(word));
  return { text, setText, kind, setKind, fits };
}

export function Finder({ finder, count }) {
  return (
    <div className="finder">
      <label><Search size={18} aria-hidden="true" /><input type="search" value={finder.text} onChange={(e) => finder.setText(e.target.value)} placeholder="Find a game" aria-label="Find a game" /></label>
      <div className="finder-kinds">{KINDS.map(([id, name]) => <button key={id} type="button" aria-pressed={finder.kind === id} onClick={() => { buzz(); finder.setKind(id); }}>{name}</button>)}</div>
      {count ? null : <p className="zone-note center">No game with that name.</p>}
    </div>
  );
}
