import { degreeSemitones } from '../theory/scales';
import type { KeyMode } from '../theory/keys';

export const MODE_SCALE: Record<KeyMode, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

/**
 * stepwise path from a degree to the nearest tonic, through the key's scale tones.
 * lower half resolves down to 1, upper half up to 8. returns semitones from the tonic.
 */
export function resolutionPath(semitones: number, mode: KeyMode): number[] {
  const s = ((semitones % 12) + 12) % 12;
  const scale = MODE_SCALE[mode];
  if (s === 0) return [0];
  if (s <= 6) return [s, ...scale.filter((t) => t < s).reverse()];
  return [s, ...scale.filter((t) => t > s), 12];
}

/** chord voicings (semitones from tonic) for a cadence that sets up the key. */
export function cadenceChords(mode: KeyMode, kind: 'I-IV-V-I' | 'I-V-I'): number[][] {
  const third = mode === 'major' ? 4 : 3;
  const sixth = mode === 'major' ? 9 : 8;
  const I = [-12, 0, third, 7];
  const IV = [-7, 0, 5, sixth];
  // V is major in both modes (raised leading tone defines the minor key).
  const V = [-5, -1, 2, 7];
  return kind === 'I-IV-V-I' ? [I, IV, V, I] : [I, V, I];
}

/** maps a played pitch class to one of the stage's degrees, if any. */
export function degreeForChroma(
  chroma: number,
  tonicChroma: number,
  degrees: readonly string[],
): string | null {
  const s = (((chroma - tonicChroma) % 12) + 12) % 12;
  return degrees.find((d) => degreeSemitones(d) === s) ?? null;
}

const FEEL: Record<string, string> = {
  '1': 'home',
  b2: 'dark, falls to 1',
  '2': 'passing, falls to 1',
  b3: 'settled, dark',
  '3': 'settled, bright',
  '4': 'leans down to 3',
  '#4': 'sharp, climbs to 5',
  '5': 'open, steady',
  b6: 'heavy, falls to 5',
  '6': 'light, falls to 5',
  b7: 'loose, bluesy',
  '7': 'pulls up to 1',
};

/** how a scale degree tends to sound against the home note, in a few words. */
export const degreeFeel = (degree: string): string => FEEL[degree] ?? '';

/** roman numerals of a cadence, in playing order. */
export function cadenceLabels(mode: KeyMode, kind: 'I-IV-V-I' | 'I-V-I'): string[] {
  return kind.split('-').map((n) => (mode === 'minor' && n !== 'V' ? n.toLowerCase() : n));
}
