// maamOo live games: one small meeting point (Durable Object) per match.
// Both people connect with a WebSocket, prove who they are, and from then on each message goes to the other one.
// Nothing is stored or logged. Free plan: 100,000 requests a day, 20 messages count as one; past that it stops, nothing is billed.
import { DurableObject } from 'cloudflare:workers';

const ORIGINS = [
  'https://maamoo-ad539.web.app',
  'https://maamoo-ad539.firebaseapp.com',
  'https://localhost', // Android app (Capacitor)
  'http://localhost:5173'
];
const ID = /^[A-Za-z0-9_-]{4,64}$/;
const MAX_MESSAGE = 8000;
const MAX_PER_SECOND = 80;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const couple = url.searchParams.get('c') || '';
    const game = url.searchParams.get('g') || '';
    if (request.headers.get('upgrade') !== 'websocket') return new Response('maamOo live games', { status: 426 });
    const origin = request.headers.get('origin');
    if (!ORIGINS.includes(origin) && origin !== env.EXTRA_ORIGIN) return new Response('origin', { status: 403 });
    if (!ID.test(couple) || !ID.test(game)) return new Response('room', { status: 400 });
    return env.MATCH.get(env.MATCH.idFromName(`${couple}/${game}`)).fetch(request);
  }
};

// Which side of the couple this login is: 0 or 1, or -1 for a stranger.
// Google checks the token and our Firestore rules when we read the room with it, so a forged token gets nothing.
export async function sideOf(token, couple, env) {
  let uid;
  try { uid = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch { return -1; }
  const url = `${env.FIRESTORE_URL}/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/couples/${couple}?mask.fieldPaths=slots`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) return -1;
  const slots = (await res.json()).fields?.slots?.mapValue?.fields || {};
  return uid ? ['partnerA', 'partnerB'].findIndex((s) => slots[s]?.stringValue === uid) : -1;
}

export class Match extends DurableObject {
  async fetch(request) {
    if (this.ctx.getWebSockets().length >= 6) return new Response('full', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); // sleeps for free while nobody sends anything
    server.serializeAttachment({ couple: new URL(request.url).searchParams.get('c'), side: -1 });
    return new Response(null, { status: 101, webSocket: client });
  }

  people() {
    return this.ctx.getWebSockets().map((ws) => ({ ws, side: ws.deserializeAttachment()?.side ?? -1 })).filter((p) => p.side >= 0 && p.ws.readyState === 1);
  }

  tellRoom(except = null) {
    const people = this.people().filter((p) => p.ws !== except);
    const on = [0, 1].map((side) => people.some((p) => p.side === side));
    people.forEach((p) => p.ws.send(JSON.stringify({ t: 'room', on })));
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) { ws.close(4008, 'size'); return; }
    const who = ws.deserializeAttachment();
    if (who.side < 0) {
      // The first message must be the login.
      if (who.asked) { ws.close(4001, 'login'); return; }
      ws.serializeAttachment({ ...who, asked: true });
      let token = '';
      try { token = JSON.parse(data).token || ''; } catch { /* not a login */ }
      const side = await sideOf(String(token), who.couple, this.env).catch(() => -1);
      if (side < 0) { ws.close(4001, 'login'); return; }
      // The same person on a second screen takes over from the first.
      this.people().filter((p) => p.side === side).forEach((p) => { p.ws.serializeAttachment({ side: -1, asked: true }); p.ws.close(4002, 'moved'); });
      ws.serializeAttachment({ ...who, asked: true, side });
      this.tellRoom();
      return;
    }
    const second = Math.floor(Date.now() / 1000);
    ws.rate = ws.rate?.second === second ? { second, n: ws.rate.n + 1 } : { second, n: 1 };
    if (ws.rate.n > MAX_PER_SECOND) return;
    this.people().forEach((p) => { if (p.side !== who.side) p.ws.send(data); });
  }

  webSocketClose(ws) { this.tellRoom(ws); }
  webSocketError(ws) { this.tellRoom(ws); }
}
