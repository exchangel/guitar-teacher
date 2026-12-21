import type { Metrics } from '../scoring/metrics';
import { degreeSemitones } from '../theory/scales';
import { addDays, weekStart } from '../util/date';
import { median, round } from '../util/stats';

export interface AttemptLike {
  day: string;
  bpm: number;
  clean: boolean;
  metrics: Metrics;
}

export interface DayPoint {
  day: string;
  /** Fastest clean tempo that day, or null when nothing was clean. */
  bestCleanBpm: number | null;
  /** Hit-weighted average offset (negative = early). */
  meanMs: number | null;
  sdMs: number | null;
  attempts: number;
}

/** Hit-weighted mean, so an attempt with few hits counts for little. */
function weighted(xs: readonly { w: number; v: number }[]): number | null {
  const total = xs.reduce((a, x) => a + x.w, 0);
  return total ? round(xs.reduce((a, x) => a + x.w * x.v, 0) / total, 1) : null;
}

/** One point per practice day. */
export function rhythmByDay(attempts: readonly AttemptLike[]): DayPoint[] {
  const days = [...new Set(attempts.map((a) => a.day))].sort();
  return days.map((day) => {
    const xs = attempts.filter((a) => a.day === day);
    const clean = xs.filter((a) => a.clean).map((a) => a.bpm);
    return {
      day,
      bestCleanBpm: clean.length ? Math.max(...clean) : null,
      meanMs: weighted(xs.map((a) => ({ w: a.metrics.hits, v: a.metrics.meanMs }))),
      sdMs: weighted(xs.map((a) => ({ w: a.metrics.hits, v: a.metrics.sdMs }))),
      attempts: xs.length,
    };
  });
}

export interface GridValue {
  cell: string;
  /** Lower edge of the tempo band. */
  bin: number;
  hitRate: number;
  meanMs: number | null;
  expected: number;
}

export interface CellGrid {
  /** Weakest cell first. */
  cells: string[];
  bins: number[];
  values: GridValue[];
}

/** Hit rate of each rhythm cell in each tempo band: where a figure stops working. */
export function cellTempoGrid(attempts: readonly AttemptLike[], binSize = 10): CellGrid {
  const acc = new Map<
    string,
    { cell: string; bin: number; hit: number; exp: number; sum: number }
  >();
  for (const a of attempts) {
    const bin = Math.floor(a.bpm / binSize) * binSize;
    for (const [cell, s] of Object.entries(a.metrics.byCell)) {
      const k = `${cell}|${bin}`;
      const v = acc.get(k) ?? { cell, bin, hit: 0, exp: 0, sum: 0 };
      v.hit += s.n;
      v.exp += s.expected;
      v.sum += s.n * s.meanMs;
      acc.set(k, v);
    }
  }
  const values = [...acc.values()].map((v) => ({
    cell: v.cell,
    bin: v.bin,
    hitRate: v.exp ? round(v.hit / v.exp, 2) : 0,
    meanMs: v.hit ? round(v.sum / v.hit, 1) : null,
    expected: v.exp,
  }));
  const overall = (cell: string) => {
    const xs = [...acc.values()].filter((v) => v.cell === cell);
    return (
      xs.reduce((a, v) => a + v.hit, 0) /
      Math.max(
        1,
        xs.reduce((a, v) => a + v.exp, 0),
      )
    );
  };
  const cells = [...new Set(values.map((v) => v.cell))].sort((a, b) => overall(a) - overall(b));
  const bins = [...new Set(values.map((v) => v.bin))].sort((a, b) => a - b);
  return { cells, bins, values };
}

export interface PracticeLike {
  day: string;
  area: string;
  seconds: number;
}

/** Minutes per week (Monday start) for the last `weeks` weeks, oldest first. */
export function weeklyMinutes(
  practice: readonly PracticeLike[],
  today: string,
  weeks = 8,
): { week: string; minutes: number }[] {
  const current = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const week = addDays(current, -7 * (weeks - 1 - i));
    const end = addDays(week, 6);
    const secs = practice
      .filter((p) => p.day >= week && p.day <= end)
      .reduce((a, p) => a + p.seconds, 0);
    return { week, minutes: Math.round(secs / 60) };
  });
}

export function minutesByArea(
  practice: readonly PracticeLike[],
): { area: string; minutes: number }[] {
  const by = new Map<string, number>();
  for (const p of practice) by.set(p.area, (by.get(p.area) ?? 0) + p.seconds / 60);
  return [...by]
    .map(([area, m]) => ({ area, minutes: Math.round(m) }))
    .filter((x) => x.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

/** Drill answers per note or chord degree, weakest first. */
export function accuracyByItem(
  answers: readonly { item: string; correct: boolean; seconds: number }[],
): { item: string; accuracy: number; n: number; seconds: number | null }[] {
  return [...new Set(answers.map((a) => a.item))]
    .map((item) => {
      const xs = answers.filter((a) => a.item === item);
      const right = xs.filter((a) => a.correct);
      return {
        item,
        accuracy: round(right.length / xs.length, 2),
        n: xs.length,
        seconds: right.length ? round(median(right.map((a) => a.seconds)), 1) : null,
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy || (b.seconds ?? 0) - (a.seconds ?? 0));
}

/** Ear answers per degree, in scale order. */
export function accuracyByDegree(
  answers: readonly { degree: string; correct: boolean }[],
): { degree: string; accuracy: number; n: number }[] {
  const degrees = [...new Set(answers.map((a) => a.degree))].sort(
    (a, b) => degreeSemitones(a) - degreeSemitones(b),
  );
  return degrees.map((degree) => {
    const xs = answers.filter((a) => a.degree === degree);
    return {
      degree,
      accuracy: round(xs.filter((a) => a.correct).length / xs.length, 2),
      n: xs.length,
    };
  });
}
