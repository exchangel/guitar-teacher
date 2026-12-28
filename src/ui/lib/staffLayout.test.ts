import { describe, expect, it } from 'vitest';
import { staffLayout } from './staffLayout';

describe('staffLayout', () => {
  it('puts two short bars on a line and long ones alone', () => {
    expect(staffLayout(4, 4).rows).toEqual([
      [0, 1],
      [2, 3],
    ]);
    expect(staffLayout(5, 2).rows).toEqual([[0], [1]]);
  });

  it('gives every bar its own line on a phone', () => {
    const l = staffLayout(4, 3, true);
    expect(l.rows).toEqual([[0], [1], [2]]);
    expect(l.barX(2)).toBe(l.barX(0));
    expect(l.width).toBeLessThan(staffLayout(4, 3).width);
  });
});
