import { keyAlteration } from './keys';

/** Major keys clockwise from C, with the usual enharmonic choice. */
export const CIRCLE_MAJOR = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
/** Relative minors in the same positions. */
export const CIRCLE_MINOR = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'Bb', 'F', 'C', 'G', 'D'];

export interface CircleInfo {
  index: number;
  major: string;
  minor: string;
  /** Neighbors: IV is counter-clockwise, V is clockwise. */
  subdominant: string;
  dominant: string;
  alteration: number;
}

export function circleIndex(tonic: string, mode: 'major' | 'minor'): number {
  return (mode === 'major' ? CIRCLE_MAJOR : CIRCLE_MINOR).indexOf(tonic);
}

export function circleInfo(index: number): CircleInfo {
  const at = (i: number) => (i + 12) % 12;
  const major = CIRCLE_MAJOR[at(index)]!;
  return {
    index: at(index),
    major,
    minor: CIRCLE_MINOR[at(index)]!,
    subdominant: CIRCLE_MAJOR[at(index - 1)]!,
    dominant: CIRCLE_MAJOR[at(index + 1)]!,
    alteration: keyAlteration(major, 'major'),
  };
}

export function signatureLabel(alteration: number): string {
  if (alteration === 0) return 'No sharps or flats';
  const n = Math.abs(alteration);
  return `${n} ${alteration > 0 ? 'sharp' : 'flat'}${n > 1 ? 's' : ''}`;
}
