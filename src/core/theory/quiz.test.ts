import { describe, expect, it } from 'vitest';
import { createRng } from '../util/rng';
import { diatonicChords } from './keys';
import { chordQuestion, noteQuestion } from './quiz';

describe('note quiz', () => {
  it('stays on the allowed strings and never repeats itself', () => {
    const rng = createRng(3);
    let prev = noteQuestion(rng, [0, 1], true);
    for (let i = 0; i < 200; i++) {
      const q = noteQuestion(rng, [0, 1], true, prev);
      expect([0, 1]).toContain(q.string);
      expect(q.note).toMatch(/^[A-G]$/);
      expect(q.note === prev.note && q.string === prev.string).toBe(false);
      prev = q;
    }
  });
});

describe('chord quiz', () => {
  it('has four distinct options from the key, one of them right', () => {
    const rng = createRng(9);
    const chords = diatonicChords('A', 'major', false);
    const all = new Set(chords.flatMap((c) => [c.symbol, c.roman]));
    for (let i = 0; i < 100; i++) {
      const q = chordQuestion(rng, 'A', 'major', false);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
      for (const o of q.options) expect(all.has(o)).toBe(true);
      const asked = q.key.find((c) => c.roman === q.degree)!;
      expect([asked.roman, asked.symbol]).toContain(q.answer);
    }
  });

  it('asks vi in A major as F#m', () => {
    const rng = createRng(1);
    for (let i = 0; i < 200; i++) {
      const q = chordQuestion(rng, 'A', 'major', false);
      if (q.prompt === 'Which chord is vi in A major?') return expect(q.answer).toBe('F#m');
      if (q.prompt === 'Which degree is F#m in A major?') return expect(q.answer).toBe('vi');
    }
    throw new Error('vi never asked');
  });
});
