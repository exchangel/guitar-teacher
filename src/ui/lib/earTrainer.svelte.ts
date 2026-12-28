import { earStages } from '../../core/curriculum/content';
import { cadenceLabels } from '../../core/ear/degrees';
import { nextItem, recentAccuracy, reviewItem, shouldPromote } from '../../core/ear/srs';
import { degreeSemitones } from '../../core/theory/scales';
import { createRng, pick } from '../../core/util/rng';
import { db } from '../../data/db';
import { addEarAnswer, getKV, setKV } from '../../data/repo';
import { settings } from '../../settings/store.svelte';
import { Countdown } from './countdown.svelte';
import {
  CHORD_GAP,
  playCadence,
  playNotes,
  playResolution,
  stopEarSound,
  tonicMidi,
  TONICS,
} from './earSound';

export interface Question {
  degree: string;
  midi: number;
}

export interface Feedback {
  correct: boolean;
  answer: string;
  degree: string;
  /** the wrong answer as it was played back. */
  answeredMidi: number | null;
}

/** where a round is: the chords, the single note, waiting for you, the answer. */
export type Phase = 'idle' | 'key' | 'note' | 'answer' | 'feedback';

const SING_MS = 2500;
/** pause after a right answer, before the next round. */
const GLANCE_SEC = 1;

const rng = createRng(Date.now() % 2 ** 31);

/** scale-degree ear training (E1): cadence, then a note; name its degree. */
export class EarTrainer {
  stageId = $state(earStages[0]!.id);
  unlocked = $state(0);
  tonic = $state('C');
  question = $state<Question | null>(null);
  feedback = $state<Feedback | null>(null);
  phase = $state<Phase>('idle');
  /** cadence chord sounding now. */
  chord = $state(0);
  recent = $state<boolean[]>([]);
  /** the last answer opened the next stage. */
  promoted = $state(false);
  readonly countdown = new Countdown();

  private previous: string | undefined;
  /** grows with every new sound sequence; an older one that wakes up sees it is stale. */
  private turn = 0;
  private chordTimers: ReturnType<typeof setTimeout>[] = [];

  stage = $derived(earStages.find((s) => s.id === this.stageId) ?? earStages[0]!);
  chords = $derived(cadenceLabels(this.stage.mode, settings.ear.cadence));
  accuracy = $derived(this.recent.length ? recentAccuracy(this.recent, this.recent.length) : null);
  canAnswer = $derived(
    this.phase === 'answer' || (this.phase === 'note' && !settings.ear.singFirst),
  );

  async init(): Promise<void> {
    this.unlocked = await getKV('earUnlocked', 0);
    this.stageId = await getKV('earStage', earStages[0]!.id);
    this.tonic = pick(rng, TONICS);
    await this.saveKey();
    await this.loadRecent();
  }

  async selectStage(id: string): Promise<void> {
    this.stop();
    this.stageId = id;
    this.promoted = false;
    await setKV('earStage', id);
    await this.saveKey();
    await this.loadRecent();
  }

  /** moves on to the stage that was just unlocked and starts it. */
  async nextStage(): Promise<void> {
    await this.selectStage(earStages[this.unlocked]!.id);
    await this.ask();
  }

  newKey(): void {
    this.stop();
    this.tonic = pick(
      rng,
      TONICS.filter((t) => t !== this.tonic),
    );
    void this.saveKey();
  }

  /** improvise and the daily plan pick up the key. */
  private saveKey(): Promise<void> {
    return setKV('earKey', `${this.tonic} ${this.stage.mode}`);
  }

  private async loadRecent(): Promise<void> {
    const rows = await db.earAnswers.where('stageId').equals(this.stageId).sortBy('at');
    this.recent = rows.slice(-settings.ear.promoteWindow).map((r) => r.correct);
  }

  private srsId(degree: string): string {
    return `${this.stage.mode}:${degree}`;
  }

  /** target note: one octave above the cadence root, upper degrees sometimes below it. */
  midiFor(degree: string): number {
    const semis = degreeSemitones(degree);
    const root = tonicMidi(this.tonic) + 12;
    return semis >= 7 && rng() < 0.5 ? root + semis - 12 : root + semis;
  }

  /** space: start, hear the round again, or go on after an answer. */
  main(): Promise<void> {
    if (this.promoted) return this.nextStage();
    return this.phase === 'idle' || this.phase === 'feedback' ? this.ask() : this.replay();
  }

