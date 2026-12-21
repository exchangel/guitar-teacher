import { describe, expect, it } from 'vitest';
import type { Metrics } from '../scoring/metrics';
import {
  accuracyByDegree,
  accuracyByItem,
  cellTempoGrid,
  minutesByArea,
  rhythmByDay,
  weeklyMinutes,
} from './progress';

const m = (hits: number, meanMs: number, cells: Record<string, [number, number]>): Metrics => ({
  expected: 8,
  hits,
  missed: 8 - hits,
  extra: 0,
  hitRate: hits / 8,
  extraRate: 0,
  meanMs,
  sdMs: 10,
  byPosition: {},
  byCell: Object.fromEntries(
    Object.entries(cells).map(([c, [n, expected]]) => [c, { n, expected, meanMs, sdMs: 5 }]),
  ),
});

describe('progress data', () => {
  it('takes the fastest clean tempo per day and weights offsets by hits', () => {
    const days = rhythmByDay([
      { day: '2026-12-01', bpm: 80, clean: true, metrics: m(8, -10, {}) },
      { day: '2026-12-01', bpm: 90, clean: false, metrics: m(2, 30, {}) },
      { day: '2026-12-02', bpm: 96, clean: false, metrics: m(0, 0, {}) },
    ]);
    expect(days[0]).toMatchObject({ bestCleanBpm: 80, meanMs: -2, attempts: 2 });
    expect(days[1]).toMatchObject({ bestCleanBpm: null, meanMs: null });
  });

  it('grids cells by tempo band, weakest cell first', () => {
    const g = cellTempoGrid([
      { day: 'd', bpm: 84, clean: true, metrics: m(8, 0, { 'x-x-': [4, 4], '-x-x': [2, 4] }) },
      { day: 'd', bpm: 102, clean: false, metrics: m(8, 0, { '-x-x': [1, 4] }) },
    ]);
    expect(g.cells).toEqual(['-x-x', 'x-x-']);
    expect(g.bins).toEqual([80, 100]);
    expect(g.values.find((v) => v.cell === '-x-x' && v.bin === 100)?.hitRate).toBe(0.25);
  });

  it('sums minutes per Monday-start week and per area', () => {
    const practice = [
      { day: '2026-12-14', area: 'rhythm', seconds: 600 },
      { day: '2026-12-15', area: 'ear', seconds: 300 },
      { day: '2026-12-13', area: 'rhythm', seconds: 1200 },
    ];
    const w = weeklyMinutes(practice, '2026-12-15', 2);
    expect(w).toEqual([
      { week: '2026-12-07', minutes: 20 },
      { week: '2026-12-14', minutes: 15 },
    ]);
    expect(minutesByArea(practice)[0]).toEqual({ area: 'rhythm', minutes: 30 });
  });

  it('orders ear accuracy by scale degree', () => {
    const a = accuracyByDegree([
      { degree: '5', correct: true },
      { degree: 'b3', correct: false },
      { degree: 'b3', correct: true },
      { degree: '1', correct: true },
    ]);
    expect(a.map((x) => x.degree)).toEqual(['1', 'b3', '5']);
    expect(a[1]).toEqual({ degree: 'b3', accuracy: 0.5, n: 2 });
  });
});

describe('accuracyByItem', () => {
  it('puts the weakest item first and times only right answers', () => {
    const a = (item: string, correct: boolean, seconds: number) => ({ item, correct, seconds });
    expect(
      accuracyByItem([a('G', true, 1), a('G', true, 3), a('F', false, 9), a('F', true, 2)]),
    ).toEqual([
      { item: 'F', accuracy: 0.5, n: 2, seconds: 2 },
      { item: 'G', accuracy: 1, n: 2, seconds: 2 },
    ]);
    expect(accuracyByItem([a('C', false, 4)])[0]!.seconds).toBeNull();
  });
});
