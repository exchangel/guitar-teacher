import { describe, expect, it } from 'vitest';
import { takesToDrop } from './takes';

const take = (id: number, speed = 70, clean?: boolean) => ({ id, speed, clean });

describe('takesToDrop', () => {
  it('keeps the first take and the latest four', () => {
    const takes = [1, 2, 3, 4, 5, 6, 7].map((id) => take(id));
    expect(takesToDrop(takes)).toEqual([2, 3]);
    expect(takesToDrop(takes.slice(0, 5))).toEqual([]);
  });

  it('never drops the first clean take or the fastest clean one', () => {
    const takes = [
      take(1),
      take(2, 70, true),
      take(3, 90, true),
      take(4, 80, true),
      ...[5, 6, 7, 8].map((id) => take(id)),
    ];
    expect(takesToDrop(takes)).toEqual([1, 4]);
  });

  it('has nothing to do for an empty list', () => {
    expect(takesToDrop([])).toEqual([]);
  });
});
