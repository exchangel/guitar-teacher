/** longest step a timer may take at once; a longer gap means the computer slept. */
const MAX_GAP_MS = 90_000;

/**
 * milliseconds since the last tick. browsers slow timers down in background tabs, so
 * ticks are measured, not counted; after a long gap (sleep) nothing is added.
 */
export function elapsedMs(now: number, last: number): number {
  const d = now - last;
  return d > 0 && d <= MAX_GAP_MS ? d : 0;
}

/**
 * adds up practice time for one area at a time. time counts only while someone is
 * there: after `idleMs` without a key, click, note or sound, the clock waits.
 */
export class PracticeClock<Area extends string> {
  private area: Area | null = null;
  private ms = 0;
  private last = 0;
  private activeAt = -Infinity;

  constructor(
    private readonly save: (area: Area, seconds: number) => void,
    private readonly idleMs = 120_000,
  ) {}

  /** something happened: a key, a click, a note, a sound. */
  touch(now: number): void {
    this.activeAt = now;
  }

  tick(now: number, area: Area | null): void {
    if (area !== this.area) {
      this.flush();
      this.area = area;
    } else if (area && now - this.activeAt <= this.idleMs) {
      this.ms += elapsedMs(now, this.last);
    }
    this.last = now;
  }

  /** saves the whole seconds collected so far and keeps the rest. */
  flush(): void {
    const seconds = Math.floor(this.ms / 1000);
    if (this.area && seconds > 0) {
      this.save(this.area, seconds);
      this.ms -= seconds * 1000;
    }
  }
}
