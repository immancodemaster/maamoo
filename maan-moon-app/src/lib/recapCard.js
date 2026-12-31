// Draws the Maasa recap share picture: numbers only, no names, no photos, nothing anyone wrote.
export function drawRecap({ title, rows, streak }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1920;
  const g = canvas.getContext('2d');
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#cf3566';
  const bg = g.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#efeaf7'); bg.addColorStop(1, '#fbe3ec');
  g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
  const font = (size, weight = 800) => { g.font = `${weight} ${size}px "Manrope Variable", Manrope, system-ui, sans-serif`; };
  g.textAlign = 'center'; g.fillStyle = '#2b2340';
  font(64); g.fillText('Our month', 540, 230);
  font(46, 700); g.fillStyle = accent; g.fillText(title, 540, 305);
  const shown = rows.slice(0, 6);
  shown.forEach((r, i) => {
    const y = 400 + i * 200;
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath(); g.roundRect(110, y, 860, 170, 44); g.fill();
    g.textAlign = 'left'; font(74); g.fillStyle = '#2b2340'; g.fillText(r.emoji, 160, y + 112);
    g.fillStyle = accent; font(84); g.fillText(String(r.n), 290, y + 115);
    const w = g.measureText(String(r.n)).width;
    g.fillStyle = '#2b2340'; font(40, 700); g.fillText(r.label, 320 + w, y + 104, 620 - w);
  });
  g.textAlign = 'center';
  if (streak) { font(48); g.fillStyle = '#2b2340'; g.fillText(`🔥 ${streak} day streak`, 540, 1700); }
  font(40, 700); g.fillStyle = '#6b6380'; g.fillText('maamOo', 540, 1810);
  return canvas;
}
export const recapBlob = (canvas) => new Promise((resolve, reject) => { canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture.'))), 'image/png'); });
