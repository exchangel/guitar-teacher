import { pickWeighted, type Rng } from '../util/rng';

/** leitner-style spaced repetition: missed items return to box 1 and come up more often. */
export interface SrsItem {
  id: string;
  box: number;
}

export const MAX_BOX = 5;

export function reviewItem(item: SrsItem, correct: boolean): SrsItem {
  return { ...item, box: correct ? Math.min(MAX_BOX, item.box + 1) : 1 };
}

export function weight(box: number): number {
  return 2 ** (MAX_BOX - box);
}

/** picks the next item; avoids repeating the previous one when there is a choice. */
export function nextItem<T extends SrsItem>(items: readonly T[], rng: Rng, previousId?: string): T {
  const pool = items.length > 1 ? items.filter((i) => i.id !== previousId) : items;
  if (pool.length === 0) throw new Error('No items to review');
  return pool[
    pickWeighted(
      rng,
      pool.map((i) => weight(i.box)),
    )
  ]!;
}

/** items still being learned (box 1–2): what the daily plan counts as due. */
export function dueCount(items: readonly SrsItem[]): number {
  return items.filter((i) => i.box <= 2).length;
}

/** accuracy over the last `window` answers; null until there are enough answers. */
export function recentAccuracy(answers: readonly boolean[], window: number): number | null {
  if (answers.length < window) return null;
  const recent = answers.slice(-window);
  return recent.filter(Boolean).length / window;
}

export function shouldPromote(answers: readonly boolean[], window: number, threshold: number) {
  const acc = recentAccuracy(answers, window);
  return acc !== null && acc >= threshold;
}
