import { describe, expect, it } from 'vitest';
import { estimateKey, shapeKey } from './keyFinder';

/** Pitch-class weights from notes and how long each sounds. */
function weights(notes: Record<number, number>): number[] {
  return Array.from({ length: 12 }, (_, i) => notes[i] ?? 0);
}
const rotate = (w: number[], by: number) => w.map((_, i) => w[(i - by + 12) % 12]!);

// A melody in C major: tonic and fifth sound longest.
const C_MAJOR = weights({ 0: 8, 2: 3, 4: 5, 5: 3, 7: 6, 9: 3, 11: 2 });
// The same notes centred on A: A and E long, with the raised G# of the dominant.
const A_MINOR = weights({ 9: 8, 11: 3, 0: 5, 2: 3, 4: 6, 5: 2, 7: 1, 8: 2 });

describe('key estimate', () => {
  it('finds a major key', () => {
    expect(estimateKey(C_MAJOR)).toMatchObject({ tonic: 'C', mode: 'major', index: 0 });
  });

  it('finds the relative minor when its tonic dominates', () => {
    expect(estimateKey(A_MINOR)).toMatchObject({ tonic: 'A', mode: 'minor' });
  });

  it('moves with transposition and spells keys as on the circle', () => {
    expect(estimateKey(rotate(C_MAJOR, 7))).toMatchObject({ tonic: 'G', mode: 'major' });
    expect(estimateKey(rotate(C_MAJOR, 3))).toMatchObject({ tonic: 'Eb', mode: 'major' });
    expect(estimateKey(rotate(A_MINOR, 4))).toMatchObject({ tonic: 'C#', mode: 'minor' });
  });

  it('is confident on a clear key and returns null without notes', () => {
    expect(estimateKey(C_MAJOR)!.confidence).toBeGreaterThan(0.8);
    expect(estimateKey(weights({}))).toBeNull();
    expect(estimateKey([1, 2])).toBeNull();
  });

  it('names the shapes played under a capo', () => {
    expect(shapeKey({ tonic: 'A', mode: 'major' }, 2)).toBe('G');
    expect(shapeKey({ tonic: 'C#', mode: 'minor' }, 4)).toBe('A');
    expect(shapeKey({ tonic: 'C', mode: 'major' }, 0)).toBe('C');
  });
});
