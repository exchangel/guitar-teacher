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

<!-- Fixed to the bottom edge: it covers empty space and never moves the page. -->
<div class="wrap" role="status" data-own-clicks>
  {#if session.timeUp && block}
    <div class="timeup">
      <p><strong>{block.title}</strong>: time's up</p>
      <button class="btn primary" onclick={next}>
        {upNext ? `Next: ${upNext.title}` : 'Finish the session'} <kbd>B</kbd>
      </button>
      <button class="btn" onclick={() => extend(5)}>5 more minutes</button>
    </div>
  {/if}
</div>

<style>
  .wrap {
    position: fixed;
    right: 1.5rem;
    bottom: 1.5rem;
    z-index: 10;
    max-width: calc(100vw - 3rem);
  }
  .timeup {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    padding: 0.85rem 1.1rem;
    border: 1px solid var(--rule);
    border-left: 4px solid var(--late);
    border-radius: var(--r-ctl);
    background: var(--surface);
    box-shadow: 0 6px 24px rgb(0 0 0 / 0.16);
    animation: rise 0.2s ease-out;
  }
  .timeup p {
    margin-right: 0.75rem;
  }
  @keyframes rise {
    from {
      transform: translateY(1rem);
      opacity: 0;
    }
  }
</style>
