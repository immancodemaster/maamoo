// Ready-made lines (used when AI fails) and invite links.
import { describe, expect, it } from 'vitest';
import { cleanLimits, LIMIT_TOPICS, limitHit } from '../src/lib/limits.js';
import { codeFromHash, inviteLink, inviteText } from '../src/lib/invite.js';
import { READY_PICKUPS, READY_PUNISHMENTS, readyPickup, readyPunishment } from '../src/lib/readyLines.js';

describe('ready-made lines', () => {
  it('has a thandanai in every style even when every topic is on the venaam list', () => {
    const limits = cleanLimits({ topics: LIMIT_TOPICS.map((t) => t.id) });
    for (const mode of Object.keys(READY_PUNISHMENTS)) {
      for (let i = 0; i < 30; i += 1) {
        const line = readyPunishment(mode, limits);
        expect(line).toBeTruthy();
        expect(limitHit(limits, line)).toBe(null);
      }
    }
  });
  it('gives a new line on every tap, and all fit in the box', () => {
    const none = cleanLimits({});
    for (const mode of Object.keys(READY_PUNISHMENTS)) for (const now of READY_PUNISHMENTS[mode]) expect(readyPunishment(mode, none, now)).not.toBe(now);
    for (const mode of Object.keys(READY_PICKUPS)) for (const now of READY_PICKUPS[mode]) expect(readyPickup(mode, now)).not.toBe(now);
    [...Object.values(READY_PUNISHMENTS), ...Object.values(READY_PICKUPS)].flat().forEach((x) => expect(x.length).toBeLessThanOrEqual(160));
  });
});

describe('invite link', () => {
  it('carries the code to the join screen and ignores anything else', () => {
    expect(codeFromHash(new URL(inviteLink('AB12CD')).hash)).toBe('AB12CD');
    expect(inviteText('AB12CD')).toContain(inviteLink('AB12CD'));
    for (const bad of ['', '#join=', '#join=ABC', '#join=AB12CD<x', '#other']) expect(codeFromHash(bad)).toBe('');
  });
});
