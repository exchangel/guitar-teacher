<script lang="ts">
  import type { RecordingRow, Song } from '../../data/models';
  import { recordingsOf } from '../../data/repo';
  import { settings } from '../../settings/store.svelte';
  import { audioState } from '../lib/audioState.svelte';
  import TakeList from './TakeList.svelte';

  let { song, version }: { song: Song; version: number } = $props();

  let rows = $state.raw<RecordingRow[]>([]);
  const load = async () => (rows = await recordingsOf('song', song.id!));
  $effect(() => {
    void version;
    void load();
  });

  const describe = (r: RecordingRow) => {
    const name =
      r.sectionId === 'full'
        ? 'Full song'
        : (song.sections.find((s) => s.id === r.sectionId)?.name ?? 'Removed section');
    return `${name} at ${r.speed ?? 100}%`;
  };
</script>

<section class="takes">
  <h2>Takes</h2>
  {#if !settings.songs.recordTakes}
    <p class="quiet small">Keeping takes is off in Settings.</p>
  {:else if !audioState.input}
    <p class="quiet small">
      Takes need the guitar input. <a href="#/audio">Set up audio</a> to keep them.
    </p>
  {:else}
    <p class="quiet small">
      A loop you mark clean (C) and a full run are kept. Each section keeps its first take and the
      latest four, so you can hear how far it has come.
    </p>
  {/if}
  {#if rows.length}<TakeList {rows} {describe} onchange={load} />{/if}
</section>

<style>
  .takes {
    margin-top: 1.5rem;
  }
  h2 {
    font-size: var(--t-20);
    margin: 0 0 0.25rem;
  }
</style>
