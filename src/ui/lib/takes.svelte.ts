import { startRecording, type Recorder } from '../../audio/recorder';
import { MIN_PARTIAL_SEC, MIN_TAKE_SEC } from '../../core/session/takes';
import { addRecording, markRecording } from '../../data/repo';
import { settings } from '../../settings/store.svelte';
import { audioState, ensureInput } from './audioState.svelte';

/** What is being played, as it stood when the take began. */
export interface TakeInfo {
  songId: number;
  title: string;
  /** A section id, 'full', or `bars:3-6`. */
  sectionId: string;
  name: string;
  speed: number;
}

/**
 * Records a song while it plays, without being asked: every finished pass is saved as
 * a take. Marking a pass only adds a note to its take, so forgetting to mark loses nothing.
 */
export class TakeRecorder {
  recording = $state(false);
  /** The take saved last, for the status line. */
  saved = $state.raw<TakeInfo | null>(null);
  /** Grows when the stored takes change, so lists reload. */
  version = $state(0);

  private playing = false;
  private current: { recorder: Recorder; info: TakeInfo } | null = null;
  private last: Promise<number | null> = Promise.resolve(null);
  /** A mark given before its pass had ended. */
  private early: boolean | null = null;

  constructor(private readonly info: () => TakeInfo | null) {}

  /** Asks for the input ahead of time, so the first take doesn't miss its start. */
  prepare(): void {
    if (settings.songs.recordTakes) void ensureInput().catch(() => {});
  }

  play(): void {
    if (this.playing) return;
    this.playing = true;
    this.last = Promise.resolve(null);
    this.begin();
  }

  private begin(): void {
    if (!settings.songs.recordTakes || this.current) return;
    const stream = audioState.input?.stream;
    if (!stream) {
      // The input can open late, after a permission question: join in then.
      ensureInput().then(
        () => this.playing && this.begin(),
        () => {}, // audioState.error says why
      );
      return;
    }
    const info = this.info();
    if (!info) return;
    this.current = { recorder: startRecording(stream), info };
    this.recording = true;
  }

  /** The song or loop reached its end; while looping, the next take starts at once. */
  pass(): void {
    const done = this.current;
    this.current = null;
    if (this.playing) this.begin();
    if (done) this.last = this.save(done, MIN_TAKE_SEC, this.early);
    this.early = null;
  }

  /** Playback stopped. A long part of a whole song is worth keeping; half a loop isn't. */
  stop(): void {
    this.playing = false;
    this.recording = false;
    this.early = null;
    const cut = this.current;
    this.current = null;
    if (!cut) return;
    if (cut.info.sectionId === 'full') {
      const before = this.last;
      this.last = this.save(cut, MIN_PARTIAL_SEC, null).then((id) => id ?? before);
    } else void cut.recorder.stop();
  }

  /** Marks the pass just finished, or the one in progress if none has finished yet. */
  async mark(clean: boolean | undefined): Promise<void> {
    const id = await this.last;
    if (id === null) {
      if (this.playing) this.early = clean ?? null;
      return;
    }
    await markRecording(id, clean);
    this.version++;
  }

  private async save(
    { recorder, info }: { recorder: Recorder; info: TakeInfo },
    minSec: number,
    clean: boolean | null,
  ): Promise<number | null> {
    const r = await recorder.stop();
    if (r.durationSec < minSec || r.blob.size === 0) return null;
    const id = await addRecording({
      kind: 'song',
      songId: info.songId,
      sectionId: info.sectionId,
      speed: info.speed,
      label: `${info.title}: ${info.name}`,
      ...(clean === null ? {} : { clean }),
      ...r,
    });
    this.saved = info;
    this.version++;
    return id;
  }
}
