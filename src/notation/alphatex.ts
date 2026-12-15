import { gridOf, segments, type Segment } from '../core/rhythm/cells';
import type { Exercise } from '../core/rhythm/exercise';
import { getMeter, timeSignature } from '../core/rhythm/meter';

/** Written as open G (3rd string): a single, mid-staff pitch keeps the rhythm easy to read. */
const NOTE = '0.3';
const TIE = '-.3';

interface Part {
  duration: number;
  dotted: boolean;
  tuplet: boolean;
}

const STRAIGHT: [number, number, boolean][] = [
  [1.5, 4, true],
  [1, 4, false],
  [0.75, 8, true],
  [0.5, 8, false],
  [0.375, 16, true],
  [0.25, 16, false],
];

/** Splits a length in quarter notes into note values (tied together when more than one). */
function parts(quarters: number, triplet: boolean): Part[] {
  if (triplet) {
    const slots = Math.round(quarters * 3);
    if (slots === 3) return [{ duration: 4, dotted: false, tuplet: false }];
    if (slots === 2) return [{ duration: 4, dotted: false, tuplet: true }];
    return [{ duration: 8, dotted: false, tuplet: true }];
  }
  const out: Part[] = [];
  let left = quarters;
  while (left > 1e-6) {
    const [len, duration, dotted] = STRAIGHT.find(([l]) => l <= left + 1e-6) ?? STRAIGHT[5]!;
    out.push({ duration, dotted, tuplet: false });
    left -= len;
  }
  return out;
}

function beat(head: string, p: Part): string {
  const fx = [p.dotted ? 'd' : '', p.tuplet ? 'tu 3' : ''].filter(Boolean).join(' ');
  return `${head}.${p.duration}${fx ? `{${fx}}` : ''}`;
}

function segmentTex(seg: Segment, slot: number, triplet: boolean): string[] {
  return parts(seg.length * slot, triplet).map((p, i) => {
    if (seg.kind === 'rest') return beat('r', p);
    return beat(seg.kind === 'tie' || i > 0 ? TIE : NOTE, p);
  });
}

/** Renders an exercise as alphaTex for staff display. */
export function exerciseToAlphaTex(ex: Exercise, bpm: number): string {
  const meter = getMeter(ex.meterId);
  const [num, den] = timeSignature(meter);
  const bars = ex.bars.map((cells) =>
    cells
      .flatMap((cell, g) => {
        const len = meter.groups[g]!;
        const triplet = gridOf(len, cell) === 'triplet';
        return segments(cell).flatMap((s) => segmentTex(s, len / cell.length, triplet));
      })
      .join(' '),
  );
  return `\\tempo ${bpm} \\ts ${num} ${den} . ${bars.join(' | ')}`;
}
