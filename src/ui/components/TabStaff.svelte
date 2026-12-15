<script lang="ts">
  import { onMount } from 'svelte';
  import type { TabNote } from '../../core/session/warmup';
  import { GLYPH, loadMusicFont } from '../lib/musicFont';

  interface Props {
    notes: TabNote[];
    /** Open-string names, lowest first. */
    strings: string[];
    /** Notes per metronome click. */
    perBeat: number;
    /** Note being played now, or null. */
    current?: number | null;
  }
  let { notes, strings, perBeat, current = null }: Props = $props();

  let ready = $state(false);
  onMount(() => void loadMusicFont().then(() => (ready = true)));

  const BEATS = 4;
  const GAP = 14;
  const TOP = 30;
  const LEFT = 26;
  const STEP = 26;
  const BARS_PER_ROW = 2;

  const perBar = $derived(BEATS * perBeat);
  const barW = $derived(perBar * STEP + 14);
  const width = $derived(LEFT + BARS_PER_ROW * barW);
  const height = TOP + GAP * 5 + 34;
  const rows = $derived.by(() => {
    const out: { start: number; notes: TabNote[] }[] = [];
    const perRow = perBar * BARS_PER_ROW;
    for (let i = 0; i < notes.length; i += perRow) {
      out.push({ start: i, notes: notes.slice(i, i + perRow) });
    }
    return out;
  });
  const y = (string: number) => TOP + (strings.length - 1 - string) * GAP;
  const x = (k: number) => {
    const bar = Math.floor(k / perBar);
    return LEFT + bar * barW + 14 + (k % perBar) * STEP;
  };
  const name = (i: number) =>
    i === strings.length - 1 && strings[i] === strings[0] ? strings[i]!.toLowerCase() : strings[i];
</script>

<div class="tab" class:ready>
  {#each rows as row, r (r)}
    {@const bars = Math.ceil(row.notes.length / perBar)}
    <svg viewBox="0 0 {width} {height}" role="img" aria-label="Tab, line {r + 1}">
      {#each strings as _, s (s)}
        <line class="line" x1={LEFT - 4} x2={LEFT + bars * barW} y1={y(s)} y2={y(s)} />
        <text class="name" x="4" y={y(s) + 4}>{name(s)}</text>
      {/each}
      {#each Array(bars + 1) as _, b (b)}
        <line
          class="bar"
          x1={LEFT + b * barW}
          x2={LEFT + b * barW}
          y1={y(strings.length - 1)}
          y2={y(0)}
        />
      {/each}
      {#each row.notes as n, k (k)}
        {@const i = row.start + k}
        <g class:now={current === i}>
          <rect class="bg" x={x(k) - 8} y={y(n.string) - 8} width="16" height="16" rx="3" />
          <text class="fret" x={x(k)} y={y(n.string) + 4.5}>{n.fret}</text>
          <text class="m" x={x(k)} y="14">{i % 2 === 0 ? GLYPH.downStroke : GLYPH.upStroke}</text>
          {#if k % perBeat === 0}
            <text class="count" x={x(k)} y={height - 6}>{((k / perBeat) % BEATS) + 1}</text>
          {/if}
        </g>
      {/each}
    </svg>
  {/each}
</div>

<style>
  .tab {
    display: grid;
    gap: 0.5rem;
    opacity: 0;
  }
  .tab.ready {
    opacity: 1;
  }
  svg {
    width: 100%;
    height: auto;
  }
  .line {
    stroke: var(--ink-2);
    stroke-width: 1;
    opacity: 0.6;
  }
  .bar {
    stroke: var(--ink);
    stroke-width: 1.2;
  }
  .name,
  .count {
    font-size: 11px;
    fill: var(--ink-2);
  }
  .count {
    text-anchor: middle;
  }
  .bg {
    fill: var(--paper);
  }
  .fret {
    font-size: 13px;
    font-weight: 650;
    text-anchor: middle;
    fill: var(--ink);
  }
  .m {
    font-family: 'Music Glyphs';
    font-size: 22px;
    text-anchor: middle;
    fill: var(--ink-2);
  }
  .now .bg {
    fill: var(--early);
  }
  .now .fret {
    fill: #fff;
  }
  .now .m {
    fill: var(--ink);
  }
</style>
