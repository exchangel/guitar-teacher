<script lang="ts" module>
  export interface Mark {
    string: number;
    fret: number;
    label: string;
    kind: 'root' | 'tone' | 'scale' | 'dim' | 'hit' | 'miss';
    ring?: boolean;
  }
</script>

<script lang="ts">
  import type { Tuning } from '../../core/theory/fretboard';
  import { Note } from 'tonal';

  interface Props {
    tuning: Tuning;
    frets: number;
    capo?: number;
    marks: Mark[];
    /** highlighted fret range (region lock). */
    range?: [number, number] | null;
    /** a string to pick out (a drill asking about it); the others dim. */
    focusString?: number | null;
    onpick?: (string: number, fret: number) => void;
  }
  let {
    tuning,
    frets,
    capo = 0,
    marks,
    range = null,
    focusString = null,
    onpick,
  }: Props = $props();

  const W = 1000;
  /** string names sit in a gutter left of the open-string column. */
  const GUTTER = 22;
  const OPEN = GUTTER + 42;
  const TOP = 22;
  const GAP = 30;
  const n = $derived(tuning.strings.length);
  const H = $derived(TOP * 2 + GAP * (n - 1));
  // fret spacing shrinks up the neck like a real guitar (scaled to fit).
  const wire = $derived.by(() => {
    const raw = Array.from({ length: frets + 1 }, (_, f) => 1 - 2 ** (-f / 12));
    const scale = (W - OPEN - 10) / raw[frets]!;
    return raw.map((r) => OPEN + r * scale);
  });
  const fx = (f: number) => (f === 0 ? (GUTTER + OPEN) / 2 : (wire[f - 1]! + wire[f]!) / 2);
  const sy = (s: number) => TOP + (n - 1 - s) * GAP;
  const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
  /** guitarists write the top string in lower case when both E strings share a name. */
  const openName = (i: number) => {
    const name = Note.pitchClass(tuning.strings[i] ?? '');
    const lowest = Note.pitchClass(tuning.strings[0] ?? '');
    return i === n - 1 && i > 0 && name === lowest ? name.toLowerCase() : name;
  };
</script>

<div class="scroll">
  <svg viewBox="0 0 {W} {H + 18}" class="board" role="img" aria-label="Fretboard">
    <rect
      class="wood"
      x={OPEN}
      y={TOP - 10}
      width={wire[frets]! - OPEN}
      height={GAP * (n - 1) + 20}
      rx="2"
    />
    {#if range}
      <rect
        class="range"
        x={range[0] === 0 ? OPEN : wire[range[0] - 1]}
        y={TOP - 12}
        width={wire[range[1]]! - (range[0] === 0 ? OPEN : wire[range[0] - 1]!)}
        height={GAP * (n - 1) + 24}
      />
    {/if}
    {#each INLAYS.filter((f) => f <= frets) as f (f)}
      <circle class="inlay" cx={fx(f)} cy={TOP + (GAP * (n - 1)) / 2} r="6" />
    {/each}
    {#if frets >= 12}
      <circle class="inlay" cx={fx(12)} cy={TOP + GAP * 1.5} r="6" />
      <circle class="inlay" cx={fx(12)} cy={TOP + GAP * (n - 2.5)} r="6" />
    {/if}
    <line class="nut" x1={OPEN} x2={OPEN} y1={TOP - 10} y2={TOP + GAP * (n - 1) + 10} />
    {#each wire.slice(1) as x, i (i)}
      <line class="fret" x1={x} x2={x} y1={TOP - 10} y2={TOP + GAP * (n - 1) + 10} />
      {#if [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(i + 1)}
        <text class="fret-no" x={fx(i + 1)} y={H + 14}>{i + 1}</text>
      {/if}
    {/each}
    {#if capo > 0}
      <rect
        class="capo"
        x={wire[capo - 1]! + 3}
        y={TOP - 14}
        width="8"
        height={GAP * (n - 1) + 28}
        rx="3"
      />
    {/if}
    {#each tuning.strings as _, i (i)}
      <line
        class="string"
        class:focus={focusString === i}
        class:faded={focusString !== null && focusString !== i}
        x1={OPEN}
        x2={wire[frets]}
        y1={sy(i)}
        y2={sy(i)}
        style:stroke-width={1 + (n - 1 - i) * 0.35}
      />
      <text class="open" class:focus={focusString === i} x="4" y={sy(i) + 5}>{openName(i)}</text>
    {/each}

    {#if onpick}
      {#each tuning.strings as _, s (s)}
        {#each Array(frets + 1) as __, f (f)}
          <rect
            class="hitbox"
            x={f === 0 ? GUTTER : wire[f - 1]}
            y={sy(s) - GAP / 2}
            width={f === 0 ? OPEN - GUTTER : wire[f]! - wire[f - 1]!}
            height={GAP}
            role="button"
            tabindex="-1"
            aria-label="String {n - s}, fret {f}"
            onclick={() => onpick(s, f)}
            onkeydown={() => {}}
          />
        {/each}
      {/each}
    {/if}

    {#each marks as m (`${m.string}:${m.fret}:${m.kind}`)}
      <g
        class="mark {m.kind}"
        class:ring={m.ring}
        transform="translate({fx(m.fret)} {sy(m.string)})"
      >
        <circle r="11" />
        {#if m.label}<text y="4.5">{m.label}</text>{/if}
      </g>
    {/each}
  </svg>
</div>

<style>
  /* narrow screens scroll the neck instead of shrinking it past reading size. */
  .scroll {
    overflow-x: auto;
  }
  .board {
    display: block;
    width: 100%;
    min-width: 42rem;
    height: auto;
    user-select: none;
  }
  .wood {
    fill: var(--rosewood);
  }
  .range {
    fill: none;
    stroke: var(--late);
    stroke-width: 2;
    stroke-dasharray: 6 4;
  }
  .inlay {
    fill: var(--pearl);
    opacity: 0.55;
  }
  .nut {
    stroke: var(--pearl);
    stroke-width: 6;
  }
  .fret {
    stroke: var(--nickel);
    stroke-width: 2.5;
  }
  .fret-no,
  .open {
    font-size: 13px;
    fill: var(--ink-soft);
    text-anchor: middle;
  }
  .open {
    text-anchor: start;
  }
  .capo {
    fill: var(--ink);
    opacity: 0.85;
  }
  .string {
    stroke: #d9d4c7;
  }
  .string.focus {
    stroke: #fff6dc;
    filter: drop-shadow(0 0 3px rgba(255, 230, 160, 0.8));
  }
  .string.faded {
    opacity: 0.45;
  }
  .open.focus {
    fill: var(--ink);
    font-weight: 500;
  }
  .hitbox {
    fill: transparent;
    cursor: pointer;
  }
  .mark {
    pointer-events: none;
  }
  .mark text {
    font-size: 12px;
    font-weight: 500;
    text-anchor: middle;
  }
  .mark circle {
    stroke: var(--rosewood);
    stroke-width: 1.5;
  }
  .root circle {
    fill: var(--late);
  }
  .tone circle {
    fill: var(--early);
  }
  .root text,
  .tone text,
  .hit text,
  .miss text {
    fill: #fff;
  }
  .scale circle {
    fill: var(--pearl);
  }
  .scale text,
  .dim text {
    fill: #2a1d18;
  }
  .dim circle {
    fill: var(--pearl);
    opacity: 0.35;
  }
  .hit circle {
    fill: var(--clean);
  }
  .miss circle {
    fill: var(--warn);
  }
  .ring circle {
    stroke: var(--late);
    stroke-width: 3.5;
  }
</style>
