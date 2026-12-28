<script lang="ts">
  import { current, extend, next, session } from '../lib/session.svelte';

  const block = $derived(session.index >= 0 ? current() : null);
  const upNext = $derived(session.blocks[session.index + 1] ?? null);

  function onKey(e: KeyboardEvent) {
    if (!session.timeUp || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest('input, select, textarea')) return;
    if (e.code === 'KeyB' || e.code === 'PageDown') {
      e.preventDefault();
      next();
    }
  }
</script>

<svelte:window onkeydowncapture={onKey} />

<!-- fixed to the bottom edge: it covers empty space and never moves the page. -->
<div class="wrap" role="status" data-own-clicks>
  {#if session.timeUp && block}
    <div class="timeup">
      <p><strong>{block.title}</strong>: time's up</p>
      <button class="btn" onclick={next}>
        {upNext ? `Next: ${upNext.title}` : 'Finish the session'} <kbd>B</kbd>
      </button>
      <button class="btn ghost small" onclick={() => extend(5)}>5 more minutes</button>
    </div>
  {/if}
</div>

<style>
  .wrap {
    position: fixed;
    inset: auto 12px calc(var(--menu) + 14px + env(safe-area-inset-bottom));
    z-index: 18;
  }
  .timeup {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    width: fit-content;
    margin: 0 auto;
    padding: 12px 14px;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--pastel);
  }
</style>
