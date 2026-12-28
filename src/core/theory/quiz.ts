import { Note } from 'tonal';
import { pick, type Rng } from '../util/rng';
import { diatonicChords, type KeyMode } from './keys';

const NATURALS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const ALTERED = ['C#', 'Eb', 'F#', 'Ab', 'Bb'];

export interface NoteQuestion {
  note: string;
  chroma: number;
  /** the string to find it on (0 = lowest). */
  string: number;
}

/** "find G on the 5th string": never the same note and string twice in a row. */
export function noteQuestion(
  rng: Rng,
  strings: readonly number[],
  naturalsOnly: boolean,
  previous?: NoteQuestion,
): NoteQuestion {
  const pool = naturalsOnly ? NATURALS : [...NATURALS, ...ALTERED];
  for (;;) {
    const note = pick(rng, pool);
    const string = pick(rng, strings);
    if (previous && previous.note === note && previous.string === string) continue;
    return { note, chroma: Note.chroma(note)!, string };
  }
}

export interface ChordQuestion {
  prompt: string;
  options: string[];
  answer: string;
  /** roman numeral of the chord asked about, either way round. */
  degree: string;
  /** all chords of the key in order, to show after a miss. */
  key: { roman: string; symbol: string }[];
}

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * chords of a key, asked both ways: "which chord is vi in a major?" (F#m)
 * or "which degree is F#m in a major?" (vi). distractors come from the same key, so the
 * question is about the degree, not about spotting a foreign chord.
 */
export function chordQuestion(
  rng: Rng,
  tonic: string,
  mode: KeyMode,
  sevenths: boolean,
): ChordQuestion {
  const chords = diatonicChords(tonic, mode, sevenths);
  const target = pick(rng, chords);
  const byRoman = rng() < 0.5;
  const field = (c: (typeof chords)[number]) => (byRoman ? c.symbol : c.roman);
  const others = shuffle(
    rng,
    chords.filter((c) => c !== target),
  ).slice(0, 3);
  const keyName = `${tonic} ${mode}`;
  return {
    prompt: byRoman
      ? `Which chord is ${target.roman} in ${keyName}?`
      : `Which degree is ${target.symbol} in ${keyName}?`,
    options: shuffle(rng, [target, ...others]).map(field),
    answer: field(target),
    degree: target.roman,
    key: chords.map(({ roman, symbol }) => ({ roman, symbol })),
  };
}
