<script lang="ts" module>
  export interface LinePoint {
    day: string;
    y: number | null;
  }
</script>

<script lang="ts">
  import { daysBetween } from '../../../core/util/date';
  import { linear, niceTicks, shortDay } from '../../lib/chartScale';

  interface Props {
    title: string;
    points: LinePoint[];
    format: (y: number) => string;
    reference?: { value: number; label: string } | null;
    /** signed values: dots show early (below zero) and late (above). */
    polarity?: boolean;
    table?: boolean;
    height?: number;
  }
  let {
    title,
    points,
    format,
    reference = null,
    polarity = false,
    table = false,
    height = 180,
  }: Props = $props();

  const PAD = { top: 16, right: 16, bottom: 26, left: 40 };
  let width = $state(600);
  let active = $state<number | null>(null);

  const defined = $derived(points.filter((p): p is { day: string; y: number } => p.y !== null));
  const first = $derived(points[0]?.day ?? '');
  const span = $derived(Math.max(1, daysBetween(first, points.at(-1)?.day ?? first)));
  const yTicks = $derived.by(() => {
    const ys = defined.map((p) => p.y);
    if (reference) ys.push(reference.value);
    if (polarity) {
      const m = Math.max(10, ...ys.map(Math.abs));
      return niceTicks(-m, m, 4);
    }
    return niceTicks(Math.min(...ys), Math.max(...ys), 4);
  });
  const x = $derived((day: string) =>
    linear(0, span, PAD.left, width - PAD.right)(daysBetween(first, day)),
  );
  const y = $derived(linear(yTicks[0]!, yTicks.at(-1)!, height - PAD.bottom, PAD.top));
  const path = $derived(defined.map((p, i) => `${i ? 'L' : 'M'}${x(p.day)},${y(p.y)}`).join(''));
  const tone = (v: number) => (!polarity || Math.abs(v) < 3 ? 'flat' : v < 0 ? 'early' : 'late');
  const hit = $derived(active === null ? null : defined[active]);

  function nearest(e: PointerEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    let best = 0;
    defined.forEach((p, i) => {
      if (Math.abs(x(p.day) - px) < Math.abs(x(defined[best]!.day) - px)) best = i;
    });
    active = defined.length ? best : null;
  }

  function onKey(e: KeyboardEvent) {
    if (!defined.length) return;
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    active = Math.min(defined.length - 1, Math.max(0, (active ?? defined.length - 1) + step));
  }
</script>

{#if table}
  <table class="data">
    <caption class="sr">{title}</caption>
    <thead><tr><th>Day</th><th>Value</th></tr></thead>
    <tbody>
      {#each points as p (p.day)}
        <tr><td>{shortDay(p.day)}</td><td>{p.y === null ? 'None' : format(p.y)}</td></tr>
      {/each}
    </tbody>
  </table>
{:else}
  <div
    class="chart"
    bind:clientWidth={width}
    role="slider"
    tabindex="0"
    aria-label="{title}. Arrow keys move between days."
    aria-valuemin={0}
    aria-valuemax={Math.max(0, defined.length - 1)}
    aria-valuenow={active ?? Math.max(0, defined.length - 1)}
    aria-valuetext={hit ? `${shortDay(hit.day)}: ${format(hit.y)}` : 'No data'}
    onpointermove={nearest}
    onpointerleave={() => (active = null)}
    onfocus={() => (active = defined.length - 1)}
    onblur={() => (active = null)}
    onkeydown={onKey}
  >
    <svg {width} {height} aria-hidden="true">
      {#each yTicks as t (t)}
        <line
          class="grid"
          class:zero={polarity && t === 0}
          x1={PAD.left}
          x2={width - PAD.right}
          y1={y(t)}
          y2={y(t)}
        />
        <text class="tick" x={PAD.left - 8} y={y(t) + 4} text-anchor="end">{t}</text>
      {/each}
      {#if polarity}
        <text class="zone" x={PAD.left + 6} y={y(0) - 6}>Late</text>
        <text class="zone" x={PAD.left + 6} y={y(0) + 16}>Early</text>
      {/if}
      {#if reference}
        <line
          class="ref"
          x1={PAD.left}
          x2={width - PAD.right}
          y1={y(reference.value)}
          y2={y(reference.value)}
        />
        <text class="zone" x={width - PAD.right} y={y(reference.value) - 6} text-anchor="end">
          {reference.label}
        </text>
      {/if}
      {#if first}
        <text class="tick" x={PAD.left} y={height - 6}>{shortDay(first)}</text>
        {#if span > 1}
          <text class="tick" x={width - PAD.right} y={height - 6} text-anchor="end">
            {shortDay(points.at(-1)!.day)}
          </text>
        {/if}
      {/if}
      <path class="line" class:muted={polarity} d={path} />
      {#if hit}
        <line class="cross" x1={x(hit.day)} x2={x(hit.day)} y1={PAD.top} y2={height - PAD.bottom} />
      {/if}
      {#each defined as p, i (p.day)}
        <circle class="dot {tone(p.y)}" class:on={i === active} cx={x(p.day)} cy={y(p.y)} r="4" />
      {/each}
    </svg>
    {#if hit}
      <div class="tip" style:left="{Math.min(x(hit.day), width - 120)}px">
        <strong>{format(hit.y)}</strong>
        <span>{shortDay(hit.day)}</span>
      </div>
    {/if}
  </div>
{/if}

<style>
  .chart {
    position: relative;
    min-width: 0;
  }
  svg {
    display: block;
    overflow: visible;
  }
  .chart:focus-visible {
    outline: 2px solid var(--needle);
    outline-offset: 4px;
  }
  .grid {
    stroke: var(--line);
    stroke-width: 1;
  }
  .grid.zero {
    stroke: var(--line);
  }
  .tick,
  .zone {
    font-size: 12px;
    /* a paper-colored halo keeps labels readable where they cross data. */
    paint-order: stroke;
    stroke: var(--paper);
    stroke-width: 3px;
    stroke-linejoin: round;
    fill: var(--ink-soft);
    font-variant-numeric: tabular-nums;
  }
  .ref {
    stroke: var(--ink-soft);
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }
  .line {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .line.muted {
    stroke: var(--line);
  }
  .cross {
    stroke: var(--ink-soft);
    stroke-width: 1;
  }
  .dot {
    fill: var(--ink);
    stroke: var(--paper);
    stroke-width: 2;
  }
  .dot.early {
    fill: var(--early);
  }
  .dot.late {
    fill: var(--late);
  }
  .dot.flat {
    fill: var(--ink);
  }
  .dot.on {
    r: 6;
  }
  .tip {
    position: absolute;
    top: 0;
    display: grid;
    padding: 0.3rem 0.55rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    font-size: var(--t-14);
    pointer-events: none;
    transform: translateX(8px);
  }
  .tip span {
    color: var(--ink-soft);
  }
</style>
