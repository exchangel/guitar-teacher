import { resumeAudio } from '../../audio/context';
import { playSequence } from '../../audio/engine';
import { noteBuffer } from '../../audio/sounds';
import { elapsedMs } from '../../core/session/clock';
import type { BlockKind, PlanBlock } from '../../core/session/planner';
import { setKV } from '../../data/repo';
import { go } from './router.svelte';

/** the running daily session: block timers that keep going across screens. */
export const session = $state<{
  blocks: PlanBlock[];
  index: number;
  remaining: number;
  running: boolean;
  skipped: BlockKind[];
  finished: boolean;
  /** the block's time ran out; it waits for you to move on. */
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
/** milliseconds left in the block; `session.remaining` shows it in whole seconds. */
let leftMs = 0;
let lastTick = 0;

export const current = () => session.blocks[session.index] ?? null;

const TITLE = document.title;

/** a rising arpeggio, played once. */
function chime(): void {
  void resumeAudio().then((c) => {
    // build the sounds before reading the time, or the first ones could start late.
    const notes = [72, 76, 79, 84].map((midi) => noteBuffer(midi));
    const t = c.currentTime + 0.05;
    playSequence(notes.map((buffer, i) => ({ time: t + i * 0.12, buffer, gain: 0.9 })));
  });
}

function setTimeUp(up: boolean): void {
  session.timeUp = up;
  document.title = up ? `Time's up: ${current()?.title ?? ''}` : TITLE;
}

function setLeft(ms: number): void {
  leftMs = Math.max(0, ms);
  session.remaining = Math.ceil(leftMs / 1000);
}

function tick(): void {
  const now = performance.now();
  const gone = elapsedMs(now, lastTick);
  lastTick = now;
  if (!session.running) return;
  setLeft(leftMs - gone);
  if (session.remaining === 0) {
    session.running = false;
    setTimeUp(true);
    chime();
  }
}

function enter(index: number): void {
  setTimeUp(false);
  session.index = index;
  const b = session.blocks[index];
  if (!b) return finish();
  setLeft(b.minutes * 60_000);
  session.running = true;
  go(b.route);
}

export function startSession(blocks: PlanBlock[]): void {
  session.blocks = blocks;
  session.skipped = [];
  session.finished = false;
  lastTick = performance.now();
  timer ??= setInterval(tick, 500);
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

/** moves the current block to the end of the session, so the next one starts now. */
export function later(): void {
  const i = session.index;
  const b = current();
  if (!b || i >= session.blocks.length - 1) return;
  session.blocks = [...session.blocks.filter((_, j) => j !== i), b];
  session.index = -1;
  enter(i);
}

export function togglePause(): void {
  session.running = !session.running;
}

/** keeps going on the current block for a few more minutes. */
export function extend(minutes = 5): void {
  setLeft(leftMs + minutes * 60_000);
  session.running = true;
  setTimeUp(false);
}

/** ends the session and saves tomorrow's first item: the first skipped block. */
export function finish(): void {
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
