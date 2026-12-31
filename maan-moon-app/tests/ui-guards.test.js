// Two bugs that only showed on a real phone: keep them from coming back.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

describe('phone-only regressions', () => {
  it('styles never hand-write -webkit-backdrop-filter (the build would drop the one Android reads)', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).not.toContain('-webkit-backdrop-filter');
  });

  it('the native uploader starts even though a Capacitor plugin answers to any method name', async () => {
    // Like the real bridge: every property is a function, and unknown ones (then) reject.
    const started = vi.fn(async () => ({ id: 'up1' }));
    const known = { addListener: async () => ({}), startUpload: started, removeUpload: async () => ({}), acknowledgeEvent: async () => ({}) };
    const Uploader = new Proxy({}, { get: (_, name) => known[name] || (() => Promise.reject(new Error(`"Uploader.${String(name)}()" is not implemented on android`))) });
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    vi.stubGlobal('fetch', async () => ({ ok: true, status: 200, headers: { get: () => 'https://upload.test/x' } }));
    vi.doMock('@capgo/capacitor-uploader', () => ({ Uploader }));
    vi.doMock('../src/lib/firebase.js', () => ({ app: { options: { storageBucket: 'b' } }, auth: { currentUser: { getIdToken: async () => 't' } } }));
    vi.doMock('../src/lib/movies.js', () => ({ saveVideo: async () => true, saveViewer: async () => {} }));
    const { startNativeUpload } = await import('../src/lib/nativeUpload.js');
    await Promise.race([
      startNativeUpload('c1', 'm1', 'partnerA', { path: '/v.mp4', size: 10, type: 'video/mp4' }),
      new Promise((_, no) => { setTimeout(() => no(new Error('upload never started')), 3000); })
    ]);
    expect(started).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
    vi.doUnmock('@capgo/capacitor-uploader'); vi.doUnmock('../src/lib/firebase.js'); vi.doUnmock('../src/lib/movies.js');
  });
});

describe('video errors', () => {
  it('blames storage, not the internet, when Google refuses for payment', async () => {
    const { videoProblem } = await import('../src/lib/movieUpload.js');
    expect(videoProblem({ code: 'storage/quota-exceeded' })).toMatch(/internet is fine/);
    expect(videoProblem({ code: 'storage/retry-limit-exceeded' })).toMatch(/Check your internet/);
  });
});
