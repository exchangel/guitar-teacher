import type { Grid } from './cells';

/** Syllables per subdivision. "#" is replaced by the beat number. */
export interface CountingSystem {
  id: string;
  label: string;
  sixteenth: [string, string, string, string];
  eighth: [string, string];
  triplet: [string, string, string];
}

export const COUNTING_SYSTEMS: CountingSystem[] = [
  {
    id: 'english',
    label: 'English (1 e + a)',
    sixteenth: ['#', 'e', '+', 'a'],
    eighth: ['#', '+'],
    triplet: ['#', 'trip', 'let'],
  },
  {
    id: 'german',
    label: 'German (1 e und e)',
    sixteenth: ['#', 'e', 'und', 'e'],
    eighth: ['#', 'und'],
    triplet: ['#', 'und', 'e'],
  },
  {
    id: 'takadimi',
    label: 'Takadimi',
    sixteenth: ['ta', 'ka', 'di', 'mi'],
    eighth: ['ta', 'di'],
    triplet: ['ta', 'ki', 'da'],
  },
  {
    id: 'kodaly',
    label: 'Kodály',
    sixteenth: ['ti', 'ka', 'ti', 'ka'],
    eighth: ['ti', 'ti'],
    triplet: ['tri', 'o', 'la'],
  },
];

const GROUP_SYLLABLES: Record<number, string[]> = { 2: ['ta', 'ka'], 3: ['ta', 'ki', 'ta'] };

/** Builds a custom system from space-separated syllables, e.g. "# e + a" and "# trip let". */
export function customSystem(sixteenth: string, triplet: string): CountingSystem {
  const s = sixteenth.trim().split(/\s+/);
  const t = triplet.trim().split(/\s+/);
  const s4: [string, string, string, string] = [s[0] ?? '#', s[1] ?? '', s[2] ?? '', s[3] ?? ''];
  return {
    id: 'custom',
    label: 'Custom',
    sixteenth: s4,
    eighth: [s4[0], s4[2]],
    triplet: [t[0] ?? '#', t[1] ?? '', t[2] ?? ''],
  };
}

export function getCountingSystem(
  id: string,
  custom: { sixteenth: string; triplet: string },
): CountingSystem {
  if (id === 'custom') return customSystem(custom.sixteenth, custom.triplet);
  return COUNTING_SYSTEMS.find((c) => c.id === id) ?? COUNTING_SYSTEMS[0]!;
}

export interface SyllableContext {
  grid: Grid;
  slotIndex: number;
  slotCount: number;
  beatNumber: number;
  /** Show odd-meter group syllables (ta-ka / ta-ki-ta) for 8th-note groups. */
  groupSyllables?: boolean;
}

export function syllable(system: CountingSystem, ctx: SyllableContext): string {
  const { grid, slotIndex: i, slotCount, beatNumber, groupSyllables } = ctx;
  let raw: string;
  if (groupSyllables && grid === '8th' && GROUP_SYLLABLES[slotCount]) {
    raw = GROUP_SYLLABLES[slotCount]![i]!;
  } else if (grid === 'triplet' || (grid === '8th' && slotCount === 3)) {
    raw = system.triplet[i]!;
  } else if (grid === '8th') {
    raw = system.eighth[i]!;
  } else if (slotCount === 6) {
    raw = i % 2 === 0 ? system.triplet[i / 2]! : system.sixteenth[1];
  } else {
    raw = system.sixteenth[i]!;
  }
  return raw.replace('#', String(beatNumber));
}
