<script lang="ts">
  import { rhythmUnit } from '../../core/curriculum/content';
  import { bestCleanBpm, cleanDaysAtTarget } from '../../core/curriculum/mastery';
  import { cellTempoGrid, rhythmByDay } from '../../core/session/progress';
  import type { RhythmAttempt } from '../../data/models';
  import { settings } from '../../settings/store.svelte';
  import { offsetText } from '../lib/format';
  import Heatmap from './charts/Heatmap.svelte';
  import LineChart from './charts/LineChart.svelte';

  let { attempts, unitId, table }: { attempts: RhythmAttempt[]; unitId: string; table: boolean } =
    $props();

  const unit = $derived(rhythmUnit(unitId));
  const days = $derived(rhythmByDay(attempts));
  const grid = $derived(cellTempoGrid(attempts));
  const best = $derived(bestCleanBpm(attempts));
  const cleanDays = $derived(cleanDaysAtTarget(attempts, unit.targetBpm));
  const tempo = $derived(days.map((d) => ({ day: d.day, y: d.bestCleanBpm })));
  const offset = $derived(days.map((d) => ({ day: d.day, y: d.meanMs })));
  const spread = $derived(days.map((d) => ({ day: d.day, y: d.sdMs })));
</script>

<p class="lead">
  {#if best}
    Fastest clean: <strong>{best} bpm</strong> of the {unit.targetBpm} bpm target. Clean at target on
    {cleanDays}
    {cleanDays === 1 ? 'day' : 'days'} in this period ({settings.curriculum.masteryDays} needed to master).
  {:else}
    No clean attempt in this period. Target: {unit.targetBpm} bpm.
  {/if}
</p>

<h3>Fastest clean tempo per day</h3>
<LineChart
  title="Fastest clean tempo per day, {unit.id}"
  points={tempo}
  format={(v) => `${v} bpm`}
  reference={{ value: unit.targetBpm, label: `Target ${unit.targetBpm} bpm` }}
  {table}
/>

<div class="pair">
  <div>
    <h3>Average offset</h3>
    <p class="quiet small">Below the line you rush, above it you drag.</p>
    <LineChart
      title="Average offset per day"
      points={offset}
      format={offsetText}
      polarity
      {table}
      height={160}
    />
  </div>
  <div>
    <h3>Spread</h3>
    <p class="quiet small">How much your notes scatter around their average.</p>
    <LineChart
      title="Spread per day"
      points={spread}
      format={(v) => `${v} ms`}
      reference={{
        value: settings.curriculum.maxSdMs,
        label: `Clean limit ${settings.curriculum.maxSdMs} ms`,
      }}
      {table}
      height={160}
    />
  </div>
</div>

{#if grid.cells.length}
  <h3>Cells by tempo</h3>
  <Heatmap {grid} {table} />
{/if}

<style>
  .lead {
    margin-bottom: 1rem;
  }
  h3 {
    margin: 1.25rem 0 0.5rem;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 2rem;
  }
  .pair p {
    margin-bottom: 0.25rem;
  }
  @media (max-width: 760px) {
    .pair {
      grid-template-columns: 1fr;
    }
  }
</style>
