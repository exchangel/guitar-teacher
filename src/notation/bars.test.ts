import { describe, expect, it } from 'vitest';
import { barsBetween, clampBars } from './bars';

describe('bar ranges', () => {
  it('orders a drag in either direction and counts from 1', () => {
    expect(barsBetween(4, 7)).toEqual({ start: 5, end: 8 });
    expect(barsBetween(7, 4)).toEqual({ start: 5, end: 8 });
    expect(barsBetween(2, 2)).toEqual({ start: 3, end: 3 });
  });

  it('keeps a range inside the song', () => {
    expect(clampBars(5, 8, 70)).toEqual({ start: 5, end: 8 });
    expect(clampBars(8, 5, 70)).toEqual({ start: 5, end: 8 });
    expect(clampBars(68, 75, 70)).toEqual({ start: 68, end: 70 });
    expect(clampBars(0, 3, 70)).toEqual({ start: 1, end: 3 });
    expect(clampBars(72, 75, 70)).toBeNull();
    expect(clampBars(1, 4, 0)).toBeNull();
  });
});
