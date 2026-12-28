// Keeps the screen on while something long runs, like a big video upload.
// Android app: the keep-awake plugin. Website: the browser's Screen Wake Lock, where it has one.
import { Capacitor } from '@capacitor/core';

let holders = 0;
let webLock = null;

async function lockWeb() {
  if (webLock || typeof navigator === 'undefined' || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try {
    webLock = await navigator.wakeLock.request('screen');
    webLock.addEventListener('release', () => { webLock = null; });
  } catch { webLock = null; }
}

// The browser drops its lock when the page is hidden, so take it again on return.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (holders > 0) lockWeb(); });
}

async function apply(on) {
  try {
    if (Capacitor.isNativePlatform()) {
      const { KeepAwake } = await import('@capacitor-community/keep-awake');
      await (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
      return;
    }
    if (on) await lockWeb();
    else if (webLock) { const l = webLock; webLock = null; await l.release(); }
  } catch (e) { console.warn('keep awake', e); }
}

export function holdAwake() {
  holders += 1;
  if (holders === 1) apply(true);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holders = Math.max(0, holders - 1);
    if (holders === 0) apply(false);
  };
}
