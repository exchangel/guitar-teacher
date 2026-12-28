<script lang="ts">
  import { onMount } from 'svelte';
  import {
    BEATS_PER_BAR,
    NOTES_PER_BAR,
    NOTES_PER_BEAT,
    type TabNote,
  } from '../../core/session/warmup';
  import { GLYPH, loadMusicFont } from '../lib/musicFont';

  interface Props {
    notes: TabNote[];
    /** open-string names, lowest first. */
    strings: string[];
    /** note being played now, or null. */
    current?: number | null;
  }
  let { notes, strings, current = null }: Props = $props();

  let ready = $state(false);
  let room = $state(window.innerWidth);
  onMount(() => void loadMusicFont().then(() => (ready = true)));

  const GAP = 14;
  const TOP = 32;
  const LEFT = 26;
  const STEP = 26;
  /** drawn at one size, whatever the row length, so the page fits one screen. */
  const SCALE = 1.36;

  const barW = NOTES_PER_BAR * STEP + 14;
  const barCount = $derived(notes.length / NOTES_PER_BAR);
  const perLine = $derived(room < 600 ? 1 : barCount % 3 === 0 ? 3 : 2);
  const width = $derived(LEFT + perLine * barW);
  const height = TOP + GAP * 5 + 44;
  const rows = $derived.by(() => {
    const out: { start: number; notes: TabNote[] }[] = [];
    const perRow = NOTES_PER_BAR * perLine;
    for (let i = 0; i < notes.length; i += perRow) {
      out.push({ start: i, notes: notes.slice(i, i + perRow) });
    }
    return out;
  });
  const y = (string: number) => TOP + (strings.length - 1 - string) * GAP;
  const x = (k: number) => {
    const bar = Math.floor(k / NOTES_PER_BAR);
    return LEFT + bar * barW + 14 + (k % NOTES_PER_BAR) * STEP;
  };
  /** "1 + 2 +": the number falls on the click, the + halfway to the next. */
  const count = (k: number) =>
    k % NOTES_PER_BEAT ? '+' : String(((k / NOTES_PER_BEAT) % BEATS_PER_BAR) + 1);
  const above = (n: TabNote) => y(n.string) - 9;
  const name = (i: number) =>
    i === strings.length - 1 && strings[i] === strings[0] ? strings[i]!.toLowerCase() : strings[i];
</script>

<div class="tab" class:ready bind:clientWidth={room}>
  {#each rows as row, r (r)}
    {@const bars = Math.ceil(row.notes.length / NOTES_PER_BAR)}
    <svg
      viewBox="0 0 {width} {height}"
      style:max-width="{width * SCALE}px"
      role="img"
      aria-label="Tab, line {r + 1}"
    >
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
          {#if n.slur}
            <path
              class="slur"
              d="M{x(k - 1)},{above(n)} Q{(x(k - 1) + x(k)) / 2},{above(n) - 9} {x(k)},{above(n)}"
            />
            <text class="count" x={x(k)} y="14">{n.slur}</text>
          {:else}
            <text class="m" x={x(k)} y="14">{i % 2 === 0 ? GLYPH.downStroke : GLYPH.upStroke}</text>
          {/if}
          {#if n.chord}<text class="chord" x={x(k) - 8} y={height - 22}>{n.chord}</text>{/if}
          <text class="count" class:off={k % NOTES_PER_BEAT} x={x(k)} y={height - 6}>
            {count(k)}
          </text>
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
    stroke: var(--ink-soft);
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
    fill: var(--ink-soft);
  }
  .count {
    text-anchor: middle;
  }
  .count.off {
    opacity: 0.6;
  }
  .chord {
    font-size: 12px;
    font-weight: 500;
    fill: var(--ink);
  }
  .slur {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.2;
  }
  .bg {
    fill: var(--paper);
  }
  .fret {
    font-size: 13px;
    font-weight: 500;
    text-anchor: middle;
    fill: var(--ink);
  }
  .m {
    font-family: 'Music Glyphs';
    font-size: 22px;
    text-anchor: middle;
    fill: var(--ink-soft);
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
