import { describe, expect, it } from 'vitest';
import { Lookahead } from './scheduler';

describe('Lookahead', () => {
  it('schedules events inside the horizon exactly once', () => {
    const scheduled: number[] = [];
    const la = new Lookahead([0, 0.1, 0.2, 0.5].map((time) => ({ time }))[Symbol.iterator](), (e) =>
      scheduled.push(e.time),
    );
    la.tick(0, 0.15);
    expect(scheduled).toEqual([0, 0.1]);
    la.tick(0.06, 0.15);
    expect(scheduled).toEqual([0, 0.1, 0.2]);
    la.tick(0.4, 0.15);
    expect(scheduled).toEqual([0, 0.1, 0.2, 0.5]);
    expect(la.done).toBe(true);
  });

  it('works with an endless generator', () => {
    function* beats() {
      for (let i = 0; ; i++) yield { time: i * 0.5 };
    }
    const got: number[] = [];
    const la = new Lookahead(beats(), (e) => got.push(e.time));
    la.tick(1.0, 0.1);
    expect(got).toEqual([0, 0.5, 1.0]);
    expect(la.done).toBe(false);
  });
});
