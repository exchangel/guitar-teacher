<script lang="ts">
  import type { EarTrainer } from '../lib/earTrainer.svelte';
  import { prettyDegree, prettyNote } from '../lib/format';

  let { t }: { t: EarTrainer } = $props();

  const ORDER = ['idle', 'key', 'note', 'answer', 'feedback'];
  const at = $derived(ORDER.indexOf(t.phase));
  const home = $derived(prettyNote(t.tonic));
</script>

<!-- one round from left to right: the chords, the note, your answer. -->
<ol class="round">
  <li class:now={t.phase === 'key'} class:past={at > 1}>
    <h3>The key</h3>
    <div class="chords" aria-hidden="true">
      {#each t.chords as c, i (i)}
        <span class:on={t.phase === 'key' && i === t.chord}>{c}</span>
      {/each}
    </div>
    <p>
      These chords make <strong>{home}</strong> sound like home. Home is
      <strong>1</strong>.
    </p>
  </li>
  <li class:now={t.phase === 'note'} class:past={at > 2}>
    <h3>One note</h3>
    <div class="mystery" class:on={t.phase === 'note'} aria-hidden="true">
      {t.feedback ? prettyDegree(t.feedback.degree) : '?'}
    </div>
    <p>Always one of the steps below.</p>
  </li>
  <li class:now={t.phase === 'answer' || t.phase === 'feedback'}>
    <h3>Your answer</h3>
    <p class="say" aria-live="polite">
      {#if t.feedback?.correct}
        <strong class="ok">Right, it was {prettyDegree(t.feedback.degree)}.</strong>
      {:else if t.feedback}
        <strong class="bad">It was {prettyDegree(t.feedback.degree)}.</strong>
        You said {prettyDegree(t.feedback.answer)}. Hear yours, then the right one, then the way
        home.
      {:else}
        Hum the home note, then compare. Same note? It's 1. Otherwise, which step is it?
      {/if}
    </p>
  </li>
</ol>

<style>
  .round {
    display: grid;
    grid-template-columns: 1.2fr 0.8fr 1.4fr;
    list-style: none;
    margin: 0 0 1.5rem;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  li {
    min-height: 9.5rem;
    padding: 0.9rem 1.1rem;
    border-top: 3px solid transparent;
    color: var(--ink-soft);
  }
  li + li {
    border-left: 1px solid var(--line);
  }
  li.now {
    border-top-color: var(--early);
    color: var(--ink);
  }
  h3 {
    margin-bottom: 0.5rem;
  }
  p {
    font-size: var(--t-14);
  }
  .say {
    font-size: var(--t-16);
  }
  .chords {
    display: flex;
    gap: 0.4rem;
    margin-bottom: 0.6rem;
  }
  .chords span,
  .mystery {
    min-width: 2.6rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    font-weight: 500;
    text-align: center;
  }
  .mystery {
    width: fit-content;
    margin-bottom: 0.6rem;
  }
  .on {
    background: var(--early);
    border-color: var(--early);
    color: var(--paper);
  }
  @media (max-width: 760px) {
    .round {
      grid-template-columns: 1fr;
    }
    li {
      min-height: 0;
    }
    li + li {
      border-left: none;
      border-top-color: var(--line);
    }
  }
</style>
