import { describe, expect, it } from 'vitest';
import { Chord, Note } from 'tonal';
import { cagedShapes, sharedPositions, shapesInRange } from './caged';
import { circleInfo, CIRCLE_MAJOR, CIRCLE_MINOR } from './circle';
import { findNote, getTuning, positionAt, spell, tuningFromMidi } from './fretboard';
import { diatonicChords, keyScale, relativeKey } from './keys';
import { degreeLabel, degreeSemitones, scaleNotes } from './scales';

const standard = getTuning('standard');

describe('fretboard', () => {
  it('maps positions to pitches', () => {
    expect(positionAt(standard, 0, 0).midi).toBe(Note.midi('E2'));
    expect(positionAt(standard, 1, 3).chroma).toBe(Note.chroma('C'));
    expect(positionAt(standard, 5, 12).midi).toBe(Note.midi('E5'));
  });

  it('finds every C on the A string up to fret 15', () => {
    expect(findNote(standard, 0, 15, 1).map((p) => p.fret)).toEqual([3, 15]);
  });

  it('recognizes a tuning from open-string pitches', () => {
    expect(tuningFromMidi([64, 59, 55, 50, 45, 38])?.id).toBe('drop-d');
    expect(tuningFromMidi([64, 59, 55, 50, 45, 40])?.id).toBe('standard');
    expect(tuningFromMidi([64, 59, 55, 50, 45, 41])).toBeNull();
  });

  it('spells from context', () => {
    expect(spell(10, keyScale('F', 'major'))).toBe('Bb');
    expect(spell(10, [], false)).toBe('A#');
  });
});

describe('scales and degrees', () => {
  it('labels degrees', () => {
    expect(degreeLabel('3m')).toBe('b3');
    expect(degreeLabel('4A')).toBe('#4');
    expect(degreeLabel('5P')).toBe('5');
    expect(scaleNotes('A', 'blues').map((n) => n.degree)).toEqual([
      '1',
      'b3',
      '4',
      'b5',
      '5',
      'b7',
    ]);
  });

  it('degree semitones', () => {
    expect(['1', 'b3', '#4', '5', 'b7', '7'].map(degreeSemitones)).toEqual([0, 3, 6, 7, 10, 11]);
  });

  it('dorian has a natural 6', () => {
    expect(scaleNotes('D', 'dorian').map((n) => n.name)).toEqual([
      'D',
      'E',
      'F',
      'G',
      'A',
      'B',
      'C',
    ]);
  });
});

describe('keys', () => {
  it('roman numerals for triads and sevenths', () => {
    expect(diatonicChords('C', 'major', false).map((c) => c.roman)).toEqual([
      'I',
      'ii',
      'iii',
      'IV',
      'V',
      'vi',
      'vii°',
    ]);
    expect(diatonicChords('C', 'major', true).map((c) => c.roman)).toEqual([
      'Imaj7',
      'ii7',
      'iii7',
      'IVmaj7',
      'V7',
      'vi7',
      'viiø7',
    ]);
    expect(diatonicChords('A', 'minor', false).map((c) => c.roman)).toEqual([
      'i',
      'ii°',
      'III',
      'iv',
      'v',
      'VI',
      'VII',
    ]);
  });

  it('relative keys and circle neighbors', () => {
    expect(relativeKey('C', 'major')).toEqual({ tonic: 'A', mode: 'minor' });
    const g = circleInfo(CIRCLE_MAJOR.indexOf('G'));
    expect([g.subdominant, g.dominant, g.minor, g.alteration]).toEqual(['C', 'D', 'E', 1]);
    expect(CIRCLE_MINOR).toHaveLength(12);
  });
});

describe('CAGED', () => {
  it('C major shapes go C-A-G-E-D up the neck', () => {
    const shapes = cagedShapes(standard, 'C', 'major', 15).filter((s) => s.minFret < 12);
    expect(shapes.map((s) => s.name).join('')).toBe('CAGED');
    expect(shapes[0]!.positions.map((p) => p.fret)).toEqual([3, 2, 0, 1, 0]);
  });

  for (const quality of ['major', 'minor'] as const) {
    for (const root of ['C', 'F#', 'Bb', 'E']) {
      it(`${root} ${quality}: every shape holds only chord tones, incl. root, 3rd and 5th`, () => {
        const chord = Chord.get(`${root}${quality === 'minor' ? 'm' : ''}`).notes.map((n) =>
          Note.chroma(n)!,
        );
        for (const s of cagedShapes(standard, root, quality, 22)) {
          const chromas = new Set(s.positions.map((p) => p.chroma));
          chromas.forEach((c) => expect(chord, s.name).toContain(c));
          expect(chromas.size, s.name).toBe(3);
          expect(s.minFret).toBeGreaterThanOrEqual(0);
        }
      });
    }
  }

  it('region lock and shared notes', () => {
    const shapes = cagedShapes(standard, 'C', 'major', 15);
    expect(shapesInRange(shapes, 5, 8).map((s) => s.name)).toEqual(['G']);
    expect(sharedPositions(shapes.slice(0, 2)).size).toBeGreaterThan(0);
  });
});
