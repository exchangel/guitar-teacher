import type { RhythmUnit } from '../curriculum/schema';
import { pick, type Rng } from '../util/rng';
import { endsSounding, gridOf, isValidCell, startsWithTie } from './cells';
import type { Exercise } from './exercise';
import { getMeter } from './meter';

export interface GenerateOptions {
  bars: number;
  /** Share of beats drawn from the unit's new cells (rest from review units). */
  newRatio: number;
  rng: Rng;
  meterId?: string;
}

function reviewCells(unit: RhythmUnit, units: readonly RhythmUnit[]): string[] {
  const ids = new Set(unit.review);
  return [...new Set(units.filter((u) => ids.has(u.id)).flatMap((u) => u.cells))];
}

function allowed(unit: RhythmUnit, len: number, cell: string): boolean {
  const grid = gridOf(len, cell);
  return grid !== null && isValidCell(cell) && unit.grids.includes(grid);
}

function choose(
  unit: RhythmUnit,
  rng: Rng,
  pools: string[][],
  len: number,
  prev: string | null,
): string | null {
  for (const pool of pools) {
    const ok = pool.filter(
      (c) => allowed(unit, len, c) && (!startsWithTie(c) || (prev !== null && endsSounding(prev))),
    );
    if (ok.length) return pick(rng, ok);
  }
  return null;
}

function generateOnce(unit: RhythmUnit, review: string[], o: GenerateOptions, meterId: string) {
  const meter = getMeter(meterId);
  const bars: string[][] = [];
  let prev: string | null = null;
  for (let b = 0; b < o.bars; b++) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const bar: string[] = [];
      let p: string | null = prev;
      for (const len of meter.groups) {
        const useNew = review.length === 0 || o.rng() < o.newRatio;
        const pools = useNew ? [unit.cells, review] : [review, unit.cells];
        const cell = choose(unit, o.rng, pools, len, p);
        if (!cell)
          throw new Error(`Unit ${unit.id} has no cell for a beat of ${len} in ${meterId}`);
        bar.push(cell);
        p = cell;
      }
      if (bar.some((c) => c.includes('x')) || attempt === 9) {
        bars.push(bar);
        prev = p;
        break;
      }
    }
  }
  return bars;
}

/**
 * Builds a practice exercise: the unit's new cells interleaved with review cells.
 * Retries a few times so every new cell that fits the meter appears at least once.
 */
export function generateExercise(
  unit: RhythmUnit,
  units: readonly RhythmUnit[],
  o: GenerateOptions,
): Exercise {
  const meterId = o.meterId && unit.meters.includes(o.meterId) ? o.meterId : unit.meters[0]!;
  const meter = getMeter(meterId);
  const review = reviewCells(unit, units);
  const wanted = unit.cells.filter(
    (c) => meter.groups.some((g) => allowed(unit, g, c)) && !startsWithTie(c),
  );
  let bars = generateOnce(unit, review, o, meterId);
  for (let i = 0; i < 30; i++) {
    const used = new Set(bars.flat());
    if (wanted.every((c) => used.has(c))) break;
    bars = generateOnce(unit, review, o, meterId);
  }
  return { unitId: unit.id, meterId, feel: unit.feel, bars };
}
