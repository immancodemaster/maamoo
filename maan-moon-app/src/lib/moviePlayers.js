// The three players behind one small interface (see movieSync.js).
const noop = () => {};

// ---------- a video file on this phone ----------
export function filePlayer(video, { onState = noop, onReady = noop, onError = noop, onBlocked = noop } = {}) {
  let waiting = false;
  const p = {
    ready: false,
    canNudge: true,
    state: () => (video.ended ? 'ended' : video.paused ? 'paused' : waiting || video.seeking ? 'buffering' : 'playing'),
    time: () => video.currentTime,
    duration: () => (Number.isFinite(video.duration) ? video.duration : 0),
    play: () => video.play().catch((e) => { if (e.name === 'NotAllowedError') onBlocked(); }),
    pause: () => video.pause(),
    seek: (s) => { video.currentTime = s; },
    setRate: (r) => { video.playbackRate = r; },
    // Play + pause inside a tap, so the browser lets us start it later without one.
    unlock: () => video.play().then(() => video.pause()).catch(noop),
    destroy: () => { p.ready = false; Object.entries(handlers).forEach(([k, fn]) => video.removeEventListener(k, fn)); video.pause(); }
  };
  const tell = () => onState(p.state());
  const handlers = {
    loadedmetadata: () => {
      if (!video.videoWidth) { onError('Indha file la video play aagala. MP4 (H.264) file try pannunga.'); return; }
      p.ready = true; onReady();
    },
    error: () => { p.ready = false; onError('Indha file open aagala. MP4 (H.264) file try pannunga.'); },
    waiting: () => { waiting = true; tell(); },
    playing: () => { waiting = false; tell(); },
    pause: () => { waiting = false; if (!video.ended) tell(); },
    ended: tell
  };
  Object.entries(handlers).forEach(([k, fn]) => video.addEventListener(k, fn));
  return p;
}

// ---------- YouTube ----------
let apiPromise = null;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ||= new Promise((resolve, reject) => {
    const fail = () => { apiPromise = null; reject(new Error('YouTube load aagala. Net check pannunga.')); };
    const timer = window.setTimeout(fail, 20000);
    window.onYouTubeIframeAPIReady = () => { window.clearTimeout(timer); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { window.clearTimeout(timer); s.remove(); fail(); };
    document.head.appendChild(s);
  });
  return apiPromise;
}

const YT_ERRORS = {
  2: 'Indha YouTube link sari illa.',
  5: 'Indha video inga play aagala.',
  100: 'Video illa, illa private ah iruku. Private video app la play aagathu.',
  101: 'Indha video va vera app la play panna owner allow pannala.',
  150: 'Indha video va vera app la play panna owner allow pannala.',
  153: 'YouTube indha app la player ah open panna vidala (error 153).'
};
const YT_STATES = { '-1': 'idle', 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'idle' };

export function youtubePlayer(holder, videoId, { onState = noop, onReady = noop, onError = noop, onBlocked = noop } = {}) {
  let yt = null;
  let gone = false;
  let pauseTimer = 0;
  const target = document.createElement('div');
  holder.replaceChildren(target);
  const p = {
    ready: false,
    canNudge: false, // YouTube only has fixed speeds
    state: () => YT_STATES[yt.getPlayerState()] || 'idle',
    time: () => yt.getCurrentTime() || 0,
    duration: () => yt.getDuration() || 0,
    play: () => yt.playVideo(),
    pause: () => yt.pauseVideo(),
    seek: (s) => yt.seekTo(s, true),
    setRate: (r) => yt.setPlaybackRate(r),
    unlock: noop, // the tap on "Ready" is enough: the iframe is allowed to autoplay
    destroy: () => { gone = true; p.ready = false; window.clearTimeout(pauseTimer); yt?.destroy?.(); holder.replaceChildren(); }
  };
  loadYouTubeApi().then((YT) => {
    if (gone) return;
    yt = new YT.Player(target, {
      width: '100%', height: '100%', videoId,
      playerVars: { controls: 0, disablekb: 1, playsinline: 1, rel: 0, fs: 0, origin: window.location.origin },
      events: {
        onReady: () => { if (!gone) { p.ready = true; onReady(); } },
        onError: (e) => { if (!gone) onError(YT_ERRORS[e.data] || 'YouTube video play aagala.'); },
        onAutoplayBlocked: () => { if (!gone) onBlocked(); },
        onStateChange: () => {
          if (gone) return;
          window.clearTimeout(pauseTimer);
          // Seeking can flash "paused" for a moment, so only believe a pause that lasts.
          if (p.state() === 'paused') pauseTimer = window.setTimeout(() => { if (!gone && p.state() === 'paused') onState('paused'); }, 400);
          else onState(p.state());
        }
      }
    });
  }).catch((e) => { if (!gone) onError(e.message); });
  return p;
}

// ---------- OTT: no player to control, the screen tells the person what to do ----------
export const ottPlayer = () => ({
  ready: false, canNudge: false, state: () => 'idle', time: () => 0, duration: () => 0,
  play: noop, pause: noop, seek: noop, setRate: noop, unlock: noop, destroy: noop
});
