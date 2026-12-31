import { useEffect, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { nameOf } from '../lib/couple.js';
import { deleteStory, postStory, toggleReaction, watchStories } from '../lib/stories.js';
import { Avatar, Button, EmptyState, Glass, PageHeader, Pill, timeAgo, useMaamoo, useRunner } from '../ui/kit.jsx';

const MOODS = ['🥰 Soft', '😂 Silly', '🥺 Miss you', '😤 Grumpy', '🌧️ Low', '✨ Proud', '🍿 Random'];
const REACTIONS = ['❤️', '😂', '🥺', '🔥'];

export default function Stories({ onBack }) {
  const { couple, me, uid, actions } = useMaamoo();
  const run = useRunner();
  const [stories, setStories] = useState(null);
  const [mood, setMood] = useState(MOODS[0]);
  const [text, setText] = useState('');

  useEffect(() => watchStories(couple.id, setStories), [couple.id]);
  useEffect(() => { actions.markNotificationsRead('story'); }, [actions]);

  async function post(e) {
    e.preventDefault();
    const ok = await run(async () => { await postStory(couple.id, { author: me, authorUid: uid, mood, text }); await actions.rewardStory(); }, { ok: 'Diary-la save aachu 📖', xp: 5 });
    if (ok) setText('');
  }

  return (
    <div className="screen">
      <PageHeader title="Diary" subtitle="Your shared diary. Stays forever." onBack={onBack} />
      <Glass className="card" delay={0.04}>
        <form className="stack" onSubmit={post}>
          <div className="chips-scroll">
            {MOODS.map((m) => <button type="button" key={m} className={`chip ${mood === m ? 'active' : ''}`} onClick={() => setMood(m)}>{m}</button>)}
          </div>
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="What happened today?" aria-label="Diary page" required />
          <Button type="submit" disabled={!text.trim()}><Send size={16} /> Post · +5 XP</Button>
        </form>
      </Glass>
      {stories === null ? <p className="muted center">Loading…</p> : stories.length === 0 ? <EmptyState emoji="📖" title="Diary kaaliya irukku" text="Write the first page of your diary." /> : (
        <div className="stack">
          {stories.map((s, i) => (
            <Glass key={s.id} className="card story" delay={Math.min(i, 8) * 0.04}>
              <div className="row between">
                <span className="row tight"><Avatar name={nameOf(couple, s.author)} tone={s.author === me ? 'ink' : 'rose'} size={30} /><strong>{nameOf(couple, s.author)}</strong>{s.mood ? <Pill>{s.mood}</Pill> : null}</span>
                <span className="muted small">{timeAgo(s.createdAt)}</span>
              </div>
              <p className="story-text">{s.text}</p>
              <div className="row between">
                <div className="reactions">
                  {REACTIONS.map((r) => {
                    const who = s.reactions?.[r] || [];
                    return <button key={r} className={who.includes(me) ? 'on' : ''} onClick={() => run(() => toggleReaction(couple.id, s, r, me))} aria-label={`React ${r}`}>{r}{who.length ? <b>{who.length}</b> : null}</button>;
                  })}
                </div>
                {s.author === me ? <button className="icon-btn danger" aria-label="Delete page" onClick={() => { if (window.confirm('Delete this page?')) run(() => deleteStory(couple.id, s.id), { ok: 'Deleted' }); }}><Trash2 size={15} /></button> : null}
              </div>
            </Glass>
          ))}
        </div>
      )}
    </div>
  );
}
