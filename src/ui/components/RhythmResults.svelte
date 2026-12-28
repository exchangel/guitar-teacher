<script lang="ts">
  import type { Metrics } from '../../core/scoring/metrics';
  import { offsetText } from '../lib/format';

  interface Props {
    metrics: Metrics;
    issues: string[];
    bpm: number;
    nextBpm: number;
    scored: boolean;
  }
  let { metrics, issues, bpm, nextBpm, scored }: Props = $props();

  const LABEL: Record<string, string> = {
    beat: 'beat',
    e: 'e',
    and: '+',
    a: 'a',
    trip: 'trip',
    let: 'let',
  };
  const positions = $derived(
    Object.entries(metrics.byPosition)
      .filter(([, s]) => s.n > 0)
      .sort((a, b) => Math.abs(b[1].meanMs) - Math.abs(a[1].meanMs)),
  );
  const clean = $derived(issues.length === 0);
</script>

<section class="results" aria-live="polite">
  {#if scored}
    <p class="verdict" class:ok={clean}>{clean ? 'Clean' : 'Not clean yet'}</p>
    {#if !clean}
      <p class="quiet">{issues.join('. ')}.</p>
    {/if}
  {/if}

  <dl class="stats num">
    <div>
      <dt>Notes hit</dt>
      <dd>{metrics.hits} of {metrics.expected}</dd>
    </div>
    <div>
      <dt>Average</dt>
      <dd class:early={metrics.meanMs < -5} class:late={metrics.meanMs > 5}>
        {offsetText(metrics.meanMs)}
      </dd>
    </div>
    <div>
      <dt>Spread</dt>
      <dd>±{Math.round(metrics.sdMs)} ms</dd>
    </div>
    <div>
      <dt>Extra hits</dt>
      <dd>{metrics.extra}</dd>
    </div>
  </dl>

  {#if positions.length > 1}
    <table class="data small">
      <thead><tr><th>Position</th><th>Average</th><th>Notes</th></tr></thead>
      <tbody>
        {#each positions as [pos, s] (pos)}
          <tr>
            <td>{LABEL[pos] ?? pos}</td>
            <td class:early={s.meanMs < -5} class:late={s.meanMs > 5}>{offsetText(s.meanMs)}</td>
            <td>{s.n}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}

  {#if scored}
    <p class="quiet">
      {#if nextBpm > bpm}Next attempt at {nextBpm} bpm.
      {:else if nextBpm < bpm}Stepping down to {nextBpm} bpm.
      {:else}Stay at {bpm} bpm and try again.{/if}
    </p>
  {/if}
</section>

<style>
  .results {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .verdict {
    font-size: var(--t-20);
    font-weight: 500;
  }
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: 2.5rem;
    margin: 0;
  }
  dt {
    font-size: var(--t-14);
    color: var(--ink-soft);
  }
  dd {
    margin: 0;
    font-size: var(--t-20);
    font-weight: 500;
  }
</style>
