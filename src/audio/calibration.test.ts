import { describe, expect, it } from 'vitest';
import { createRng } from '../core/util/rng';
import { analyzeTapRun, combineRuns, heardClick, KEY_WINDOW, reliability } from './calibration';
import { PitchStabilizer } from './pitch';

const clicks = Array.from({ length: 16 }, (_, i) => 1 + i * 0.75);

describe('tap calibration', () => {
  it('recovers latency and jitter', () => {
    const rng = createRng(4);
    const onsets = clicks.map((t) => t + 0.12 + (rng() - 0.5) * 0.02);
    const run = analyzeTapRun(clicks, onsets);
    expect(run.latencyMs).toBeGreaterThan(112);
    expect(run.latencyMs).toBeLessThan(128);
    expect(run.jitterMs).toBeLessThan(10);
    expect(run.matched).toBe(16);
  });

  it('does not pair a late reply with the following click', () => {
    const onsets = clicks.map((t) => t + 0.3);
    expect(analyzeTapRun(clicks, onsets).latencyMs).toBeCloseTo(300, 0);
  });

  it('counts key taps that land well ahead of the click', () => {
    const taps = clicks.map((t) => t - 0.09);
    expect(analyzeTapRun(clicks, taps).matched).toBe(0);
    const run = analyzeTapRun(clicks, taps, KEY_WINDOW);
    expect(run.matched).toBe(16);
    expect(run.latencyMs).toBeCloseTo(-90, 0);
  });

  it('combines runs into latency and spread', () => {
    const c = combineRuns([
      { latencyMs: 100, jitterMs: 5, matched: 16, total: 16 },
      { latencyMs: 110, jitterMs: 7, matched: 15, total: 16 },
      { latencyMs: 104, jitterMs: 6, matched: 16, total: 16 },
    ]);
    expect(c.latencyMs).toBe(104);
    expect(c.spreadMs).toBe(10);
    expect(c.matchRate).toBeCloseTo(47 / 48);
  });

  it('reliability counts missed and extra', () => {
    const r = reliability([0, 0.1, 0.2, 0.3], [0.001, 0.2, 0.25, 0.301], 0.03);
    expect(r).toMatchObject({ detected: 3, missed: 1, extra: 1, doubled: 1 });
  });

  it('tells a doubled pick from a stray note', () => {
    const r = reliability([0, 0.6, 1.2], [0, 0.05, 0.6, 0.95, 1.2], 0.15);
    expect(r).toMatchObject({ detected: 3, extra: 2, doubled: 1 });
  });

  it('flags a run too tight for a hand', () => {
    expect(heardClick(1)).toBe(true);
    expect(heardClick(12)).toBe(false);
  });
});

describe('PitchStabilizer', () => {
  it('reports a note once after it is stable', () => {
    const s = new PitchStabilizer(3);
    const a = { freq: 110, clarity: 0.95, rms: 0.1 };
    expect(s.push(a)).toBeNull();
    expect(s.push(a)).toBeNull();
    expect(s.push(a)).toEqual({ midi: 45, cents: 0 });
    expect(s.push(a)).toBeNull();
    s.push({ freq: 0, clarity: 0, rms: 0 });
    s.push(a);
    s.push(a);
    expect(s.push(a)?.midi).toBe(45);
  });
});
