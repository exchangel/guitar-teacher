import { audioContext } from './context';
import { Lookahead, runClock } from './scheduler';
import { playAt, type Sound } from './sounds';

const HORIZON = 0.15;

export interface Playback {
  stop(): void;
  /** Resolves when the last sound has finished (or on stop). */
  finished: Promise<void>;
}

let playing = 0;

/** Whether any sequence is sounding. */
export const soundsPlaying = () => playing > 0;

/**
 * Plays a sequence of sounds through a private gain node using lookahead scheduling.
 * Stopping silences everything already scheduled.
 */
export function playSequence(sounds: Iterable<Sound>, volume = 1): Playback {
  const c = audioContext();
  const bus = c.createGain();
  bus.gain.value = volume;
  bus.connect(c.destination);
  const started = new Set<AudioBufferSourceNode>();
  let lastEnd = 0;
  let resolve!: () => void;
  const finished = new Promise<void>((r) => (resolve = r));
  playing++;
  void finished.then(() => playing--);
  const la = new Lookahead(sounds[Symbol.iterator](), (s) => {
    const src = playAt(s, bus);
    started.add(src);
    src.addEventListener('ended', () => started.delete(src));
    lastEnd = Math.max(lastEnd, s.time + s.buffer.duration);
  });
  let stopped = false;
  const stopClock = runClock(() => {
    la.tick(c.currentTime, HORIZON);
    if (la.done && c.currentTime > lastEnd) {
      resolve();
      return false;
    }
    return !stopped;
  });
  return {
    finished,
    stop() {
      if (stopped) return;
      stopped = true;
      stopClock();
      const t = c.currentTime;
      bus.gain.setTargetAtTime(0, t, 0.01);
      started.forEach((s) => {
        try {
          s.stop(t + 0.05);
        } catch {
          /* already stopped */
        }
      });
      setTimeout(() => bus.disconnect(), 200);
      resolve();
    },
  };
}
