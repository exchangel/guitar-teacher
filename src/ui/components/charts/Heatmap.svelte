<script lang="ts">
  import type { CellGrid, GridValue } from '../../../core/session/progress';
  import { offsetText, percent } from '../../lib/format';

  let {
    grid,
    binSize = 10,
    table = false,
  }: { grid: CellGrid; binSize?: number; table?: boolean } = $props();

  let active = $state<GridValue | null>(null);
  const at = (cell: string, bin: number) =>
    grid.values.find((v) => v.cell === cell && v.bin === bin) ?? null;
  const band = (bin: number) => `${bin}–${bin + binSize - 1} bpm`;
  const shade = (v: GridValue) =>
    `color-mix(in oklab, var(--ink) ${Math.round(10 + v.hitRate * 80)}%, var(--surface))`;
  const describe = (v: GridValue) =>
    `${v.cell} at ${band(v.bin)}: ${percent(v.hitRate)} of ${v.expected} notes hit` +
    (v.meanMs === null ? '' : `, ${offsetText(v.meanMs)} on average`);
</script>

{#if table}
  <table class="data">
    <caption class="sr">Notes hit by cell and tempo</caption>
    <thead>
      <tr>
        <th>Cell</th>{#each grid.bins as b (b)}<th>{band(b)}</th>{/each}
      </tr>
    </thead>
    <tbody>
      {#each grid.cells as c (c)}
        <tr>
          <th scope="row" class="cell">{c}</th>
          {#each grid.bins as b (b)}
            {@const v = at(c, b)}
            <td>{v ? percent(v.hitRate) : ''}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
{:else}
  <div
    class="heat"
    style:grid-template-columns="5rem repeat({grid.bins.length}, minmax(1.75rem, 3rem))"
  >
    {#each grid.cells as c (c)}
      <span class="cell">{c}</span>
      {#each grid.bins as b (b)}
        {@const v = at(c, b)}
        {#if v}
          <button
            class="sq"
            class:on={active === v}
            style:background={shade(v)}
            aria-label={describe(v)}
            onpointerenter={() => (active = v)}
            onfocus={() => (active = v)}
            onpointerleave={() => (active = null)}
            onblur={() => (active = null)}
          ></button>
        {:else}
          <span class="sq empty"></span>
        {/if}
      {/each}
    {/each}
    <span></span>
    {#each grid.bins as b (b)}<span class="bin">{b}</span>{/each}
  </div>
  <p class="readout small" aria-live="polite">
    {#if active}{describe(active)}{:else}
      <span class="legend">
        Notes hit <span class="ramp"></span> 0% to 100%. Tempo bands in bpm. Weakest cells at the top.
      </span>
    {/if}
  </p>
{/if}

<style>
  .heat {
    display: grid;
    gap: 2px;
    align-items: center;
  }
  .cell {
    letter-spacing: 0.12em;
    font-variant-numeric: tabular-nums;
  }
  .sq {
    height: 1.75rem;
    border: none;
    border-radius: var(--r-mark);
    padding: 0;
    cursor: default;
  }
  .sq.on {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
  }
  .sq.empty {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--rule-soft);
  }
  .bin {
    font-size: 12px;
    color: var(--ink-2);
    text-align: center;
  }
  .readout {
    min-height: 1.5em;
    margin-top: 0.5rem;
  }
  .legend {
    color: var(--ink-2);
  }
  .ramp {
    display: inline-block;
    width: 5rem;
    height: 8px;
    margin: 0 0.35rem;
    border-radius: 4px;
    vertical-align: middle;
    background: linear-gradient(
      to right,
      color-mix(in oklab, var(--ink) 10%, var(--surface)),
      color-mix(in oklab, var(--ink) 90%, var(--surface))
    );
  }
</style>
