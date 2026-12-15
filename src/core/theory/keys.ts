import { Chord, Key, Note } from 'tonal';

export type KeyMode = 'major' | 'minor';

export interface DiatonicChord {
  roman: string;
  symbol: string;
  notes: string[];
  chromas: number[];
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

function suffix(type: string, sevenths: boolean): string {
  if (!sevenths) return type === 'diminished' ? '°' : type === 'augmented' ? '+' : '';
  if (type === 'major seventh') return 'maj7';
  if (type === 'half-diminished') return 'ø7';
  if (type === 'diminished seventh') return '°7';
  if (type === 'minor/major seventh') return '(maj7)';
  return '7';
}

export function romanNumeral(degreeIndex: number, symbol: string, sevenths: boolean): string {
  const c = Chord.get(symbol);
  const base = NUMERALS[degreeIndex] ?? '?';
  const lower = c.quality === 'Minor' || c.quality === 'Diminished';
  return (lower ? base.toLowerCase() : base) + suffix(c.type, sevenths);
}

/** The seven chords of a key (natural minor for minor keys). */
export function diatonicChords(tonic: string, mode: KeyMode, sevenths: boolean): DiatonicChord[] {
  const symbols =
    mode === 'major'
      ? sevenths
        ? Key.majorKey(tonic).chords
        : Key.majorKey(tonic).triads
      : sevenths
        ? Key.minorKey(tonic).natural.chords
        : Key.minorKey(tonic).natural.triads;
  return symbols.map((symbol, i) => {
    const notes = Chord.get(symbol).notes;
    return {
      roman: romanNumeral(i, symbol, sevenths),
      symbol,
      notes,
      chromas: notes.map((n) => Note.chroma(n) ?? 0),
    };
  });
}

/** Sharps (positive) or flats (negative) in the key signature. */
export function keyAlteration(tonic: string, mode: KeyMode): number {
  return mode === 'major' ? Key.majorKey(tonic).alteration : Key.minorKey(tonic).alteration;
}

export function keyScale(tonic: string, mode: KeyMode): string[] {
  return mode === 'major' ? [...Key.majorKey(tonic).scale] : [...Key.minorKey(tonic).natural.scale];
}

/** The tonic triad's other mode: C major → A minor, A minor → C major. */
export function relativeKey(tonic: string, mode: KeyMode): { tonic: string; mode: KeyMode } {
  return mode === 'major'
    ? { tonic: Key.majorKey(tonic).minorRelative, mode: 'minor' }
    : { tonic: Key.minorKey(tonic).relativeMajor, mode: 'major' };
}
