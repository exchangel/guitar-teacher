import { resumeAudio } from '../../audio/context';
import { playSequence, type Playback } from '../../audio/engine';
import { noteBuffer, type Sound } from '../../audio/sounds';
import { cadenceChords, resolutionPath } from '../../core/ear/degrees';
import type { KeyMode } from '../../core/theory/keys';

export const TONICS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const BASE = 48; // C3
/** Seconds from one cadence chord to the next. */
export const CHORD_GAP = 0.75;

export function tonicMidi(tonic: string): number {
  return BASE + Math.max(0, TONICS.indexOf(tonic));
}

let current: Playback | null = null;

/** Plays a list of note groups; each group is strummed, groups are `gap` seconds apart. */
async function play(groups: number[][], gap: number): Promise<void> {
  current?.stop();
  const ctx = await resumeAudio();
  // Build the sounds before reading the time, or the first chord could start late.
  const buffers = groups.map((g) => g.map((midi) => noteBuffer(midi)));
  const t0 = ctx.currentTime + 0.08;
  const sounds: Sound[] = buffers.flatMap((g, i) =>
    g.map((buffer, j) => ({ time: t0 + i * gap + j * 0.018, buffer, gain: 0.5 })),
  );
  current = playSequence(sounds);
  await current.finished;
}

export function stopEarSound(): void {
  current?.stop();
}

/** Cadence that sets up the key, around the tonic an octave above BASE. */
export function playCadence(tonic: string, mode: KeyMode, kind: 'I-IV-V-I' | 'I-V-I') {
  const root = tonicMidi(tonic) + 12;
  return play(
    cadenceChords(mode, kind).map((c) => c.map((s) => root + s)),
    CHORD_GAP,
  );
}

export function playNotes(midis: number[], gap = 0.6) {
  return play(
    midis.map((m) => [m]),
    gap,
  );
}

/** The note moving stepwise to the nearest tonic. */
export function playResolution(targetMidi: number, tonic: string, mode: KeyMode) {
  const root = tonicMidi(tonic);
  const semis = (((targetMidi - root) % 12) + 12) % 12;
  const octaveBase = targetMidi - semis;
  return playNotes(
    resolutionPath(semis, mode).map((s) => octaveBase + s),
    0.4,
  );
}
