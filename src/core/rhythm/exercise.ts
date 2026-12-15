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

/** One grid position (attack or not), used to draw the lane, counting and pick rows. */
export interface Slot {
  bar: number;
  group: number;
  index: number;
  count: number;
  /** Start in quarter notes from the exercise start. */
  q: number;
  qInBar: number;
  duration: number;
  grid: Grid;
  cell: string;
  char: string;
  pick: Pick;
  position: string;
}

export interface Expanded {
  slots: Slot[];
  /** Attack slots only: what is played and scored. */
  notes: Slot[];
  length: number;
  barLength: number;
}

export function expandExercise(ex: Exercise): Expanded {
  const meter = getMeter(ex.meterId);
  const bl = barLength(meter);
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
          pick: pickDirection(grid, qInBar, i, cell, ex.feel),
          position: positionName(grid, i, cell.length),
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
  };
}

/** Distinct cells used in an exercise. */
export function cellsOf(ex: Exercise): string[] {
  return [...new Set(ex.bars.flat())];
}
