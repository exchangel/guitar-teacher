import { Chord, Note } from 'tonal';
import {
  cagedShapes,
  positionKey,
  scaleBox,
  sharedPositions,
  shapesInRange,
  type ShapeVoicing,
} from '../../core/theory/caged';
import { allPositions, spell, type Tuning } from '../../core/theory/fretboard';
import type { DiatonicChord } from '../../core/theory/keys';
import {
  intervalName,
  MODE_COLOR,
  scaleNotes,
  semitoneDegree,
  semitoneInterval,
  type ScaleNote,
} from '../../core/theory/scales';
import type { Mark } from '../components/Fretboard.svelte';
import { prettyDegree, prettyNote } from './format';

export type LabelKind = 'note' | 'degree' | 'interval' | 'none';

export interface MarkInput {
  tuning: Tuning;
  frets: number;
  capo: number;
  tonic: string;
  scaleId: string;
  labels: LabelKind;
  chord: DiatonicChord | null;
  range: [number, number] | null;
}

function scaleLabel(n: ScaleNote, kind: LabelKind): string {
  if (kind === 'note') return prettyNote(n.name);
  if (kind === 'degree') return prettyDegree(n.degree);
  if (kind === 'interval') return intervalName(n.interval);
  return '';
}

/** Labels relative to a chord root: degrees and intervals of the chord, not the key. */
function chordLabel(chroma: number, root: number, names: string[], kind: LabelKind): string {
  if (kind === 'note') return prettyNote(spell(chroma, names));
  if (kind === 'degree') return prettyDegree(semitoneDegree(chroma - root));
  if (kind === 'interval') return semitoneInterval(chroma - root);
  return '';
}

const rootOf = (c: DiatonicChord) => Note.chroma(c.notes[0] ?? '') ?? 0;

/** The scale, with the mode's color note ringed; or a chord's tones over the dimmed scale. */
export function scaleMarks(i: MarkInput): Mark[] {
  const scale = scaleNotes(i.tonic, i.scaleId);
  const names = [...(i.chord?.notes ?? []), ...scale.map((n) => n.name)];
  const color = MODE_COLOR[i.scaleId];
  const inRange = (f: number) => !i.range || (f >= i.range[0] && f <= i.range[1]);
  const marks: Mark[] = [];
  for (const p of allPositions(i.tuning, i.frets, i.capo)) {
    if (!inRange(p.fret)) continue;
    const at = { string: p.string, fret: p.fret };
    const n = scale.find((s) => s.chroma === p.chroma);
    if (i.chord) {
      const root = rootOf(i.chord);
      if (i.chord.chromas.includes(p.chroma)) {
        const kind = p.chroma === root ? 'root' : 'tone';
        marks.push({ ...at, kind, label: chordLabel(p.chroma, root, names, i.labels) });
      } else if (n) marks.push({ ...at, kind: 'dim', label: '' });
    } else if (n) {
      const kind = n.degree === '1' ? 'root' : 'scale';
      marks.push({ ...at, kind, label: scaleLabel(n, i.labels), ring: n.degree === color });
    }
  }
  return marks;
}

export interface CagedView {
  marks: Mark[];
  shapes: ShapeVoicing[];
}

/**
 * CAGED shapes of a major or minor chord, each with its scale box dimmed behind it.
 * Notes shared by neighboring shapes are ringed: they are where the shapes connect.
 */
export function cagedMarks(i: MarkInput): CagedView | null {
  if (!i.chord) return null;
  const quality = Chord.get(i.chord.symbol).quality;
  if (quality !== 'Major' && quality !== 'Minor') return null;
  const root = rootOf(i.chord);
  const q = quality === 'Major' ? 'major' : 'minor';
  let shapes = cagedShapes(i.tuning, i.chord.notes[0]!, q, i.frets);
  shapes = shapes.filter((s) => s.minFret >= i.capo);
  if (i.range) shapes = shapesInRange(shapes, i.range[0], i.range[1]);
  const shared = sharedPositions(shapes);
  const scale = scaleNotes(i.tonic, i.scaleId);
  const chromas = scale.map((n) => n.chroma);
  const names = [...i.chord.notes, ...scale.map((n) => n.name)];
  const marks = new Map<string, Mark>();
  for (const s of shapes) {
    for (const p of scaleBox(s, chromas, i.tuning)) {
      if (p.fret >= i.capo && p.fret <= i.frets) {
        marks.set(positionKey(p), { string: p.string, fret: p.fret, kind: 'dim', label: '' });
      }
    }
  }
  for (const s of shapes) {
    for (const p of s.positions) {
      marks.set(positionKey(p), {
        string: p.string,
        fret: p.fret,
        kind: p.chroma === root ? 'root' : 'tone',
        label: chordLabel(p.chroma, root, names, i.labels),
        ring: shared.has(positionKey(p)),
      });
    }
  }
  return { marks: [...marks.values()], shapes };
}
