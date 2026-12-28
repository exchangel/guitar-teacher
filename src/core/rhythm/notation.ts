import { gridOf, segments } from './cells';
import type { Exercise } from './exercise';
import { getMeter } from './meter';

/** 1 = whole, 2 = half, 4 = quarter, 8 = eighth, 16 = sixteenth. */
export type NoteValue = 1 | 2 | 4 | 8 | 16;

export interface NoteSymbol {
  kind: 'note' | 'rest';
  /** start and length in quarter notes from the bar line. */
  start: number;
  length: number;
  value: NoteValue;
  dotted: boolean;
  /** index into the exercise's played notes; null for rests and tied continuations. */
  noteIndex: number | null;
  /** tied to the next note. */
  tie: boolean;
  /** beat (pulse group) the symbol starts in. */
  group: number;
  triplet: boolean;
  /** a rest filling the whole bar, drawn in the middle of it. */
  barRest: boolean;
}

export interface BarNotation {
  symbols: NoteSymbol[];
  /** runs of symbol indexes joined by a beam. */
  beams: number[][];
  /** triplet beats: start and end in quarter notes from the bar line. */
  triplets: { start: number; end: number }[];
}

const EPS = 1e-6;
const near = (a: number, b: number) => Math.abs(a - b) < EPS;

const PLAIN: [number, NoteValue, boolean][] = [
  [4, 1, false],
  [3, 2, true],
  [2, 2, false],
  [1.5, 4, true],
  [1, 4, false],
  [0.75, 8, true],
  [0.5, 8, false],
  [0.25, 16, false],
];
const TRIPLET: [number, NoteValue][] = [
  [2 / 3, 4],
  [1 / 3, 8],
];

function valueOf(length: number, triplet: boolean) {
  if (triplet) {
    const t = TRIPLET.find(([l]) => near(l, length));
    if (t) return { value: t[1], dotted: false, triplet: true };
  }
  const p = PLAIN.find(([l]) => near(l, length));
  return p ? { value: p[1], dotted: p[2], triplet: false } : null;
}

/** a note too long for one symbol becomes tied pieces, longest first. */
function notePieces(length: number, triplet: boolean): number[] {
  if (valueOf(length, triplet)) return [length];
  const out: number[] = [];
  let rest = length;
  while (rest > EPS) {
    const l = PLAIN.find(([p]) => p <= rest + EPS)?.[0] ?? rest;
    out.push(l);
    rest -= l;
  }
  return out;
}

/**
 * rests show where the beat is: no dotted rests inside a beat, and each piece
 * starts on a multiple of its own length (an 8th rest then a 16th, not a dotted 8th).
 */
function restPieces(start: number, length: number, beat: number, triplet: boolean): number[] {
  if (triplet || near(length, beat)) return [length];
  const out: number[] = [];
  let pos = start;
  let rest = length;
  while (rest > EPS) {
    const l = [1, 0.5, 0.25].find((p) => p <= rest + EPS && near((pos / p) % 1, 0)) ?? rest;
    out.push(l);
    pos += l;
    rest -= l;
  }
  return out;
}

function symbol(
  kind: NoteSymbol['kind'],
  start: number,
  length: number,
  group: number,
  triplet: boolean,
): NoteSymbol {
  const v = valueOf(length, triplet) ?? { value: 4 as NoteValue, dotted: false, triplet };
  return { kind, start, length, ...v, group, noteIndex: null, tie: false, barRest: false };
}

/** whole beats tied together become one longer note (two tied quarters: a half note). */
function mergeHeldBeats(symbols: NoteSymbol[], groups: number[]): NoteSymbol[] {
  if (groups.some((g) => !near(g, groups[0]!))) return symbols;
  const beat = groups[0]!;
  const whole = (s: NoteSymbol) => s.kind === 'note' && near(s.length, beat) && !s.triplet;
  const out: NoteSymbol[] = [];
  for (let i = 0; i < symbols.length; i++) {
    const s = symbols[i]!;
    let k = i;
    while (whole(symbols[k]!) && symbols[k]!.tie && symbols[k + 1] && whole(symbols[k + 1]!)) k++;
    while (k > i && !valueOf((k - i + 1) * beat, false)) k--;
    if (k === i || !whole(s)) {
      out.push(s);
      continue;
    }
    const length = (k - i + 1) * beat;
    out.push({ ...s, ...valueOf(length, false)!, length, tie: symbols[k]!.tie });
    i = k;
  }
  return out;
}

