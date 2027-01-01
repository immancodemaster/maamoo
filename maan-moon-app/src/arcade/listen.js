// Works out which sounds a game should make by comparing its state with the one a moment ago,
// so no game needs sound code of its own. Returns [name, strength] pairs.
const OUCH = ['stop', 'caught', 'fall', 'hurt'];
const CARDS = ['pairs', 'solitaire', 'triple', 'matchnumbers', 'findmatch'];
const FAST = 90; // a smaller change of speed is friction or gravity, not a hit

// Everything that moves, by its place in the state.
function movers(v, path = '', depth = 0, list = new Map()) {
  if (!v || typeof v !== 'object' || depth > 3) return list;
  if (typeof v.vx === 'number' && typeof v.vy === 'number' && typeof v.x === 'number') list.set(path, { x: v.x, y: v.y, vx: v.vx, vy: v.vy });
  Object.keys(v).forEach((k) => { if (v[k] && typeof v[k] === 'object') movers(v[k], `${path}.${k}`, depth + 1, list); });
  return list;
}
const look = (s) => ({
  score: [...s.score], turn: s.turn, dice: JSON.stringify(s.dice ?? s.roll ?? null), rolled: Boolean(s.dice ? s.dice.length : s.roll),
  hp: (s.p || []).map((me) => me?.hp ?? me?.life ?? 0), ouch: (s.p || []).map((me) => OUCH.some((k) => me?.[k] > 0)), balls: movers(s)
});

// mine: my side on two phones, undefined when both share this phone.
export function listener({ id, shared }, mine) {
  let old = null;
  let since = 9; // seconds since the last point
  return {
    tap: CARDS.includes(id) ? 'card' : 'tap',
    hear(s, dt) {
      const now = look(s);
      const was = old;
      old = now;
      since += dt;
      if (!was) return [];
      const list = [];
      let point = false;
      now.score.forEach((n, side) => {
        if (n > was.score[side]) {
          point = true;
          // Some games count all the time, like metres on a bike: those only tick.
          list.push([since < 0.5 ? 'tick' : mine === undefined || mine === side ? 'point' : 'lost', 1]);
          since = 0;
        } else if (n < was.score[side] && (mine === undefined || mine === side)) list.push(['wrong', 1]);
      });
      if (now.rolled && now.dice !== was.dice) list.push(['dice', 1]);
      if (now.ouch.some((on, side) => on && !was.ouch[side] && (mine === undefined || mine === side))) list.push(['wrong', 1]);
      if (shared && now.turn !== was.turn && !point) list.push(['turn', 1]);
      if (!point) {
        let hard = 0;
        let shot = false;
        now.balls.forEach((b, k) => {
          const a = was.balls.get(k);
          if (!a || Math.hypot(b.x - a.x, b.y - a.y) > 60) return; // a new one in this place
          const change = Math.hypot(b.vx - a.vx, b.vy - a.vy);
          const before = Math.hypot(a.vx, a.vy);
          const after = Math.hypot(b.vx, b.vy);
          if (change < FAST || after < 10) return;
          if (before < 5) shot = true; else hard = Math.max(hard, change);
        });
        if (now.hp.some((n, side) => n < was.hp[side])) hard = 700;
        if (hard) list.push(['hit', Math.min(1, 0.25 + hard / 700)]); else if (shot) list.push(['shoot', 1]);
      }
      return list;
    }
  };
}
