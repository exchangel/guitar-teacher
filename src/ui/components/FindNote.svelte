<script lang="ts">
  import { onDestroy } from 'svelte';
  import { trackPitch } from '../../audio/pitch';
  import { getTuning, stringLabel } from '../../core/theory/fretboard';
  import { settings } from '../../settings/store.svelte';
  import { audioState, ensureInput } from '../lib/audioState.svelte';
  import { percent, prettyNote } from '../lib/format';
  import { NoteQuiz } from '../lib/noteQuiz.svelte';
  import { theoryView as v } from '../lib/theoryState.svelte';
  import Fretboard from './Fretboard.svelte';

  const tuning = $derived(getTuning(v.tuningId));
  const q = new NoteQuiz(
    () => tuning,
    () => settings.display.frets,
  );
  let byGuitar = $state(false);
  let stopPitch: (() => void) | null = null;

  async function toggleGuitar() {
    stopPitch?.();
    stopPitch = null;
    byGuitar = !byGuitar;
    if (!byGuitar) return;
    const input = await ensureInput().catch(() => null);
    if (!input) return (byGuitar = false);
    stopPitch = trackPitch(input.source, (n) => q.heard(n.midi));
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.target instanceof HTMLSelectElement) return;
    e.preventDefault();
    if (!q.question || q.answered) q.next();
  }

  onDestroy(() => {
    q.stop();
    stopPitch?.();
  });
</script>

<svelte:window onkeydown={onKey} />

<div class="row">
  <div class="seg" role="group" aria-label="Strings">
    <button aria-pressed={q.strings === 'low'} onclick={() => (q.strings = 'low')}>
      Low E and A
    </button>
    <button aria-pressed={q.strings === 'all'} onclick={() => (q.strings = 'all')}>
      All strings
    </button>
  </div>
  <label><input type="checkbox" bind:checked={q.naturalsOnly} /> Natural notes only</label>
  <button class="btn" aria-pressed={byGuitar} onclick={toggleGuitar}>
    {byGuitar ? 'Stop listening' : 'Answer by playing'}
  </button>
</div>
{#if audioState.error && byGuitar}<p class="bad small">{audioState.error}</p>{/if}

<p class="prompt" aria-live="polite">
  {#if q.question}
    Find <strong>{prettyNote(q.question.note)}</strong> on the {stringLabel(
      tuning,
      q.question.string,
    )} string
    {#if q.answered === 'right'}<span class="ok">Right</span>
    {:else if q.answered === 'wrong'}<span class="bad">
        {q.feedback} The blue dots show where {prettyNote(q.question.note)} is.
      </span>{/if}
  {:else}
    Name notes without counting up from the open string.
  {/if}
</p>

<Fretboard
  {tuning}
  frets={settings.display.frets}
  marks={q.marks}
  focusString={q.question?.string ?? null}
  onpick={(s, f) => q.pick(s, f)}
/>

<div class="row foot">
  <button class="btn primary" onclick={() => q.next()}>
    {q.question ? 'Next note' : 'Start'}
  </button>
  {#if q.total > 0}
    <span class="num">{q.correct} of {q.total} right ({percent(q.correct / q.total)})</span>
    {#if q.medianSeconds !== null}
      <span class="num" class:ok={q.medianSeconds <= 2}>
        Typical answer {q.medianSeconds.toFixed(1)} s (goal: under 2 s)
      </span>
    {/if}
  {/if}
</div>

<style>
  .prompt {
    margin: 1.25rem 0 0.75rem;
    font-size: var(--t-28);
    min-height: 2.5em;
  }
  .prompt span {
    display: block;
    font-size: var(--t-16);
  }
  .foot {
    margin-top: 1rem;
  }
</style>
