/**
 * a cell is the rhythm inside one beat, written on a grid:
 *   x = attack, - = rest (leading) or sustain (after an attack),
 *   _ = tie from the previous beat (leading only).
 * the number of characters sets the subdivision: in a quarter-note beat
 * 4 chars = 16ths, 3 = triplets, 2 = 8ths; in a dotted-quarter beat 3 = 8ths, 6 = 16ths.
 */
export type Grid = '8th' | '16th' | 'triplet';

const CELL_RE = /^_*[x-]*$/;
const EPS = 1e-9;

export function isValidCell(cell: string): boolean {
  return cell.length > 0 && CELL_RE.test(cell);
}

export function slotDuration(groupLength: number, cell: string): number {
  return groupLength / cell.length;
}

/** subdivision a cell produces in a beat of the given length, or null if it doesn't fit. */
export function gridOf(groupLength: number, cell: string): Grid | null {
  const d = slotDuration(groupLength, cell);
  if (Math.abs(d - 0.25) < EPS) return '16th';
  if (Math.abs(d - 0.5) < EPS) return '8th';
  if (Math.abs(d - 1 / 3) < EPS) return 'triplet';
  return null;
}

export function fits(groupLength: number, cell: string): boolean {
  return isValidCell(cell) && gridOf(groupLength, cell) !== null;
}

export function attackIndexes(cell: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < cell.length; i++) if (cell[i] === 'x') out.push(i);
  return out;
}

export function startsWithTie(cell: string): boolean {
  return cell.startsWith('_');
}

/** true if a note is still sounding at the end of the cell (so the next cell may tie into it). */
export function endsSounding(cell: string): boolean {
  return cell.includes('x') || startsWithTie(cell);
}

/** position names used for per-position statistics ("beat", "e", "and", "a", ...). */
export function positionName(grid: Grid, slotIndex: number, slotCount: number): string {
  if (grid === 'triplet') return ['beat', 'trip', 'let'][slotIndex]!;
  if (grid === '8th')
    return slotCount === 3 ? ['beat', 'and', 'a'][slotIndex]! : ['beat', 'and'][slotIndex]!;
  if (slotCount === 6) return ['beat', 'e', 'and', 'e', 'a', 'e'][slotIndex]!;
  return ['beat', 'e', 'and', 'a'][slotIndex]!;
}

export interface Segment {
  kind: 'note' | 'rest' | 'tie';
  start: number;
  length: number;
}

/** splits a cell into notes, rests and tied continuations, in slots. */
export function segments(cell: string): Segment[] {
  const out: Segment[] = [];
  let i = 0;
  const run = (ch: string) => {
    const start = i;
    while (i < cell.length && cell[i] === ch) i++;
    return i - start;
  };
  if (cell[0] === '_') {
    const s = i;
    run('_');
    run('-');
    out.push({ kind: 'tie', start: s, length: i - s });
  } else if (cell[0] === '-') {
    out.push({ kind: 'rest', start: 0, length: run('-') });
  }
  while (i < cell.length) {
    const s = i++;
    run('-');
    out.push({ kind: 'note', start: s, length: i - s });
  }
  return out;
}
