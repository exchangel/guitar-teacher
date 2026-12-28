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
import { addTheoryAnswer } from '../../data/repo';
import { settings } from '../../settings/store.svelte';
import type { Mark } from '../components/Fretboard.svelte';
import { Countdown } from './countdown.svelte';
import { prettyNote } from './format';

export type StringSet = 'low' | 'all';

/** right answers move on after a glance; the last note may still ring that long. */
const GLANCE_SEC = 0.9;
const RINGING_MS = 350;

/** "find the note": answer by clicking the fretboard or playing the note. */
export class NoteQuiz {
  question = $state<NoteQuestion | null>(null);
  answered = $state<'right' | 'wrong' | null>(null);
  /** what went wrong, so a miss teaches something. */
  feedback = $state('');
  marks = $state<Mark[]>([]);
  correct = $state(0);
  total = $state(0);
  times = $state<number[]>([]);
  strings = $state<StringSet>('low');
  naturalsOnly = $state(true);

  readonly countdown = new Countdown();

  private askedAt = 0;
  private readonly rng = createRng(Date.now());

  constructor(
    private readonly tuning: () => Tuning,
    private readonly frets: () => number,
  ) {}

  get medianSeconds(): number | null {
    return this.times.length ? median(this.times) / 1000 : null;
  }

  next(): void {
    this.countdown.cancel();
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

  /** a played note counts if it is the right pitch class and playable on the asked string. */
  heard(midi: number): void {
    const q = this.question;
    if (!q || performance.now() - this.askedAt < RINGING_MS) return;
    // after a miss, playing the right note is the best reason to go on.
    if (this.answered === 'wrong' && midi % 12 === q.chroma && settings.flow.keepGoing)
      return this.countdown.start(GLANCE_SEC, () => this.next());
    if (this.answered) return;
    const fret = midi - openMidi(this.tuning(), q.string);
    if (fret < 0 || fret > this.frets()) return;
    const ok = midi % 12 === q.chroma;
    this.record(ok, { string: q.string, fret, kind: ok ? 'hit' : 'miss', label: '' });
  }

  /** gives up on the question: shows the answer and counts it as a miss. */
  reveal(): void {
    if (this.question && !this.answered) this.record(false, null);
  }

  stop(): void {
    this.countdown.cancel();
  }

  private record(ok: boolean, picked: Mark | null): void {
    const q = this.question!;
    const ms = performance.now() - this.askedAt;
    this.total++;
    if (ok) {
      this.correct++;
      this.times.push(ms);
    }
    this.answered = ok ? 'right' : 'wrong';
    void addTheoryAnswer({ drill: 'note', item: q.note, correct: ok, seconds: ms / 1000 });
    // reveal every place the note sits on that string, so a miss still teaches.
    const reveal = findNote(this.tuning(), q.chroma, this.frets(), q.string).map((p): Mark => ({
      string: p.string,
      fret: p.fret,
      kind: 'tone',
      label: prettyNote(q.note),
    }));
    const same = (m: Mark) => m.string === picked?.string && m.fret === picked.fret;
    this.marks = [...reveal.filter((m) => !same(m)), ...(picked ? [picked] : [])];
    if (ok) this.countdown.start(GLANCE_SEC, () => this.next());
    else if (settings.flow.keepGoing)
      this.countdown.start(settings.flow.pauseSec, () => this.next());
  }
}
