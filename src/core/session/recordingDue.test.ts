import { describe, expect, it } from 'vitest';
import { weeklyRecordingDue } from './recordingDue';

describe('weeklyRecordingDue', () => {
  it('asks on Sundays until that day has a recording', () => {
    expect(weeklyRecordingDue('2026-12-20', '2026-12-17')).toBe(true);
    expect(weeklyRecordingDue('2026-12-20', '2026-12-20')).toBe(false);
  });

  it('asks on other days only after a week without one', () => {
    expect(weeklyRecordingDue('2026-12-22', '2026-12-20')).toBe(false);
    expect(weeklyRecordingDue('2026-12-22', '2026-12-15')).toBe(true);
    expect(weeklyRecordingDue('2026-12-22', null)).toBe(true);
  });
});
