import { perfToContextTime, resumeAudio } from '../../audio/context';
import { playSequence } from '../../audio/engine';
import type { InputHandle } from '../../audio/input';
import { clickBuffer, noteBuffer, type Sound } from '../../audio/sounds';
import type { ClickSound } from '../../audio/synth';
import { clickTrack, type ClickOptions } from '../../core/rhythm/click';
import { expandExercise, type Exercise, type Expanded } from '../../core/rhythm/exercise';
import { barLength, getMeter, secondsPerQuarter } from '../../core/rhythm/meter';
import { matchOnsets, matchWindow, type MatchResult } from '../../core/scoring/match';
import { computeMetrics, type Metrics } from '../../core/scoring/metrics';

export type RunMode = 'listen' | 'tap' | 'string';

export interface RunSetup {
  ex: Exercise;
  bpm: number;
  mode: RunMode;
  click: ClickOptions & { sound: ClickSound; volume: number };
  windowCapMs: number;
  /** KeyboardEvent.code that counts as a tap. */
  tapKey: string;
  /** Seconds subtracted from raw onset times (device latency or keyboard offset). */
  offsetSec: number;
  input: InputHandle | null;
}

export interface RunResult {
  match: MatchResult;
  metrics: Metrics;
  onsets: number[];
  durationSec: number;
}

export interface Run {
  expanded: Expanded;
  start: number;
  spq: number;
  windowSec: number;
  stop(): void;
  result: Promise<RunResult | null>;
}

export interface RunEvents {
  /** Live feedback: note index and deviation (s), or null note for an extra onset. */
  onOnset(noteIndex: number | null, deviation: number, q: number): void;
}

const MUTED_NOTE = 45; // A2, palm-muted

export async function startRun(s: RunSetup, events: RunEvents): Promise<Run> {
  const ctx = await resumeAudio();
  const meter = getMeter(s.ex.meterId);
  const spq = secondsPerQuarter(meter, s.bpm);
  const expanded = expandExercise(s.ex);
  const countIn = s.click.countInBars * barLength(meter) * spq;
  const start = ctx.currentTime + 0.3 + countIn;
  const win = matchWindow(spq, s.windowCapMs / 1000);
  const expected = expanded.notes.map((n) => start + n.q * spq);
  const end = start + expanded.length * spq;

  const sounds: Sound[] = clickTrack(meter, s.ex.bars.length, s.click).map((c) => ({
    time: start + c.q * spq,
    buffer: clickBuffer(c.level, s.click.sound),
    gain: s.click.volume,
  }));
  if (s.mode === 'listen') {
    for (const t of expected)
      sounds.push({ time: t, buffer: noteBuffer(MUTED_NOTE, true), gain: 0.9 });
  }
  sounds.sort((a, b) => a.time - b.time);
  const playback = playSequence(sounds);

  const onsets: number[] = [];
  const claimed = new Set<number>();
  const record = (raw: number) => {
    const t = raw - s.offsetSec;
    if (t < start - win || t > end + win) return;
    onsets.push(t);
    let best: number | null = null;
    expected.forEach((e, i) => {
      if (claimed.has(i) || Math.abs(t - e) > win) return;
      if (best === null || Math.abs(t - e) < Math.abs(t - expected[best]!)) best = i;
    });
    if (best !== null) claimed.add(best);
    const dev = best === null ? 0 : t - expected[best]!;
    events.onOnset(best, dev, (t - start) / spq);
  };

  const cleanups: (() => void)[] = [];
  if (s.mode === 'string' && s.input) cleanups.push(s.input.onOnset((time) => record(time)));
  if (s.mode === 'tap') {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== s.tapKey || e.repeat) return;
      e.preventDefault();
      record(perfToContextTime(e.timeStamp));
    };
    window.addEventListener('keydown', onKey);
    cleanups.push(() => window.removeEventListener('keydown', onKey));
  }

  let cancel!: () => void;
  const result = new Promise<RunResult | null>((resolve) => {
    const timer = setTimeout(() => finish(), (end - ctx.currentTime + win + 0.25) * 1000);
    const finish = () => {
      cleanups.forEach((c) => c());
      const match = matchOnsets(expected, onsets, win);
      resolve({
        match,
        metrics: computeMetrics(expanded.notes, match),
        onsets: [...onsets].sort((a, b) => a - b),
        durationSec: end - start + countIn,
      });
    };
    cancel = () => {
      clearTimeout(timer);
      cleanups.forEach((c) => c());
      playback.stop();
      resolve(null);
    };
  });

  return { expanded, start, spq, windowSec: win, stop: cancel, result };
}
