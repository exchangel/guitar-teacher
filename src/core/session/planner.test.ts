import { describe, expect, it } from 'vitest';
import { pickSection, planToday, type PlannerInput } from './planner';

const input: PlannerInput = {
  minutes: { warmup: 3, rhythm: 10, ear: 5, theory: 5, song: 7, improvise: 0 },
  rhythm: { suggested: { id: 'R2', title: 'Sixteenths I' }, due: [{ id: 'R1', title: '' }] },
  ear: { stageTitle: 'Major: 1 and 5', dueCount: 2 },
  theory: { id: 'T1', title: 'Notes on the fretboard' },
  sections: [
    { songId: 1, sectionId: 'a', label: 'Intro', speed: 70, lastPracticed: '2026-12-10' },
    { songId: 1, sectionId: 'b', label: 'Verse', speed: 50, lastPracticed: null },
  ],
  key: 'C major',
};

describe('planToday', () => {
  it('builds the default order and skips zero-minute blocks', () => {
    const plan = planToday(input);
    expect(plan.map((b) => b.kind)).toEqual(['warmup', 'rhythm', 'ear', 'theory', 'song']);
    expect(plan.reduce((a, b) => a + b.minutes, 0)).toBe(30);
    expect(plan[1]!.detail).toContain('review R1');
  });

  it("puts yesterday's saved item right after the warm-up", () => {
    const plan = planToday({ ...input, tomorrowFirst: 'song' });
    expect(plan.map((b) => b.kind).slice(0, 2)).toEqual(['warmup', 'song']);
  });

  it('picks the never-practiced section first, then the oldest', () => {
    expect(pickSection(input.sections)?.label).toBe('Verse');
    expect(pickSection([input.sections[0]!])?.label).toBe('Intro');
    expect(pickSection([])).toBeNull();
  });
});
