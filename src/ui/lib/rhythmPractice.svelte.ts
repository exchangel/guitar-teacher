import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { perfToContextTime } from '../../audio/context';
import { rhythmUnit, rhythmUnits } from '../../core/curriculum/content';
import { cleanDaysAtTarget, suggestedUnit } from '../../core/curriculum/mastery';
import { getCountingSystem, syllable } from '../../core/rhythm/counting';
import { cellsOf, expandExercise, practiceExercise } from '../../core/rhythm/exercise';
import { generateExercise } from '../../core/rhythm/generator';
import { getMeter } from '../../core/rhythm/meter';
import { cleanIssues } from '../../core/scoring/clean';
import { ladderAt, nextTempo } from '../../core/scoring/ladder';
import type { Metrics } from '../../core/scoring/metrics';
import { createRng } from '../../core/util/rng';
import type { RhythmMode } from '../../data/models';
import {
  addAttempt,
  attemptsByUnit,
  attemptsFor,
  deviceOffsetSec,
  getKV,
  ladderKey,
  setKV,
  type LadderKV,
} from '../../data/repo';
import { settings } from '../../settings/store.svelte';
import { audioState, ensureInput } from './audioState.svelte';
import { startRun, type Run, type RunMode, type RunResult } from './rhythmRun';

export interface AttemptResult {
  metrics: Metrics;
  issues: string[];
  bpm: number;
  next: number;
}

/** State and actions of the Rhythm screen; the component only renders it. */
export class RhythmPractice {
  suggestedId = $state('R1');
  unitId = $state('R1');
  meterId = $state('4/4');
  mode = $state<RunMode>('tap');
  bpm = $state(settings.curriculum.startBpm);
  seed = $state(Date.now() % 100000);
  /** One bar picked to practise alone, or null for all bars. */
  focusBar = $state<number | null>(null);
  cleanDays = $state(0);
  run = $state<Run | null>(null);
  cursor = $state<number | null>(null);
  extras = $state<number[]>([]);
  result = $state<AttemptResult | null>(null);
  readonly hits = new SvelteMap<number, number>();
  readonly missed = new SvelteSet<number>();
  private ladder: LadderKV = { bpm: settings.curriculum.startBpm, fails: 0 };

  unit = $derived(rhythmUnit(this.unitId));
  /** The generated exercise, before picking a bar or repeating. */
  base = $derived(
    generateExercise(this.unit, rhythmUnits, {
      bars: settings.curriculum.bars,
      newRatio: settings.curriculum.newRatio,
      rng: createRng(this.seed),
      meterId: this.meterId,
    }),
  );
  /** What is played and scored. */
  ex = $derived(practiceExercise(this.base, this.focusBar, settings.curriculum.repeats));
  expanded = $derived(expandExercise(this.ex));
  ladderMode = $derived<RhythmMode>(this.mode === 'string' ? 'string' : 'tap');
  syllables = $derived.by(() => {
    const d = settings.display;
    const system = getCountingSystem(d.counting, {
      sixteenth: d.customSixteenth,
      triplet: d.customTriplet,
    });
    const groups = getMeter(this.ex.meterId).groups;
    const odd = groups.some((g) => g !== groups[0]);
    return this.expanded.slots.map((s) =>
      syllable(system, {
        grid: s.grid,
        slotIndex: s.index,
        slotCount: s.count,
        beatNumber: s.group + 1,
        groupSyllables: odd && d.groupSyllables,
      }),
    );
  });

  /** Opens the unit from the route, or the suggested one. */
  async init(param: string): Promise<void> {
    const byUnit = await attemptsByUnit();
    this.suggestedId = suggestedUnit(rhythmUnits, byUnit, settings.curriculum.masteryDays).id;
    this.mode = await getKV<RunMode>('rhythmMode', 'tap');
    await this.selectUnit(rhythmUnits.some((u) => u.id === param) ? param : this.suggestedId);
  }

  async selectUnit(id: string): Promise<void> {
    this.unitId = id;
    this.meterId = rhythmUnit(id).meters[0]!;
    this.focus(null);
    await this.loadProgress();
  }

  selectMeter(id: string): void {
    this.meterId = id;
    this.focus(null);
  }

