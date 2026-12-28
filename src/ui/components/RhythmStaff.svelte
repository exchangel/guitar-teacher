<script lang="ts">
  import { onMount } from 'svelte';
  import type { Exercise, Expanded } from '../../core/rhythm/exercise';
  import { timeSignature, getMeter } from '../../core/rhythm/meter';
  import { notate, secondaryBeams, type NoteSymbol } from '../../core/rhythm/notation';
  import { GLYPH, loadMusicFont, timeSigGlyphs } from '../lib/musicFont';
  import { HEAD, SP, Y, staffLayout, stemX, tiePath, tiesOf } from '../lib/staffLayout';

  interface Props {
    ex: Exercise;
    expanded: Expanded;
    /** per slot (same order as expanded.slots). */
    syllables: string[];
    windowSec: number;
    /** note index → deviation in seconds */
    hits: Map<number, number>;
    missed?: Set<number>;
    /** extra onsets, in quarter notes from the start. */
    extras?: number[];
    cursor?: number | null;
    showCounting?: boolean;
    showPicking?: boolean;
    /** deviation shown as on time (ms). */
    tolerance?: number;
  }

  let {
    ex,
    expanded,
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

  let ready = $state(false);
  let width = $state(window.innerWidth);
  onMount(() => void loadMusicFont().then(() => (ready = true)));

  const bars = $derived(notate(ex));
  const bl = $derived(expanded.barLength);
  const l = $derived(staffLayout(bl, bars.length, width < 600));
  const ties = $derived(tiesOf(bars, l));
  const sig = $derived(timeSignature(getMeter(ex.meterId)));
  const slotIndex = $derived(new Map(expanded.slots.map((s, i) => [s, i])));

  const REST: Record<number, string> = {
    1: GLYPH.restWhole,
    2: GLYPH.restHalf,
    4: GLYPH.restQuarter,
    8: GLYPH.rest8th,
    16: GLYPH.rest16th,
  };
  const head = (s: NoteSymbol) =>
    s.value === 1 ? GLYPH.noteWhole : s.value === 2 ? GLYPH.noteHalf : GLYPH.noteBlack;
  // a shift equal to the scoring window lands half a 16th away.
  const dx = (dev: number) => Math.max(-1, Math.min(1, dev / windowSec)) * 14;
  const tone = (dev: number) =>
    Math.abs(dev * 1000) <= tolerance ? 'on' : dev < 0 ? 'early' : 'late';
  const beamed = (b: number) => new Set(bars[b]!.beams.flat());
  const inBar = (q: number, b: number) => q >= b * bl && q < (b + 1) * bl;
  const rowEnd = (row: number[]) => l.barX(row.at(-1)!) + l.barWidth;
</script>

<div class="staff" class:ready bind:clientWidth={width}>
  {#each l.rows as row, r (r)}
    <svg
      viewBox="0 0 {l.width} {Y.height}"
      role="img"
      aria-label="Bars {row[0]! + 1} to {row.at(-1)! + 1} in standard notation"
    >
      {#each [0, 1, 2, 3, 4] as i (i)}
        <line
          class="line"
          x1="4"
          x2={rowEnd(row)}
          y1={Y.staffTop + i * SP}
          y2={Y.staffTop + i * SP}
        />
      {/each}
      <text class="m" x="12" y={Y.middle}>{GLYPH.percussionClef}</text>
      {#if r === 0}
        <text class="m mid" x="37" y={Y.middle - SP}>{timeSigGlyphs(sig[0])}</text>
        <text class="m mid" x="37" y={Y.middle + SP}>{timeSigGlyphs(sig[1])}</text>
      {/if}

      {#each row as b (b)}
        {@const nb = bars[b]!}
        {@const end = l.barX(b) + l.barWidth}
        {@const last = b === bars.length - 1}
        <text class="bar-no" x={l.barX(b) + 2} y={Y.staffTop - 8}>{b + 1}</text>
        <line
          class="barline"
          x1={end - (last ? 5 : 0)}
          x2={end - (last ? 5 : 0)}
          y1={Y.staffTop}
          y2={Y.staffBottom}
        />
        {#if last}<rect class="ink" x={end - 3} y={Y.staffTop} width="3" height={SP * 4} />{/if}

        {#each nb.symbols as s, i (i)}
          {@const x = s.barRest ? l.barX(b) + l.barWidth / 2 : l.x(b, s.start)}
          {#if s.kind === 'rest'}
            <text class="m mid" {x} y={s.value === 1 ? Y.middle - SP : Y.middle}>
              {REST[s.value]}
            </text>
            {#if s.dotted}<text class="m" x={x + 7} y={Y.note}>{GLYPH.dot}</text>{/if}
          {:else}
            <text class="m mid" {x} y={Y.note}>{head(s)}</text>
            {#if s.dotted}<text class="m" x={x + HEAD + 3} y={Y.note}>{GLYPH.dot}</text>{/if}
            {#if s.value > 1}
              <line class="stem" x1={stemX(x)} x2={stemX(x)} y1={Y.note - 1} y2={Y.stemTop} />
            {/if}
            {#if s.value >= 8 && !beamed(b).has(i)}
              <text class="m" x={stemX(x) - 0.6} y={Y.stemTop}>
                {s.value === 8 ? GLYPH.flag8thUp : GLYPH.flag16thUp}
              </text>
            {/if}
          {/if}
        {/each}

        {#each nb.beams as beam, k (k)}
          {@const xs = beam.map((i) => stemX(l.x(b, nb.symbols[i]!.start)))}
          <rect
            class="ink"
            x={xs[0]! - 0.6}
            y={Y.stemTop}
            width={xs.at(-1)! - xs[0]! + 1.2}
            height="4"
          />
          {#each secondaryBeams(beam.map((i) => nb.symbols[i]!.value)) as sb, j (j)}
            {@const x1 =
              sb.kind === 'full' ? xs[sb.from]! : sb.dir > 0 ? xs[sb.at]! : xs[sb.at]! - 9}
            {@const x2 = sb.kind === 'full' ? xs[sb.to]! : x1 + 9}
            <rect class="ink" x={x1 - 0.6} y={Y.stemTop + 6} width={x2 - x1 + 1.2} height="4" />
          {/each}
        {/each}

        {#each nb.triplets as t, k (k)}
          {@const x1 = l.x(b, t.start) - HEAD}
          {@const x2 = stemX(l.x(b, t.end - 1 / 3)) + 1}
          {@const cx = (x1 + x2) / 2}
          <path
            class="bracket"
            d="M{x1} {Y.tuplet + 4} v-4 H{cx - 7} M{cx + 7} {Y.tuplet} H{x2} v4"
          />
          <text class="tuplet" x={cx} y={Y.tuplet + 4}>3</text>
        {/each}

        <line class="strip" x1={l.barX(b) + 8} x2={end - 6} y1={Y.strip} y2={Y.strip} />
        {#each expanded.slots.filter((s) => s.bar === b && s.onMotion) as slot (slotIndex.get(slot))}
          {@const x = l.x(b, slot.qInBar)}
          {@const ni = slot.char === 'x' ? expanded.notes.indexOf(slot) : -1}
          {#if showCounting}
            <text class="count" class:on={slot.char === 'x'} {x} y={Y.count}>
              {syllables[slotIndex.get(slot)!]}
            </text>
          {/if}
          {#if ni >= 0}
            <line class="tick" x1={x} x2={x} y1={Y.strip - 5} y2={Y.strip + 5} />
            {#if showPicking}
              <text class="m pick mid" {x} y={Y.pick}>
                {slot.pick === 'D' ? GLYPH.downStroke : GLYPH.upStroke}
              </text>
            {/if}
            {#if hits.has(ni)}
              {@const d = hits.get(ni)!}
              <circle class="hit {tone(d)}" cx={x + dx(d)} cy={Y.strip} r="6.5" />
            {:else if missed.has(ni)}
              <circle class="miss" cx={x} cy={Y.strip} r="6.5" />
            {/if}
          {/if}
        {/each}
        {#each extras.filter((q) => inBar(q, b)) as q, j (j)}
          {@const x = l.x(b, q - b * bl)}
          <path class="extra" d="M{x - 5} {Y.strip - 5} l10 10 m0 -10 l-10 10" />
        {/each}
        {#if cursor !== null && inBar(cursor, b)}
          {@const x = l.x(b, cursor - b * bl)}
          <line class="cursor" x1={x} x2={x} y1={Y.staffTop - 6} y2={Y.strip + 10} />
        {/if}
      {/each}

      {#each ties.filter((t) => t.row === r) as t, k (k)}
        <path class="tie" d={tiePath(t)} />
      {/each}
    </svg>
  {/each}
</div>

<style>
  .staff {
    display: grid;
    gap: 0.25rem;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .staff.ready {
    opacity: 1;
  }
  svg {
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .m {
    font-family: 'Music Glyphs';
    font-size: 32px;
    fill: var(--ink);
  }
  .mid {
    text-anchor: middle;
  }
  .pick {
    font-size: 26px;
  }
  .line,
  .barline,
  .stem {
    stroke: var(--ink);
  }
  .line {
    stroke-width: 1;
    opacity: 0.55;
  }
  .barline {
    stroke-width: 1.2;
  }
  .stem {
    stroke-width: 1.1;
  }
  .ink {
    fill: var(--ink);
  }
  .bracket,
  .tie {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.2;
  }
  .tuplet {
    font-size: 12px;
    font-style: italic;
    font-weight: 500;
    text-anchor: middle;
    fill: var(--ink);
  }
  .bar-no {
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .strip,
  .tick {
    stroke: var(--line);
    stroke-width: 1.5;
  }
  .count {
    font-size: 15px;
    text-anchor: middle;
    fill: var(--ink-soft);
    opacity: 0.6;
  }
  .count.on {
    fill: var(--ink);
    opacity: 1;
    font-weight: 500;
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
    stroke: var(--warn);
    stroke-width: 2;
    stroke-dasharray: 3 3;
  }
  .extra {
    stroke: var(--ink-soft);
    stroke-width: 2;
  }
  .cursor {
    stroke: var(--early);
    stroke-width: 2;
  }
</style>
