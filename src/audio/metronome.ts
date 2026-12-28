import { resumeAudio } from './context';
import { playSequence } from './engine';
import { clickBuffer, type Sound } from './sounds';
import type { ClickSound } from './synth';

export interface Metronome {
  /** context time of the first click. */
  start: number;
  /** seconds per beat. */
  spb: number;
  stop(): void;
}

/** a click that runs until stopped, accenting the first beat of each bar. */
export async function startMetronome(
  bpm: number,
  beatsPerBar: number,
  sound: ClickSound,
  volume: number,
): Promise<Metronome> {
  const ctx = await resumeAudio();
  const spb = 60 / bpm;
  const start = ctx.currentTime + 0.2;
  function* clicks(): Generator<Sound> {
    for (let i = 0; ; i++) {
      const level = i % beatsPerBar === 0 ? 'accent' : 'beat';
      yield { time: start + i * spb, buffer: clickBuffer(level, sound), gain: volume };
    }
  }
  const playback = playSequence(clicks());
  return { start, spb, stop: () => playback.stop() };
}
