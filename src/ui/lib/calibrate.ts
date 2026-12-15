import { resumeAudio } from '../../audio/context';
import { playSequence } from '../../audio/engine';
import { clickBuffer, type Sound } from '../../audio/sounds';
import { settings } from '../../settings/store.svelte';

export interface ClickRun {
  /** Context times of the clicks to answer (count-in excluded). */
  clicks: number[];
  /** Time the measured part starts. */
  start: number;
  onsets: number[];
}

export type Collector = (record: (time: number) => void) => () => void;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Plays `countIn` + `beats` clicks and collects onset times through `collect`.
 * Raw times are returned: no latency correction.
 */
export async function clickRun(
  bpm: number,
  countIn: number,
  beats: number,
  collect: Collector,
  signal?: AbortSignal,
): Promise<ClickRun | null> {
  const ctx = await resumeAudio();
  const spb = 60 / bpm;
  const t0 = ctx.currentTime + 0.4;
  const start = t0 + countIn * spb;
  const sound = settings.metronome.sound;
  const sounds: Sound[] = [];
  for (let i = 0; i < countIn + beats; i++) {
    const level = i === 0 || i === countIn ? 'accent' : 'beat';
    sounds.push({
      time: t0 + i * spb,
      buffer: clickBuffer(level, sound),
      gain: settings.metronome.volume,
    });
  }
  const onsets: number[] = [];
  const stopCollect = collect((t) => onsets.push(t));
  const playback = playSequence(sounds);
  const end = start + beats * spb + 0.6;
  while (ctx.currentTime < end) {
    if (signal?.aborted) {
      playback.stop();
      stopCollect();
      return null;
    }
    await wait(50);
  }
  stopCollect();
  return {
    clicks: Array.from({ length: beats }, (_, i) => start + i * spb),
    start,
    onsets: onsets.filter((t) => t > start - spb / 2),
  };
}
