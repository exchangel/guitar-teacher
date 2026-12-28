<script lang="ts">
  import { settings } from '../../settings/store.svelte';
  import { shortDay } from '../lib/chartScale';
  import type { SongSession } from '../lib/songSession.svelte';

  let { session: s, bars }: { session: SongSession; bars: number } = $props();

  let name = $state('');
  let from = $state(1);
  let to = $state(4);
  // bars dragged on the score fill the form.
  $effect(() => {
    const sel = s.selected;
    if (!sel) return;
    from = sel.start;
    to = sel.end;
  });
  const valid = $derived(
    name.trim() !== '' && from >= 1 && to >= 1 && (bars === 0 || Math.max(from, to) <= bars),
  );

  async function add(e: SubmitEvent) {
    e.preventDefault();
    if (!valid) return;
    const picked = !!s.selected;
    const id = await s.addSection(name.trim(), from, to);
    if (picked && id) s.loopSection(id);
    name = '';
    from = to + 1;
    to = from + 3;
  }
</script>

<section class="stack sections">
  <h2>Sections</h2>
  {#if s.song?.sections.length}
    <table class="data">
      <thead>
        <tr>
          <th>Section</th>
          <th>Bars</th>
          <th>Speed</th>
          <th>Clean loops</th>
          <th>Best</th>
          <th>Last practiced</th>
          <th><span class="sr">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {#each s.song.sections as x (x.id)}
          <tr class:active={s.looping === x.id}>
            <td>{x.name}</td>
            <td class="num">{x.startBar}–{x.endBar}</td>
            <td class="num">{x.speed}%</td>
            <td class="num">{x.cleanLoops} of {settings.songs.cleanLoops}</td>
            <td class="num">{x.bestSpeed ? `${x.bestSpeed}%` : ''}</td>
            <td>{x.lastPracticed ? shortDay(x.lastPracticed) : 'Not yet'}</td>
            <td class="flow actions">
              {#if s.looping === x.id}
                <button class="btn ok-btn ghost small" onclick={() => void s.markLoop(true)}>
                  Clean
                </button>
                <button class="btn ghost small" onclick={() => void s.markLoop(false)}>
                  Not clean
                </button>
              {:else}
                <button class="btn ghost small" onclick={() => s.loopSection(x.id)}>Loop</button>
                <button class="link" onclick={() => void s.removeSection(x.id)}> Remove </button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if s.looping}
      <p class="quiet small">
        Mark each pass with C (clean) or X (not clean). {settings.songs.cleanLoops} clean in a row raise
        the speed by {settings.songs.speedStep}%.
        {#if s.loopsHeard}Passes so far: {s.loopsHeard}.{/if}
      </p>
    {/if}
  {:else}
    <p class="quiet">
      Split the song into parts of a few bars. Each part gets its own speed that rises as you play
      it cleanly.
    </p>
  {/if}

  {#if s.selected}
    <p class="flow small">
      Looping bars {s.selected.start}–{s.selected.end}. Name them to keep them as a section.
      <button class="link" onclick={() => s.clearSelection()}>Clear</button>
    </p>
  {/if}

  <form class="flow" onsubmit={add}>
    <input
      type="text"
      placeholder="Name, e.g. Intro riff"
      bind:value={name}
      aria-label="Section name"
    />
    <label class="flow">
      Bars <input
        type="number"
        min="1"
        max={bars || undefined}
        bind:value={from}
        class="bar"
        aria-label="First bar"
      />
      to
      <input
        type="number"
        min="1"
        max={bars || undefined}
        bind:value={to}
        class="bar"
        aria-label="Last bar"
      />
    </label>
    <button class="btn ghost small" disabled={!valid}>Add section</button>
    {#if bars}<span class="quiet small">{bars} bars in this song</span>{/if}
  </form>
</section>

<style>
  .sections {
    margin-top: 1.5rem;
  }
  .bar {
    width: 4.5rem;
  }
  tr.active td {
    background: var(--line);
  }
  .actions {
    gap: 0.5rem;
    flex-wrap: nowrap;
  }
  .ok-btn {
    border-color: var(--clean);
    color: var(--clean);
  }
</style>