/** a silent bar is one whole rest; in 4/4, two silent beats on 1-2 or 3-4 are a half rest. */
function mergeRests(symbols: NoteSymbol[], groups: number[], barLen: number): NoteSymbol[] {
  if (symbols.every((s) => s.kind === 'rest')) {
    return [{ ...symbol('rest', 0, barLen, 0, false), value: 1, dotted: false, barRest: true }];
  }
  if (groups.length !== 4 || groups.some((g) => g !== 1)) return symbols;
  const out: NoteSymbol[] = [];
  for (let i = 0; i < symbols.length; i++) {
    const a = symbols[i]!;
    const b = symbols[i + 1];
    const pair = a.kind === 'rest' && b?.kind === 'rest' && near(a.length, 1) && near(b.length, 1);
    if (pair && (near(a.start, 0) || near(a.start, 2))) {
      out.push(symbol('rest', a.start, 2, a.group, false));
      i++;
    } else out.push(a);
  }
  return out;
}

/** short notes in the same beat share a beam; a rest or a longer note breaks it. */
function beamsOf(symbols: NoteSymbol[]): number[][] {
  const beams: number[][] = [];
  let run: number[] = [];
  const close = () => {
    if (run.length > 1) beams.push(run);
    run = [];
  };
  symbols.forEach((s, i) => {
    const short = s.kind === 'note' && s.value >= 8;
    if (!short || (run.length && symbols[run[0]!]!.group !== s.group)) close();
    if (short) run.push(i);
  });
  close();
  return beams;
}

/** standard notation for every bar of an exercise. */
export function notate(ex: Exercise): BarNotation[] {
  const groups = getMeter(ex.meterId).groups;
  const barLen = groups.reduce((a, b) => a + b, 0);
  let noteIndex = 0;
  let lastNote: NoteSymbol | null = null;
  return ex.bars.map((cells) => {
    let symbols: NoteSymbol[] = [];
    const triplets: BarNotation['triplets'] = [];
    let beatStart = 0;
    cells.forEach((cell, g) => {
      const beat = groups[g]!;
      const triplet = gridOf(beat, cell) === 'triplet';
      const slot = beat / cell.length;
      const first = symbols.length;
      for (const seg of segments(cell)) {
        const start = seg.start * slot;
        const length = seg.length * slot;
        if (seg.kind === 'rest') {
          let pos = start;
          for (const l of restPieces(start, length, beat, triplet)) {
            symbols.push(symbol('rest', beatStart + pos, l, g, triplet));
            pos += l;
          }
          continue;
        }
        if (seg.kind === 'tie' && lastNote) lastNote.tie = true;
        let pos = start;
        notePieces(length, triplet).forEach((l, k, all) => {
          const s = symbol('note', beatStart + pos, l, g, triplet);
          if (seg.kind === 'note' && k === 0) s.noteIndex = noteIndex;
          s.tie = k < all.length - 1;
          symbols.push(s);
          lastNote = s;
          pos += l;
        });
        if (seg.kind === 'note') noteIndex++;
      }
      // a beat of triplet grid that holds one plain quarter needs no "3".
      if (symbols.slice(first).some((s) => s.triplet)) {
        triplets.push({ start: beatStart, end: beatStart + beat });
      }
      beatStart += beat;
    });
    symbols = mergeRests(mergeHeldBeats(symbols, groups), groups, barLen);
    return { symbols, beams: beamsOf(symbols), triplets };
  });
}

export type SecondaryBeam =
  { kind: 'full'; from: number; to: number } | { kind: 'stub'; at: number; dir: 1 | -1 };

/**
 * the second beam of a beamed group: across neighboring 16ths, or a short stub
 * on a lone 16th, pointing into the group.
 */
export function secondaryBeams(values: readonly NoteValue[]): SecondaryBeam[] {
  const out: SecondaryBeam[] = [];
  for (let i = 0; i < values.length; i++) {
    if (values[i] !== 16) continue;
    let j = i;
    while (values[j + 1] === 16) j++;
    out.push(j > i ? { kind: 'full', from: i, to: j } : { kind: 'stub', at: i, dir: i ? -1 : 1 });
    i = j;
  }
  return out;
}
