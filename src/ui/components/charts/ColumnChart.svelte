<script lang="ts">
  import { linear, niceTicks } from '../../lib/chartScale';

  interface Props {
    title: string;
    columns: { label: string; value: number }[];
    format: (v: number) => string;
    table?: boolean;
    height?: number;
  }
  let { title, columns, format, table = false, height = 160 }: Props = $props();

  const PAD = { top: 22, right: 8, bottom: 24, left: 40 };
  let width = $state(600);
  let active = $state<number | null>(null);

  const ticks = $derived(niceTicks(0, Math.max(1, ...columns.map((c) => c.value)), 3));
  const y = $derived(linear(0, ticks.at(-1)!, height - PAD.bottom, PAD.top));
  const band = $derived((width - PAD.left - PAD.right) / Math.max(1, columns.length));
  const barW = $derived(Math.min(24, band * 0.6));
  const cx = (i: number) => PAD.left + band * (i + 0.5);
  const last = $derived(columns.length - 1);
  const shown = $derived(active ?? last);

  function hover(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - PAD.left) / band);
    active = i >= 0 && i <= last ? i : null;
  }

  function onKey(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    active = Math.min(last, Math.max(0, shown + step));
  }

  /** column with a 4px rounded top and a square base. */
  function bar(i: number, v: number): string {
    const x0 = cx(i) - barW / 2;
    const top = y(v);
    const base = y(0);
    const r = Math.min(4, (base - top) / 2, barW / 2);
    if (base - top < 0.5) return '';
    return `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + barW - r}Q${x0 + barW},${top} ${x0 + barW},${top + r}V${base}Z`;
  }
</script>

{#if table}
  <table class="data">
    <caption class="sr">{title}</caption>
    <thead><tr><th>Week of</th><th>Value</th></tr></thead>
    <tbody>
      {#each columns as c (c.label)}<tr><td>{c.label}</td><td>{format(c.value)}</td></tr>{/each}
    </tbody>
  </table>
{:else}
  <div
    class="chart"
    bind:clientWidth={width}
    role="slider"
    tabindex="0"
    aria-label="{title}. Arrow keys move between columns."
    aria-valuemin={0}
    aria-valuemax={last}
    aria-valuenow={shown}
    aria-valuetext={columns[shown]
      ? `${columns[shown].label}: ${format(columns[shown].value)}`
      : 'No data'}
    onpointermove={hover}
    onpointerleave={() => (active = null)}
    onblur={() => (active = null)}
    onkeydown={onKey}
  >
    <svg {width} {height} aria-hidden="true">
      {#each ticks as t (t)}
        <line class="grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
        <text class="tick" x={PAD.left - 8} y={y(t) + 4} text-anchor="end">{t}</text>
      {/each}
      {#each columns as c, i (c.label)}
        <path class="col" class:now={i === last} class:on={i === active} d={bar(i, c.value)} />
        <text class="tick" x={cx(i)} y={height - 6} text-anchor="middle">{c.label}</text>
      {/each}
      {#if columns[shown]}
        <text class="cap" x={cx(shown)} y={y(columns[shown].value) - 6} text-anchor="middle">
          {format(columns[shown].value)}
        </text>
      {/if}
    </svg>
  </div>
{/if}

<style>
  svg {
    display: block;
  }
  .grid {
    stroke: var(--line);
  }
  .tick {
    font-size: 12px;
    fill: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  .cap {
    font-size: 13px;
    font-weight: 500;
    fill: var(--ink);
  }
  .col {
    fill: var(--ink-soft);
    opacity: 0.55;
  }
  .col.now {
    fill: var(--ink);
    opacity: 1;
  }
  .col.on {
    opacity: 0.85;
  }
  .chart:focus-visible {
    outline: 2px solid var(--needle);
    outline-offset: 4px;
  }
</style>
