export interface AttemptSummary {
  /** local date, YYYY-MM-DD. */
  day: string;
  bpm: number;
  clean: boolean;
}

/** number of distinct days with a clean attempt at or above the target tempo. */
export function cleanDaysAtTarget(attempts: readonly AttemptSummary[], targetBpm: number): number {
  const days = new Set(attempts.filter((a) => a.clean && a.bpm >= targetBpm).map((a) => a.day));
  return days.size;
}

/** mastered = clean at the target tempo on N different days (spacing beats cramming). */
export function isMastered(
  attempts: readonly AttemptSummary[],
  targetBpm: number,
  requiredDays: number,
): boolean {
  return cleanDaysAtTarget(attempts, targetBpm) >= requiredDays;
}

/** highest tempo with a clean attempt, or null. */
export function bestCleanBpm(attempts: readonly AttemptSummary[]): number | null {
  const clean = attempts.filter((a) => a.clean).map((a) => a.bpm);
  return clean.length ? Math.max(...clean) : null;
}

/** first unit (in suggested order) that isn't mastered yet. */
export function suggestedUnit<T extends { id: string; targetBpm: number }>(
  units: readonly T[],
  attemptsByUnit: ReadonlyMap<string, readonly AttemptSummary[]>,
  requiredDays: number,
): T {
  return (
    units.find((u) => !isMastered(attemptsByUnit.get(u.id) ?? [], u.targetBpm, requiredDays)) ??
    units[units.length - 1]!
  );
}
