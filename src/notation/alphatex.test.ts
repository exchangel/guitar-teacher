import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { rhythmUnits } from '../core/curriculum/content';
import { generateExercise } from '../core/rhythm/generator';
import { barLength, getMeter } from '../core/rhythm/meter';
import { createRng } from '../core/util/rng';
import { exerciseToAlphaTex } from './alphatex';

function barTicks(tex: string): number[] {
  const imp = new alphaTab.importer.AlphaTexImporter();
  imp.initFromString(tex, new alphaTab.Settings());
  const score = imp.readScore();
  return score.tracks[0]!.staves[0]!.bars.map((b) =>
    b.voices[0]!.beats.reduce((a, x) => a + x.playbackDuration, 0),
  );
}

describe('exerciseToAlphaTex', () => {
  it('writes ties, rests, dots and triplets', () => {
    const tex = exerciseToAlphaTex(
      { unitId: 'x', meterId: '4/4', feel: 'straight', bars: [['x--x', '_-x-', '-x-', 'x---']] },
      80,
    );
    expect(tex).toContain('0.3.8{d} 0.3.16');
    expect(tex).toContain('-.3.8 0.3.8');
    expect(tex).toContain('r.8{tu 3} 0.3.4{tu 3}');
    expect(barTicks(tex)).toEqual([3840]);
  });

  it('every generated exercise parses with full bars', () => {
    for (const unit of rhythmUnits) {
      for (const meterId of unit.meters) {
        const ex = generateExercise(unit, rhythmUnits, {
          bars: 4,
          newRatio: 0.5,
          meterId,
          rng: createRng(11),
        });
        const expected = barLength(getMeter(meterId)) * 960;
        expect(barTicks(exerciseToAlphaTex(ex, 90)), `${unit.id} ${meterId}`).toEqual([
          expected,
          expected,
          expected,
          expected,
        ]);
      }
    }
  });
});
