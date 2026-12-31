// What two people in a room are to each other. Each person picks their own answer
// ("how I see you"), and the two answers don't have to match.
export const RELATIONS = [
  { value: 'lover', label: 'Lover', emoji: '💘', hint: 'My person, my love' },
  { value: 'bestie', label: 'Best friend', emoji: '🤝', hint: 'Partner in crime' },
  { value: 'elder', label: 'Elder brother / sister', emoji: '🫶', hint: 'Elder sibling vibes' },
  { value: 'younger', label: 'Younger brother / sister', emoji: '🧸', hint: 'Younger sibling vibes' },
  { value: 'special', label: 'Special person', emoji: '✨', hint: "Can't name it. Just special" },
  { value: 'unknown', label: 'Unknown', emoji: '🌀', hint: 'Still figuring it out' },
  { value: 'custom', label: 'Custom', emoji: '✍️', hint: 'Type your own word' }
];

export const MAX_CUSTOM_RELATION = 20;

export function cleanRelation(input) {
  const type = RELATIONS.some((r) => r.value === input?.type) ? input.type : null;
  if (!type) return null;
  if (type !== 'custom') return { type };
  const label = String(input.label || '').trim().slice(0, MAX_CUSTOM_RELATION);
  return label ? { type, label } : null;
}

export function relationInfo(relation) {
  const r = RELATIONS.find((x) => x.value === relation?.type);
  if (!r) return null;
  if (r.value === 'custom') return { ...r, label: relation.label || 'Custom' };
  return r;
}

// "Kutty 🤝 Chellam": one word for the pair, used in titles and invites.
export function bondTitle(relA, relB) {
  const a = relA?.type;
  const b = relB?.type;
  if (!a && !b) return { title: 'Your room', emoji: '💞' };
  if (a === 'lover' && b === 'lover') return { title: 'Couple', emoji: '💞' };
  if (a === 'bestie' && b === 'bestie') return { title: 'Best friends', emoji: '🤝' };
  const sib = ['elder', 'younger'];
  if (sib.includes(a) && sib.includes(b)) return { title: 'Siblings', emoji: '🫶' };
  if (a && a === b && a !== 'custom') return { title: relationInfo(relA).label, emoji: relationInfo(relA).emoji };
  return { title: 'Something special', emoji: '✨' };
}
