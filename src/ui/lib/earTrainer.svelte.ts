import { earStages } from '../../core/curriculum/content';
import { reviewItem, nextItem, recentAccuracy, shouldPromote } from '../../core/ear/srs';
import { degreeSemitones } from '../../core/theory/scales';
import { createRng, pick } from '../../core/util/rng';
import { db } from '../../data/db';
import { addEarAnswer, getKV, setKV } from '../../data/repo';
import { settings } from '../../settings/store.svelte';
import { playCadence, playNotes, playResolution, TONICS, tonicMidi } from './earSound';

export interface Question {
  degree: string;
  midi: number;
}

const rng = createRng(Date.now() % 2 ** 31);

/** Scale-degree ear training (E1): cadence, then a note; name its degree. */
export class EarTrainer {
  stageId = $state(earStages[0]!.id);
  unlocked = $state(0);
  tonic = $state('C');
  question = $state<Question | null>(null);
  feedback = $state<{
    correct: boolean;
    answer: string;
    degree: string;
    /** The wrong answer as it was played back. */
    answeredMidi: number | null;
  } | null>(null);
  waiting = $state(false);
  recent = $state<boolean[]>([]);
  private previous: string | undefined;

  stage = $derived(earStages.find((s) => s.id === this.stageId) ?? earStages[0]!);
  accuracy = $derived(
    recentAccuracy(this.recent, Math.min(this.recent.length, settings.ear.promoteWindow) || 1),
  );

  async init(): Promise<void> {
    this.unlocked = await getKV('earUnlocked', 0);
    this.stageId = await getKV('earStage', earStages[0]!.id);
    this.tonic = pick(rng, TONICS);
    await setKV('earKey', `${this.tonic} ${this.stage.mode}`);
    await this.loadRecent();
  }

  async selectStage(id: string): Promise<void> {
    this.stageId = id;
    this.question = null;
    this.feedback = null;
    await setKV('earStage', id);
    await setKV('earKey', `${this.tonic} ${this.stage.mode}`);
    await this.loadRecent();
  }

  newKey(): void {
    this.tonic = pick(
      rng,
      TONICS.filter((t) => t !== this.tonic),
    );
    this.question = null;
    void setKV('earKey', `${this.tonic} ${this.stage.mode}`);
  }

  private async loadRecent(): Promise<void> {
    const rows = await db.earAnswers.where('stageId').equals(this.stageId).sortBy('at');
    this.recent = rows.slice(-settings.ear.promoteWindow).map((r) => r.correct);
  }

  private srsId(degree: string): string {
    return `${this.stage.mode}:${degree}`;
  }

  /** Target note: one octave above the cadence root, upper degrees sometimes below it. */
  midiFor(degree: string): number {
    const semis = degreeSemitones(degree);
    const root = tonicMidi(this.tonic) + 12;
    return semis >= 7 && rng() < 0.5 ? root + semis - 12 : root + semis;
  }

  async ask(): Promise<void> {
    if (this.waiting) return;
    const rows = await db.srs.bulkGet(this.stage.degrees.map((d) => this.srsId(d)));
    const items = this.stage.degrees.map((d, i) => ({ id: d, box: rows[i]?.box ?? 1 }));
    const degree = nextItem(items, rng, this.previous).id;
    this.previous = degree;
    this.question = { degree, midi: this.midiFor(degree) };
    this.feedback = null;
    await this.replay();
  }

  async replay(): Promise<void> {
    if (!this.question) return;
    this.waiting = true;
    await playCadence(this.tonic, this.stage.mode, settings.ear.cadence);
    await playNotes([this.question.midi]);
    if (settings.ear.singFirst) await new Promise((r) => setTimeout(r, 2500));
    this.waiting = false;
  }

  async answer(degree: string): Promise<void> {
    const q = this.question;
    if (!q || this.feedback || this.waiting) return;
    const correct = degree === q.degree;
    const answeredMidi = correct ? null : this.midiFor(degree);
    this.feedback = { correct, answer: degree, degree: q.degree, answeredMidi };
    this.recent = [...this.recent, correct].slice(-settings.ear.promoteWindow);
    const id = this.srsId(q.degree);
    const row = (await db.srs.get(id)) ?? { id, box: 1 };
    await db.srs.put({ id, box: reviewItem(row, correct).box });
    await addEarAnswer({
      stageId: this.stageId,
      mode: this.stage.mode,
      degree: q.degree,
      answer: degree,
      correct,
    });
    if (answeredMidi !== null) await playNotes([answeredMidi, q.midi], 0.8);
    if (settings.ear.resolve) await playResolution(q.midi, this.tonic, this.stage.mode);
    await this.checkPromotion();
  }

  private async checkPromotion(): Promise<void> {
    const index = earStages.findIndex((s) => s.id === this.stageId);
    if (index !== this.unlocked || index >= earStages.length - 1) return;
    if (shouldPromote(this.recent, settings.ear.promoteWindow, settings.ear.promoteThreshold)) {
      this.unlocked = index + 1;
      await setKV('earUnlocked', this.unlocked);
    }
  }

  /** Plays a degree in explore mode. */
  explore(degree: string): Promise<void> {
    return playNotes([tonicMidi(this.tonic) + 12 + degreeSemitones(degree)]);
  }
}
