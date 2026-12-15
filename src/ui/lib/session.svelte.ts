import { resumeAudio } from '../../audio/context';
import { playSequence } from '../../audio/engine';
import { noteBuffer } from '../../audio/sounds';
import type { BlockKind, PlanBlock } from '../../core/session/planner';
import { logPractice, setKV } from '../../data/repo';
import { go } from './router.svelte';

/** The running daily session: block timers that keep going across screens. */
export const session = $state<{
  blocks: PlanBlock[];
  index: number;
  remaining: number;
  running: boolean;
  skipped: BlockKind[];
  finished: boolean;
  /** The block's time ran out; it waits for you to move on. */
  timeUp: boolean;
}>({
  blocks: [],
  index: -1,
  remaining: 0,
  running: false,
  skipped: [],
  finished: false,
  timeUp: false,
});

let timer: ReturnType<typeof setInterval> | null = null;
let blockSeconds = 0;

export const current = () => session.blocks[session.index] ?? null;

const TITLE = document.title;

/** A rising arpeggio, played twice: hard to miss over a guitar. */
function chime(): void {
  void resumeAudio().then((c) => {
    const t = c.currentTime + 0.05;
    const notes = [72, 76, 79, 84];
    playSequence(
      [0, 1.2].flatMap((rep) =>
        notes.map((midi, i) => ({ time: t + rep + i * 0.12, buffer: noteBuffer(midi), gain: 0.9 })),
      ),
    );
  });
}

function setTimeUp(up: boolean): void {
  session.timeUp = up;
  document.title = up ? `Time's up: ${current()?.title ?? ''}` : TITLE;
}

function tick(): void {
  if (!session.running) return;
  session.remaining = Math.max(0, session.remaining - 1);
  blockSeconds++;
  if (session.remaining === 0) {
    session.running = false;
    setTimeUp(true);
    chime();
  }
}

function enter(index: number): void {
  const block = current();
  if (block) void logPractice(block.kind, blockSeconds);
  blockSeconds = 0;
  setTimeUp(false);
  session.index = index;
  const b = session.blocks[index];
  if (!b) return finish();
  session.remaining = b.minutes * 60;
  session.running = true;
  go(b.route);
}

export function startSession(blocks: PlanBlock[]): void {
  session.blocks = blocks;
  session.skipped = [];
  session.finished = false;
  timer ??= setInterval(tick, 1000);
  enter(0);
}

export function next(): void {
  enter(session.index + 1);
}

export function skip(): void {
  const b = current();
  if (b) session.skipped.push(b.kind);
  next();
}

/** Moves the current block to the end of the session, so the next one starts now. */
export function later(): void {
  const i = session.index;
  const b = current();
  if (!b || i >= session.blocks.length - 1) return;
  void logPractice(b.kind, blockSeconds);
  blockSeconds = 0;
  session.blocks = [...session.blocks.filter((_, j) => j !== i), b];
  session.index = -1;
  enter(i);
}

export function togglePause(): void {
  session.running = !session.running;
}

/** Keeps going on the current block for a few more minutes. */
export function extend(minutes = 5): void {
  session.remaining += minutes * 60;
  session.running = true;
  setTimeUp(false);
}

/** Ends the session and saves tomorrow's first item: the first skipped block. */
export function finish(): void {
  const b = current();
  if (b && blockSeconds) void logPractice(b.kind, blockSeconds);
  blockSeconds = 0;
  void setKV('tomorrowFirst', session.skipped[0] ?? null);
  if (timer) clearInterval(timer);
  timer = null;
  session.running = false;
  setTimeUp(false);
  session.finished = true;
  session.index = -1;
  go('today');
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return `${m}:${String(seconds % 60).padStart(2, '0')}`;
}
