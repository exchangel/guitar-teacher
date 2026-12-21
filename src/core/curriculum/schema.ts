import { z } from 'zod';

export const RhythmUnitSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  meters: z.array(z.string()).min(1),
  /** New cells this unit introduces. */
  cells: z.array(z.string()).min(1),
  /** Units whose cells are mixed in for review. */
  review: z.array(z.string()).default([]),
  feel: z.enum(['straight', 'swing']).default('straight'),
  /** Allowed subdivisions; e.g. keeps 3-slot cells from becoming triplets in 3/4. */
  grids: z.array(z.enum(['8th', '16th', 'triplet'])).default(['8th', '16th', 'triplet']),
  targetBpm: z.number().int().positive(),
});

export const RhythmContentSchema = z.object({
  cellGroups: z.array(
    z.object({ id: z.string(), label: z.string(), cells: z.array(z.string()), note: z.string() }),
  ),
  units: z.array(RhythmUnitSchema).min(1),
});

export const TheoryUnitSchema = z.object({
  id: z.string(),
  title: z.string(),
  topics: z.array(z.string()),
  goal: z.string(),
  exercises: z.array(z.enum(['find-note', 'chords-of-key', 'explore'])),
});

export const TheoryContentSchema = z.object({ units: z.array(TheoryUnitSchema).min(1) });

export const EarStageSchema = z.object({
  id: z.string(),
  title: z.string(),
  mode: z.enum(['major', 'minor']),
  /** Scale degrees relative to the tonic, e.g. "1", "5", "b3", "#4". */
  degrees: z.array(z.string()).min(2),
});

export const EarContentSchema = z.object({ stages: z.array(EarStageSchema).min(1) });

export const WarmupExerciseSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** What it is good for. */
  trains: z.string(),
  tip: z.string(),
  /** One 4/4 bar of 8ths per entry; see `warmupNotes` for the notation. */
  bars: z.array(z.string()).min(1),
  /** Written in plain frets, so it does not move with the start fret. */
  open: z.boolean().default(false),
  /** Chord names, one per bar. */
  chords: z.array(z.string()).optional(),
  /** Tab token of the scale's root, and the scale's name. */
  root: z.string().optional(),
  scale: z.string().optional(),
});

export const WarmupContentSchema = z.object({ exercises: z.array(WarmupExerciseSchema).min(1) });

export type WarmupExercise = z.infer<typeof WarmupExerciseSchema>;
export type RhythmUnit = z.infer<typeof RhythmUnitSchema>;
export type RhythmContent = z.infer<typeof RhythmContentSchema>;
export type TheoryUnit = z.infer<typeof TheoryUnitSchema>;
export type EarStage = z.infer<typeof EarStageSchema>;
