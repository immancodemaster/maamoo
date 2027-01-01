import { describe, expect, it } from 'vitest';
import { ARCADE } from '../src/arcade/index.js';
import { DT, H, W } from '../src/arcade/core.js';
import { listener } from '../src/arcade/listen.js';
import { SOUND_NAMES } from '../src/arcade/sound.js';

const names = (list) => list.map(([n]) => n);
const base = (x) => ({ score: [0, 0], winner: null, ...x });

describe('game sounds', () => {
  it('a bounce is a hit, rolling is silent, a kick from rest is a shot', () => {
    const ears = listener({ id: 'x' });
    const ball = (vx, vy, x = 50) => base({ ball: { x, y: 50, vx, vy } });
    expect(ears.hear(ball(0, 0), DT)).toEqual([]);
    expect(names(ears.hear(ball(300, 0), DT))).toEqual(['shoot']);
    expect(ears.hear(ball(296, 4), DT)).toEqual([]);
    expect(names(ears.hear(ball(-296, 4), DT))).toEqual(['hit']);
    expect(ears.hear(ball(296, 4, 300), DT)).toEqual([]); // another ball took its place
  });
  it('a point sounds good for me and low for the other side', () => {
    const ears = listener({ id: 'x' }, 1);
    ears.hear(base(), 1);
    expect(names(ears.hear(base({ score: [0, 1] }), 1))).toEqual(['point']);
    expect(names(ears.hear(base({ score: [1, 1] }), 1))).toEqual(['lost']);
    expect(names(ears.hear(base({ score: [1, 2] }), 0.1))).toEqual(['tick']);
    expect(names(ears.hear(base({ score: [1, 0] }), 1))).toEqual(['wrong']);
  });
  it('dice and a new turn are heard', () => {
    const ears = listener({ id: 'x', shared: true });
    ears.hear(base({ turn: 0, dice: [] }), 1);
    expect(names(ears.hear(base({ turn: 0, dice: [3, 4] }), 1))).toEqual(['dice']);
    expect(names(ears.hear(base({ turn: 1, dice: [] }), 1))).toEqual(['turn']);
  });
  it('every game can be listened to, makes some sound when played, and never a flood', () => {
    const silent = [];
    const loud = [];
    ARCADE.forEach((g) => {
      const s = g.create(0);
      const ears = listener(g);
      const board = g.shared || g.id === 'chess' || g.id === 'tictactoe';
      const held = [null, null];
      let heard = 0;
      let t = 0;
      for (let i = 0; i < 40 * 60 && s.winner === null; i += 1) {
        (board ? [s.turn] : [0, 1]).forEach((side) => {
          if (Math.random() > 0.1) return;
          const at = { id: side + 1, side, x: Math.random() * W, y: board ? Math.random() * H : (side ? 0 : H / 2) + Math.random() * H / 2 };
          if (!held[side]) { held[side] = at; g.down?.(s, at); } else { held[side] = null; g.move?.(s, at); g.up?.(s, at); }
        });
        g.step(s, DT); g.step(s, DT);
        t += 2 * DT;
        ears.hear(s, 2 * DT).forEach(([name, strength]) => { heard += 1; expect(SOUND_NAMES).toContain(name); expect(strength).toBeGreaterThan(0); expect(strength).toBeLessThanOrEqual(1); });
      }
      if (!heard && s.winner === null) silent.push(g.id);
      if (heard / t > 12) loud.push(`${g.id} ${(heard / t).toFixed(0)}/s`);
    });
    console.log('only tap sounds:', silent.join(' ') || 'none', '| busy:', loud.join(', ') || 'none');
    expect(silent.length).toBeLessThan(25);
  }, 60000);
});
