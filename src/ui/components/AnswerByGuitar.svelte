<script lang="ts">
  import { settings } from '../../settings/store.svelte';
  import { audioState } from '../lib/audioState.svelte';

  const on = $derived(settings.flow.answerByGuitar);
</script>

<label>
  <input type="checkbox" bind:checked={settings.flow.answerByGuitar} /> Answer on the guitar
</label>
{#if on && audioState.error}
  <span class="bad small">{audioState.error}</span>
{:else if on && audioState.input}
  <span class="quiet small">Listening to {audioState.input.label}</span>
{/if}
