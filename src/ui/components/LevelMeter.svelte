<script lang="ts">
  /** RMS level (linear 0..1) shown on a -60..0 dBFS scale. */
  let { level }: { level: number } = $props();
  const db = $derived(level > 0 ? 20 * Math.log10(level) : -100);
  const pct = $derived(Math.max(0, Math.min(100, ((db + 60) / 60) * 100)));
  const zone = $derived(db > -6 ? 'hot' : db > -40 ? 'good' : 'low');
</script>

<div
  class="meter"
  role="meter"
  aria-valuemin={-60}
  aria-valuemax={0}
  aria-valuenow={Math.round(db)}
  aria-label="Input level"
>
  <div class="fill {zone}" style:width="{pct}%"></div>
</div>
<p class="small quiet num">
  {db < -59 ? 'No signal' : `${Math.round(db)} dBFS`}
  {#if zone === 'hot'}<span class="bad">: too loud, lower the input gain</span>{/if}
</p>

<style>
  .meter {
    height: 0.6rem;
    background: var(--rule-soft);
    border-radius: var(--r-mark);
    overflow: hidden;
    max-width: 24rem;
  }
  .fill {
    height: 100%;
    background: var(--clean);
    transition: width 60ms linear;
  }
  .fill.low {
    background: var(--ink-2);
  }
  .fill.hot {
    background: var(--miss);
  }
</style>
