import { CIRCLE_MAJOR, CIRCLE_MINOR } from '../../core/theory/circle';
import type { KeyMode } from '../../core/theory/keys';

/** what the theory screen is showing; kept while the app is open. */
export const theoryView = $state({
  /** position on the circle of fifths (0 = C major / a minor). */
  index: 0,
  mode: 'major' as KeyMode,
  scaleId: 'major',
  tuningId: 'standard',
  capo: 0,
  sevenths: false,
  /** selected diatonic chord (0–6) or none. */
  chord: null as number | null,
  caged: false,
  lock: false,
  lo: 0,
  hi: 4,
});

export function currentTonic(index = theoryView.index, mode = theoryView.mode): string {
  return (mode === 'major' ? CIRCLE_MAJOR : CIRCLE_MINOR)[((index % 12) + 12) % 12]!;
}

const PAIRED: Record<string, string> = {
  major: 'minor',
  minor: 'major',
  'major-pent': 'minor-pent',
  'minor-pent': 'major-pent',
};

export function selectKey(index: number, mode: KeyMode): void {
  if (mode !== theoryView.mode)
    theoryView.scaleId = PAIRED[theoryView.scaleId] ?? theoryView.scaleId;
  theoryView.index = index;
  theoryView.mode = mode;
  theoryView.chord = null;
}
