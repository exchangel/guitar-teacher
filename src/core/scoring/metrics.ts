import { mean, sd } from '../util/stats';
import type { MatchResult } from './match';

export interface Stat {
  n: number;
  meanMs: number;
  sdMs: number;
}

export interface CellStat extends Stat {
  expected: number;
}

export interface Metrics {
  expected: number;
  hits: number;
  missed: number;
  extra: number;
  hitRate: number;
  extraRate: number;
  /** mean signed deviation in ms. negative = rushing, positive = dragging. */
  meanMs: number;
  sdMs: number;
  byPosition: Record<string, Stat>;
  byCell: Record<string, CellStat>;
}

export interface NoteInfo {
  position: string;
  cell: string;
}

function stat(devs: number[]): Stat {
  return {
    n: devs.length,
    meanMs: devs.length ? mean(devs) : 0,
    sdMs: devs.length ? sd(devs) : 0,
  };
}

export function computeMetrics(notes: readonly NoteInfo[], match: MatchResult): Metrics {
  const devs = match.pairs.map((p) => p.deviation * 1000);
  const byPos = new Map<string, number[]>();
  const byCell = new Map<string, { devs: number[]; expected: number }>();
  notes.forEach((n) => {
    const c = byCell.get(n.cell) ?? { devs: [], expected: 0 };
    c.expected++;
    byCell.set(n.cell, c);
  });
  for (const p of match.pairs) {
    const note = notes[p.expected];
    if (!note) continue;
    const ms = p.deviation * 1000;
    byPos.set(note.position, [...(byPos.get(note.position) ?? []), ms]);
    byCell.get(note.cell)!.devs.push(ms);
  }
  const expected = notes.length;
  const hits = match.pairs.length;
  const all = stat(devs);
  return {
    expected,
    hits,
    missed: match.missed.length,
    extra: match.extra.length,
    hitRate: expected ? hits / expected : 0,
    extraRate: expected ? match.extra.length / expected : 0,
    meanMs: all.meanMs,
    sdMs: all.sdMs,
    byPosition: Object.fromEntries([...byPos].map(([k, v]) => [k, stat(v)])),
    byCell: Object.fromEntries(
      [...byCell].map(([k, v]) => [k, { ...stat(v.devs), expected: v.expected }]),
    ),
  };
}
