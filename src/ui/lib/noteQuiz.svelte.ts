import { Note } from 'tonal';
import {
  findNote,
  openMidi,
  positionAt,
  stringLabel,
  type Tuning,
} from '../../core/theory/fretboard';
import { noteQuestion, type NoteQuestion } from '../../core/theory/quiz';
import { createRng } from '../../core/util/rng';
import { median } from '../../core/util/stats';
import type { Mark } from '../components/Fretboard.svelte';
import { prettyNote } from './format';

export type StringSet = 'low' | 'all';

/** "Find the note": answer by clicking the fretboard or playing the note. */
export class NoteQuiz {
  question = $state<NoteQuestion | null>(null);
  answered = $state<'right' | 'wrong' | null>(null);
  /** What went wrong, so a miss teaches something. */
  feedback = $state('');
  marks = $state<Mark[]>([]);
  correct = $state(0);
  total = $state(0);
  times = $state<number[]>([]);
  strings = $state<StringSet>('low');
  naturalsOnly = $state(true);

  private askedAt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly rng = createRng(Date.now());

  constructor(
    private readonly tuning: () => Tuning,
    private readonly frets: () => number,
  ) {}

  get medianSeconds(): number | null {
    return this.times.length ? median(this.times) / 1000 : null;
  }

  next(): void {
    clearTimeout(this.timer);
    const n = this.tuning().strings.length;
    const set = this.strings === 'low' ? [0, 1] : Array.from({ length: n }, (_, i) => i);
    this.question = noteQuestion(this.rng, set, this.naturalsOnly, this.question ?? undefined);
    this.answered = null;
    this.feedback = '';
    this.marks = [];
    this.askedAt = performance.now();
  }

  pick(string: number, fret: number): void {
    const q = this.question;
    if (!q || this.answered) return;
    const t = this.tuning();
    const p = positionAt(t, string, fret);
    const name = prettyNote(Note.pitchClass(Note.fromMidiSharps(p.midi)));
    const ok = string === q.string && p.chroma === q.chroma;
    if (!ok) {
      this.feedback =
        p.chroma === q.chroma
          ? `That is ${name}, but on the ${stringLabel(t, string)} string. The ${stringLabel(t, q.string)} string is the highlighted one.`
          : `That is ${name}.`;
    }
    this.record(ok, { string, fret, kind: ok ? 'hit' : 'miss', label: name });
  }

  /** A played note counts if it is the right pitch class and playable on the asked string. */
  heard(midi: number): void {
    const q = this.question;
    if (!q || this.answered) return;
    const fret = midi - openMidi(this.tuning(), q.string);
    if (fret < 0 || fret > this.frets()) return;
    const ok = midi % 12 === q.chroma;
    this.record(ok, { string: q.string, fret, kind: ok ? 'hit' : 'miss', label: '' });
  }

  stop(): void {
    clearTimeout(this.timer);
  }

  private record(ok: boolean, picked: Mark): void {
    const q = this.question!;
    this.total++;
    if (ok) {
      this.correct++;
      this.times.push(performance.now() - this.askedAt);
    }
    this.answered = ok ? 'right' : 'wrong';
    // Reveal every place the note sits on that string, so a miss still teaches.
    const reveal = findNote(this.tuning(), q.chroma, this.frets(), q.string).map((p): Mark => ({
      string: p.string,
      fret: p.fret,
      kind: 'tone',
      label: prettyNote(q.note),
    }));
    const same = (m: Mark) => m.string === picked.string && m.fret === picked.fret;
    this.marks = [...reveal.filter((m) => !same(m)), picked];
    if (ok) this.timer = setTimeout(() => this.next(), 900);
  }
}
