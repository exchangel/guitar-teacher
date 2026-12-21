import { describe, expect, it } from 'vitest';
import { warmupExercises } from '../curriculum/content';
import {
  FINGER_ORDERS,
  NOTES_PER_BAR,
  noteMidi,
  orderForDay,
  routineAt,
  routineForDay,
  routineTimeline,
  scaleName,
  warmupNotes,
} from './warmup';

const byId = (id: string) => warmupExercises.find((e) => e.id === id)!;

describe('daily routine', () => {
  it('changes the finger order from one day to the next', () => {
    expect(orderForDay('2026-12-15')).not.toBe(orderForDay('2026-12-16'));
    expect(FINGER_ORDERS).toContain(orderForDay('2026-12-15'));
  });

  it('starts with the easiest exercise and reaches every other one over the days', () => {
    const seen = new Set<string>();
    for (const day of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']) {
      const ids = routineForDay(day, warmupExercises).map((e) => e.id);
      expect(ids[0]).toBe('one-per-fret');
      expect(new Set(ids).size).toBe(4);
      ids.forEach((id) => seen.add(id));
    }
    expect(seen.size).toBe(warmupExercises.length);
  });
});

describe('warm-up tab', () => {
  it.each(warmupExercises)('$title fills whole bars with playable notes', (ex) => {
    for (const bar of ex.bars) expect(bar.split(' ')).toHaveLength(NOTES_PER_BAR);
    if (ex.chords) expect(ex.chords).toHaveLength(ex.bars.length);
    for (const n of warmupNotes(ex, 5, '1324')) {
      expect(n.string).toBeGreaterThanOrEqual(0);
      expect(n.string).toBeLessThan(6);
      if (!ex.open) expect(n.fret - 4).toBe(n.finger);
    }
  });

  it('uses the finger order of the day, reversed on the way down', () => {
    const notes = warmupNotes(byId('one-per-fret'), 5, '1324');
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

  it('writes slurs only onto a different fret of the string just picked', () => {
    const notes = warmupNotes(byId('slurs'), 5, '1234');
    notes.forEach((n, i) => {
      if (!n.slur) return;
      const before = notes[i - 1]!;
      expect(before.string).toBe(n.string);
      expect(before.slur).toBeUndefined();
      expect(Math.sign(n.fret - before.fret)).toBe(n.slur === 'h' ? 1 : -1);
    });
  });

  const steps = (id: string, count: number) => {
    const midis = warmupNotes(byId(id), 5, '1234').map(noteMidi);
    return midis.slice(0, count).map((m) => m - midis[0]!);
  };

  it('spells the scales it names', () => {
    expect(steps('pentatonic', 12)).toEqual([0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27]);
    expect(steps('major-scale', 8)).toEqual([0, 2, 4, 5, 7, 9, 11, 12]);
    expect(scaleName(byId('pentatonic'), 5)).toBe('A minor pentatonic');
    expect(scaleName(byId('major-scale'), 5)).toBe('Bb major');
    expect(scaleName(byId('spider'), 5)).toBeNull();
  });

  it('plays the notes of the chords it names', () => {
    const tones: Record<string, number[]> = {
      Am: [9, 0, 4],
      C: [0, 4, 7],
      G: [7, 11, 2],
      Em: [4, 7, 11],
    };
    const ex = byId('arpeggios');
    const notes = warmupNotes(ex, 5, '1234');
    ex.chords!.forEach((name, b) => {
      const bar = notes.slice(b * NOTES_PER_BAR, (b + 1) * NOTES_PER_BAR);
      expect(bar[0]!.chord).toBe(name);
      for (const n of bar) expect(tones[name]).toContain(noteMidi(n) % 12);
    });
  });
});

describe('routine timeline', () => {
  // 48 notes = 24 beats, 32 notes = 16 beats.
  const timeline = routineTimeline([48, 32], 60, 45);

  it('plays whole passes with a lead-in bar before each exercise', () => {
    expect(timeline.map((s) => [s.from, s.to])).toEqual([
      [4, 52],
      [56, 104],
    ]);
  });

  it('finds the note, the lead-in and the end', () => {
    expect(routineAt(timeline, -0.2)).toMatchObject({ note: null, leadIn: 5 });
    expect(routineAt(timeline, 3.5)).toMatchObject({ note: null, leadIn: 1 });
    expect(routineAt(timeline, 4)?.note).toBe(0);
    expect(routineAt(timeline, 4.5)?.note).toBe(1);
    expect(routineAt(timeline, 28)?.note).toBe(0);
    expect(routineAt(timeline, 52)).toMatchObject({ note: null, leadIn: 4 });
    expect(routineAt(timeline, 56)).toMatchObject({ segment: { index: 1 }, note: 0 });
    expect(routineAt(timeline, 104)).toBeNull();
  });

  it('plays each exercise at least once, however short the time', () => {
    expect(routineTimeline([48], 40, 1)[0]).toMatchObject({ from: 4, to: 28 });
  });
});
