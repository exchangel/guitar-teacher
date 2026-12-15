import { resumeAudio } from '../../audio/context';
import { playSequence } from '../../audio/engine';
import { clickBuffer } from '../../audio/sounds';
import type { BlockKind, PlanBlock } from '../../core/session/planner';
import { logPractice, setKV } from '../../data/repo';
import { settings } from '../../settings/store.svelte';
import { go } from './router.svelte';

/** The running daily session: block timers that keep going across screens. */
export const session = $state<{
  blocks: PlanBlock[];
  index: number;
  remaining: number;
  running: boolean;
  skipped: BlockKind[];
  finished: boolean;
}>({ blocks: [], index: -1, remaining: 0, running: false, skipped: [], finished: false });

let timer: ReturnType<typeof setInterval> | null = null;
let blockSeconds = 0;

export const current = () => session.blocks[session.index] ?? null;

function chime(): void {
  void resumeAudio().then((c) => {
    const t = c.currentTime + 0.05;
    playSequence(
      [0, 0.18, 0.36].map((d) => ({
        time: t + d,
        buffer: clickBuffer('accent', 'click'),
        gain: 0.6,
      })),
    );
  });
}

function tick(): void {
  if (!session.running) return;
  session.remaining = Math.max(0, session.remaining - 1);
  blockSeconds++;
  if (session.remaining === 0) {
    chime();
    if (settings.session.autoAdvance) next();
    else session.running = false;
  }
}

function enter(index: number): void {
  const block = current();
  if (block) void logPractice(block.kind, blockSeconds);
  blockSeconds = 0;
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

/** Ends the session and saves tomorrow's first item: the first skipped block. */
export function finish(): void {
  const b = current();
  if (b && blockSeconds) void logPractice(b.kind, blockSeconds);
  blockSeconds = 0;
  void setKV('tomorrowFirst', session.skipped[0] ?? null);
  if (timer) clearInterval(timer);
  timer = null;
  session.running = false;
  session.finished = true;
  session.index = -1;
  go('today');
}

export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return `${m}:${String(seconds % 60).padStart(2, '0')}`;
}
