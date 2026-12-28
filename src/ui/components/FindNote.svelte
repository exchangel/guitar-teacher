<script lang="ts">
  import { onDestroy } from 'svelte';
  import { getTuning, stringLabel } from '../../core/theory/fretboard';
  import { settings } from '../../settings/store.svelte';
  import { percent, prettyNote } from '../lib/format';
  import { useMainAction } from '../lib/mainAction';
  import { NoteQuiz, type StringSet } from '../lib/noteQuiz.svelte';
  import { listenForAnswers } from '../lib/pitchAnswers.svelte';
  import { theoryView as v } from '../lib/theoryState.svelte';
  import AnswerByGuitar from './AnswerByGuitar.svelte';
  import Fretboard from './Fretboard.svelte';
  import NextIn from './NextIn.svelte';

  const tuning = $derived(getTuning(v.tuningId));
  const q = new NoteQuiz(
    () => tuning,
    () => settings.display.frets,
  );
  const note = $derived(prettyNote(q.question?.note ?? ''));
  const showAnswerOrNext = () => (q.answered ? q.next() : q.reveal());

  q.next();
  listenForAnswers((n) => q.heard(n.midi));
  useMainAction({ run: showAnswerOrNext, anywhere: () => q.answered !== null });
  onDestroy(() => q.stop());

  function setStrings(s: StringSet) {
    q.strings = s;
    q.next();
  }
</script>

<div class="flow">
  <div class="seg" role="group" aria-label="Strings">
    <button aria-pressed={q.strings === 'low'} onclick={() => setStrings('low')}>
      Low E and A
    </button>
    <button aria-pressed={q.strings === 'all'} onclick={() => setStrings('all')}>
      All strings
    </button>
  </div>
  <label><input type="checkbox" bind:checked={q.naturalsOnly} /> Natural notes only</label>
  <AnswerByGuitar />
</div>

<div class="prompt" aria-live="polite">
  {#if q.question}
    <p>Find <strong>{note}</strong> on the {stringLabel(tuning, q.question.string)} string</p>
    <p class="answer">
      {#if q.answered === 'right'}<span class="ok">Right</span>
      {:else if q.answered === 'wrong'}
        <span class="bad">{q.feedback}</span> The blue dots are {note}.
      {/if}
    </p>
  {/if}
</div>

<Fretboard
  {tuning}
  frets={settings.display.frets}
  marks={q.marks}
  focusString={q.question?.string ?? null}
  onpick={(s, f) => q.pick(s, f)}
/>

<div class="flow foot">
  <button class="btn ghost small" onclick={showAnswerOrNext}>
    {q.answered ? 'Next note' : 'Show me'} <kbd>Space</kbd>
  </button>
  {#if q.answered === 'wrong'}<NextIn countdown={q.countdown} />{/if}
  {#if q.total > 0}
    <span class="num score">{q.correct} of {q.total} right ({percent(q.correct / q.total)})</span>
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
  }
  .answer {
    min-height: 1.5em;
    font-size: var(--t-16);
  }
  .foot {
    margin-top: 1rem;
  }
  .score {
    margin-left: auto;
  }
</style>
