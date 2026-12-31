import { useState } from 'react';
import { Check, MapPinned, SlidersHorizontal } from 'lucide-react';
import { localDay, nameOf, weekOf } from '../lib/couple.js';
import { DECK_BUDGETS, DECK_PLACES, deckState } from '../lib/dateDeck.js';
import { openQuest } from '../lib/quest.js';
import { planLabel } from './DateQuest.jsx';
import { packFor } from '../lib/questionPacks.js';
import { Button, Pill, Segmented, useMaamoo, useRunner } from '../ui/kit.jsx';

// This week's date: three cards, both pick one, do it, each marks it done.
export default function DateDeck({ useLocalized, chatStyle }) {
  const { couple, me, partner, actions, go } = useMaamoo();
  const run = useRunner();
  const [filters, setFilters] = useState(false);
  const deck = deckState(couple, weekOf(localDay()), packFor(couple));
  // A quest from last week stays here until it is finished or stopped.
  const quest = openQuest(couple);
  const old = quest && quest.week !== weekOf(localDay());
  const { cards, picks, settings } = deck;
  const chosen = old ? quest.card : deck.chosen;
  const done = old ? { partnerA: false, partnerB: false } : deck.done;
  const name = nameOf(couple, partner);
  const started = Boolean(picks[me] || picks[partner]);
  const status = done[me] && done[partner] ? 'Done 🎉'
    : done[partner] ? `${name} done` : done[me] ? `Waiting for ${name}`
      : chosen ? '+15 XP each' : picks[me] ? `Waiting for ${name}` : picks[partner] ? `${name} picked!` : 'Pick one';

  return (
    <div className="daily-q-week">
      <div className="row between small">
        <strong>🃏 This week's date</strong>
        <span className="row tight">
          <span className="muted tiny">{status}</span>
          {!started ? <button type="button" className="icon-btn" aria-label="Date filters" aria-expanded={filters} onClick={() => setFilters((v) => !v)}><SlidersHorizontal size={15} /></button> : null}
        </span>
      </div>
      {filters && !started ? (
        <div className="stack">
          <Segmented value={settings.place} onChange={(place) => run(() => actions.setDeck({ place }))} options={DECK_PLACES} />
          <Segmented value={settings.budget} onChange={(budget) => run(() => actions.setDeck({ budget }))} options={DECK_BUDGETS} />
        </div>
      ) : null}
      {chosen ? (
        <>
          <CardText card={chosen} useLocalized={useLocalized} chatStyle={chatStyle} />
          {done.partnerA && done.partnerB ? <Button variant="ghost" onClick={() => go('passport')}>🛂 Our Passport</Button> : (
            <Button onClick={() => go('quest')}><MapPinned size={16} /> {quest?.step ? 'Continue the quest' : quest?.plan ? `Date Quest · ${planLabel(quest.plan)}` : 'Open Date Quest'}</Button>
          )}
          {!done[me] && !quest?.step && !old ? (
            <button type="button" className="link" onClick={() => run(() => actions.markDateDone(), { ok: done[partner] ? 'Done! 🎉' : 'Marked done ✅', xp: done[partner] ? 15 : undefined, celebrate: done[partner] })}><Check size={16} /> We did it without the quest</button>
          ) : null}
        </>
      ) : (
        <div className="stack">
          {cards.map((card) => (
            <button type="button" key={card.id} className={`template date-card ${picks[me] === card.id ? 'picked' : ''}`} aria-pressed={picks[me] === card.id}
              onClick={() => run(() => actions.pickDateCard(card.id), { ok: picks[partner] === card.id ? 'Date set! 🎉' : `${card.emoji} picked`, celebrate: picks[partner] === card.id })}>
              <CardText card={card} useLocalized={useLocalized} chatStyle={chatStyle} />
              {picks[me] === card.id ? <Pill tone="mint">Your pick</Pill> : null}
              {picks[partner] === card.id ? <Pill tone="rose">{name} pick</Pill> : null}
            </button>
          ))}
          {picks[me] && picks[partner] ? <p className="muted tiny">You picked different cards. One of you can change to match.</p> : null}
        </div>
      )}
    </div>
  );
}

function CardText({ card, useLocalized, chatStyle }) {
  const text = useLocalized(card.text, chatStyle);
  return (
    <>
      <span className="row between"><strong>{card.emoji} {card.title}</strong><span className="muted tiny">{card.cost ? `Up to ₹${card.cost}` : '₹0'}</span></span>
      <span className="small">{text}</span>
    </>
  );
}
