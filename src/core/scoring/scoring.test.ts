import { describe, expect, it } from 'vitest';
import { cleanDaysAtTarget, isMastered, suggestedUnit } from '../curriculum/mastery';
import { createRng } from '../util/rng';
import { cleanIssues, isClean } from './clean';
import { afterLoop, ladderAt, nextTempo } from './ladder';
import { matchOnsets, matchWindow } from './match';
import { computeMetrics } from './metrics';

const thresholds = { minHitRate: 0.95, maxMeanMs: 20, maxSdMs: 30, maxExtraRate: 0.05 };
const grid = (n: number, step: number) => Array.from({ length: n }, (_, i) => i * step);

describe('matchOnsets', () => {
  it('pairs each onset with at most one note', () => {
    const r = matchOnsets([0, 0.1], [0.05], 0.06);
    expect(r.pairs).toHaveLength(1);
    expect(r.missed).toHaveLength(1);
  });

  it('counts double triggers as extra', () => {
    const r = matchOnsets([0, 0.5], [0.001, 0.02, 0.5], 0.06);
    expect(r.pairs.map((p) => p.expected)).toEqual([0, 1]);
    expect(r.extra).toHaveLength(1);
  });

  it('ignores onsets outside the window', () => {
    const r = matchOnsets([1], [1.2], 0.06);
    expect(r.pairs).toHaveLength(0);
    expect(r.missed).toEqual([0]);
    expect(r.extra).toEqual([0]);
  });

  it('window is half a 16th, capped', () => {
    expect(matchWindow(1, 0.06)).toBeCloseTo(0.06);
    expect(matchWindow(0.3, 0.06)).toBeCloseTo(0.0375);
  });
});

describe('metrics from synthetic performances', () => {
  const expected = grid(32, 0.25);
  const notes = expected.map((_, i) => ({
    position: ['beat', 'e', 'and', 'a'][i % 4]!,
    cell: 'xxxx',
  }));

  it('recovers a constant lag and small jitter', () => {
    const rng = createRng(1);
    const onsets = expected.map((t) => t + 0.015 + (rng() - 0.5) * 0.01);
    const m = computeMetrics(notes, matchOnsets(expected, onsets, 0.06));
    expect(m.hitRate).toBe(1);
    expect(m.meanMs).toBeGreaterThan(13);
    expect(m.meanMs).toBeLessThan(17);
    expect(m.sdMs).toBeLessThan(4);
    expect(isClean(m, thresholds)).toBe(true);
  });

  it('reports position bias: late e and a', () => {
    const onsets = expected.map((t, i) => t + (i % 2 ? 0.03 : 0));
    const m = computeMetrics(notes, matchOnsets(expected, onsets, 0.06));
    expect(m.byPosition.e!.meanMs).toBeCloseTo(30, 5);
    expect(m.byPosition.beat!.meanMs).toBeCloseTo(0, 5);
  });

  it('rushing and misses fail the clean check with reasons', () => {
    const onsets = expected.slice(0, 28).map((t) => t - 0.03);
    const m = computeMetrics(notes, matchOnsets(expected, onsets, 0.06));
    expect(m.missed).toBe(4);
    const issues = cleanIssues(m, thresholds);
    expect(issues.some((i) => i.startsWith('Hit'))).toBe(true);
    expect(issues).toContain('Rushing on average');
  });

  it('per-cell stats count expected notes', () => {
    const m = computeMetrics(notes, matchOnsets(expected, expected, 0.06));
    expect(m.byCell.xxxx!.expected).toBe(32);
    expect(m.byCell.xxxx!.n).toBe(32);
  });
});

describe('tempo ladder', () => {
  const rules = { step: 4, failsBeforeStepDown: 2, minBpm: 40 };
  it('goes up when clean and down after repeated fails', () => {
    expect(nextTempo({ bpm: 60, fails: 0 }, true, rules)).toEqual({ bpm: 64, fails: 0 });
    const once = nextTempo({ bpm: 60, fails: 0 }, false, rules);
    expect(once).toEqual({ bpm: 60, fails: 1 });
    expect(nextTempo(once, false, rules)).toEqual({ bpm: 56, fails: 0 });
    expect(nextTempo({ bpm: 40, fails: 1 }, false, rules).bpm).toBe(40);
  });

  it('never steps below the floor, and keeps a tempo already under it', () => {
    const floor = { ...rules, minBpm: 60 };
    expect(nextTempo({ bpm: 62, fails: 1 }, false, floor)).toEqual({ bpm: 60, fails: 0 });
    expect(nextTempo({ bpm: 60, fails: 1 }, false, floor)).toEqual({ bpm: 60, fails: 0 });
    expect(nextTempo({ bpm: 50, fails: 1 }, false, floor)).toEqual({ bpm: 50, fails: 0 });
    expect(nextTempo({ bpm: 50, fails: 0 }, true, floor)).toEqual({ bpm: 54, fails: 0 });
  });

  it('continues from a tempo chosen by hand', () => {
    const saved = { bpm: 60, fails: 1 };
    expect(ladderAt(saved, 60)).toBe(saved);
    expect(ladderAt(saved, 80)).toEqual({ bpm: 80, fails: 0 });
    expect(nextTempo(ladderAt(saved, 80), true, rules)).toEqual({ bpm: 84, fails: 0 });
    expect(nextTempo(ladderAt(saved, 80), false, rules)).toEqual({ bpm: 80, fails: 1 });
  });
});

describe('mastery', () => {
  const a = (day: string, bpm: number, clean = true) => ({ day, bpm, clean });
  it('needs clean attempts at target on distinct days', () => {
    const attempts = [
      a('2026-12-01', 100),
      a('2026-12-01', 104),
      a('2026-12-02', 96),
      a('2026-12-03', 100),
    ];
    expect(cleanDaysAtTarget(attempts, 100)).toBe(2);
    expect(isMastered(attempts, 100, 3)).toBe(false);
    expect(isMastered([...attempts, a('2026-12-05', 100)], 100, 3)).toBe(true);
  });

  it('suggests the first unit not mastered', () => {
    const units = [
      { id: 'R1', targetBpm: 100 },
      { id: 'R2', targetBpm: 90 },
    ];
    const done = new Map([['R1', [a('d1', 100), a('d2', 100), a('d3', 100)]]]);
    expect(suggestedUnit(units, done, 3).id).toBe('R2');
  });
});

describe('song section ladder', () => {
  const rules = { step: 5, cleanLoops: 3, maxSpeed: 100 };
  it('speeds up after three clean loops in a row', () => {
    let s = { speed: 70, cleanLoops: 0, bestSpeed: 0 };
    s = afterLoop(s, true, rules);
    s = afterLoop(s, true, rules);
    expect(s.speed).toBe(70);
    s = afterLoop(s, true, rules);
    expect(s).toEqual({ speed: 75, cleanLoops: 0, bestSpeed: 70 });
  });

  it('restarts the count on an unclean loop and stops at full speed', () => {
    let s = { speed: 100, cleanLoops: 2, bestSpeed: 95 };
    s = afterLoop(s, false, rules);
    expect(s.cleanLoops).toBe(0);
    for (let i = 0; i < 3; i++) s = afterLoop(s, true, rules);
    expect(s).toEqual({ speed: 100, cleanLoops: 0, bestSpeed: 100 });
  });
});
