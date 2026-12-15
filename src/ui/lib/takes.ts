import { startRecording, type Recorder, type Recording } from '../../audio/recorder';

/**
 * Records while a song plays and cuts a take at each loop. Only the take you
 * keep (a loop you mark clean, a full run) is saved; the rest are dropped.
 */
export class TakeCapture {
  private recorder: Recorder | null = null;
  private last: Promise<Recording> | null = null;

  constructor(private readonly stream: () => MediaStream | null) {}

  /** Playback started: begin a take. */
  start(): void {
    if (this.recorder) return;
    const s = this.stream();
    if (s) this.recorder = startRecording(s);
  }

  /** Playback stopped: the take so far becomes the last one. */
  cut(): void {
    if (!this.recorder) return;
    this.last = this.recorder.stop();
    this.recorder = null;
  }

  /** A loop came round: close the take and start the next without a gap. */
  loop(): void {
    const old = this.recorder;
    this.recorder = null;
    this.start();
    if (old) this.last = old.stop();
  }

  /** The most recent finished take, once; null if there is none. */
  async take(): Promise<Recording | null> {
    const t = this.last;
    this.last = null;
    const r = t ? await t : null;
    return r && r.durationSec > 1 ? r : null;
  }

  dispose(): void {
    this.cut();
    this.last = null;
  }
}
