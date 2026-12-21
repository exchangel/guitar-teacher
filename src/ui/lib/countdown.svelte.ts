/** Waits a few seconds, visibly, then goes on by itself. */
export class Countdown {
  /** Whole seconds left, or null when not waiting. */
  left = $state<number | null>(null);
  private timer: ReturnType<typeof setInterval> | undefined;
  private done: (() => void) | null = null;

  start(seconds: number, done: () => void): void {
    this.cancel();
    const end = performance.now() + seconds * 1000;
    this.done = done;
    this.left = Math.ceil(seconds);
    this.timer = setInterval(() => {
      const ms = end - performance.now();
      if (ms <= 0) this.finish();
      else this.left = Math.ceil(ms / 1000);
    }, 100);
  }

  cancel(): void {
    clearInterval(this.timer);
    this.left = null;
    this.done = null;
  }

  private finish(): void {
    const done = this.done;
    this.cancel();
    done?.();
  }
}
