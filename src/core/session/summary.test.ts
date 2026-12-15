import { describe, expect, it } from 'vitest';
import type { Metrics } from '../scoring/metrics';
import { addDays, weekStart } from '../util/date';
import { weeklySummary } from './summary';

const metrics = (meanMs: number, cellHits: number): Metrics => ({
  expected: 8,
  hits: cellHits,
  missed: 8 - cellHits,
  extra: 0,
  hitRate: cellHits / 8,
  extraRate: 0,
  meanMs,
  sdMs: 10,
  byPosition: { e: { n: 2, meanMs: meanMs + 10, sdMs: 1 } },
  byCell: { '-x-x': { n: cellHits, expected: 8, meanMs, sdMs: 5 } },
});

describe('weeklySummary', () => {
  const today = '2026-12-15';
  const summary = weeklySummary({
    today,
    attempts: [
      {
        day: '2026-12-01',
        unitId: 'R2',
        mode: 'string',
        bpm: 80,
        clean: true,
        metrics: metrics(0, 8),
      },
      { day: today, unitId: 'R2', mode: 'string', bpm: 88, clean: true, metrics: metrics(-12, 8) },
      { day: today, unitId: 'R2', mode: 'string', bpm: 92, clean: false, metrics: metrics(-20, 5) },
    ],
    songRuns: [
      { day: '2026-12-01', songId: 1, sectionId: 'a', speed: 80, clean: true },
      { day: today, songId: 1, sectionId: 'a', speed: 75, clean: true },
    ],
    sections: [{ songId: 1, songTitle: 'Song', sectionId: 'a', name: 'Intro' }],
    earAnswers: [
      { day: today, degree: '3', correct: true },
      { day: today, degree: '3', correct: false },
    ],
    practice: [
      { day: today, area: 'rhythm', seconds: 600 },
      { day: '2026-12-01', area: 'rhythm', seconds: 600 },
    ],
  });

  it('covers the last 7 days only', () => {
    expect(summary.period).toEqual({ from: '2026-12-09', to: today });
    expect(summary.totalMinutes).toBe(10);
  });

  it('reports rhythm progress, tendency and weak spots', () => {
    expect(summary.rhythm[0]).toMatchObject({
      unitId: 'R2',
      attempts: 2,
      bestCleanBpm: 88,
      previousBestCleanBpm: 80,
    });
    expect(summary.tendency).toBe('rushing');
    expect(summary.weakestCells[0]?.cell).toBe('-x-x');
    expect(summary.offsetByPosition.e).toBe(-6);
  });

  it('flags sections that did not improve and ear accuracy', () => {
    expect(summary.stalledSections).toHaveLength(1);
    expect(summary.earAccuracyByDegree['3']).toBe(0.5);
  });
});

describe('dates', () => {
  it('week starts on Monday', () => {
    expect(weekStart('2026-12-15')).toBe('2026-12-14');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
