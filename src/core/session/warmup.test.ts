import { describe, expect, it } from 'vitest';
import { patternForDay, warmupNotes, WARMUP_PATTERNS } from './warmup';

describe('warm-up', () => {
  it('changes the finger order from one day to the next', () => {
    expect(patternForDay('2026-12-15')).not.toBe(patternForDay('2026-12-16'));
    expect(WARMUP_PATTERNS).toContain(patternForDay('2026-12-15'));
  });

  it('goes up the strings, then back down with the pattern reversed', () => {
    const notes = warmupNotes('1324', 5);
    expect(notes).toHaveLength(48);
    expect(notes.slice(0, 4).map((n) => [n.string, n.fret])).toEqual([
      [0, 5],
      [0, 7],
      [0, 6],
      [0, 8],
    ]);
    expect(notes.slice(24, 28).map((n) => [n.string, n.finger])).toEqual([
      [5, 4],
      [5, 2],
      [5, 3],
      [5, 1],
    ]);
  });
});