  async setMode(m: RunMode): Promise<void> {
    this.mode = m;
    await setKV('rhythmMode', m);
    await this.loadProgress();
  }

  newExercise(): void {
    this.seed++;
    this.focus(null);
  }

  /** Practise one bar alone (or all bars again with null). */
  focus(bar: number | null): void {
    this.focusBar = bar;
    this.reset();
  }

  setBars(n: number): void {
    settings.curriculum.bars = n;
    this.focus(null);
  }

  /** A tempo set by hand is kept: the ladder continues from it. */
  nudgeBpm(delta: number): void {
    this.bpm = Math.min(300, Math.max(30, this.bpm + delta));
    this.ladder = ladderAt(this.ladder, this.bpm);
    void setKV(ladderKey(this.unitId, this.ladderMode), this.ladder);
  }

  private async loadProgress(): Promise<void> {
    const cur = settings.curriculum;
    const { unitId, ladderMode } = this;
    this.ladder = await getKV<LadderKV>(ladderKey(unitId, ladderMode), {
      bpm: cur.startBpm,
      fails: 0,
    });
    if (this.ladder.bpm < cur.minBpm) this.ladder = { bpm: cur.minBpm, fails: 0 };
    this.bpm = this.ladder.bpm;
    const attempts = await attemptsFor(unitId, ladderMode);
    this.cleanDays = cleanDaysAtTarget(attempts, rhythmUnit(unitId).targetBpm);
    if (ladderMode === 'string') await ensureInput().catch(() => {});
  }

  reset(): void {
    this.hits.clear();
    this.missed.clear();
    this.extras = [];
    this.result = null;
  }

  stop(): void {
    this.run?.stop();
  }

  async toggle(): Promise<void> {
    if (this.run) return this.stop();
    this.reset();
    const string = this.mode === 'string';
    const input = string ? await ensureInput().catch(() => null) : null;
    if (string && !input) return;
    const offsetSec = string
      ? deviceOffsetSec(audioState.profile ?? undefined)
      : settings.audio.keyboardOffsetMs / 1000;
    const r = await startRun(
      {
        ex: this.ex,
        bpm: this.bpm,
        mode: this.mode,
        click: { ...settings.metronome },
        windowCapMs: settings.audio.windowMs,
        tapKey: settings.audio.tapKey,
        offsetSec,
        input,
      },
      {
        onOnset: (noteIndex, dev, q) => {
          if (noteIndex === null) this.extras = [...this.extras, q];
          else this.hits.set(noteIndex, dev);
        },
      },
    );
    this.run = r;
    const tick = () => {
      if (this.run !== r) return;
      this.cursor = (perfToContextTime(performance.now()) - r.start) / r.spq;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const res = await r.result;
    this.run = null;
    this.cursor = null;
    if (res && this.mode !== 'listen') await this.finish(res, r);
  }

  /** Shows the final one-to-one scoring, saves the attempt and moves the tempo ladder. */
  private async finish(res: RunResult, r: Run): Promise<void> {
    const cur = settings.curriculum;
    const { metrics, match } = res;
    this.hits.clear();
    match.pairs.forEach((p) => this.hits.set(p.expected, p.deviation));
    match.missed.forEach((i) => this.missed.add(i));
    this.extras = match.extra.map((i) => (res.onsets[i]! - r.start) / r.spq);
    const issues = cleanIssues(metrics, cur);
    const next = nextTempo(ladderAt(this.ladder, this.bpm), issues.length === 0, {
      step: cur.tempoStep,
      failsBeforeStepDown: cur.failsBeforeStepDown,
      minBpm: cur.minBpm,
    });
    this.result = { metrics, issues, bpm: this.bpm, next: next.bpm };
    await addAttempt({
      unitId: this.unitId,
      mode: this.ladderMode,
      meterId: this.ex.meterId,
      bpm: this.bpm,
      cells: cellsOf(this.ex),
      metrics,
      clean: issues.length === 0,
      durationSec: res.durationSec,
    });
    await setKV(ladderKey(this.unitId, this.ladderMode), next);
    this.ladder = next;
    this.bpm = next.bpm;
    const attempts = await attemptsFor(this.unitId, this.ladderMode);
    this.cleanDays = cleanDaysAtTarget(attempts, this.unit.targetBpm);
  }
}
