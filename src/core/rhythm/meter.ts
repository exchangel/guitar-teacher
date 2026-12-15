/**
 * Durations are measured in quarter notes ("q"). A meter is a list of pulse
 * groups; each group is one metronome beat and holds one rhythm cell.
 */
export interface Meter {
  id: string;
  label: string;
  /** Beat lengths in quarter notes, e.g. 4/4 = [1,1,1,1], 7/8 (2+2+3) = [1,1,1.5]. */
  groups: number[];
  /** Note value the BPM refers to, in quarter notes (1 = quarter, 1.5 = dotted quarter). */
  bpmUnit: number;
}

const m = (id: string, label: string, groups: number[], bpmUnit = 1): Meter => ({
  id,
  label,
  groups,
  bpmUnit,
});

export const METERS: Record<string, Meter> = {
  '4/4': m('4/4', '4/4', [1, 1, 1, 1]),
  '3/4': m('3/4', '3/4', [1, 1, 1]),
  '2/4': m('2/4', '2/4', [1, 1]),
  '6/8': m('6/8', '6/8', [1.5, 1.5], 1.5),
  '12/8': m('12/8', '12/8', [1.5, 1.5, 1.5, 1.5], 1.5),
  '5/4': m('5/4', '5/4', [1, 1, 1, 1, 1]),
  '7/4': m('7/4', '7/4', [1, 1, 1, 1, 1, 1, 1]),
  '7/8a': m('7/8a', '7/8 (2+2+3)', [1, 1, 1.5]),
  '7/8b': m('7/8b', '7/8 (3+2+2)', [1.5, 1, 1]),
};

export function getMeter(id: string): Meter {
  const meter = METERS[id];
  if (!meter) throw new Error(`Unknown meter: ${id}`);
  return meter;
}

export function barLength(meter: Meter): number {
  return meter.groups.reduce((a, b) => a + b, 0);
}

/** Seconds per quarter note at a given BPM for this meter. */
export function secondsPerQuarter(meter: Meter, bpm: number): number {
  return 60 / bpm / meter.bpmUnit;
}

/** Time signature as [numerator, denominator] for notation. */
export function timeSignature(meter: Meter): [number, number] {
  const len = barLength(meter);
  const compound = meter.groups.some((g) => g % 1 !== 0) || meter.bpmUnit !== 1;
  return compound ? [Math.round(len * 2), 8] : [len, 4];
}
