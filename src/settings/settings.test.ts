import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseSettings } from './parse';
import { defaultSettings, SettingsSchema } from './schema';

describe('settings', () => {
  it('defaults match the spec', () => {
    const s = defaultSettings();
    expect(s.curriculum).toMatchObject({
      masteryDays: 3,
      minHitRate: 0.95,
      maxMeanMs: 20,
      maxSdMs: 30,
    });
    expect(s.curriculum.startBpm).toBe(60);
    expect(s.curriculum.tempoStep).toBe(4);
    expect(s.audio.refractoryMs).toBe(40);
    expect(s.session.blocks30).toMatchObject({ warmup: 3, rhythm: 10, ear: 5, theory: 5, song: 7 });
    expect(s.ear.promoteThreshold).toBe(0.9);
  });

  it('keeps valid fields and drops invalid ones', () => {
    const s = parseSettings({
      audio: { refractoryMs: 50, sensitivity: 7, bogus: 1 },
      metronome: 'nope',
    });
    expect(s.audio.refractoryMs).toBe(50);
    expect(s.audio.sensitivity).toBe(0.5);
    expect(s.metronome).toEqual(defaultSettings().metronome);
  });

  it('every field has a title for the generated settings screen', () => {
    const json = z.toJSONSchema(SettingsSchema, { io: 'input' }) as {
      properties: Record<
        string,
        { title?: string; properties: Record<string, { title?: string }> }
      >;
    };
    for (const [g, group] of Object.entries(json.properties)) {
      expect(group.title, g).toBeTruthy();
      for (const [k, field] of Object.entries(group.properties))
        expect(field.title, `${g}.${k}`).toBeTruthy();
    }
  });
});
