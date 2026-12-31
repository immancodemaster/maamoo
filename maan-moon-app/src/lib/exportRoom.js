// "Download our room": one HTML file that opens in any browser, with the kept photos and voice clips inside it.
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { chatIdFor, stickerOf } from './chat.js';
import { nameOf } from './couple.js';
import { loadMedia } from './snaps.js';
import { loadStampMedia } from './stamps.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const when = (ts) => (ts ? new Date(ts).toLocaleString() : '');
const section = (title, rows) => (rows.length ? `<h2>${esc(title)}</h2>${rows.join('')}` : '');
const item = (head, body = '', foot = '') => `<article><strong>${esc(head)}</strong>${body ? `<p>${esc(body)}</p>` : ''}${foot ? `<small>${esc(foot)}</small>` : ''}</article>`;
const media = (kind, data) => (!/^data:(image|video|audio)\//.test(data || '') ? ''
  : kind === 'photo' ? `<img src="${esc(data)}" alt="">` : kind === 'video' ? `<video src="${esc(data)}" controls></video>` : `<audio src="${esc(data)}" controls></audio>`);

export function roomHtml(couple, { stories = [], snaps = [], stamps = [], chat = [] } = {}) {
  const n = (slot) => nameOf(couple, slot);
  const title = `${n('partnerA')} & ${n('partnerB')}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;padding:24px 16px;color:#2b2340;background:#f5f3f8;line-height:1.5}article{background:#fff;border-radius:14px;padding:12px 14px;margin:10px 0}p{white-space:pre-wrap;margin:6px 0}small{color:#6b6380}img,video{max-width:100%;border-radius:10px;display:block;margin-top:8px}</style></head><body>
<h1>${esc(title)}</h1><p>maamOo room · ${esc(when(couple.createdAt))} – ${esc(when(Date.now()))}</p>
${section('Love notes', ['partnerA', 'partnerB'].filter((s) => couple.loveNotes[s]?.text).map((s) => item(n(s), couple.loveNotes[s].text)))}
${section('Stories', stories.map((s) => item(`${n(s.author)} · ${s.mood || ''}`, s.text, when(s.createdAt))))}
${section('Chat', chat.map((m) => item(m.from === couple.slots.partnerA ? n('partnerA') : n('partnerB'), m.kind === 'text' ? m.text : m.kind === 'sticker' ? stickerOf(m.text).emoji : `[${m.kind}] ${m.text || ''}`, when(m.at))))}
${section('Snaps', snaps.map((s) => `<article><strong>${esc(n(s.author))}</strong> <small>${esc(when(s.createdAt))}</small>${media(s.kind, s.data)}</article>`))}
${section('Passport', couple.passport.map((s) => `<article><strong>${esc(`${s.emoji || ''} ${s.title || 'Date'}`)}</strong><p>${esc([s.place, ...Object.values(s.end || {}).map((e) => e?.line)].filter(Boolean).join('\n'))}</p><small>${esc(s.day || when(s.at))}</small>${stamps.filter((x) => x.questId === s.id).map((x) => media(x.kind, x.data)).join('')}</article>`))}
${section('Dreams', couple.dreams.map((d) => item(d.goalName, d.notes, [d.timePeriod, d.location, d.occupation].filter(Boolean).join(' · '))))}
${section('Rules', ['partnerA', 'partnerB'].flatMap((s) => couple.crimeLists[s].map((r) => item(`${n(s)}: ${r.crimeName}`, [r.rule, r.punishment].filter(Boolean).join('\n')))))}
${section('Pick-up lines', couple.pickupLines.map((l) => item(n(l.author), [l.text, l.punchline].filter(Boolean).join('\n'), when(l.createdAt))))}
${section('Daily answers', Object.entries(couple.dailyQ).map(([day, a]) => item(day, ['partnerA', 'partnerB'].filter((s) => a[s]?.text).map((s) => `${n(s)}: ${a[s].text}`).join('\n'))))}
</body></html>`;
}

export async function exportRoom(couple) {
  const me = auth.currentUser?.uid;
  const [stories, kept, chat] = await Promise.all([
    getDocs(query(collection(db, 'couples', couple.id, 'stories'), orderBy('createdAt', 'desc'))),
    getDocs(query(collection(db, 'couples', couple.id, 'snaps'), where('kept', '==', true))),
    getDocs(query(collection(db, 'chats', chatIdFor('couple', couple.id), 'messages'), orderBy('at'))).then((r) => r.docs.map((d) => d.data())).catch((e) => { if (e.code === 'permission-denied') return []; throw e; }) // no chat yet
  ]);
  const snaps = [];
  for (const d of kept.docs) snaps.push({ ...d.data(), data: await loadMedia(couple.id, d.id).catch(() => null) });
  const stamps = [];
  for (const s of couple.passport) {
    for (const slot of ['partnerA', 'partnerB']) {
      if (!s.media?.[slot]) continue;
      const got = await loadStampMedia(couple.id, s.id, slot).catch(() => null);
      if (got) stamps.push(got);
    }
  }
  const { saveFile } = await import('./saveFile.js');
  await saveFile('maamOo-room.html', new Blob([roomHtml(couple, { stories: stories.docs.map((d) => d.data()), snaps, stamps, chat: chat.filter((m) => !m.deleted && !m.once && !m.unlockAt && !m.hidden?.[me] && !(m.expiresAt && m.expiresAt <= Date.now())) })], { type: 'text/html' }));
}
