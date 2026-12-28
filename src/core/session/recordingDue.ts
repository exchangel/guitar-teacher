import { addDays, parseDay } from '../util/date';

/** the weekly recording is due each sunday, or when the last one is a week old. */
export function weeklyRecordingDue(today: string, last: string | null): boolean {
  if (!last || last <= addDays(today, -7)) return true;
  return parseDay(today).getDay() === 0 && last < today;
}
