import type { WarmupExercise } from '../curriculum/schema';
import { getTuning, openMidi, spell } from '../theory/fretboard';
import { daysBetween } from '../util/date';

/**
 * finger orders for the one-finger-per-fret exercise. changing the order each day
 * keeps the hands from running on autopilot and works every finger pair.
 */
export const FINGER_ORDERS = ['1234', '1324', '1243', '2143', '1342', '1423', '2413', '1432'];

/** notes per click: every warm-up is written in 8ths. */
export const NOTES_PER_BEAT = 2;
export const BEATS_PER_BAR = 4;
export const NOTES_PER_BAR = NOTES_PER_BEAT * BEATS_PER_BAR;

const dayIndex = (day: string, n: number) => ((daysBetween('2024-01-01', day) % n) + n) % n;

/** the finger order for a day: a new one each day, in a fixed cycle. */
export function orderForDay(day: string): string {
  return FINGER_ORDERS[dayIndex(day, FINGER_ORDERS.length)]!;
}

/** today's exercises: always the first (easiest) one, then others that rotate by day. */
export function routineForDay<T>(day: string, all: readonly T[], count = 4): T[] {
  const [first, ...rest] = all;
  if (first === undefined) return [];
  const from = dayIndex(day, Math.max(1, rest.length));
  const others = Array.from(
    { length: Math.min(count - 1, rest.length) },
    (_, i) => rest[(from + i) % rest.length]!,
  );
  return [first, ...others];
}

export interface TabNote {
  /** 0 = lowest string. */
  string: number;
  fret: number;
  /** fretting finger, or 0 for exercises written in plain frets. */
  finger: number;
  /** hammer-on or pull-off: sounds without the pick. */
  slur?: 'h' | 'p';
  /** chord starting here. */
  chord?: string;
}

const TOKEN = /^([1-6])\.([hp]?)([0-9a-d])$/;

/**
 * reads an exercise's tab. tokens are `string.finger` (string 6 = low E); `h` and `p`
 * mark hammer-ons and pull-offs, and a–d stand for the fingers of the day's order.
 * `open` exercises give frets instead of fingers.
 */
export function warmupNotes(ex: WarmupExercise, startFret: number, order: string): TabNote[] {
  return ex.bars.flatMap((bar, b) =>
    bar.split(' ').map((token, i): TabNote => {
      const m = TOKEN.exec(token);
      if (!m) throw new Error(`Bad tab token "${token}" in ${ex.id}`);
      const place = 'abcd'.indexOf(m[3]!);
      const value = Number(place >= 0 ? order[place] : m[3]);
      const note: TabNote = {
        string: 6 - Number(m[1]),
        fret: ex.open ? value : startFret + value - 1,
        finger: ex.open ? 0 : value,
      };
      if (m[2]) note.slur = m[2] as 'h' | 'p';
      const chord = i === 0 ? ex.chords?.[b] : undefined;
      if (chord) note.chord = chord;
      return note;
    }),
  );
}

export const noteMidi = (n: TabNote): number => openMidi(getTuning('standard'), n.string) + n.fret;

/** "a minor pentatonic" for scale exercises at this start fret, else null. */
export function scaleName(ex: WarmupExercise, startFret: number): string | null {
  const m = ex.root && TOKEN.exec(ex.root);
  if (!m || !ex.scale) return null;
  const midi = noteMidi({
    string: 6 - Number(m[1]),
    fret: startFret + Number(m[3]) - 1,
    finger: 0,
  });
  return `${spell(midi % 12, [], ex.scale === 'major')} ${ex.scale}`;
}

export interface Segment {
  /** index into the routine. */
  index: number;
  /** beats from the first click; the bar before `from` is the lead-in. */
  from: number;
  to: number;
  notes: number;
}

/**
 * lays a routine out on one unbroken click: a lead-in bar, then whole passes of each
 * exercise until it has run for about `seconds`.
 */
export function routineTimeline(
  noteCounts: readonly number[],
  bpm: number,
  seconds: number,
): Segment[] {
  let beat = 0;
  return noteCounts.map((notes, index) => {
    const pass = notes / NOTES_PER_BEAT;
    const passes = Math.max(1, Math.round((seconds * bpm) / 60 / pass));
    const from = beat + BEATS_PER_BAR;
    beat = from + pass * passes;
    return { index, from, to: beat, notes };
  });
}

export interface RoutinePosition {
  segment: Segment;
  /** note being played, or null during the lead-in. */
  note: number | null;
  /** beats until the exercise starts (0 once it runs). */
  leadIn: number;
}

/** where the routine is at a beat; null once it is over. */
export function routineAt(timeline: readonly Segment[], beat: number): RoutinePosition | null {
  const segment = timeline.find((s) => beat < s.to);
  if (!segment) return null;
  if (beat < segment.from) return { segment, note: null, leadIn: Math.ceil(segment.from - beat) };
  const note = Math.floor((beat - segment.from) * NOTES_PER_BEAT) % segment.notes;
  return { segment, note, leadIn: 0 };
}
