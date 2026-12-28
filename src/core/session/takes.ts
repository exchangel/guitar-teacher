export interface TakeLike {
  id: number;
  /** marked by the player; unmarked takes are undefined. */
  clean?: boolean;
  speed?: number;
}

/** takes shorter than this are a false start, not a take. */
export const MIN_TAKE_SEC = 2;
/** stopping part-way through a whole song still keeps a take of this length. */
export const MIN_PARTIAL_SEC = 15;

/**
 * every pass is recorded, so old ones have to go. kept per section: the first take, to
 * hear how far it has come, the fastest clean one, and the latest few.
 * `takes` is oldest first; returns the ids to delete.
 */
export function takesToDrop(takes: readonly TakeLike[], latest = 4): number[] {
  const keep = new Set(takes.slice(-latest).map((t) => t.id));
  const first = takes.find((t) => t.clean) ?? takes[0];
  if (first) keep.add(first.id);
  const best = takes
    .filter((t) => t.clean)
    .reduce<TakeLike | null>((a, t) => (a && (a.speed ?? 0) > (t.speed ?? 0) ? a : t), null);
  if (best) keep.add(best.id);
  return takes.filter((t) => !keep.has(t.id)).map((t) => t.id);
}
