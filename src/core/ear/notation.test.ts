import { describe, expect, it } from 'vitest';
import {
  degreeInterval,
  earScore,
  keyTonic,
  signatureAlterations,
  spell,
  type EarRound,
} from './notation';

const round = (over: Partial<EarRound>): EarRound => ({
  tonic: 'C',
  mode: 'major',
  cadence: 'I-IV-V-I',
  root: 60,
  heard: { midi: 67, degree: '5' },
  resolution: false,
  ...over,
});
const names = (s: ReturnType<typeof earScore>, bar: number) =>
  s.bars[bar]!.map((c) => c.notes.map((n) => n.name).join(' '));
const accidentals = (s: ReturnType<typeof earScore>, bar: number) =>
  s.bars[bar]!.flatMap((c) => c.notes.map((n) => n.accidental));

describe('ear notation spelling', () => {
  it('names degrees as intervals', () => {
    expect(['1', '3', 'b3', '4', '#4', 'b5', '7', 'b7'].map(degreeInterval)).toEqual([
      '1P',
      '3M',
      '3m',
      '4P',
      '4A',
      '5d',
      '7M',
      '7m',
    ]);
  });

  it('spells a pitch by its degree in the key', () => {
    expect(spell(63, 'C', 'b3')).toBe('Eb4');
    expect(spell(66, 'C', '#4')).toBe('F#4');
    expect(spell(68, 'A', '7')).toBe('G#4');
    expect(spell(60, 'C#', '7')).toBe('B#3');
    expect(spell(61, 'C', '5')).toBe('Db4');
  });

  it('writes awkward minor keys with sharps', () => {
    expect(keyTonic('Db', 'minor')).toBe('C#');
    expect(keyTonic('Ab', 'minor')).toBe('G#');
    expect(keyTonic('Db', 'major')).toBe('Db');
    const s = earScore(
      round({ tonic: 'Db', mode: 'minor', root: 61, heard: { midi: 68, degree: '5' } }),
    );
    expect(s.fifths).toBe(4);
    expect(s.tonic).toBe('C#');
    expect(names(s, 1)).toEqual(['G#4']);
  });

  it('knows which letters the key signature alters', () => {
    expect(signatureAlterations(2)).toMatchObject({ F: 1, C: 1, G: 0 });
    expect(signatureAlterations(-3)).toMatchObject({ B: -1, E: -1, A: -1, D: 0 });
  });
});

describe('ear score', () => {
  it('writes the cadence on a grand staff with roman numerals', () => {
    const s = earScore(round({}));
    expect(s.fifths).toBe(0);
    expect(names(s, 0)).toEqual(['C3 C4 E4 G4', 'F3 C4 F4 A4', 'G3 B3 D4 G4', 'C3 C4 E4 G4']);
    expect(s.bars[0]!.map((c) => c.label)).toEqual(['I', 'IV', 'V', 'I']);
    const [bass, middleC] = s.bars[0]![0]!.notes;
    expect(bass).toMatchObject({ clef: 'bass', pos: 3 });
    expect(middleC).toMatchObject({ clef: 'treble', pos: -2 });
    expect(accidentals(s, 0).every((a) => a === null)).toBe(true);
  });

  it('marks the raised leading tone in a minor cadence', () => {
    const s = earScore(
      round({
        tonic: 'A',
        mode: 'minor',
        root: 69,
        cadence: 'I-V-I',
        heard: { midi: 72, degree: 'b3' },
      }),
    );
    expect(s.bars[0]!.map((c) => c.label)).toEqual(['i', 'V', 'i']);
    const v = s.bars[0]![1]!.notes;
    expect(v.map((n) => n.name)).toEqual(['E4', 'G#4', 'B4', 'E5']);
    expect(v.map((n) => n.accidental)).toEqual([null, 1, null, null]);
  });

  it('prints accidentals against the key and earlier notes in the bar', () => {
    const wrong = earScore(
      round({ heard: { midi: 65, degree: '4' }, answered: { midi: 66, degree: '#4' } }),
    );
    expect(names(wrong, 1)).toEqual(['F#4', 'F4']);
    expect(accidentals(wrong, 1)).toEqual([1, 0]);
    expect(wrong.bars[1]!.map((c) => c.role)).toEqual(['answer', 'heard']);

    const flatKey = earScore(round({ tonic: 'Eb', root: 63, heard: { midi: 70, degree: '5' } }));
    expect(flatKey.fifths).toBe(-3);
    expect(names(flatKey, 1)).toEqual(['Bb4']);
    expect(accidentals(flatKey, 1)).toEqual([null]);
  });

  it('writes the way home to the tonic in its own bar', () => {
    const s = earScore(round({ heard: { midi: 66, degree: '#4' }, resolution: true }));
    expect(names(s, 1)).toEqual(['F#4']);
    expect(names(s, 2)).toEqual(['F4', 'E4', 'D4', 'C4']);
    expect(accidentals(s, 2)).toEqual([null, null, null, null]);
    expect(s.bars[2]!.map((c) => c.label)).toEqual(['4', '3', '2', '1']);

    const up = earScore(round({ heard: { midi: 71, degree: '7' }, resolution: true }));
    expect(names(up, 2)).toEqual(['C5']);
    expect(up.bars[2]![0]!.label).toBe('1');
  });

  it('puts low notes on the bass staff', () => {
    const s = earScore(round({ heard: { midi: 55, degree: '5' } }));
    expect(s.bars[1]![0]!.notes[0]).toMatchObject({ name: 'G3', clef: 'bass', pos: 7 });
    expect(s.bars[1]![0]!.name).toBe('G');
  });

  it('adds no resolution bar for the tonic itself', () => {
    expect(
      earScore(round({ heard: { midi: 72, degree: '1' }, resolution: true })).bars,
    ).toHaveLength(2);
  });
});
