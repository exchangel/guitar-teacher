import type { BlockKind } from '../core/session/planner';
import { dayOf } from '../core/util/date';
import { db } from './db';
import type { DeviceProfile, EarAnswer, RhythmAttempt, RhythmMode, Song, SongRun } from './models';

/** Small domain helpers so screens never talk to IndexedDB directly. */

export async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value });
}

export async function logPractice(area: BlockKind | 'free', seconds: number): Promise<void> {
  if (seconds < 1) return;
  await db.practice.add({ day: dayOf(), area, seconds: Math.round(seconds) });
}

export async function addAttempt(a: Omit<RhythmAttempt, 'id' | 'at' | 'day'>): Promise<void> {
  const now = new Date();
  await db.attempts.add({ ...a, at: now.toISOString(), day: dayOf(now) });
  await logPractice('rhythm', a.durationSec);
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

export async function addSongRun(r: Omit<SongRun, 'id' | 'at' | 'day'>): Promise<void> {
  const now = new Date();
  await db.songRuns.add({ ...r, at: now.toISOString(), day: dayOf(now) });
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
  await db.transaction('rw', db.songs, db.songRuns, async () => {
    await db.songs.delete(id);
    await db.songRuns.where('songId').equals(id).delete();
  });
}
