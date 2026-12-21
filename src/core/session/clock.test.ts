import { beforeEach, describe, expect, it } from 'vitest';
import { elapsedMs, PracticeClock } from './clock';

describe('elapsedMs', () => {
  it('measures slow background ticks but not a sleeping computer', () => {
    expect(elapsedMs(61_000, 1_000)).toBe(60_000);
    expect(elapsedMs(8 * 3_600_000, 0)).toBe(0);
    expect(elapsedMs(5, 10)).toBe(0);
  });
});

describe('PracticeClock', () => {
  let saved: [string, number][];
  let clock: PracticeClock<'ear' | 'theory'>;
  beforeEach(() => {
    saved = [];
    clock = new PracticeClock((a, s) => saved.push([a, s]));
  });
  const run = (from: number, to: number, area: 'ear' | 'theory' | null) => {
    for (let t = from; t <= to; t++) clock.tick(t * 1000, area);
  };

  it('saves each second once, split by area', () => {
    clock.touch(0);
    run(0, 30, 'ear');
    run(31, 41, 'theory');
    clock.flush();
    clock.flush();
    expect(saved).toEqual([
      ['ear', 30],
      ['theory', 10],
    ]);
  });

  it('stops counting two minutes after the last sign of life', () => {
    clock.touch(0);
    run(0, 3600, 'ear');
    clock.flush();
    expect(saved).toEqual([['ear', 120]]);
  });

  it('counts nothing outside practice screens', () => {
    clock.touch(0);
    run(0, 60, null);
    clock.flush();
    expect(saved).toEqual([]);
  });
});
