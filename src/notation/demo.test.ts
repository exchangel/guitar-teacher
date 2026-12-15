import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';

describe('demo song', () => {
  it('parses as eight full 4/4 bars', () => {
    const tex = readFileSync('content/songs/demo.alphatex', 'utf8');
    const imp = new alphaTab.importer.AlphaTexImporter();
    imp.initFromString(tex, new alphaTab.Settings());
    const score = imp.readScore();
    expect(score.title).toBe('Arpeggio Study in A minor');
    const bars = score.tracks[0]!.staves[0]!.bars;
    expect(bars).toHaveLength(8);
    for (const b of bars) {
      expect(b.voices[0]!.beats.reduce((a, x) => a + x.playbackDuration, 0)).toBe(3840);
    }
  });
});
