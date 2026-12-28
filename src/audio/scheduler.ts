export interface Timed {
  /** AudioContext time in seconds. */
  time: number;
}

/**
 * lookahead scheduling: each tick hands over every event that starts before
 * `now + horizon`, so web audio can play it sample-accurately. works with
 * finite arrays and endless generators (free metronome).
 */
export class Lookahead<T extends Timed> {
  private next: IteratorResult<T>;

  constructor(
    private readonly events: Iterator<T>,
    private readonly schedule: (event: T) => void,
  ) {
    this.next = events.next();
  }

  get done(): boolean {
    return this.next.done === true;
  }

  tick(now: number, horizon: number): void {
    while (!this.next.done && this.next.value.time < now + horizon) {
      this.schedule(this.next.value);
      this.next = this.events.next();
    }
  }
}

/** drives a lookahead from a timer. returns a stop function. */
export function runClock(tick: () => boolean, intervalMs = 25): () => void {
  const id = setInterval(() => {
    if (!tick()) clearInterval(id);
  }, intervalMs);
  tick();
  return () => clearInterval(id);
}
