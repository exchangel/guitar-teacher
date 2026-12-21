import { describe, expect, it } from 'vitest';
import { earStages, theoryUnits } from '../curriculum/content';
import { degreeSemitones } from '../theory/scales';
import { createRng } from '../util/rng';
import {
  cadenceChords,
  cadenceLabels,
  degreeFeel,
  degreeForChroma,
  resolutionPath,
} from './degrees';
import { nextItem, recentAccuracy, reviewItem, shouldPromote } from './srs';

describe('resolution', () => {
  it('lower degrees resolve down, upper degrees up', () => {
    expect(resolutionPath(4, 'major')).toEqual([4, 2, 0]);
    expect(resolutionPath(7, 'major')).toEqual([7, 9, 11, 12]);
    expect(resolutionPath(11, 'major')).toEqual([11, 12]);
    expect(resolutionPath(3, 'minor')).toEqual([3, 2, 0]);
    expect(resolutionPath(0, 'major')).toEqual([0]);
  });

  it('cadence ends on the tonic chord', () => {
    const c = cadenceChords('minor', 'I-IV-V-I');
    expect(c).toHaveLength(4);
    expect(c[3]).toEqual(c[0]);
    expect(c[0]).toContain(3);
  });

  it('names every cadence chord it plays', () => {
    expect(cadenceLabels('major', 'I-IV-V-I')).toEqual(['I', 'IV', 'V', 'I']);
    expect(cadenceLabels('minor', 'I-V-I')).toEqual(['i', 'V', 'i']);
    expect(cadenceChords('minor', 'I-V-I')).toHaveLength(cadenceLabels('minor', 'I-V-I').length);
  });

  it('describes every degree a stage teaches', () => {
    for (const d of new Set(earStages.flatMap((s) => s.degrees)))
      expect(degreeFeel(d), d).toBeTruthy();
  });

  it('maps played pitch classes to degrees', () => {
    expect(degreeForChroma(4, 0, ['1', '3', '5'])).toBe('3');
    expect(degreeForChroma(9, 2, ['1', '5'])).toBe('5');
    expect(degreeForChroma(1, 0, ['1', '5'])).toBeNull();
  });
});

describe('srs', () => {
  it('moves boxes and favors weak items', () => {
    expect(reviewItem({ id: 'a', box: 2 }, true).box).toBe(3);
    expect(reviewItem({ id: 'a', box: 4 }, false).box).toBe(1);
    const items = [
      { id: 'weak', box: 1 },
      { id: 'strong', box: 5 },
    ];
    const rng = createRng(9);
    const picks = Array.from({ length: 200 }, () => nextItem(items, rng).id);
    expect(picks.filter((p) => p === 'weak').length).toBeGreaterThan(150);
  });

  it('promotion needs a full window above the threshold', () => {
    const answers = Array.from({ length: 20 }, (_, i) => i !== 3);
    expect(recentAccuracy(answers.slice(0, 10), 20)).toBeNull();
    expect(shouldPromote(answers, 20, 0.9)).toBe(true);
    expect(shouldPromote([...answers, false, false], 20, 0.9)).toBe(false);
  });
});

describe('content', () => {
  it('ear stages use valid degrees and theory units exist', () => {
    for (const s of earStages)
      s.degrees.forEach((d) => expect(() => degreeSemitones(d)).not.toThrow());
    expect(theoryUnits.map((u) => u.id)).toEqual([
      'T1',
      'T2',
      'T3',
      'T4',
      'T5',
      'T6',
      'T7',
      'T8',
      'T9',
    ]);
  });
});
