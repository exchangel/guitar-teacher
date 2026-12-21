import type { BlockKind } from '../core/session/planner';
import { takesToDrop } from '../core/session/takes';
import { dayOf } from '../core/util/date';
import { db } from './db';
import type {
  DeviceProfile,
  EarAnswer,
  RecordingKind,
  RecordingRow,
  RhythmAttempt,
  RhythmMode,
  Song,
  SongRun,
  TheoryAnswer,
} from './models';

/** Small domain helpers so screens never talk to IndexedDB directly. */

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value });
}

/** Adds practice time to today's total for an area. */
export async function logPractice(area: BlockKind | 'free', seconds: number): Promise<void> {
  if (seconds < 1) return;
  const day = dayOf();
  await db.transaction('rw', db.practice, async () => {
    const row = await db.practice
      .where('day')
      .equals(day)
      .filter((p) => p.area === area)
      .first();
    if (row) await db.practice.update(row.id!, { seconds: row.seconds + Math.round(seconds) });
    else await db.practice.add({ day, area, seconds: Math.round(seconds) });
  });
}

export async function addAttempt(a: Omit<RhythmAttempt, 'id' | 'at' | 'day'>): Promise<void> {
  const now = new Date();
  await db.attempts.add({ ...a, at: now.toISOString(), day: dayOf(now) });
}

export function attemptsFor(unitId: string, mode?: RhythmMode): Promise<RhythmAttempt[]> {
  return mode
    ? db.attempts.where({ unitId, mode }).toArray()
    : db.attempts.where('unitId').equals(unitId).toArray();
}

export async function attemptsByUnit(): Promise<Map<string, RhythmAttempt[]>> {
  const map = new Map<string, RhythmAttempt[]>();
  for (const a of await db.attempts.toArray()) map.set(a.unitId, [...(map.get(a.unitId) ?? []), a]);
  return map;
}

export interface LadderKV {
  bpm: number;
  fails: number;
}

export const ladderKey = (unitId: string, mode: RhythmMode) => `ladder:${unitId}:${mode}`;

export async function addEarAnswer(a: Omit<EarAnswer, 'id' | 'at' | 'day'>): Promise<void> {
  const now = new Date();
  await db.earAnswers.add({ ...a, at: now.toISOString(), day: dayOf(now) });
}

export async function addTheoryAnswer(a: Omit<TheoryAnswer, 'id' | 'at' | 'day'>): Promise<void> {
  const now = new Date();
  await db.theoryAnswers.add({ ...a, at: now.toISOString(), day: dayOf(now) });
}

export async function addSongRun(r: Omit<SongRun, 'id' | 'at' | 'day'>): Promise<number> {
  const now = new Date();
  return (await db.songRuns.add({ ...r, at: now.toISOString(), day: dayOf(now) }))!;
}

export async function deleteSongRun(id: number): Promise<void> {
  await db.songRuns.delete(id);
}

export async function deviceProfile(label: string): Promise<DeviceProfile | undefined> {
  return db.devices.get(label);
}

/** Total latency to subtract from onsets for a device. */
export function deviceOffsetSec(p: DeviceProfile | undefined): number {
  return p ? (p.latencyMs + p.manualOffsetMs) / 1000 : 0;
}

export async function listSongs(): Promise<Song[]> {
  return db.songs.orderBy('title').toArray();
}

export async function getSong(id: number): Promise<Song | undefined> {
  return db.songs.get(id);
}

/** Saves a song and returns its id. */
export async function saveSong(song: Song): Promise<number> {
  return (await db.songs.put(song))!;
}

export async function deleteSong(id: number): Promise<void> {
  await db.transaction('rw', db.songs, db.songRuns, db.recordings, async () => {
    await db.songs.delete(id);
    await db.songRuns.where('songId').equals(id).delete();
    await db.recordings.where('songId').equals(id).delete();
  });
}

export type NewRecording = Omit<RecordingRow, 'id' | 'at' | 'day'>;

export async function addRecording(r: NewRecording): Promise<number> {
  const now = new Date();
  const id = (await db.recordings.add({ ...r, at: now.toISOString(), day: dayOf(now) }))!;
  if (r.kind === 'song' && r.songId !== undefined) await pruneTakes(r.songId, r.sectionId);
  return id;
}

async function pruneTakes(songId: number, sectionId: string | undefined): Promise<void> {
  const takes = (await db.recordings.where('songId').equals(songId).sortBy('at')).filter(
    (r) => r.sectionId === sectionId,
  );
  await db.recordings.bulkDelete(takesToDrop(takes.map((r) => ({ ...r, id: r.id! }))));
}

/** Records how a take went, or clears the mark. */
export async function markRecording(id: number, clean: boolean | undefined): Promise<void> {
  await db.recordings.update(id, { clean });
}

/** Newest first. */
export async function recordingsOf(kind: RecordingKind, songId?: number): Promise<RecordingRow[]> {
  const rows =
    songId === undefined
      ? await db.recordings.orderBy('at').toArray()
      : await db.recordings.where('songId').equals(songId).sortBy('at');
  return rows.filter((r) => (r.kind ?? 'weekly') === kind).reverse();
}

export async function deleteRecording(id: number): Promise<void> {
  await db.recordings.delete(id);
}
