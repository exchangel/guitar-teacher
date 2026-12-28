import Dexie, { type EntityTable } from 'dexie';
import type {
  DeviceProfile,
  EarAnswer,
  KV,
  PracticeLog,
  RecordingRow,
  RhythmAttempt,
  Song,
  SongRun,
  SrsRow,
  TheoryAnswer,
} from './models';

export class PracticeDb extends Dexie {
  attempts!: EntityTable<RhythmAttempt, 'id'>;
  songs!: EntityTable<Song, 'id'>;
  songRuns!: EntityTable<SongRun, 'id'>;
  earAnswers!: EntityTable<EarAnswer, 'id'>;
  theoryAnswers!: EntityTable<TheoryAnswer, 'id'>;
  srs!: EntityTable<SrsRow, 'id'>;
  recordings!: EntityTable<RecordingRow, 'id'>;
  devices!: EntityTable<DeviceProfile, 'id'>;
  practice!: EntityTable<PracticeLog, 'id'>;
  kv!: EntityTable<KV, 'key'>;

  constructor() {
    super('guitar-teacher');
    this.version(1).stores({
      attempts: '++id, day, unitId, [unitId+mode]',
      songs: '++id, title',
      songRuns: '++id, songId, day',
      earAnswers: '++id, day, stageId',
      srs: 'id',
      recordings: '++id, day, label',
      devices: 'id',
      practice: '++id, day',
      kv: 'key',
    });
    // song takes and improvising share the recordings table.
    this.version(2).stores({ recordings: '++id, day, at, label, kind, songId' });
    this.version(3).stores({ theoryAnswers: '++id, day' });
  }
}

export const db = new PracticeDb();

export const TABLES = [
  'attempts',
  'songs',
  'songRuns',
  'earAnswers',
  'theoryAnswers',
  'srs',
  'recordings',
  'devices',
  'practice',
  'kv',
] as const;
export type TableName = (typeof TABLES)[number];
