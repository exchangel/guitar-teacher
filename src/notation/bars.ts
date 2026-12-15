/** Bars picked by dragging from one beat to another, 1-based and in order. */
export function barsBetween(a: number, b: number): { start: number; end: number } {
  return { start: Math.min(a, b) + 1, end: Math.max(a, b) + 1 };
}

/** Clamps a 1-based bar range to a song of `count` bars; null if nothing is left. */
export function clampBars(
  start: number,
  end: number,
  count: number,
): { start: number; end: number } | null {
  const lo = Math.max(1, Math.min(start, end));
  const hi = Math.min(count, Math.max(start, end));
  return count > 0 && lo <= hi ? { start: lo, end: hi } : null;
}
