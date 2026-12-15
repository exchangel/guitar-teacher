export interface Pair {
  expected: number;
  onset: number;
  /** Onset minus expected time, seconds. Negative = early (rushing). */
  deviation: number;
}

export interface MatchResult {
  pairs: Pair[];
  missed: number[];
  extra: number[];
}

/**
 * One-to-one matching of onsets to expected note times (both in seconds).
 * Candidate pairs within the window are taken closest-first, so an onset can
 * satisfy at most one note and a double trigger counts as an extra.
 * Onset indexes in the result refer to the onsets sorted by time.
 */
export function matchOnsets(
  expected: readonly number[],
  onsets: readonly number[],
  window: number,
): MatchResult {
  const candidates: { e: number; o: number; d: number }[] = [];
  let start = 0;
  const sortedOnsets = [...onsets].sort((a, b) => a - b);
  expected.forEach((t, e) => {
    while (start < sortedOnsets.length && sortedOnsets[start]! < t - window) start++;
    for (let o = start; o < sortedOnsets.length && sortedOnsets[o]! <= t + window; o++) {
      candidates.push({ e, o, d: sortedOnsets[o]! - t });
    }
  });
  candidates.sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
  const usedE = new Set<number>();
  const usedO = new Set<number>();
  const pairs: { e: number; o: number; d: number }[] = [];
  for (const c of candidates) {
    if (usedE.has(c.e) || usedO.has(c.o)) continue;
    usedE.add(c.e);
    usedO.add(c.o);
    pairs.push(c);
  }
  pairs.sort((a, b) => a.e - b.e);
  return {
    pairs: pairs.map((p) => ({ expected: p.e, onset: p.o, deviation: p.d })),
    missed: expected.map((_, i) => i).filter((i) => !usedE.has(i)),
    extra: sortedOnsets.map((_, i) => i).filter((i) => !usedO.has(i)),
  };
}

/** Matching window: half a 16th note, capped (seconds). */
export function matchWindow(secondsPerQuarter: number, capSeconds: number): number {
  return Math.min(secondsPerQuarter / 8, capSeconds);
}
