// The live connection between two phones during a game, through our own small Worker in play-worker/.
import { auth } from './firebase.js';

const PLAY_URL = import.meta.env.VITE_PLAY_URL || 'wss://maamoo-play.maamoo.workers.dev';

// handlers: { room(on), message(data), state('joining' | 'open' | 'lost' | 'moved') }
export function openLink(coupleId, gameId, handlers) {
  let ws = null;
  let closed = false;
  let tries = 0;
  let timer = 0;

  async function connect() {
    handlers.state(tries ? 'lost' : 'joining');
    const retry = () => {
      if (closed) return;
      handlers.state('lost');
      tries += 1;
      window.clearTimeout(timer);
      timer = window.setTimeout(connect, Math.min(8000, 500 * 2 ** tries));
    };
    let token;
    try { token = await auth.currentUser.getIdToken(); } catch { retry(); return; }
    if (closed) return;
    const mine = new WebSocket(`${PLAY_URL}/?c=${encodeURIComponent(coupleId)}&g=${encodeURIComponent(gameId)}`);
    ws = mine;
    mine.onopen = () => mine.send(JSON.stringify({ token }));
    mine.onmessage = (e) => {
      let data;
      try { data = JSON.parse(e.data); } catch { return; }
      if (data.t === 'room') { tries = 0; handlers.state('open'); handlers.room(data.on); } else handlers.message(data);
    };
    mine.onclose = (e) => {
      if (closed || ws !== mine) return;
      if (e.code === 4002) { handlers.state('moved'); return; }
      retry();
    };
  }
  connect();
  return {
    send: (data) => { if (ws?.readyState === 1) ws.send(JSON.stringify(data)); },
    close: () => { closed = true; window.clearTimeout(timer); ws?.close(1000); }
  };
}
