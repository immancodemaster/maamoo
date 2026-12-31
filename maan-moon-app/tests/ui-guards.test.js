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

describe('readable colours', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const lum = (hex) => hex.match(/\w\w/g).map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

  it('grey text passes 4.5:1 on the pink behind page titles', () => {
    expect(contrast(css.match(/--muted: #(\w{6})/)[1], 'fbb4cc')).toBeGreaterThanOrEqual(4.5);
  });
  it('rose cards stay solid with white text', () => {
    expect(css).toMatch(/\.glass-rose \{ background: var\(--accent\)/);
    expect(css).toMatch(/\.tile\.glass-rose \{ color: #fff/);
  });
});

describe('no internet', () => {
  it('a room write fails at once with a clear message', async () => {
    vi.resetModules();
    vi.doMock('../src/lib/firebase.js', () => ({ db: {} }));
    vi.stubGlobal('navigator', { onLine: false });
    const { makeActions } = await import('../src/lib/couple.js');
    await expect(makeActions('c1', 'partnerA').acceptProposal('p1')).rejects.toThrow(/No internet/);
    vi.unstubAllGlobals();
    vi.doUnmock('../src/lib/firebase.js');
  });
});
