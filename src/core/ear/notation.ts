import { Note } from 'tonal';
import { keyAlteration, type KeyMode } from '../theory/keys';
import { cadenceChords, resolutionPath } from './degrees';

export type Clef = 'treble' | 'bass';

export interface StaffNote {
  midi: number;
  /** Spelled pitch with octave, e.g. "Eb4". */
  name: string;
  clef: Clef;
  /** Diatonic steps above the bottom line of its staff (0 = bottom line, 8 = top line). */
  pos: number;
  /** Accidental to print (-2..2, 0 = natural), or null when the key or bar already says it. */
  accidental: number | null;
}

export type ChordRole = 'cadence' | 'heard' | 'answer' | 'resolution';

export interface ScoreChord {
  notes: StaffNote[];
  /** Roman numeral or scale degree. */
  label: string;
  /** Note name without octave, e.g. "Eb". */
  name: string;
  role: ChordRole;
}

export interface EarScore {
  tonic: string;
  mode: KeyMode;
  /** Sharps (positive) or flats (negative) in the key signature. */
  fifths: number;
  bars: ScoreChord[][];
}

export interface EarRound {
  tonic: string;
  mode: KeyMode;
  cadence: 'I-IV-V-I' | 'I-V-I';
  /** Midi note of the tonic the cadence is built on. */
  root: number;
  heard: { midi: number; degree: string };
  /** The wrong answer as it was played back, if any. */
  answered?: { midi: number; degree: string };
  resolution: boolean;
}

const DEGREE_OF = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7'];
const LETTERS = 'CDEFGAB';
/** Diatonic step of each staff's bottom line: E4 and G2. */
const BOTTOM: Record<Clef, number> = { treble: 2 + 7 * 4, bass: 4 + 7 * 2 };
const SHARP_ORDER = 'FCGDAEB';
const FLAT_ORDER = 'BEADGCF';

/** Minor keys that would need double flats are written as their sharp twins. */
export function keyTonic(tonic: string, mode: KeyMode): string {
  if (mode !== 'minor') return tonic;
  return { Db: 'C#', Ab: 'G#', Gb: 'F#' }[tonic] ?? tonic;
}

/** Tonal interval name of a scale degree ("b3" → "3m", "#4" → "4A"). */
export function degreeInterval(degree: string): string {
  const m = /^(b*|#*)([1-7])$/.exec(degree);
  if (!m) throw new Error(`Bad degree: ${degree}`);
  const n = Number(m[2]);
  const perfect = n === 1 || n === 4 || n === 5;
  const flats = m[1]!.startsWith('b') ? m[1]!.length : 0;
  const sharps = m[1]!.startsWith('#') ? m[1]!.length : 0;
  let quality = perfect ? 'P' : 'M';
  if (sharps) quality = 'A'.repeat(sharps);
  else if (flats) quality = perfect ? 'd'.repeat(flats) : flats === 1 ? 'm' : 'd'.repeat(flats - 1);
  return `${n}${quality}`;
}

/** The pitch `midi` spelled as `degree` of the key, with its octave (plain name if they disagree). */
export function spell(midi: number, tonic: string, degree: string): string {
  const pc = Note.transpose(tonic, degreeInterval(degree));
  for (let oct = Math.floor(midi / 12) - 2; oct <= Math.floor(midi / 12) + 1; oct++) {
    if (Note.midi(`${pc}${oct}`) === midi) return `${pc}${oct}`;
  }
  return Note.fromMidi(midi);
}

export const degreeOfSemitones = (semis: number) => DEGREE_OF[((semis % 12) + 12) % 12]!;

function staffNote(name: string, midi: number): Omit<StaffNote, 'accidental'> {
  const n = Note.get(name);
  const step = LETTERS.indexOf(n.letter) + 7 * n.oct!;
  const clef: Clef = midi >= 60 ? 'treble' : 'bass';
  return { midi, name, clef, pos: step - BOTTOM[clef] };
}

/** Alteration the key signature gives each letter. */
export function signatureAlterations(fifths: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of LETTERS) out[l] = 0;
  for (const l of SHARP_ORDER.slice(0, Math.max(0, fifths))) out[l] = 1;
  for (const l of FLAT_ORDER.slice(0, Math.max(0, -fifths))) out[l] = -1;
  return out;
}

/** Prints an accidental only where it differs from the key signature or an earlier one in the bar. */
function withAccidentals(bar: { names: string[]; midis: number[] }[], fifths: number) {
  const key = signatureAlterations(fifths);
  const current = new Map<string, number>();
  return bar.map((c) =>
    c.names.map((name, i) => {
      const n = Note.get(name);
      const slot = `${n.letter}${n.oct}`;
      const shown = current.get(slot) ?? key[n.letter]!;
      current.set(slot, n.alt);
      return { ...staffNote(name, c.midis[i]!), accidental: n.alt === shown ? null : n.alt };
    }),
  );
}

const pc = (name: string) => Note.pitchClass(name);

/** What an ear-training round played, written out: cadence, the note(s), the way home. */
export function earScore(r: EarRound): EarScore {
  const tonic = keyTonic(r.tonic, r.mode);
  const fifths = keyAlteration(tonic, r.mode);
  const numerals = r.cadence
    .split('-')
    .map((n) => (r.mode === 'minor' && n !== 'V' ? n.toLowerCase() : n));
  const raw: { names: string[]; midis: number[]; label: string; role: ChordRole }[][] = [];

  raw.push(
    cadenceChords(r.mode, r.cadence).map((chord, i) => {
      const midis = chord.map((s) => r.root + s);
      return {
        midis,
        names: chord.map((s, j) => spell(midis[j]!, tonic, degreeOfSemitones(s))),
        label: numerals[i] ?? '',
        role: 'cadence',
      };
    }),
  );

  const single = (midi: number, degree: string, role: ChordRole) => ({
    midis: [midi],
    names: [spell(midi, tonic, degree)],
    label: degree,
    role,
  });
  const middle = [single(r.heard.midi, r.heard.degree, 'heard')];
  if (r.answered) middle.unshift(single(r.answered.midi, r.answered.degree, 'answer'));
  raw.push(middle);

  if (r.resolution) {
    const semis = (((r.heard.midi - r.root) % 12) + 12) % 12;
    const base = r.heard.midi - semis;
    const path = resolutionPath(semis, r.mode).slice(1);
    if (path.length) {
      raw.push(
        path.map((s) => single(base + s, s === 12 ? '1' : degreeOfSemitones(s), 'resolution')),
      );
    }
  }

  return {
    tonic,
    mode: r.mode,
    fifths,
    bars: raw.map((bar) => {
      const notes = withAccidentals(bar, fifths);
      return bar.map((c, i) => ({
        notes: notes[i]!,
        label: c.label,
        name: c.role === 'cadence' ? '' : pc(c.names[0]!),
        role: c.role,
      }));
    }),
  };
}
