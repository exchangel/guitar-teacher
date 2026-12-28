import type { Metrics } from './metrics';

export interface CleanThresholds {
  minHitRate: number;
  maxMeanMs: number;
  maxSdMs: number;
  maxExtraRate: number;
}

/** reasons an attempt is not clean; empty means clean. */
export function cleanIssues(m: Metrics, t: CleanThresholds): string[] {
  const issues: string[] = [];
  if (m.hitRate < t.minHitRate) issues.push(`Hit ${Math.round(m.hitRate * 100)}% of notes`);
  if (Math.abs(m.meanMs) > t.maxMeanMs)
    issues.push(m.meanMs < 0 ? 'Rushing on average' : 'Dragging on average');
  if (m.sdMs > t.maxSdMs) issues.push('Timing spread too wide');
  if (m.extraRate > t.maxExtraRate) issues.push('Too many extra notes');
  return issues;
}

export function isClean(m: Metrics, t: CleanThresholds): boolean {
  return cleanIssues(m, t).length === 0;
}
