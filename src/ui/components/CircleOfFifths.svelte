<script lang="ts">
  import { CIRCLE_MAJOR, CIRCLE_MINOR, circleInfo, signatureLabel } from '../../core/theory/circle';
  import type { KeyMode } from '../../core/theory/keys';
  import { prettyNote } from '../lib/format';

  interface Props {
    index: number;
    mode: KeyMode;
    onselect: (index: number, mode: KeyMode) => void;
  }
  let { index, mode, onselect }: Props = $props();

  const C = 150;
  const info = $derived(circleInfo(index));
  const point = (i: number, r: number) => {
    const a = ((i * 30 - 90) * Math.PI) / 180;
    return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
  };
  const neighbor = (i: number) => i === (index + 1) % 12 || i === (index + 11) % 12;
</script>

<svg viewBox="0 0 300 300" class="circle" role="group" aria-label="Circle of fifths">
  <circle class="ring" cx={C} cy={C} r="132" />
  <circle class="ring" cx={C} cy={C} r="88" />
  {#each CIRCLE_MAJOR as key, i (key)}
    {@const [x, y] = point(i, 112)}
    {@const [mx, my] = point(i, 68)}
    <g
      class="key"
      class:sel={i === index && mode === 'major'}
      class:near={neighbor(i)}
      role="button"
      tabindex="0"
      aria-label="{key} major"
      onclick={() => onselect(i, 'major')}
      onkeydown={(e) => e.key === 'Enter' && onselect(i, 'major')}
    >
      <circle cx={x} cy={y} r="17" />
      <text {x} y={y + 5}>{prettyNote(key)}</text>
    </g>
    <g
      class="key minor"
      class:sel={i === index && mode === 'minor'}
      role="button"
      tabindex="0"
      aria-label="{CIRCLE_MINOR[i]} minor"
      onclick={() => onselect(i, 'minor')}
      onkeydown={(e) => e.key === 'Enter' && onselect(i, 'minor')}
    >
      <circle cx={mx} cy={my} r="14" />
      <text x={mx} y={my + 4}>{prettyNote(CIRCLE_MINOR[i]!)}m</text>
    </g>
  {/each}
  <text class="center" x={C} y={C - 4}>{signatureLabel(info.alteration)}</text>
  <text class="center quiet" x={C} y={C + 14}>
    IV {prettyNote(info.subdominant)}, V {prettyNote(info.dominant)}
  </text>
</svg>

<style>
  .circle {
    width: 100%;
    max-width: 18rem;
    height: auto;
  }
  .ring {
    fill: none;
    stroke: var(--line);
  }
  .key {
    cursor: pointer;
  }
  .key circle {
    fill: var(--surface);
    stroke: var(--line);
  }
  .key text {
    font-size: 14px;
    font-weight: 500;
    text-anchor: middle;
    fill: var(--ink);
  }
  .minor text {
    font-size: 11px;
    font-family: var(--head);
    font-weight: 600;
  }
  .key.near circle {
    stroke: var(--ink-soft);
  }
  .key.sel circle {
    fill: var(--ink);
    stroke: var(--ink);
  }
  .key.sel text {
    fill: var(--paper);
  }
  .key:focus-visible circle {
    stroke: var(--needle);
    stroke-width: 2;
  }
  .center {
    font-size: 11px;
    text-anchor: middle;
    fill: var(--ink);
  }
  .center.quiet {
    fill: var(--ink-soft);
  }
</style>
