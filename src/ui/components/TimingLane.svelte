<script lang="ts">
  import type { Expanded, Slot } from '../../core/rhythm/exercise';

  interface Props {
    ex: Expanded;
    /** Per slot (same order as ex.slots). */
    syllables: string[];
    windowSec: number;
    /** note index → deviation in seconds */
    hits: Map<number, number>;
    missed?: Set<number>;
    /** Extra onsets, in quarter notes from the start. */
    extras?: number[];
    cursor?: number | null;
    showCounting?: boolean;
    showPicking?: boolean;
    /** Deviation shown as on time (ms). */
    tolerance?: number;
  }

  let {
    ex,
    syllables,
    windowSec,
    hits,
    missed = new Set(),
    extras = [],
    cursor = null,
    showCounting = true,
    showPicking = true,
    tolerance = 10,
  }: Props = $props();

  const U = 120; // px per quarter note in the SVG
  const PAD = 14;
  const H = 118;
  const LANE = 52;
  const HALF16 = U / 8; // a deviation equal to the window lands half a 16th away

  const bars = $derived.by(() => {
    const out: { index: number; slots: { slot: Slot; i: number }[] }[] = [];
    ex.slots.forEach((slot, i) => {
      (out[slot.bar] ??= { index: slot.bar, slots: [] }).slots.push({ slot, i });
    });
    return out;
  });
  const noteIndexBySlot = $derived(new Map(ex.notes.map((n, i) => [ex.slots.indexOf(n), i])));
  const width = $derived(ex.barLength * U + PAD * 2);
  const perRow = $derived(ex.barLength <= 4 ? 2 : 1);

  const x = (qInBar: number) => PAD + qInBar * U;
  const groupStarts = (b: (typeof bars)[number]) => [
    ...new Set(b.slots.filter((s) => s.slot.index === 0).map((s) => s.slot.qInBar)),
  ];

  /** End of a sounding note: up to the next attack or rest start in the bar. */
  function sustainEnd(b: (typeof bars)[number], k: number): number {
    const { slot } = b.slots[k]!;
    for (let j = k + 1; j < b.slots.length; j++) {
      const s = b.slots[j]!.slot;
      if (s.char === 'x' || (s.index === 0 && s.char === '-')) return s.qInBar;
    }
    return slot.qInBar + slot.duration * (slot.count - slot.index);
  }

  function tone(devSec: number): string {
    const ms = devSec * 1000;
    if (Math.abs(ms) <= tolerance) return 'on';
    return ms < 0 ? 'early' : 'late';
  }

  const dx = (devSec: number) => Math.max(-1, Math.min(1, devSec / windowSec)) * HALF16;
</script>

<div class="lane" style:--per-row={perRow}>
  {#each bars as b (b.index)}
    <svg viewBox="0 0 {width} {H}" role="img" aria-label="Bar {b.index + 1}">
      <text class="bar-no" x="2" y="12">{b.index + 1}</text>
      <line class="base" x1={PAD} x2={width - PAD} y1={LANE} y2={LANE} />
      {#each groupStarts(b) as q (q)}
        <line class="beat" x1={x(q)} x2={x(q)} y1={LANE - 24} y2={LANE + 24} />
      {/each}
      <line class="beat end" x1={width - PAD} x2={width - PAD} y1={LANE - 24} y2={LANE + 24} />

      {#each b.slots as { slot, i }, k (i)}
        {@const sx = x(slot.qInBar)}
        {@const ni = noteIndexBySlot.get(i)}
        {#if slot.char === 'x'}
          <line class="sustain" x1={sx} x2={x(sustainEnd(b, k)) - 4} y1={LANE} y2={LANE} />
          <rect class="note" x={sx - 2} y={LANE - 16} width="4" height="32" rx="1" />
        {:else if slot.char === '_' && slot.index === 0}
          <line class="sustain" x1={sx - 6} x2={x(sustainEnd(b, k)) - 4} y1={LANE} y2={LANE} />
        {/if}
        {#if showPicking}
          <text class="pick" class:on={slot.char === 'x'} x={sx} y="18">
            {slot.pick === 'D' ? '↓' : '↑'}
          </text>
        {/if}
        {#if showCounting}
          <text class="count" class:on={slot.char === 'x'} x={sx} y={H - 12}>{syllables[i]}</text>
        {/if}
        {#if ni !== undefined && hits.has(ni)}
          {@const d = hits.get(ni)!}
          <circle class="hit {tone(d)}" cx={sx + dx(d)} cy={LANE} r="7" />
        {:else if ni !== undefined && missed.has(ni)}
          <circle class="miss" cx={sx} cy={LANE} r="7" />
        {/if}
      {/each}

      {#each extras.filter((q) => q >= b.index * ex.barLength && q < (b.index + 1) * ex.barLength) as q, j (j)}
        {@const ex0 = x(q - b.index * ex.barLength)}
        <path class="extra" d="M{ex0 - 5} {LANE - 5} l10 10 m0 -10 l-10 10" />
      {/each}

      {#if cursor !== null && cursor >= b.index * ex.barLength && cursor < (b.index + 1) * ex.barLength}
        {@const cx = x(cursor - b.index * ex.barLength)}
        <line class="cursor" x1={cx} x2={cx} y1={LANE - 30} y2={LANE + 30} />
      {/if}
    </svg>
  {/each}
</div>

<style>
  .lane {
    display: grid;
    grid-template-columns: repeat(var(--per-row), 1fr);
    gap: 0.5rem 1.25rem;
  }
  svg {
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .bar-no {
    font-size: 11px;
    fill: var(--ink-2);
  }
  .base {
    stroke: var(--rule);
    stroke-width: 1;
  }
  .beat {
    stroke: var(--rule);
    stroke-width: 1.5;
  }
  .beat.end {
    stroke: var(--ink-2);
  }
  .sustain {
    stroke: var(--ink);
    stroke-width: 3;
    opacity: 0.18;
    stroke-linecap: round;
  }
  .note {
    fill: var(--ink);
  }
  .pick,
  .count {
    text-anchor: middle;
    fill: var(--ink-2);
    opacity: 0.55;
  }
  .pick {
    font-size: 14px;
  }
  .count {
    font-size: 15px;
  }
  .pick.on,
  .count.on {
    fill: var(--ink);
    opacity: 1;
    font-weight: 650;
  }
  .hit {
    stroke: var(--paper);
    stroke-width: 2;
  }
  .hit.on {
    fill: var(--clean);
  }
  .hit.early {
    fill: var(--early);
  }
  .hit.late {
    fill: var(--late);
  }
  .miss {
    fill: none;
    stroke: var(--miss);
    stroke-width: 2;
    stroke-dasharray: 3 3;
  }
  .extra {
    stroke: var(--ink-2);
    stroke-width: 2;
  }
  .cursor {
    stroke: var(--early);
    stroke-width: 2;
  }
</style>
