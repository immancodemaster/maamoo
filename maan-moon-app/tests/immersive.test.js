import { describe, expect, it } from 'vitest';
import { controlsVisible, HIDE_AFTER_MS, isImmersive } from '../src/lib/immersive.js';

describe('full-screen watching', () => {
  it('turns on for a sideways phone or the full-screen button, not a laptop window', () => {
    expect(isImmersive({ fullscreen: false, width: 800, height: 360 })).toBe(true); // phone sideways
    expect(isImmersive({ fullscreen: false, width: 360, height: 800 })).toBe(false); // phone upright
    expect(isImmersive({ fullscreen: false, width: 1536, height: 730 })).toBe(false); // laptop
    expect(isImmersive({ fullscreen: true, width: 360, height: 800 })).toBe(true);
  });
  it('hides the controls a few seconds after the last touch while playing', () => {
    expect(controlsVisible({ immersive: true, playing: true, lastTouch: 0, now: 1000 })).toBe(true);
    expect(controlsVisible({ immersive: true, playing: true, lastTouch: 0, now: HIDE_AFTER_MS + 1 })).toBe(false);
    expect(controlsVisible({ immersive: true, playing: false, lastTouch: 0, now: 99999 })).toBe(true); // paused: stay
    expect(controlsVisible({ immersive: false, playing: true, lastTouch: 0, now: 99999 })).toBe(true);
  });
});
