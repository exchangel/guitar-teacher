import { matchOnsets } from '../core/scoring/match';
import { median, sd } from '../core/util/stats';

export interface TapRun {
  latencyMs: number;
  jitterMs: number;
  matched: number;
  total: number;
}

export interface TapWindow {
  /** How far before a click an answer may land, as a share of the click interval. */
  early: number;
  /** How far after it. */
  late: number;
}

/**
 * An input's latency is always positive, so by default a click takes the first
 * onset from just before it up to 60% of the interval after it. Key taps have
 * no such delay and people tend to tap ahead of a click: use a centered window.
 */
export const AUDIO_WINDOW: TapWindow = { early: 0.07, late: 0.6 };
export const KEY_WINDOW: TapWindow = { early: 0.45, late: 0.45 };

/**
 * One tap-test run: onsets vs. scheduled click times (seconds, same clock).
 * The median offset is the system latency (plus a constant human share).
 */
export function analyzeTapRun(
  clicks: readonly number[],
  onsets: readonly number[],
  win: TapWindow = AUDIO_WINDOW,
): TapRun {
  const interval = clicks.length > 1 ? clicks[1]! - clicks[0]! : 1;
  const maxLate = Math.min(0.45, interval * win.late);
  const maxEarly = interval * win.early;
  const sorted = [...onsets].sort((a, b) => a - b);
  const devs: number[] = [];
  let j = 0;
  for (const t of clicks) {
    while (j < sorted.length && sorted[j]! < t - maxEarly) j++;
    if (j < sorted.length && sorted[j]! < t + maxLate) devs.push((sorted[j++]! - t) * 1000);
  }
  const lat = median(devs);
  const kept = devs.filter((d) => Math.abs(d - lat) < 80);
  return {
    latencyMs: Number.isFinite(lat) ? lat : 0,
    jitterMs: kept.length > 1 ? sd(kept) : 0,
    matched: devs.length,
    total: clicks.length,
  };
}

export interface Calibration {
  latencyMs: number;
  /** Max minus min of the run medians: how repeatable the device is. */
  spreadMs: number;
  jitterMs: number;
  matchRate: number;
}

export function combineRuns(runs: readonly TapRun[]): Calibration {
  const lats = runs.map((r) => r.latencyMs);
  const total = runs.reduce((a, r) => a + r.total, 0);
  return {
    latencyMs: median(lats),
    spreadMs: Math.max(...lats) - Math.min(...lats),
    jitterMs: median(runs.map((r) => r.jitterMs)),
    matchRate: total ? runs.reduce((a, r) => a + r.matched, 0) / total : 0,
  };
}

/**
 * A hand can't hit within ±3 ms of a click, so a tighter run means the input
 * heard the click itself (a microphone near the speakers), not the guitar.
 */
export function heardClick(jitterMs: number): boolean {
  return jitterMs > 0 && jitterMs < 3;
}

export interface Reliability {
  expected: number;
  detected: number;
  missed: number;
  extra: number;
  /** Extras that came right after a detected note: one pick counted twice. */
  doubled: number;
  rate: number;
}

const DOUBLE_GAP = 0.12;

/** Onset reliability: expected notes vs. latency-corrected onsets. */
export function reliability(
  expected: readonly number[],
  correctedOnsets: readonly number[],
  window: number,
): Reliability {
  const m = matchOnsets(expected, correctedOnsets, window);
  const sorted = [...correctedOnsets].sort((a, b) => a - b);
  const hits = m.pairs.map((p) => sorted[p.onset]!);
  const doubled = m.extra.filter((i) =>
    hits.some((h) => sorted[i]! > h && sorted[i]! - h <= DOUBLE_GAP),
  ).length;
  return {
    expected: expected.length,
    detected: m.pairs.length,
    missed: m.missed.length,
    extra: m.extra.length,
    doubled,
    rate: expected.length ? m.pairs.length / expected.length : 0,
  };
}
