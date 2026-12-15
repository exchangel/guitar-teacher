import { Note } from 'tonal';
import { positionAt, type FretPosition, type Tuning } from './fretboard';

export type ShapeName = 'C' | 'A' | 'G' | 'E' | 'D';
export type Quality = 'major' | 'minor';

interface Template {
  name: ShapeName;
  rootString: number;
  /** Fret offsets per string (low → high) relative to the root fret; null = not played. */
  offsets: (number | null)[];
}

// Open-position chord shapes, written relative to the root on `rootString`.
const MAJOR: Template[] = [
  { name: 'C', rootString: 1, offsets: [null, 0, -1, -3, -2, -3] },
  { name: 'A', rootString: 1, offsets: [null, 0, 2, 2, 2, 0] },
  { name: 'G', rootString: 0, offsets: [0, -1, -3, -3, -3, 0] },
  { name: 'E', rootString: 0, offsets: [0, 2, 2, 1, 0, 0] },
  { name: 'D', rootString: 2, offsets: [null, null, 0, 2, 3, 2] },
];

const MINOR: Template[] = [
  { name: 'C', rootString: 1, offsets: [null, 0, -2, -3, -2, null] },
  { name: 'A', rootString: 1, offsets: [null, 0, 2, 2, 1, 0] },
  { name: 'G', rootString: 0, offsets: [0, -2, -3, -3, 0, 0] },
  { name: 'E', rootString: 0, offsets: [0, 2, 2, 0, 0, 0] },
  { name: 'D', rootString: 2, offsets: [null, null, 0, 2, 3, 1] },
];

export interface ShapeVoicing {
  name: ShapeName;
  positions: FretPosition[];
  minFret: number;
  maxFret: number;
}

/** Root frets for a shape template: the lowest playable one, then every octave up to `frets`. */
function rootFrets(tuning: Tuning, t: Template, rootChroma: number, frets: number): number[] {
  const open = positionAt(tuning, t.rootString, 0).chroma;
  let base = (((rootChroma - open) % 12) + 12) % 12;
  const minOffset = Math.min(...t.offsets.filter((o): o is number => o !== null));
  while (base + minOffset < 0) base += 12;
  const out: number[] = [];
  const maxOffset = Math.max(...t.offsets.filter((o): o is number => o !== null));
  for (let r = base; r + maxOffset <= frets; r += 12) out.push(r);
  return out;
}

/** All CAGED voicings of a major or minor chord, ordered up the neck. Assumes standard tuning. */
export function cagedShapes(
  tuning: Tuning,
  root: string,
  quality: Quality,
  frets: number,
): ShapeVoicing[] {
  const rootChroma = Note.chroma(root);
  if (rootChroma === undefined || rootChroma === null) return [];
  const out: ShapeVoicing[] = [];
  for (const t of quality === 'major' ? MAJOR : MINOR) {
    for (const r of rootFrets(tuning, t, rootChroma, frets)) {
      const positions = t.offsets.flatMap((o, s) =>
        o === null ? [] : [positionAt(tuning, s, r + o)],
      );
      const fs = positions.map((p) => p.fret);
      out.push({ name: t.name, positions, minFret: Math.min(...fs), maxFret: Math.max(...fs) });
    }
  }
  return out.sort((a, b) => a.minFret - b.minFret || a.maxFret - b.maxFret);
}

/** Shapes that lie fully inside a fret range (region lock). */
export function shapesInRange(shapes: ShapeVoicing[], lo: number, hi: number): ShapeVoicing[] {
  return shapes.filter((s) => s.minFret >= lo && s.maxFret <= hi);
}

const key = (p: { string: number; fret: number }) => `${p.string}:${p.fret}`;

/** Positions shared by neighboring shapes: the notes that connect them. */
export function sharedPositions(shapes: ShapeVoicing[]): Set<string> {
  const shared = new Set<string>();
  for (let i = 1; i < shapes.length; i++) {
    const prev = new Set(shapes[i - 1]!.positions.map(key));
    for (const p of shapes[i]!.positions) if (prev.has(key(p))) shared.add(key(p));
  }
  return shared;
}

/** Scale positions around a shape (one fret either side): the connected scale box. */
export function scaleBox(
  shape: ShapeVoicing,
  scaleChromas: readonly number[],
  tuning: Tuning,
): FretPosition[] {
  const lo = Math.max(0, shape.minFret - 1);
  const out: FretPosition[] = [];
  for (let s = 0; s < tuning.strings.length; s++) {
    for (let f = lo; f <= shape.maxFret + 1; f++) {
      const p = positionAt(tuning, s, f);
      if (scaleChromas.includes(p.chroma)) out.push(p);
    }
  }
  return out;
}

export { key as positionKey };
