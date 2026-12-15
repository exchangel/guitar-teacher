<script lang="ts">
  import { chordQuestion, type ChordQuestion } from '../../core/theory/quiz';
  import { createRng } from '../../core/util/rng';
  import { percent, prettyNote } from '../lib/format';
  import { currentTonic, theoryView as v } from '../lib/theoryState.svelte';

  const rng = createRng(Date.now());
  let anyKey = $state(false);
  let question = $state<ChordQuestion | null>(null);
  let chosen = $state<string | null>(null);
  let correct = $state(0);
  let total = $state(0);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function next() {
    clearTimeout(timer);
    const tonic = currentTonic(anyKey ? Math.floor(rng() * 12) : v.index);
    question = chordQuestion(rng, tonic, v.mode, v.sevenths);
    chosen = null;
  }

  function answer(option: string) {
    if (!question || chosen) return;
    chosen = option;
    total++;
    if (option === question.answer) {
      correct++;
      timer = setTimeout(next, 800);
    }
  }

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!question || chosen) next();
    } else if (/^[1-4]$/.test(e.key) && question) answer(question.options[Number(e.key) - 1]!);
  }

  $effect(() => () => clearTimeout(timer));
</script>

<svelte:window onkeydown={onKey} />

<div class="row">
  <label><input type="checkbox" bind:checked={anyKey} /> Any key</label>
  <label><input type="checkbox" bind:checked={v.sevenths} /> Sevenths</label>
  <span class="quiet small">
    {anyKey
      ? `All ${v.mode} keys`
      : `Key: ${prettyNote(currentTonic())} ${v.mode}. Change it on the circle in Explore.`}
  </span>
</div>

<p class="prompt" aria-live="polite">
  {question ? prettyNote(question.prompt) : 'Chords of a key, by number and by name.'}
</p>

{#if question}
  <div class="options" role="group" aria-label="Answers">
    {#each question.options as o, i (o)}
      <button
        class:right={chosen && o === question.answer}
        class:wrong={chosen === o && o !== question.answer}
        disabled={!!chosen}
        onclick={() => answer(o)}
      >
        <small>{i + 1}</small>{prettyNote(o)}
      </button>
    {/each}
  </div>
{/if}

<div class="row foot">
  <button class="btn primary" onclick={next}>{question ? 'Next question' : 'Start'}</button>
  {#if total > 0}<span class="num">
      {correct} of {total} right ({percent(correct / total)})
    </span>{/if}
</div>

<style>
  .prompt {
    margin: 1.5rem 0 1rem;
    font-size: var(--t-28);
  }
  .options {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 9rem));
    gap: 0.5rem;
  }
  .options button {
    position: relative;
    padding: 0.9rem 0.5rem;
    font-size: var(--t-28);
    font-weight: 650;
    border: 1px solid var(--rule);
    border-radius: var(--r-ctl);
    background: var(--surface);
    cursor: pointer;
  }
  .options button:disabled {
    cursor: default;
  }
  .options small {
    position: absolute;
    top: 0.3rem;
    left: 0.5rem;
    font-size: var(--t-14);
    font-weight: 400;
    color: var(--ink-2);
  }
  .options .right {
    border-color: var(--clean);
    box-shadow: inset 0 0 0 2px var(--clean);
  }
  .options .wrong {
    border-color: var(--miss);
    box-shadow: inset 0 0 0 2px var(--miss);
  }
  .foot {
    margin-top: 1.25rem;
  }
</style>
