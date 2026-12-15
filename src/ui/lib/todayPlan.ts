import { earStages, rhythmUnits, theoryUnits } from '../../core/curriculum/content';
import { isMastered, suggestedUnit } from '../../core/curriculum/mastery';
import { dueCount } from '../../core/ear/srs';
import {
  planToday,
  type BlockKind,
  type PlanBlock,
  type SongSectionRef,
} from '../../core/session/planner';
import { addDays, dayOf } from '../../core/util/date';
import { db } from '../../data/db';
import { attemptsByUnit, getKV, recordingsOf } from '../../data/repo';
import { settings } from '../../settings/store.svelte';

const REVIEW_AFTER_DAYS = 7;

/** Collects what the planner needs from stored progress. */
export async function buildPlan(length: '30' | '60'): Promise<PlanBlock[]> {
  const today = dayOf();
  const byUnit = await attemptsByUnit();
  const days = settings.curriculum.masteryDays;
  const suggested = suggestedUnit(rhythmUnits, byUnit, days);
  const due = rhythmUnits
    .filter((u) => u.id !== suggested.id)
    .filter((u) => {
      const a = byUnit.get(u.id) ?? [];
      const last = a.reduce((m, x) => (x.day > m ? x.day : m), '');
      return isMastered(a, u.targetBpm, days) && last <= addDays(today, -REVIEW_AFTER_DAYS);
    })
    .slice(0, 2);

  const stageId = await getKV('earStage', earStages[0]!.id);
  const stage = earStages.find((s) => s.id === stageId) ?? earStages[0]!;
  const srs = await db.srs.bulkGet(stage.degrees.map((d) => `${stage.mode}:${d}`));
  const earDue = dueCount(srs.map((r, i) => r ?? { id: stage.degrees[i]!, box: 1 }));

  const theoryId = await getKV('theoryUnit', theoryUnits[0]!.id);
  const theory = theoryUnits.find((t) => t.id === theoryId) ?? theoryUnits[0]!;

  const sections: SongSectionRef[] = (await db.songs.toArray()).flatMap((s) =>
    s.sections.map((sec) => ({
      songId: s.id!,
      sectionId: sec.id,
      label: `${s.title}: ${sec.name}`,
      speed: sec.speed,
      lastPracticed: sec.lastPracticed,
    })),
  );

  return planToday({
    minutes: settings.session[length === '30' ? 'blocks30' : 'blocks60'],
    rhythm: { suggested, due },
    ear: { stageTitle: stage.title, dueCount: earDue },
    theory,
    sections,
    key: await getKV('earKey', 'C major'),
    tomorrowFirst: await getKV<BlockKind | null>('tomorrowFirst', null),
  });
}

/** Sunday, or no recording in the last week. */
export async function recordingDue(): Promise<boolean> {
  const today = dayOf();
  const last = (await recordingsOf('weekly'))[0];
  return new Date().getDay() === 0 || !last || last.day <= addDays(today, -7);
}

export async function minutesThisWeek(): Promise<number> {
  const from = addDays(dayOf(), -6);
  const rows = await db.practice.where('day').aboveOrEqual(from).toArray();
  return rows.reduce((a, r) => a + r.seconds, 0) / 60;
}
