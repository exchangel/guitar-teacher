<script lang="ts">
  import { onDestroy } from 'svelte';
  import { chordQuestion, type ChordQuestion } from '../../core/theory/quiz';
  import { createRng } from '../../core/util/rng';
  import { addTheoryAnswer } from '../../data/repo';
  import { settings } from '../../settings/store.svelte';
  import { Countdown } from '../lib/countdown.svelte';
  import { percent, prettyNote } from '../lib/format';
  import { useMainAction } from '../lib/mainAction';
  import { currentTonic, theoryView as v } from '../lib/theoryState.svelte';
  import NextIn from './NextIn.svelte';

  const rng = createRng(Date.now());
  const countdown = new Countdown();
  let anyKey = $state(false);
  let question = $state.raw<ChordQuestion>(ask());
  let chosen = $state<string | null>(null);
  let correct = $state(0);
  let total = $state(0);
  let askedAt = performance.now();

  function ask(): ChordQuestion {
    const tonic = currentTonic(anyKey ? Math.floor(rng() * 12) : v.index);
    return chordQuestion(rng, tonic, v.mode, v.sevenths);
  }

  function next() {
    countdown.cancel();
    question = ask();
    chosen = null;
    askedAt = performance.now();
  }

  /** records an answer; an empty one means "show me". */
  function answer(option: string) {
    if (chosen !== null) return;
    chosen = option;
    total++;
    const right = option === question.answer;
    if (right) correct++;
    void addTheoryAnswer({
      drill: 'chord',
      item: question.degree,
      correct: right,
      seconds: (performance.now() - askedAt) / 1000,
    });
    if (right) countdown.start(0.8, next);
    else if (settings.flow.keepGoing) countdown.start(settings.flow.pauseSec, next);
  }

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof Element && e.target.closest('input, select')) return;
    const option = /^[1-4]$/.test(e.key) ? question.options[Number(e.key) - 1] : undefined;
    if (option) answer(option);
  }

  const showAnswerOrNext = () => (chosen === null ? answer('') : next());
  useMainAction({ run: showAnswerOrNext, anywhere: () => chosen !== null });
  onDestroy(() => countdown.cancel());
</script>

<svelte:window onkeydown={onKey} />

<div class="flow">
  <label><input type="checkbox" bind:checked={anyKey} onchange={next} /> Any key</label>
  <label><input type="checkbox" bind:checked={v.sevenths} onchange={next} /> Sevenths</label>
  <span class="quiet small">
    {anyKey
      ? `All ${v.mode} keys`
      : `Key: ${prettyNote(currentTonic())} ${v.mode}. Change it on the circle in Explore.`}
  </span>
</div>

<p class="prompt" aria-live="polite">{prettyNote(question.prompt)}</p>

<div class="options" role="group" aria-label="Answers">
  {#each question.options as o, i (o)}
    <button
      class:right={chosen !== null && o === question.answer}
      class:wrong={chosen === o && o !== question.answer}
      disabled={chosen !== null}
      onclick={() => answer(o)}
    >
      <small>{i + 1}</small>{prettyNote(o)}
    </button>
  {/each}
</div>

<!-- after a miss, the whole key in order shows where the chord sits. -->
<ol class="key" class:hidden={chosen === null || chosen === question.answer}>
  {#each question.key as c (c.symbol)}
    <li class:target={c.roman === question.degree}>
      <span class="quiet">{c.roman}</span>
      {prettyNote(c.symbol)}
    </li>
  {/each}
</ol>

<div class="flow foot">
  <button class="btn ghost small" onclick={showAnswerOrNext}>
    {chosen === null ? 'Show me' : 'Next question'} <kbd>Space</kbd>
  </button>
  {#if chosen !== null && chosen !== question.answer}<NextIn {countdown} />{/if}
  {#if total > 0}
    <span class="num score">{correct} of {total} right ({percent(correct / total)})</span>
  {/if}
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
    font-weight: 500;
    border: 1px solid var(--line);
    border-radius: var(--radius);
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
    color: var(--ink-soft);
  }
  .options .right {
    border-color: var(--clean);
    box-shadow: inset 0 0 0 2px var(--clean);
  }
  .options .wrong {
    border-color: var(--warn);
    box-shadow: inset 0 0 0 2px var(--warn);
  }
  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.5rem;
    list-style: none;
    margin: 1.25rem 0;
    padding: 0;
  }
  /* keeps its place while hidden, so the page doesn't move. */
  .key.hidden {
    visibility: hidden;
  }
  .key .target {
    font-weight: 500;
    color: var(--early);
  }
  .score {
    margin-left: auto;
  }
</style>
