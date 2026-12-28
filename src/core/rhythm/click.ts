import type { Meter } from './meter';
import { barLength } from './meter';

export type ClickPlacement = 'all' | 'backbeat' | 'offbeat' | 'bar';
export type Subdivision = 'none' | '8th' | '16th' | 'triplet';

export interface ClickOptions {
  placement: ClickPlacement;
  subdivision: Subdivision;
  accent: boolean;
  countInBars: number;
  /** gap click: play N bars, then mute M bars. 0 disables. */
  gapPlay: number;
  gapMute: number;
}

export interface ClickEvent {
  /** quarter notes from the exercise start; count-in clicks are negative. */
  q: number;
  level: 'accent' | 'beat' | 'sub';
  countIn: boolean;
}

const EPS = 1e-9;

export function isMutedBar(bar: number, o: Pick<ClickOptions, 'gapPlay' | 'gapMute'>): boolean {
  if (o.gapPlay <= 0 || o.gapMute <= 0) return false;
  return bar % (o.gapPlay + o.gapMute) >= o.gapPlay;
}

function subStep(sub: Subdivision, groupLength: number): number | null {
  if (sub === '8th') return 0.5;
  if (sub === '16th') return 0.25;
  if (sub === 'triplet') return groupLength === 1 ? 1 / 3 : 0.5;
  return null;
}

function offbeatOffset(groupLength: number): number {
  return Math.floor(groupLength / 0.5 / 2) * 0.5;
}

function barClicks(meter: Meter, start: number, o: ClickOptions, countIn: boolean): ClickEvent[] {
  const out: ClickEvent[] = [];
  let q = start;
  meter.groups.forEach((len, g) => {
    const placement = countIn ? 'all' : o.placement;
    const first = g === 0;
    const level = first && o.accent ? 'accent' : 'beat';
    if (placement === 'all' || (placement === 'bar' && first)) out.push({ q, level, countIn });
    if (placement === 'backbeat' && g % 2 === 1) out.push({ q, level: 'beat', countIn });
    if (placement === 'offbeat') out.push({ q: q + offbeatOffset(len), level: 'beat', countIn });
    const step = countIn ? null : subStep(o.subdivision, len);
    if (step) {
      for (let s = step; s < len - EPS; s += step) out.push({ q: q + s, level: 'sub', countIn });
    }
    q += len;
  });
  return out;
}

/** all metronome clicks for an exercise, including the count-in. */
export function clickTrack(meter: Meter, bars: number, o: ClickOptions): ClickEvent[] {
  const bl = barLength(meter);
  const out: ClickEvent[] = [];
  for (let b = 0 - o.countInBars; b < bars; b++) {
    if (b >= 0 && isMutedBar(b, o)) continue;
    out.push(...barClicks(meter, b * bl, o, b < 0));
  }
  return out.sort((a, b) => a.q - b.q);
}
