import { useState } from 'react';
import { Info } from 'lucide-react';
import { Sheet } from './kit.jsx';

// A small (i) button. Longer help sits behind it instead of under the controls.
export function InfoTip({ title = 'How it works', children }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="info-tip" aria-label={title} onClick={(e) => { e.stopPropagation(); setOpen(true); }}><Info size={16} /></button>
      {open ? <Sheet open onClose={() => setOpen(false)} title={title}><div className="info-body small">{children}</div></Sheet> : null}
    </>
  );
}
