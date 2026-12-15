import { describe, expect, it } from 'vitest';
import { rhythmContent, rhythmUnits } from '../curriculum/content';
import { createRng } from '../util/rng';
import { gridOf, isValidCell, segments } from './cells';
import { clickTrack } from './click';
import { COUNTING_SYSTEMS, customSystem, syllable } from './counting';
import { expandExercise, type Exercise } from './exercise';
import { generateExercise } from './generator';
import { barLength, getMeter, METERS, timeSignature } from './meter';

const ex = (bars: string[][], meterId = '4/4', feel: Exercise['feel'] = 'straight'): Exercise => ({
  unitId: 'T',
  meterId,
  feel,
  bars,
});

describe('meters', () => {
  it('bar lengths and time signatures', () => {
    expect(barLength(getMeter('4/4'))).toBe(4);
    expect(timeSignature(getMeter('7/8a'))).toEqual([7, 8]);
    expect(timeSignature(getMeter('12/8'))).toEqual([12, 8]);
    expect(timeSignature(getMeter('5/4'))).toEqual([5, 4]);
  });
});

describe('cells', () => {
  it('derives the subdivision from cell length', () => {
    expect(gridOf(1, 'x-x-')).toBe('16th');
    expect(gridOf(1, 'x-x')).toBe('triplet');
    expect(gridOf(1.5, 'x-x')).toBe('8th');
    expect(gridOf(1.5, 'xxxxxx')).toBe('16th');
    expect(gridOf(1.5, 'xxxx')).toBeNull();
  });

  it('splits into notes, rests and ties', () => {
    expect(segments('--x-')).toEqual([
      { kind: 'rest', start: 0, length: 2 },
      { kind: 'note', start: 2, length: 2 },
    ]);
    expect(segments('_-xx')).toEqual([
      { kind: 'tie', start: 0, length: 2 },
      { kind: 'note', start: 2, length: 1 },
      { kind: 'note', start: 3, length: 1 },
    ]);
  });

  it('all content cells are valid and every unit meter exists', () => {
    for (const g of rhythmContent.cellGroups)
      g.cells.forEach((c) => expect(isValidCell(c)).toBe(true));
    for (const u of rhythmUnits) {
      u.cells.forEach((c) => expect(isValidCell(c), `${u.id} ${c}`).toBe(true));
      u.meters.forEach((m) => expect(METERS[m], `${u.id} ${m}`).toBeDefined());
      u.review.forEach((r) => expect(rhythmUnits.some((x) => x.id === r)).toBe(true));
    }
  });
});

describe('expandExercise', () => {
  it('places notes on the right quarter-note times with picks', () => {
    const { notes, length } = expandExercise(ex([['x-x-', 'xxxx', 'x---', '--x-']]));
    expect(length).toBe(4);
    expect(notes.map((n) => n.q)).toEqual([0, 0.5, 1, 1.25, 1.5, 1.75, 2, 3.5]);
    expect(notes.map((n) => n.pick).join('')).toBe('DDDUDUDD');
    expect(notes.find((n) => n.q === 1.25)?.position).toBe('e');
  });

  it('16th picks: down on 8th positions, up between', () => {
    const { slots } = expandExercise(ex([['xxxx', 'xxxx', 'xxxx', 'xxxx']]));
    expect(
      slots
        .slice(0, 8)
        .map((s) => s.pick)
        .join(''),
    ).toBe('DUDUDUDU');
  });

  it('straight triplets alternate across beats; swing goes down-up per beat', () => {
    const straight = expandExercise(ex([['xxx', 'xxx', 'x-x', 'x-x']]));
    expect(
      straight.slots
        .slice(0, 6)
        .map((s) => s.pick)
        .join(''),
    ).toBe('DUDUDU');
    const swing = expandExercise(ex([['x-x', 'x-x', 'xxx', 'x-x']], '4/4', 'swing'));
    expect(swing.notes.map((n) => n.pick).join('')).toBe('DUDUDUDDU');
  });

  it('rejects incomplete bars and misfit cells', () => {
    expect(() => expandExercise(ex([['x---', 'x---', 'x---']]))).toThrow();
    expect(() => expandExercise(ex([['xxxx', 'xx', 'x---', 'xxxx']], '6/8'))).toThrow();
  });

  it('bar sums are correct in odd meters', () => {
    const { length, barLength: bl } = expandExercise(ex([['xx', 'x-', 'xxx']], '7/8a'));
    expect(bl).toBe(3.5);
    expect(length).toBe(3.5);
  });
});

