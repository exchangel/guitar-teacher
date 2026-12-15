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

const STALLED =
  'The audio stopped mid-run, usually because the output device changed or a Bluetooth ' +
  'speaker dropped out. Run it again; if it keeps happening, reload the page.';

/**
 * Plays `countIn` + `beats` clicks and collects onset times through `collect`.
 * Raw times are returned: no latency correction. Resolves null when aborted,
 * rejects when the audio clock stalls.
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
  // If the audio clock stops (the output device went away), give up instead of waiting forever.
  const deadline = performance.now() + (end - ctx.currentTime) * 1000 + 3000;
  while (ctx.currentTime < end) {
    const stalled = performance.now() > deadline;
    if (signal?.aborted || stalled) {
      playback.stop();
      stopCollect();
      if (stalled) throw new Error(STALLED);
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
