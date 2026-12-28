import { Note } from 'tonal';
import { CIRCLE_MAJOR, CIRCLE_MINOR } from './circle';
import type { KeyMode } from './keys';

/** krumhansl–kessler key profiles: how well each pitch class fits a key, from the tonic up. */
const PROFILE: Record<KeyMode, number[]> = {
  major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
};

export interface KeyEstimate {
  tonic: string;
  mode: KeyMode;
  /** position on the circle of fifths (see core/theory/circle). */
  index: number;
  /** correlation of the best key, -1..1; below about 0.6 the guess is weak. */
  confidence: number;
}

function correlation(a: number[], b: number[]): number {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i]! - ma) * (b[i]! - mb);
    da += (a[i]! - ma) ** 2;
    db += (b[i]! - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/**
 * most likely key for a piece, from how long each pitch class sounds (index 0 = C).
 * returns null when there are no pitched notes.
 */
export function estimateKey(weights: readonly number[]): KeyEstimate | null {
  if (weights.length !== 12 || !weights.some((w) => w > 0)) return null;
  let best: KeyEstimate | null = null;
  for (const mode of ['major', 'minor'] as const) {
    const circle = mode === 'major' ? CIRCLE_MAJOR : CIRCLE_MINOR;
    circle.forEach((tonic, index) => {
      const chroma = Note.chroma(tonic)!;
      const rotated = weights.map((_, i) => weights[(i + chroma) % 12]!);
      const r = correlation(rotated, PROFILE[mode]);
      if (!best || r > best.confidence) best = { tonic, mode, index, confidence: r };
    });
  }
  return best;
}

/** the key whose chord shapes are played under a capo (a major with capo 2 → G major). */
export function shapeKey(key: { tonic: string; mode: KeyMode }, capo: number): string {
  const circle = key.mode === 'major' ? CIRCLE_MAJOR : CIRCLE_MINOR;
  const chroma = (((Note.chroma(key.tonic)! - capo) % 12) + 12) % 12;
  return circle.find((t) => Note.chroma(t) === chroma)!;
}
