<script lang="ts">
  import { settings } from '../../settings/store.svelte';
  import { audioState } from '../lib/audioState.svelte';
  import type { TakeRecorder } from '../lib/takes.svelte';

  let { takes }: { takes: TakeRecorder } = $props();

  function toggle(on: boolean) {
    settings.songs.recordTakes = on;
    takes.prepare();
  }
</script>

<label>
  <input
    type="checkbox"
    checked={settings.songs.recordTakes}
    onchange={(e) => toggle(e.currentTarget.checked)}
  />
  Record me
</label>
<span class="status small" aria-live="polite">
  {#if !settings.songs.recordTakes}
    <!-- nothing to report -->
  {:else if takes.recording}
    <span class="dot"></span> Recording
  {:else if audioState.error}
    <span class="bad">Not recording. {audioState.error}</span>
  {:else if takes.saved}
    <span class="ok">Take saved: {takes.saved.name}, {takes.saved.speed}%</span>
  {:else if audioState.input}
    <span class="quiet">Starts with the music</span>
  {:else}
    <span class="quiet">Waiting for the guitar input</span>
  {/if}
</span>

<style>
  .status {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .dot {
    width: 0.65rem;
    height: 0.65rem;
    border-radius: 50%;
    background: var(--miss);
  }
</style>
