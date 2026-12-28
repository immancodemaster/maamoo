// Full-screen watching: on in browser full screen, or when the phone is turned sideways.
// Controls float over the video and hide a few seconds after the last touch while it plays.
export const HIDE_AFTER_MS = 3500;

export function isImmersive({ fullscreen, width, height }) {
  if (fullscreen) return true;
  return width > height && height <= 540; // a phone held sideways, not a laptop window
}

export function controlsVisible({ immersive, playing, lastTouch, now }) {
  if (!immersive || !playing) return true;
  return now - lastTouch < HIDE_AFTER_MS;
}
