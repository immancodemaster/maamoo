import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('holdAwake', () => {
  beforeEach(() => { vi.resetModules(); });
  it('takes the screen lock once and lets go when the last upload ends', async () => {
    const release = vi.fn(async () => {});
    const request = vi.fn(async () => ({ release, addEventListener() {} }));
    vi.stubGlobal('navigator', { wakeLock: { request } });
    vi.stubGlobal('document', { visibilityState: 'visible', addEventListener() {} });
    const { holdAwake } = await import('../src/lib/keepAwake.js');
    const a = holdAwake();
    const b = holdAwake();
    await new Promise((r) => setTimeout(r, 0));
    expect(request).toHaveBeenCalledTimes(1);
    a(); a();
    await new Promise((r) => setTimeout(r, 0));
    expect(release).not.toHaveBeenCalled();
    b();
    await new Promise((r) => setTimeout(r, 0));
    expect(release).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
