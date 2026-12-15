<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { ScoreView } from '../../notation/player';

  let { tex }: { tex: string } = $props();
  let el: HTMLDivElement;
  let view: ScoreView | null = null;
  let error = $state('');

  onMount(async () => {
    try {
      view = await ScoreView.create(el, { player: false, staves: 'score' });
      view.tex(tex);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  });
  onDestroy(() => view?.destroy());

  $effect(() => {
    view?.tex(tex);
  });
</script>

{#if error}<p class="bad small">Notation could not load: {error}</p>{/if}
<div class="staff" bind:this={el}></div>

<style>
  /* Notation is drawn in black, so it always sits on white. */
  .staff {
    background: #fff;
    color: #000;
    border-radius: var(--r-ctl);
    padding: 0.5rem;
    min-height: 6rem;
  }
</style>
