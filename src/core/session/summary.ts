import type { Metrics } from '../scoring/metrics';
import { addDays } from '../util/date';
import { mean, round } from '../util/stats';

export interface SummaryInput {
  today: string;
  attempts: {
    day: string;
    unitId: string;
    mode: string;
    bpm: number;
    clean: boolean;
    metrics: Metrics;
  }[];
  songRuns: { day: string; songId: number; sectionId: string; speed: number; clean: boolean }[];
  sections: { songId: number; songTitle: string; sectionId: string; name: string }[];
  earAnswers: { day: string; degree: string; correct: boolean }[];
  practice: { day: string; area: string; seconds: number }[];
}

const inRange = (day: string, from: string, to: string) => day >= from && day <= to;
const maxOr = (xs: number[]) => (xs.length ? Math.max(...xs) : null);

/** A compact JSON summary of the last 7 days, for review outside the app. */
export function weeklySummary(input: SummaryInput) {
  const to = input.today;
  const from = addDays(to, -6);
  const week = <T extends { day: string }>(xs: T[]) => xs.filter((x) => inRange(x.day, from, to));
  const before = <T extends { day: string }>(xs: T[]) => xs.filter((x) => x.day < from);

  const minutesByArea: Record<string, number> = {};
  for (const p of week(input.practice)) {
    minutesByArea[p.area] = round((minutesByArea[p.area] ?? 0) + p.seconds / 60, 1);
  }

  const weekAttempts = week(input.attempts);
  const units = [...new Set(weekAttempts.map((a) => a.unitId))].sort();
  const rhythm = units.map((unitId) => {
    const w = weekAttempts.filter((a) => a.unitId === unitId);
    const old = before(input.attempts).filter((a) => a.unitId === unitId);
    return {
      unitId,
      attempts: w.length,
      clean: w.filter((a) => a.clean).length,
      bestCleanBpm: maxOr(w.filter((a) => a.clean).map((a) => a.bpm)),
      previousBestCleanBpm: maxOr(old.filter((a) => a.clean).map((a) => a.bpm)),
      meanOffsetMs: round(mean(w.map((a) => a.metrics.meanMs)), 1),
      spreadMs: round(mean(w.map((a) => a.metrics.sdMs)), 1),
    };
  });

  const cellAgg = new Map<string, { hit: number; expected: number; means: number[] }>();
  const posAgg = new Map<string, number[]>();
  for (const a of weekAttempts) {
    for (const [cell, s] of Object.entries(a.metrics.byCell)) {
      const c = cellAgg.get(cell) ?? { hit: 0, expected: 0, means: [] };
      c.hit += s.n;
      c.expected += s.expected;
      if (s.n) c.means.push(s.meanMs);
      cellAgg.set(cell, c);
    }
    for (const [pos, s] of Object.entries(a.metrics.byPosition)) {
      posAgg.set(pos, [...(posAgg.get(pos) ?? []), s.meanMs]);
    }
  }
  const weakestCells = [...cellAgg]
    .map(([cell, c]) => ({
      cell,
      hitRate: round(c.hit / Math.max(1, c.expected), 2),
      meanOffsetMs: c.means.length ? round(mean(c.means), 1) : null,
    }))
    .sort(
      (a, b) =>
        a.hitRate - b.hitRate || Math.abs(b.meanOffsetMs ?? 0) - Math.abs(a.meanOffsetMs ?? 0),
    )
    .slice(0, 5);
  const offsetByPosition = Object.fromEntries([...posAgg].map(([p, v]) => [p, round(mean(v), 1)]));

  const stalledSections = input.sections
    .map((s) => {
      const runs = input.songRuns.filter(
        (r) => r.songId === s.songId && r.sectionId === s.sectionId,
      );
      const nowBest = maxOr(
        week(runs)
          .filter((r) => r.clean)
          .map((r) => r.speed),
      );
      const prevBest = maxOr(
        before(runs)
          .filter((r) => r.clean)
          .map((r) => r.speed),
      );
      return {
        song: s.songTitle,
        section: s.name,
        practiced: week(runs).length,
        nowBest,
        prevBest,
      };
    })
    .filter((s) => s.practiced > 0 && s.prevBest !== null && (s.nowBest ?? 0) <= s.prevBest);

  const earByDegree: Record<string, number> = {};
  const ear = week(input.earAnswers);
  for (const d of [...new Set(ear.map((a) => a.degree))]) {
    const xs = ear.filter((a) => a.degree === d);
    earByDegree[d] = round(xs.filter((a) => a.correct).length / xs.length, 2);
  }

  const overall = weekAttempts.length ? mean(weekAttempts.map((a) => a.metrics.meanMs)) : 0;
  return {
    period: { from, to },
    minutesByArea,
    totalMinutes: round(
      Object.values(minutesByArea).reduce((a, b) => a + b, 0),
      1,
    ),
    tendency: Math.abs(overall) < 5 ? 'centered' : overall < 0 ? 'rushing' : 'dragging',
    rhythm,
    weakestCells,
    offsetByPosition,
    stalledSections,
    earAccuracyByDegree: earByDegree,
  };
}

export type WeeklySummary = ReturnType<typeof weeklySummary>;
