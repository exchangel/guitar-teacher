import { Interval, Note, Scale } from 'tonal';

export interface ScaleDef {
  id: string;
  label: string;
  tonal: string;
  isMode?: boolean;
}

export const SCALES: ScaleDef[] = [
  { id: 'major', label: 'Major', tonal: 'major' },
  { id: 'minor', label: 'Natural minor', tonal: 'aeolian' },
  { id: 'major-pent', label: 'Major pentatonic', tonal: 'major pentatonic' },
  { id: 'minor-pent', label: 'Minor pentatonic', tonal: 'minor pentatonic' },
  { id: 'blues', label: 'Blues', tonal: 'minor blues' },
  { id: 'harmonic-minor', label: 'Harmonic minor', tonal: 'harmonic minor' },
  { id: 'ionian', label: 'Ionian', tonal: 'ionian', isMode: true },
  { id: 'dorian', label: 'Dorian', tonal: 'dorian', isMode: true },
  { id: 'phrygian', label: 'Phrygian', tonal: 'phrygian', isMode: true },
  { id: 'lydian', label: 'Lydian', tonal: 'lydian', isMode: true },
  { id: 'mixolydian', label: 'Mixolydian', tonal: 'mixolydian', isMode: true },
  { id: 'aeolian', label: 'Aeolian', tonal: 'aeolian', isMode: true },
  { id: 'locrian', label: 'Locrian', tonal: 'locrian', isMode: true },
];

/** The note that gives each mode its color, compared with major or minor. */
export const MODE_COLOR: Record<string, string> = {
  dorian: '6',
  phrygian: 'b2',
  lydian: '#4',
  mixolydian: 'b7',
  locrian: 'b5',
};

export function getScale(id: string): ScaleDef {
  return SCALES.find((s) => s.id === id) ?? SCALES[0]!;
}

/** "3m" → "b3", "4A" → "#4", "5P" → "5". */
export function degreeLabel(interval: string): string {
  const i = Interval.get(interval);
  if (i.empty) return '?';
  const num = i.simple === 8 ? 1 : i.simple;
  const prefix = i.alt < 0 ? 'b'.repeat(-i.alt) : '#'.repeat(i.alt);
  return `${prefix}${num}`;
}

/** Semitones from the tonic for a degree label like "b3" or "#4". */
export function degreeSemitones(degree: string): number {
  const m = /^(b*|#*)([1-7])$/.exec(degree);
  if (!m) throw new Error(`Bad degree: ${degree}`);
  const base = [0, 2, 4, 5, 7, 9, 11][Number(m[2]) - 1]!;
  const acc = m[1]!.startsWith('b') ? -m[1]!.length : m[1]!.length;
  return (((base + acc) % 12) + 12) % 12;
}

export interface ScaleNote {
  name: string;
  chroma: number;
  degree: string;
  interval: string;
}

export function scaleNotes(tonic: string, scaleId: string): ScaleNote[] {
  const s = Scale.get(`${tonic} ${getScale(scaleId).tonal}`);
  return s.notes.map((name, i) => ({
    name,
    chroma: Note.chroma(name) ?? 0,
    degree: degreeLabel(s.intervals[i] ?? '1P'),
    interval: s.intervals[i] ?? '1P',
  }));
}

/** Short interval name from the tonic, e.g. "m3", "P5". */
export function intervalName(interval: string): string {
  const i = Interval.get(interval);
  return i.empty ? '' : `${i.q}${i.simple === 8 ? 1 : i.simple}`;
}
