// The AI Worker: who gets in, what comes back. The model is faked; no network.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import worker from '../ai-worker/src/index.js';

const PROJECT = 'maamoo-ad539';
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const enc = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
let good, other;

async function token(claims = {}, keys = good, header = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: 'k1', ...header })}.${enc({ aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: 'moon', iat: now - 5, exp: now + 3600, ...claims })}`;
  const sig = await crypto.subtle.sign(RSA.name, keys.privateKey, new TextEncoder().encode(body));
  return `${body}.${Buffer.from(sig).toString('base64url')}`;
}

const makeEnv = (run = async () => ({ choices: [{ message: { content: ' Vaanga ' } }] }), allow = true) => ({
  FIREBASE_PROJECT_ID: PROJECT, MODEL: 'm', AI: { run: vi.fn(run) }, PER_USER: { limit: vi.fn(async () => ({ success: allow })) }
});
const call = async (env, jwt, body = { prompt: 'hi' }, origin = 'https://localhost') => {
  const res = await worker.fetch(new Request('https://ai.test/', { method: 'POST', headers: { origin, ...(jwt ? { authorization: `Bearer ${jwt}` } : {}) }, body: JSON.stringify(body) }), env);
  return { status: res.status, body: await res.json(), cors: res.headers.get('access-control-allow-origin') };
};

beforeAll(async () => {
  const make = () => crypto.subtle.generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  [good, other] = await Promise.all([make(), make()]);
  const jwk = await crypto.subtle.exportKey('jwk', good.publicKey);
  vi.stubGlobal('fetch', async () => Response.json({ keys: [{ ...jwk, kid: 'k1' }] }));
  return () => vi.unstubAllGlobals();
});

describe('AI worker', () => {
  it('answers a signed-in person, in the Android app too', async () => {
    const env = makeEnv();
    expect(await call(env, await token())).toEqual({ status: 200, body: { text: 'Vaanga' }, cors: 'https://localhost' });
    expect(env.PER_USER.limit).toHaveBeenCalledWith({ key: 'moon' });
  });
  it('refuses missing, expired, forged and other-project logins without using the AI', async () => {
    const env = makeEnv();
    const bad = ['', 'a.b.c', await token({ exp: 1 }), await token({}, other), await token({ aud: 'x' }), await token({ iss: 'x' }), await token({}, good, { alg: 'none' }), await token({}, good, { kid: 'k2' }), await token({ sub: '' })];
    for (const jwt of bad) expect((await call(env, jwt)).status).toBe(401);
    expect(env.AI.run).not.toHaveBeenCalled();
  });
  it('limits speed and size, and gives other sites no CORS', async () => {
    const jwt = await token();
    expect((await call(makeEnv(undefined, false), jwt)).body.error).toBe('slow_down');
    expect((await call(makeEnv(), jwt, { prompt: 'x'.repeat(24001) })).status).toBe(413);
    expect((await call(makeEnv(), jwt, {})).status).toBe(400);
    expect((await call(makeEnv(), jwt, undefined, 'https://evil.test')).cors).toBe(null);
  });
  it('tells the free daily limit apart from other failures', async () => {
    const jwt = await token();
    const fail = (m) => makeEnv(async () => { throw new Error(m); });
    expect((await call(fail('4006: you have used up your daily free allocation of 10,000 neurons'), jwt)).body.error).toBe('daily_limit');
    expect((await call(fail('boom'), jwt)).body.error).toBe('ai');
  });
});
