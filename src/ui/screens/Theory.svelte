<script lang="ts">
  import { onMount } from 'svelte';
  import { theoryUnits } from '../../core/curriculum/content';
  import { getKV, setKV } from '../../data/repo';
  import ChordQuiz from '../components/ChordQuiz.svelte';
  import FindNote from '../components/FindNote.svelte';
  import TheoryExplore from '../components/TheoryExplore.svelte';
  import { route } from '../lib/router.svelte';

  type View = 'explore' | 'find-note' | 'chords-of-key';
  const VIEWS: [View, string][] = [
    ['explore', 'Explore'],
    ['find-note', 'Find the note'],
    ['chords-of-key', 'Chords of a key'],
  ];

  let unitId = $state(theoryUnits[0]!.id);
  let chosen = $state<View | null>(null);
  const unit = $derived(theoryUnits.find((u) => u.id === unitId) ?? theoryUnits[0]!);
  const fromParam = $derived(
    VIEWS.some(([id]) => id === route.param) ? (route.param as View) : null,
  );
  const view = $derived<View>(chosen ?? fromParam ?? (unit.exercises[0] as View));

  onMount(async () => {
    unitId = await getKV('theoryUnit', unitId);
  });

  function selectUnit(id: string) {
    unitId = id;
    chosen = null;
    void setKV('theoryUnit', id);
  }
</script>

<header class="flow head">
  <h1>Theory</h1>
  <select value={unitId} aria-label="Unit" onchange={(e) => selectUnit(e.currentTarget.value)}>
    {#each theoryUnits as u (u.id)}<option value={u.id}>{u.id} {u.title}</option>{/each}
  </select>
  <div class="seg" role="group" aria-label="Exercise">
    {#each VIEWS as [id, label] (id)}
      <button aria-pressed={view === id} onclick={() => (chosen = id)}>{label}</button>
    {/each}
  </div>
</header>

<p class="goal quiet">{unit.goal}</p>

<div class="body">
  {#if view === 'explore'}
    <TheoryExplore />
  {:else if view === 'find-note'}
    <FindNote />
  {:else}
    <ChordQuiz />
  {/if}
</div>

<style>
  .head {
    justify-content: space-between;
  }
  .head h1 {
    margin-right: auto;
  }
  .goal {
    margin-top: 0.75rem;
    max-width: 70ch;
  }
  .body {
    margin-top: 1.5rem;
  }
</style>
