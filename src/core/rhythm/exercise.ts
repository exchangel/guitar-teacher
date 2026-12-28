import { barLength, getMeter } from './meter';
import { gridOf, positionName, type Grid } from './cells';
import { pickDirection, type Feel, type Pick } from './picking';

export interface Exercise {
  unitId: string;
  meterId: string;
  feel: Feel;
  /** bars[bar][group] = cell pattern */
  bars: string[][];
}

/** one grid position (attack or not), used to draw the lane, counting and pick rows. */
export interface Slot {
  bar: number;
  group: number;
  index: number;
  count: number;
  /** start in quarter notes from the exercise start. */
  q: number;
  qInBar: number;
  duration: number;
  grid: Grid;
  cell: string;
  char: string;
  pick: Pick;
  position: string;
  /** on the grid the hand moves in, so it is counted and shown (an "e" is hidden in 8th motion). */
  onMotion: boolean;
}

export interface Expanded {
  slots: Slot[];
  /** attack slots only: what is played and scored. */
  notes: Slot[];
  length: number;
  barLength: number;
  motion: Motion;
}

/** straight subdivision the picking hand moves in. */
export type Motion = '8th' | '16th';

/**
 * the hand moves in 16ths only if some note falls on an "e" or "a".
 * otherwise it moves in 8ths: down on the beat, up on the "+".
 */
export function motionOf(ex: Exercise): Motion {
  const groups = getMeter(ex.meterId).groups;
  const offEighth = (cell: string, g: number) =>
    gridOf(groups[g] ?? 0, cell) === '16th' && [...cell].some((c, i) => c === 'x' && i % 2 === 1);
  return ex.bars.some((cells) => cells.some(offEighth)) ? '16th' : '8th';
}

export function expandExercise(ex: Exercise): Expanded {
  const meter = getMeter(ex.meterId);
  const bl = barLength(meter);
  const motion = motionOf(ex);
  const slots: Slot[] = [];
  ex.bars.forEach((cells, bar) => {
    let qInGroup = 0;
    cells.forEach((cell, group) => {
      const len = meter.groups[group];
      if (len === undefined) throw new Error(`Bar ${bar + 1} has too many beats`);
      const grid = gridOf(len, cell);
      if (!grid) throw new Error(`Cell "${cell}" does not fit a beat of ${len}`);
      const duration = len / cell.length;
      for (let i = 0; i < cell.length; i++) {
        const qInBar = qInGroup + i * duration;
        slots.push({
          bar,
          group,
          index: i,
          count: cell.length,
          q: bar * bl + qInBar,
          qInBar,
          duration,
          grid,
          cell,
          char: cell[i]!,
          pick: pickDirection(grid === 'triplet' ? grid : motion, qInBar, i, cell, ex.feel),
          position: positionName(grid, i, cell.length),
          onMotion: grid !== '16th' || motion === '16th' || i % 2 === 0,
        });
      }
      qInGroup += len;
    });
    if (cells.length !== meter.groups.length) throw new Error(`Bar ${bar + 1} is incomplete`);
  });
  return {
    slots,
    notes: slots.filter((s) => s.char === 'x'),
    length: ex.bars.length * bl,
    barLength: bl,
    motion,
  };
}

/** the exercise to play: one bar or all, played `times` times in a row. */
export function practiceExercise(ex: Exercise, focusBar: number | null, times: number): Exercise {
  const bars = focusBar !== null && ex.bars[focusBar] ? [ex.bars[focusBar]] : ex.bars;
  return { ...ex, bars: Array.from({ length: Math.max(1, times) }, () => bars).flat() };
}

/** distinct cells used in an exercise. */
export function cellsOf(ex: Exercise): string[] {
  return [...new Set(ex.bars.flat())];
}
