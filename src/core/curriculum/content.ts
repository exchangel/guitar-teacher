import rhythmJson from '../../../content/curriculum/rhythm.json';
import theoryJson from '../../../content/curriculum/theory.json';
import earJson from '../../../content/curriculum/ear.json';
import warmupJson from '../../../content/curriculum/warmup.json';
import {
  EarContentSchema,
  RhythmContentSchema,
  TheoryContentSchema,
  WarmupContentSchema,
} from './schema';

export const rhythmContent = RhythmContentSchema.parse(rhythmJson);
export const theoryContent = TheoryContentSchema.parse(theoryJson);
export const earContent = EarContentSchema.parse(earJson);

export const rhythmUnits = rhythmContent.units;
export const theoryUnits = theoryContent.units;
export const earStages = earContent.stages;
export const warmupExercises = WarmupContentSchema.parse(warmupJson).exercises;

export function rhythmUnit(id: string) {
  return rhythmUnits.find((u) => u.id === id) ?? rhythmUnits[0]!;
}
