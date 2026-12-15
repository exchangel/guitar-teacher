import type { Grid } from './cells';

export type Pick = 'D' | 'U';
export type Feel = 'straight' | 'swing';

const EPS = 1e-6;
const isEven = (x: number) => Math.round(x) % 2 === 0;

/**
 * Pick/strum direction for a slot. `qInBar` is the slot start in quarter notes from the bar line.
 * - 16ths: every 8th-note position is down, the 16th in between is up.
 * - 8ths: every quarter-note position is down, the "and" is up.
 * - Straight triplets: continuous alternation, so each beat starts with the opposite stroke.
 * - Swing/shuffle: the hand moves in 8ths: down on the beat, up on the "let".
 *   A full triplet fill becomes down-up-down.
 */
export function pickDirection(
  grid: Grid,
  qInBar: number,
  slotIndex: number,
  cell: string,
  feel: Feel,
): Pick {
  if (grid === '16th') return isEven(qInBar / 0.25 + EPS) ? 'D' : 'U';
  if (grid === '8th') return isEven(qInBar / 0.5 + EPS) ? 'D' : 'U';
  if (feel === 'swing') {
    if (slotIndex === 0) return 'D';
    if (slotIndex === 1) return 'U';
    return cell[1] === 'x' ? 'D' : 'U';
  }
  return isEven(qInBar * 3 + EPS) ? 'D' : 'U';
}
