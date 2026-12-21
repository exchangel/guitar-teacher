<script lang="ts">
  import type { RecordingRow, Song } from '../../data/models';
  import { recordingsOf } from '../../data/repo';
  import TakeList from './TakeList.svelte';

  let { song, version }: { song: Song; version: number } = $props();

  let rows = $state.raw<RecordingRow[]>([]);
  const load = async () => (rows = await recordingsOf('song', song.id!));
  $effect(() => {
    void version;
    void load();
  });

  const describe = (r: RecordingRow) => {
    const id = r.sectionId ?? '';
    const name =
      id === 'full'
        ? 'Full song'
        : id.startsWith('bars:')
          ? `Bars ${id.slice(5).replace('-', '–')}`
          : (song.sections.find((s) => s.id === id)?.name ?? 'Removed section');
    return `${name} at ${r.speed ?? 100}%${r.clean ? ', clean' : ''}`;
  };
</script>

<section class="takes">
  <h2>Takes</h2>
  <p class="quiet small">
    Every pass is recorded while the song plays. Kept for each section: the first take, the fastest
    clean one and the latest four.
  </p>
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
