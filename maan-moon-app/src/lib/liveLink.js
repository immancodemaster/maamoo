// The live connection between two phones during a game, through our own small Worker in play-worker/.
import { auth } from './firebase.js';

const PLAY_URL = import.meta.env.VITE_PLAY_URL || 'wss://maamoo-play.maamoo.workers.dev';

// A couple's game.
export const openLink = (coupleId, gameId, handlers) => connectTo(`c=${encodeURIComponent(coupleId)}&g=${encodeURIComponent(gameId)}`, async () => ({ token: await auth.currentUser.getIdToken() }), handlers);
// An open room: the host has a login, a guest only the code. key: the same guest coming back.
export const openRoomLink = (code, host, key, handlers) => connectTo(`c=open&g=${code}`, async () => (host ? { host: true, token: await auth.currentUser.getIdToken() } : { key }), handlers);

// handlers: { room(on), message(data), state('joining' | 'open' | 'lost' | 'moved' | 'nobody' | 'full') }
function connectTo(query, hello, handlers) {
  let ws = null;
  let closed = false;
  let tries = 0;
  let timer = 0;

  async function connect() {
    if (!tries) handlers.state('joining');
    const retry = (why = 'lost') => {
      if (closed) return;
      handlers.state(why);
      tries += 1;
      window.clearTimeout(timer);
      timer = window.setTimeout(connect, Math.min(8000, 500 * 2 ** tries));
    };
    let first;
    try { first = await hello(); } catch { retry(); return; }
    if (closed) return;
    const mine = new WebSocket(`${PLAY_URL}/?${query}`);
    ws = mine;
    mine.onopen = () => mine.send(JSON.stringify(first));
    mine.onmessage = (e) => {
      let data;
      try { data = JSON.parse(e.data); } catch { return; }
      if (data.t === 'room') { tries = 0; handlers.state('open'); handlers.room(data.on); } else handlers.message(data);
    };
    mine.onclose = (e) => {
      if (closed || ws !== mine) return;
      if (e.code === 4002) { handlers.state('moved'); return; }
      if (e.code === 4003) { handlers.state('full'); return; }
      if (e.code === 4004) { tries = Math.min(tries, 2); retry('nobody'); return; } // the host is away: look again every few seconds
      retry();
    };
  }
  connect();
  return {
    send: (data) => { if (ws?.readyState === 1) ws.send(JSON.stringify(data)); },
    close: () => { closed = true; window.clearTimeout(timer); ws?.close(1000); }
  };
}
