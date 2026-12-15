import { describe, expect, it } from 'vitest';
import { matchOnsets } from '../../core/scoring/match';
import { createRng } from '../../core/util/rng';
import { mean, sd } from '../../core/util/stats';
import { click, midiToFreq, mixInto, pluck } from '../synth';
import { OnsetDetector } from './detector';

const SR = 48000;

interface Signal {
  data: Float32Array;
  truth: number[];
}

function performance(seed: number, opts: { muted: boolean; minGain: number; ioi: number }): Signal {
  const rng = createRng(seed);
  const seconds = 12;
  const data = new Float32Array(SR * seconds);
  for (let i = 0; i < data.length; i++) data[i] = (rng() * 2 - 1) * 0.001; // -60 dBFS noise
  const truth: number[] = [];
  for (let t = 0.3; t < seconds - 0.5; t += opts.ioi * (0.8 + rng() * 0.4)) {
    const start = Math.round(t * SR);
    const midi = 40 + Math.floor(rng() * 24);
    const gain = opts.minGain + rng() * (0.6 - opts.minGain);
    const note = pluck(SR, midiToFreq(midi), { duration: 0.8, muted: opts.muted, gain, rng });
    mixInto(data, note, start);
    truth.push(start / SR);
  }
  return { data, truth };
}

function detect(signal: Float32Array, sensitivity = 0.5): number[] {
  const d = new OnsetDetector({ sampleRate: SR, sensitivity, refractoryMs: 40 });
  const found: number[] = [];
  for (let i = 0; i < signal.length; i += 128) {
    const block = signal.subarray(i, i + 128);
    d.process(block, i).forEach((o) => found.push(o.frame / SR));
  }
  return found;
}

function evaluate(s: Signal, sensitivity = 0.5) {
  const found = detect(s.data, sensitivity);
  const m = matchOnsets(s.truth, found, 0.03);
  const errs = m.pairs.map((p) => p.deviation * 1000);
  return { m, errs, rate: m.pairs.length / s.truth.length };
}

describe('OnsetDetector on synthetic guitar', () => {
  it('finds muted 16ths at 100 bpm with < 3 ms timing error', () => {
    const { m, errs, rate } = evaluate(performance(1, { muted: true, minGain: 0.05, ioi: 0.15 }));
    expect(rate).toBe(1);
    expect(m.extra).toHaveLength(0);
    expect(Math.abs(mean(errs))).toBeLessThan(3);
    expect(sd(errs)).toBeLessThan(2);
    expect(Math.max(...errs.map(Math.abs))).toBeLessThan(6);
  });

  // A note 13 dB quieter than a loud note still ringing underneath may be missed.
  it('finds ringing notes over a decaying previous note', () => {
    const { m, rate, errs } = evaluate(performance(2, { muted: false, minGain: 0.08, ioi: 0.3 }));
    expect(rate).toBeGreaterThanOrEqual(0.97);
    expect(m.extra.length).toBeLessThanOrEqual(1);
    expect(sd(errs)).toBeLessThan(3);
  });

  it('stays quiet on noise alone', () => {
    const rng = createRng(5);
    const noise = new Float32Array(SR * 5).map(() => (rng() * 2 - 1) * 0.002);
    expect(detect(noise, 0.8)).toHaveLength(0);
  });

  it('detects metronome-like clicks', () => {
    const data = new Float32Array(SR * 4);
    const truth = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0];
    truth.forEach((t) => mixInto(data, click(SR, 1500), Math.round(t * SR), 0.5));
    const found = detect(data);
    expect(matchOnsets(truth, found, 0.005).pairs).toHaveLength(truth.length);
  });

  it('respects the refractory period', () => {
    const data = new Float32Array(SR);
    mixInto(data, pluck(SR, 110, { duration: 0.5, muted: true, gain: 0.5 }), 4800);
    mixInto(data, pluck(SR, 220, { duration: 0.5, muted: true, gain: 0.5 }), 4800 + 960); // +20 ms
    expect(detect(data)).toHaveLength(1);
  });
});
