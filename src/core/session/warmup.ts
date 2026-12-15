import { daysBetween } from '../util/date';

/**
 * Finger orders for the chromatic warm-up. Changing the order each day keeps the
 * hands from running on autopilot and works every finger pair.
 */
export const WARMUP_PATTERNS = ['1234', '1324', '1243', '2143', '1342', '1423', '2413', '1432'];

/** The pattern for a day: a new one each day, in a fixed cycle. */
export function patternForDay(day: string): string {
  const n = WARMUP_PATTERNS.length;
  return WARMUP_PATTERNS[((daysBetween('2024-01-01', day) % n) + n) % n]!;
}

export interface TabNote {
  /** 0 = lowest string. */
  string: number;
  fret: number;
  finger: number;
}

/**
 * One finger per fret from `startFret`: up from the low string with the pattern,
 * then back down from the high string with the pattern reversed.
 */
export function warmupNotes(pattern: string, startFret: number, strings = 6): TabNote[] {
  const fingers = [...pattern].map(Number);
  const on = (string: number, order: number[]) =>
    order.map((finger) => ({ string, fret: startFret + finger - 1, finger }));
  const up = Array.from({ length: strings }, (_, s) => on(s, fingers));
  const down = Array.from({ length: strings }, (_, i) =>
    on(strings - 1 - i, [...fingers].reverse()),
  );
  return [...up, ...down].flat();
}
