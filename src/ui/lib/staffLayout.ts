import type { BarNotation } from '../../core/rhythm/notation';

/** staff space in SVG units; the music font is four spaces to the em. */
export const SP = 8;
/** width of a quarter note; spacing is proportional to time so hits line up. */
export const U = 112;
const PAD_L = 20;
const PAD_R = 12;
/** room for the clef and time signature at the start of each line. */
export const LEFT = 46;
/** half the width of a notehead. */
export const HEAD = 4.7;

/** vertical positions: stems up, noteheads in the third space, as on a snare line. */
export const Y = {
  tuplet: 7,
  stemTop: 12,
  staffTop: 28,
  note: 40,
  middle: 44,
  staffBottom: 60,
  strip: 80,
  pick: 104,
  count: 124,
  height: 132,
} as const;

export const stemX = (x: number) => x + HEAD - 0.6;

export interface StaffLayout {
  perRow: number;
  barWidth: number;
  width: number;
  /** bar indexes on each line. */
  rows: number[][];
  barX(bar: number): number;
  /** x of a time (quarter notes from the bar line) in a bar. */
  x(bar: number, q: number): number;
}

/** on a narrow screen every bar gets its own line, otherwise the notes are too small to read. */
export function staffLayout(barLength: number, bars: number, narrow = false): StaffLayout {
  const perRow = barLength <= 4 && !narrow ? 2 : 1;
  const barWidth = PAD_L + barLength * U + PAD_R;
  const rows = Array.from({ length: Math.ceil(bars / perRow) }, (_, r) =>
    Array.from({ length: Math.min(perRow, bars - r * perRow) }, (_, i) => r * perRow + i),
  );
  const barX = (bar: number) => LEFT + (bar % perRow) * barWidth;
  return {
    perRow,
    barWidth,
    width: LEFT + perRow * barWidth,
    rows,
    barX,
    x: (bar, q) => barX(bar) + PAD_L + q * U,
  };
}

export interface Tie {
  row: number;
  x1: number;
  x2: number;
}

/** tie curves per line; a tie over a line break is drawn as two halves. */
export function tiesOf(bars: BarNotation[], l: StaffLayout): Tie[] {
  const notes = bars.flatMap((b, bar) =>
    b.symbols
      .filter((s) => s.kind === 'note')
      .map((s) => ({ s, row: Math.floor(bar / l.perRow), x: l.x(bar, s.start), bar })),
  );
  const out: Tie[] = [];
  notes.forEach((a, i) => {
    const b = notes[i + 1];
    if (!a.s.tie || !b) return;
    if (a.row === b.row) out.push({ row: a.row, x1: a.x + HEAD + 1, x2: b.x - HEAD - 1 });
    else {
      out.push({ row: a.row, x1: a.x + HEAD + 1, x2: l.barX(a.bar) + l.barWidth - 4 });
      out.push({ row: b.row, x1: LEFT - 8, x2: b.x - HEAD - 1 });
    }
  });
  return out;
}

export const tiePath = (t: Tie) => {
  const y = Y.note + 6;
  const d = (t.x2 - t.x1) / 3;
  return `M${t.x1} ${y} C${t.x1 + d} ${y + 7} ${t.x2 - d} ${y + 7} ${t.x2} ${y}`;
};
