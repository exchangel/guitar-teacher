import { audioContext } from '../../audio/context';
import { playSequence } from '../../audio/engine';
import { startMetronome, type Metronome } from '../../audio/metronome';
import { noteBuffer } from '../../audio/sounds';
import { warmupExercises } from '../../core/curriculum/content';
import type { WarmupExercise } from '../../core/curriculum/schema';
import {
  BEATS_PER_BAR,
  noteMidi,
  NOTES_PER_BEAT,
  orderForDay,
  routineAt,
  routineForDay,
  routineTimeline,
  warmupNotes,
  type RoutinePosition,
  type Segment,
  type TabNote,
} from '../../core/session/warmup';
import { dayOf } from '../../core/util/date';
import { clamp } from '../../core/util/stats';
import { getKV, setKV } from '../../data/repo';
import { settings } from '../../settings/store.svelte';

/** how long an exercise picked from outside today's routine keeps repeating. */
const FREE_SECONDS = 600;

/** state and actions of the warm-up: a routine that runs on one unbroken click. */
export class WarmupRun {
  bpm = $state(60);
  startFret = $state(5);
  /** the exercise shown, and playing while it runs. */
  shown = $state.raw<WarmupExercise>(warmupExercises[0]!);
  running = $state(false);
  finished = $state(false);
  /** note to play now, or null. */
  note = $state<number | null>(null);
  /** beats until the exercise starts, while its lead-in bar clicks. */
  leadIn = $state(0);
  readonly order = orderForDay(dayOf());
  readonly today = routineForDay(dayOf(), warmupExercises);

  notes = $derived(this.notesOf(this.shown));
  private metro: Metronome | null = null;
  private stopNotes: (() => void) | null = null;
  /** counts starts, so a start that is overtaken by a stop does nothing. */
  private starts = 0;

  async init(): Promise<void> {
    this.bpm = await getKV('warmupBpm', 60);
    this.startFret = await getKV('warmupFret', 5);
  }

  private notesOf(ex: WarmupExercise): TabNote[] {
    return warmupNotes(ex, this.startFret, this.order);
  }

  toggle(): Promise<void> | void {
    return this.running ? this.stop() : this.start();
  }

  /** runs today's routine from the exercise shown, or loops one from outside it. */
  async start(): Promise<void> {
    const id = ++this.starts;
    if (this.finished) this.shown = this.today[0]!;
    this.finished = false;
    this.running = true;
    const from = this.today.indexOf(this.shown);
    const exercises = from < 0 ? [this.shown] : this.today.slice(from);
    const { sound, volume } = settings.metronome;
    const metro = await startMetronome(this.bpm, BEATS_PER_BAR, sound, volume);
    if (id !== this.starts) return metro.stop();
    this.metro = metro;
    const timeline = routineTimeline(
      exercises.map((e) => this.notesOf(e).length),
      this.bpm,
      from < 0 ? FREE_SECONDS : settings.session.warmupSeconds,
    );
    if (settings.flow.guideNotes) this.playGuide(exercises, timeline, metro);
    const follow = () => {
      if (this.metro !== metro) return;
      const beat = (audioContext().currentTime - metro.start) / metro.spb;
      const at = routineAt(timeline, beat);
      if (!at) return this.finish();
      this.show(exercises, at);
      requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);
  }

  private show(exercises: WarmupExercise[], at: RoutinePosition): void {
    const ex = exercises[at.segment.index]!;
    if (ex !== this.shown) this.shown = ex;
    this.note = at.note;
    this.leadIn = Math.min(BEATS_PER_BAR, at.leadIn);
  }

  /** sounds the written notes under the click. */
  private playGuide(exercises: WarmupExercise[], timeline: Segment[], metro: Metronome): void {
    const notes = exercises.map((e) => this.notesOf(e));
    function* sounds() {
      for (const s of timeline) {
        const count = (s.to - s.from) * NOTES_PER_BEAT;
        for (let i = 0; i < count; i++) {
          const n = notes[s.index]![i % s.notes]!;
          const time = metro.start + (s.from + i / NOTES_PER_BEAT) * metro.spb;
          yield { time, buffer: noteBuffer(noteMidi(n)), gain: n.slur ? 0.3 : 0.45 };
        }
      }
    }
    this.stopNotes = playSequence(sounds()).stop;
  }

  private finish(): void {
    this.stop();
    this.finished = true;
  }

  stop(): void {
    this.starts++;
    this.metro?.stop();
    this.stopNotes?.();
    this.metro = null;
    this.stopNotes = null;
    this.running = false;
    this.note = null;
    this.leadIn = 0;
  }

  /** applies a change; a running routine carries on from the same exercise. */
  private change(apply: () => void): void {
    const wasRunning = this.running;
    if (wasRunning) this.stop();
    apply();
    if (wasRunning) void this.start();
  }

  select(ex: WarmupExercise): void {
    this.change(() => {
      this.shown = ex;
      this.finished = false;
    });
  }

  nudge(delta: number): void {
    this.change(() => (this.bpm = clamp(this.bpm + delta, 30, 200)));
    void setKV('warmupBpm', this.bpm);
  }

  setFret(fret: number): void {
    this.change(() => (this.startFret = fret));
    void setKV('warmupFret', fret);
  }

  setGuide(on: boolean): void {
    this.change(() => (settings.flow.guideNotes = on));
  }
}
