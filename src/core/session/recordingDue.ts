import { addDays, parseDay } from '../util/date';

/** The weekly recording is due each Sunday, or when the last one is a week old. */
export function weeklyRecordingDue(today: string, last: string | null): boolean {
  if (!last || last <= addDays(today, -7)) return true;
  return parseDay(today).getDay() === 0 && last < today;
}
