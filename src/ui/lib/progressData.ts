import { weeklySummary } from '../../core/session/summary';
import { addDays, dayOf } from '../../core/util/date';
import { download } from '../../data/backup';
import { db } from '../../data/db';

export type Range = '30' | '90' | 'all';

export const sinceDay = (range: Range) =>
  range === 'all' ? '0000-00-00' : addDays(dayOf(), 1 - Number(range));

/** everything the progress screen draws, for one date range. */
export async function loadProgress(range: Range) {
  const since = sinceDay(range);
  const [attempts, ear, theory, practice, songs] = await Promise.all([
    db.attempts.where('day').aboveOrEqual(since).toArray(),
    db.earAnswers.where('day').aboveOrEqual(since).toArray(),
    db.theoryAnswers.where('day').aboveOrEqual(since).toArray(),
    // weekly minutes always cover the last eight weeks.
    db.practice.where('day').aboveOrEqual(addDays(dayOf(), -63)).toArray(),
    db.songs.toArray(),
  ]);
  return { attempts, ear, theory, practice, songs };
}

export type ProgressData = Awaited<ReturnType<typeof loadProgress>>;

/** the last 7 days as compact JSON, for review outside the app. */
export async function exportWeeklySummary(): Promise<void> {
  const [attempts, songRuns, songs, earAnswers, practice] = await Promise.all([
    db.attempts.toArray(),
    db.songRuns.toArray(),
    db.songs.toArray(),
    db.earAnswers.toArray(),
    db.practice.toArray(),
  ]);
  const summary = weeklySummary({
    today: dayOf(),
    attempts,
    songRuns,
    sections: songs.flatMap((s) =>
      s.sections.map((x) => ({ songId: s.id!, songTitle: s.title, sectionId: x.id, name: x.name })),
    ),
    earAnswers,
    practice,
  });
  const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' });
  download(blob, `weekly-summary-${dayOf()}.json`);
}