describe('generator', () => {
  it('is deterministic for a seed and fills every bar', () => {
    for (const unit of rhythmUnits) {
      for (const meterId of unit.meters) {
        const opts = { bars: 4, newRatio: 0.5, meterId };
        const a = generateExercise(unit, rhythmUnits, { ...opts, rng: createRng(7) });
        const b = generateExercise(unit, rhythmUnits, { ...opts, rng: createRng(7) });
        expect(a).toEqual(b);
        expect(a.bars).toHaveLength(4);
        expect(() => expandExercise(a), `${unit.id} ${meterId}`).not.toThrow();
        expect(a.bars.flat()[0]!.startsWith('_')).toBe(false);
      }
    }
  });

  it('uses only allowed grids (no triplets in R8 3/4)', () => {
    const unit = rhythmUnits.find((u) => u.id === 'R8')!;
    const e = generateExercise(unit, rhythmUnits, {
      bars: 8,
      newRatio: 0.5,
      meterId: '3/4',
      rng: createRng(3),
    });
    expect(expandExercise(e).slots.every((s) => s.grid !== 'triplet')).toBe(true);
  });
});

describe('counting', () => {
  const english = COUNTING_SYSTEMS[0]!;
  it('english 16ths and triplets', () => {
    const s = [0, 1, 2, 3].map((i) =>
      syllable(english, { grid: '16th', slotIndex: i, slotCount: 4, beatNumber: 3 }),
    );
    expect(s).toEqual(['3', 'e', '+', 'a']);
    expect(syllable(english, { grid: 'triplet', slotIndex: 2, slotCount: 3, beatNumber: 1 })).toBe(
      'let',
    );
  });

  it('custom syllables and odd-meter groups', () => {
    const c = customSystem('# ta ka ti', '# la li');
    expect(syllable(c, { grid: '8th', slotIndex: 1, slotCount: 2, beatNumber: 2 })).toBe('ka');
    expect(
      syllable(english, {
        grid: '8th',
        slotIndex: 1,
        slotCount: 3,
        beatNumber: 3,
        groupSyllables: true,
      }),
    ).toBe('ki');
  });
});

describe('click track', () => {
  const base = {
    subdivision: 'none',
    accent: true,
    countInBars: 1,
    gapPlay: 0,
    gapMute: 0,
  } as const;
  it('count-in plus all beats with accent', () => {
    const t = clickTrack(getMeter('4/4'), 2, { ...base, placement: 'all' });
    expect(t.filter((c) => c.countIn)).toHaveLength(4);
    expect(t.filter((c) => !c.countIn)).toHaveLength(8);
    expect(t.find((c) => c.q === 4)?.level).toBe('accent');
  });

  it('backbeat, offbeat and gap patterns', () => {
    const m = getMeter('4/4');
    const bb = clickTrack(m, 1, { ...base, countInBars: 0, placement: 'backbeat' });
    expect(bb.map((c) => c.q)).toEqual([1, 3]);
    const off = clickTrack(m, 1, { ...base, countInBars: 0, placement: 'offbeat' });
    expect(off.map((c) => c.q)).toEqual([0.5, 1.5, 2.5, 3.5]);
    const gap = clickTrack(m, 4, {
      ...base,
      countInBars: 0,
      placement: 'bar',
      gapPlay: 2,
      gapMute: 1,
    });
    expect(gap.map((c) => c.q)).toEqual([0, 4, 12]);
  });
});
