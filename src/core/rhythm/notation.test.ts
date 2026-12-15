import { describe, expect, it } from 'vitest';
import { expandExercise, motionOf, practiceExercise, type Exercise } from './exercise';
import { notate, secondaryBeams, type NoteSymbol } from './notation';

const ex = (bars: string[][], meterId = '4/4'): Exercise => ({
  unitId: 'T',
  meterId,
  feel: 'straight',
  bars,
});

const brief = (s: NoteSymbol) =>
  `${s.kind === 'rest' ? 'r' : 'n'}${s.value}${s.dotted ? '.' : ''}${s.tie ? '~' : ''}`;
const bar = (b: string[], meterId = '4/4') => notate(ex([b], meterId))[0]!;

describe('notate', () => {
  it('writes 8ths in pairs under one beam', () => {
    const n = bar(['x-x-', 'x---', 'x-x-', 'x---']);
    expect(n.symbols.map(brief).join(' ')).toBe('n8 n8 n4 n8 n8 n4');
    expect(n.beams).toEqual([
      [0, 1],
      [3, 4],
    ]);
  });

  it('shows the beat in rests and 16th figures', () => {
    const n = bar(['---x', 'x--x', 'xx-x', '-x-x']);
    expect(n.symbols.map(brief).join(' ')).toBe('r8 r16 n16 n8. n16 n16 n8 n16 r16 n8 n16');
    expect(n.beams).toEqual([
      [3, 4],
      [5, 6, 7],
      [9, 10],
    ]);
  });

  it('joins tied whole beats into longer notes and silent beats into longer rests', () => {
    expect(bar(['x---', '_---', 'x---', 'x---']).symbols.map(brief).join(' ')).toBe('n2 n4 n4');
    expect(bar(['x---', '_---', '_---', '_---']).symbols.map(brief).join(' ')).toBe('n1');
    expect(bar(['----', '----', 'x---', 'x---']).symbols.map(brief).join(' ')).toBe('r2 n4 n4');
    const silent = bar(['----', '----', '----', '----']).symbols;
    expect(silent).toHaveLength(1);
    expect(silent[0]!.barRest).toBe(true);
  });

  it('keeps an offbeat tie as a tie', () => {
    const n = bar(['x-x-', '_-x-', 'x---', 'x---']);
    expect(n.symbols.map(brief).join(' ')).toBe('n8 n8~ n8 n8 n4 n4');
    expect(n.symbols[2]!.noteIndex).toBeNull();
  });

  it('numbers played notes in order', () => {
    const n = notate(ex([['x-x-', 'x---', '--x-', 'xxxx']]))[0]!;
    const played = n.symbols.filter((s) => s.noteIndex !== null).map((s) => s.noteIndex);
    expect(played).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('marks triplet beats, but not a plain quarter on the triplet grid', () => {
    const n = bar(['xxx', 'x-x', 'x--', 'x---']);
    expect(n.symbols.map(brief).join(' ')).toBe('n8 n8 n8 n4 n8 n4 n4');
    expect(n.triplets).toEqual([
      { start: 0, end: 1 },
      { start: 1, end: 2 },
    ]);
  });

  it('groups compound beats in threes', () => {
    const n = bar(['x-x', 'xxx'], '6/8');
    expect(n.symbols.map(brief).join(' ')).toBe('n4 n8 n8 n8 n8');
    expect(n.beams).toEqual([[2, 3, 4]]);
  });
});

describe('secondaryBeams', () => {
  it('joins neighboring 16ths and stubs a lone one into the group', () => {
    expect(secondaryBeams([8, 16, 16])).toEqual([{ kind: 'full', from: 1, to: 2 }]);
    expect(secondaryBeams([16, 8, 16])).toEqual([
      { kind: 'stub', at: 0, dir: 1 },
      { kind: 'stub', at: 2, dir: -1 },
    ]);
  });
});

describe('picking motion', () => {
  it('alternates 8ths when no note falls on an e or a', () => {
    const e = ex([['x-x-', 'x---', '--x-', 'x-x-']]);
    expect(motionOf(e)).toBe('8th');
    expect(
      expandExercise(e)
        .notes.map((n) => n.pick)
        .join(''),
    ).toBe('DUDUDU');
    expect(expandExercise(e).slots.filter((s) => s.onMotion)).toHaveLength(8);
  });

  it('moves in 16ths once a 16th appears', () => {
    expect(motionOf(ex([['x-x-', 'x-xx', 'x---', 'x---']]))).toBe('16th');
  });
});

describe('practiceExercise', () => {
  it('plays one bar or all bars several times', () => {
    const e = ex([
      ['x---', 'x---', 'x---', 'x---'],
      ['x-x-', 'x-x-', 'x-x-', 'x-x-'],
    ]);
    expect(practiceExercise(e, 1, 3).bars).toEqual([e.bars[1], e.bars[1], e.bars[1]]);
    expect(practiceExercise(e, null, 2).bars).toHaveLength(4);
  });
});
