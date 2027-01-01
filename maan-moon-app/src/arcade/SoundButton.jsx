import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { isMuted, play, setMuted } from './sound.js';

// Turns all Game Zone sounds on or off. The choice is kept on this phone.
export default function SoundButton() {
  const [off, setOff] = useState(isMuted);
  const flip = () => { setMuted(!off); setOff(!off); if (off) play('point'); };
  return <button type="button" className="toon-btn toon-sm" aria-label="Sound" aria-pressed={!off} onClick={flip}>{off ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>;
}