  async ask(): Promise<void> {
    const turn = this.begin();
    const rows = await db.srs.bulkGet(this.stage.degrees.map((d) => this.srsId(d)));
    if (turn !== this.turn) return;
    const items = this.stage.degrees.map((d, i) => ({ id: d, box: rows[i]?.box ?? 1 }));
    const degree = nextItem(items, rng, this.previous).id;
    this.previous = degree;
    this.question = { degree, midi: this.midiFor(degree) };
    this.feedback = null;
    this.promoted = false;
    await this.present(turn);
  }

  /** plays the round again. after an answer, only the note and any wrong answer. */
  async replay(): Promise<void> {
    if (!this.question) return;
    const turn = this.begin();
    if (!this.feedback) return this.present(turn);
    await this.playAnswer();
    if (turn === this.turn) this.goOn();
  }

  private async present(turn: number): Promise<void> {
    const stale = () => turn !== this.turn;
    this.phase = 'key';
    this.chord = 0;
    this.chordTimers = this.chords.map((_, i) =>
      setTimeout(() => (this.chord = i), i * CHORD_GAP * 1000),
    );
    await playCadence(this.tonic, this.stage.mode, settings.ear.cadence);
    if (stale()) return;
    this.phase = 'note';
    await playNotes([this.question!.midi]);
    if (stale()) return;
    if (settings.ear.singFirst) await new Promise((r) => setTimeout(r, SING_MS));
    if (!stale()) this.phase = 'answer';
  }

  async answer(degree: string): Promise<void> {
    const q = this.question;
    if (!q || !this.canAnswer) return;
    const turn = this.begin();
    const correct = degree === q.degree;
    const answeredMidi = correct ? null : this.midiFor(degree);
    this.feedback = { correct, answer: degree, degree: q.degree, answeredMidi };
    this.phase = 'feedback';
    this.recent = [...this.recent, correct].slice(-settings.ear.promoteWindow);
    await this.save(q, degree, correct);
    await this.checkPromotion();
    if (turn !== this.turn) return;
    await this.playAnswer();
    if (turn !== this.turn) return;
    if (settings.ear.resolve) await playResolution(q.midi, this.tonic, this.stage.mode);
    if (turn === this.turn) this.goOn();
  }

  private async save(q: Question, answer: string, correct: boolean): Promise<void> {
    const id = this.srsId(q.degree);
    const row = (await db.srs.get(id)) ?? { id, box: 1 };
    await db.srs.put({ id, box: reviewItem(row, correct).box });
    const { mode } = this.stage;
    await addEarAnswer({ stageId: this.stageId, mode, degree: q.degree, answer, correct });
  }

  /** the wrong answer (if any), then the note that was asked. */
  private playAnswer(): Promise<void> {
    const wrong = this.feedback?.answeredMidi ?? null;
    if (wrong === null) return settings.ear.resolve ? Promise.resolve() : this.playAsked([]);
    return this.playAsked([wrong]);
  }

  private playAsked(before: number[]): Promise<void> {
    return playNotes([...before, this.question!.midi], 0.8);
  }

  private goOn(): void {
    if (!settings.flow.keepGoing) return;
    const brief = this.feedback?.correct && !this.promoted;
    this.countdown.start(brief ? GLANCE_SEC : settings.flow.pauseSec, () => void this.main());
  }

  private async checkPromotion(): Promise<void> {
    const index = earStages.findIndex((s) => s.id === this.stageId);
    if (index !== this.unlocked || index >= earStages.length - 1) return;
    if (shouldPromote(this.recent, settings.ear.promoteWindow, settings.ear.promoteThreshold)) {
      this.unlocked = index + 1;
      this.promoted = true;
      await setKV('earUnlocked', this.unlocked);
    }
  }

  /** plays a degree in explore mode. */
  explore(degree: string): Promise<void> {
    return playNotes([tonicMidi(this.tonic) + 12 + degreeSemitones(degree)]);
  }

  private begin(): number {
    this.countdown.cancel();
    this.chordTimers.forEach(clearTimeout);
    return ++this.turn;
  }

  stop(): void {
    this.begin();
    stopEarSound();
    this.question = null;
    this.feedback = null;
    this.phase = 'idle';
  }
}
