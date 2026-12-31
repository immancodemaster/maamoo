// maamOo AI: checks the Firebase login, then asks an open model on Cloudflare Workers AI.
// Free plan: 10,000 neurons a day; past that requests fail (nothing is billed).
// Never log prompts or replies here, they can hold private chats.
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const ORIGINS = [
  'https://maamoo-ad539.web.app',
  'https://maamoo-ad539.firebaseapp.com',
  'https://localhost', // Android app (Capacitor)
  'http://localhost:5173'
];
const MAX_PROMPT = 24000; // 30 panchayat messages of 500 characters, plus names and instructions
const MAX_BODY = 100000;

let keyCache = { keys: [], until: 0 };

const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64json = (s) => JSON.parse(new TextDecoder().decode(b64(s)));

async function getKey(kid) {
  const cached = keyCache.keys.find((k) => k.kid === kid);
  if (cached && Date.now() < keyCache.until) return cached;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error('keys');
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1] || 3600);
  keyCache = { keys: (await res.json()).keys, until: Date.now() + maxAge * 1000 };
  return keyCache.keys.find((k) => k.kid === kid);
}

// Returns the Firebase user id, or null when the token is not a valid login for this project.
export async function verifyToken(token, projectId, now = Date.now()) {
  let header, claims, signature;
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  try {
    header = b64json(parts[0]);
    claims = b64json(parts[1]);
    signature = b64(parts[2]);
  } catch { return null; }
  const secs = now / 1000;
  if (header.alg !== 'RS256' || !header.kid) return null;
  if (claims.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (!(claims.exp > secs) || !(claims.iat <= secs + 60) || !claims.sub || typeof claims.sub !== 'string') return null;
  const jwk = await getKey(header.kid);
  if (!jwk) return null;
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, algorithm, false, ['verify']);
  const ok = await crypto.subtle.verify(algorithm.name, key, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  return ok ? claims.sub : null;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin');
    const headers = { 'cache-control': 'no-store', vary: 'Origin' };
    if (ORIGINS.includes(origin)) {
      headers['access-control-allow-origin'] = origin;
      headers['access-control-allow-headers'] = 'authorization, content-type';
      headers['access-control-allow-methods'] = 'POST';
      headers['access-control-max-age'] = '86400';
    }
    const reply = (status, body) => Response.json(body, { status, headers });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405, { error: 'method' });

    let uid;
    try {
      uid = await verifyToken((request.headers.get('authorization') || '').replace(/^Bearer /, ''), env.FIREBASE_PROJECT_ID);
    } catch { return reply(503, { error: 'unavailable' }); }
    if (!uid) return reply(401, { error: 'login' });
    if (!(await env.PER_USER.limit({ key: uid })).success) return reply(429, { error: 'slow_down' });

    if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return reply(413, { error: 'too_long' });
    const prompt = (await request.json().catch(() => null))?.prompt;
    if (typeof prompt !== 'string' || !prompt.trim()) return reply(400, { error: 'prompt' });
    if (prompt.length > MAX_PROMPT) return reply(413, { error: 'too_long' });

    try {
      const out = await env.AI.run(env.MODEL, {
        messages: [{ role: 'user', content: prompt }],
        max_completion_tokens: 1200, // Tamil script needs many tokens
        temperature: 0.9,
        chat_template_kwargs: { enable_thinking: false } // thinking would eat the free quota
      });
      const text = (out?.choices?.[0]?.message?.content ?? out?.response ?? '').trim();
      return text ? reply(200, { text }) : reply(502, { error: 'empty' });
    } catch (error) {
      const msg = String(error?.message || error);
      // Cloudflare's "daily free allocation of 10,000 neurons" is used up until 00:00 UTC (5:30 AM IST).
      if (/\b4006\b|daily free allocation|neurons/i.test(msg)) return reply(429, { error: 'daily_limit' });
      return reply(502, { error: 'ai' });
    }
  }
};
