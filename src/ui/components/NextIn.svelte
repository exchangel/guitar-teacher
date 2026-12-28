<script lang="ts">
  import type { Countdown } from '../lib/countdown.svelte';

  let { countdown, what = 'Next' }: { countdown: Countdown; what?: string } = $props();
</script>

<!-- the line keeps its height, so nothing moves when it appears. -->
<p class="next num">
  {#if countdown.left !== null}{what} in {countdown.left} s{/if}
</p>

<style>
  .next {
    min-height: 1.5em;
    color: var(--ink-soft);
  }
</style>
