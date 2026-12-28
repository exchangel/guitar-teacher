import { Midi, Note } from 'tonal';

export interface Tuning {
  id: string;
  label: string;
  /** low string first (6th string → 1st string). */
  strings: string[];
}

export const TUNINGS: Tuning[] = [
  {
    id: 'standard',
    label: 'Standard (E A D G B E)',
    strings: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
  },
  { id: 'drop-d', label: 'Drop D', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { id: 'half-down', label: 'Half step down', strings: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
  { id: 'dadgad', label: 'DADGAD', strings: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
  { id: 'open-g', label: 'Open G', strings: ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'] },
];

export function getTuning(id: string): Tuning {
  return TUNINGS.find((t) => t.id === id) ?? TUNINGS[0]!;
}

export interface FretPosition {
  /** 0 = lowest string. */
  string: number;
  fret: number;
  midi: number;
  chroma: number;
}

export function openMidi(tuning: Tuning, string: number): number {
  const midi = Note.midi(tuning.strings[string] ?? '');
  if (midi === null) throw new Error(`Bad tuning note on string ${string}`);
  return midi;
}

export function positionAt(tuning: Tuning, string: number, fret: number): FretPosition {
  const midi = openMidi(tuning, string) + fret;
  return { string, fret, midi, chroma: midi % 12 };
}

/** every playable position from the capo up to `frets`. */
export function allPositions(tuning: Tuning, frets: number, capo = 0): FretPosition[] {
  const out: FretPosition[] = [];
  for (let s = 0; s < tuning.strings.length; s++) {
    for (let f = capo; f <= frets; f++) out.push(positionAt(tuning, s, f));
  }
  return out;
}

/** positions of a pitch class on one string (or all strings when `string` is omitted). */
export function findNote(
  tuning: Tuning,
  chroma: number,
  frets: number,
  string?: number,
  capo = 0,
): FretPosition[] {
  return allPositions(tuning, frets, capo).filter(
    (p) => p.chroma === chroma && (string === undefined || p.string === string),
  );
}

/** spells a pitch class using the given scale's note names when possible. */
export function spell(
  chroma: number,
  context: readonly string[] = [],
  preferFlats = false,
): string {
  const fromContext = context.find((n) => Note.chroma(n) === chroma);
  if (fromContext) return fromContext;
  return Midi.midiToNoteName(60 + chroma, { pitchClass: true, sharps: !preferFlats });
}

/** human string name: 6th string = low E in standard tuning. */
export function stringLabel(tuning: Tuning, string: number): string {
  const n = tuning.strings.length - string;
  return `${Note.pitchClass(tuning.strings[string] ?? '')} (${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'})`;
}

/** the known tuning with these open-string pitches (any order of listing), or null. */
export function tuningFromMidi(midis: readonly number[]): Tuning | null {
  const sorted = [...midis].sort((a, b) => a - b).join(',');
  return TUNINGS.find((t) => t.strings.map((s) => Note.midi(s)).join(',') === sorted) ?? null;
}
