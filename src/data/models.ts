import type { Metrics } from '../core/scoring/metrics';
import type { BlockKind } from '../core/session/planner';

export type RhythmMode = 'tap' | 'string';

export interface RhythmAttempt {
  id?: number;
  at: string;
  day: string;
  unitId: string;
  mode: RhythmMode;
  meterId: string;
  bpm: number;
  cells: string[];
  metrics: Metrics;
  clean: boolean;
  durationSec: number;
}

export interface Section {
  id: string;
  name: string;
  startBar: number;
  endBar: number;
  /** current ladder speed in percent. */
  speed: number;
  cleanLoops: number;
  bestSpeed: number;
  lastPracticed: string | null;
}

export interface Song {
  id?: number;
  title: string;
  fileName: string;
  file: Blob;
  addedAt: string;
  tuning: string;
  capo: number;
  defaultSpeed: number;
  sections: Section[];
  /** full-song runs completed at a speed. */
  milestones: { day: string; speed: number }[];
}

export interface SongRun {
  id?: number;
  songId: number;
  sectionId: string;
  day: string;
  at: string;
  speed: number;
  clean: boolean;
}

export interface EarAnswer {
  id?: number;
  at: string;
  day: string;
  stageId: string;
  mode: 'major' | 'minor';
  degree: string;
  answer: string;
  correct: boolean;
}

/** an answer in a theory drill. */
export interface TheoryAnswer {
  id?: number;
  at: string;
  day: string;
  drill: 'note' | 'chord';
  /** the note asked for, or the chord's degree as a roman numeral. */
  item: string;
  correct: boolean;
  seconds: number;
}

export interface SrsRow {
  /** `${mode}:${degree}` */
  id: string;
  box: number;
}

/** weekly check-in, a take kept from a song, or free improvising. */
export type RecordingKind = 'weekly' | 'song' | 'improv';

export interface RecordingRow {
  id?: number;
  at: string;
  day: string;
  label: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  /** missing on rows saved before kinds existed: those are weekly. */
  kind?: RecordingKind;
  songId?: number;
  /** a section id, 'full' for the whole song, or `bars:3-6` for bars picked on the score. */
  sectionId?: string;
  /** playback speed in percent. */
  speed?: number;
  /** song takes: how the player marked the pass. */
  clean?: boolean;
}

export interface DeviceProfile {
  /** device label: stable across sessions, unlike some device ids. */
  id: string;
  deviceId: string;
  latencyMs: number;
  jitterMs: number;
  spreadMs: number;
  detectionRate: number | null;
  extraRate: number | null;
  outputLatencyMs: number;
  baseLatencyMs: number;
  /** manual correction added on top of the measured latency. */
  manualOffsetMs: number;
  measuredAt: string;
}

export interface PracticeLog {
  id?: number;
  day: string;
  area: BlockKind | 'free';
  seconds: number;
}

export interface KV {
  key: string;
  value: unknown;
}
