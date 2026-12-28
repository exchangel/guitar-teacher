<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Note } from 'tonal';
  import { warmupExercises } from '../../core/curriculum/content';
  import { scaleName } from '../../core/session/warmup';
  import { getTuning } from '../../core/theory/fretboard';
  import { settings } from '../../settings/store.svelte';
  import TabStaff from '../components/TabStaff.svelte';
  import { prettyNote } from '../lib/format';
  import { useMainAction } from '../lib/mainAction';
  import { WarmupRun } from '../lib/warmupRun.svelte';

  const STARTS = [1, 3, 5, 7, 9];
  const strings = getTuning('standard').strings.map((s) => Note.pitchClass(s));
  const w = new WarmupRun();
  void w.init();
  onDestroy(() => w.stop());
  useMainAction({ run: () => void w.toggle(), stop: () => w.stop(), anywhere: () => true });

  const extra = warmupExercises.filter((e) => !w.today.includes(e));
  const position = $derived(w.today.indexOf(w.shown));
  const scale = $derived(scaleName(w.shown, w.startFret));

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof Element && e.target.closest('input, select')) return;
    if (e.key === 'ArrowRight') w.nudge(e.shiftKey ? 5 : 1);
    else if (e.key === 'ArrowLeft') w.nudge(e.shiftKey ? -5 : -1);
  }
</script>

<svelte:window onkeydown={onKey} />

<header class="flow head">
  <h1>Warm-up</h1>
  <span class="quiet">
    Four exercises, {settings.session.warmupSeconds} seconds each. They follow one another by themselves.
  </span>
</header>

<ol class="routine">
  {#each w.today as ex, i (ex.id)}
    <li>
      <button
        aria-pressed={w.shown === ex}
        class:done={w.finished || (w.running && i < position)}
        onclick={() => w.select(ex)}
      >
        <span class="n num">{i + 1}</span>{ex.title}
      </button>
    </li>
  {/each}
</ol>

<div class="flow controls">
  <button class="btn start" onclick={() => w.toggle()}>
    {w.running ? 'Stop' : 'Start'} <kbd>Space</kbd>
  </button>
  <div class="tempo">
    <span class="bpm num">{w.bpm}</span><span class="quiet">bpm</span>
    <button class="btn ghost small" aria-label="Slower" onclick={() => w.nudge(-2)}>−</button>
    <button class="btn ghost small" aria-label="Faster" onclick={() => w.nudge(2)}>+</button>
  </div>
  <label class="flow" class:off={w.shown.open}>
    Start at fret
    <select
      value={w.startFret}
      disabled={w.shown.open}
      onchange={(e) => w.setFret(Number(e.currentTarget.value))}
    >
      {#each STARTS as f (f)}<option value={f}>{f}</option>{/each}
    </select>
  </label>
  <label>
    <input
      type="checkbox"
      checked={settings.flow.guideNotes}
      onchange={(e) => w.setGuide(e.currentTarget.checked)}
    />
    Play the notes too
  </label>
  <p class="status num" aria-live="polite">
    {#if w.leadIn}<strong>Starts in {w.leadIn}</strong>
    {:else if w.finished}<strong class="ok">Warm-up done</strong>{/if}
  </p>
</div>

<section class="exercise">
  <h2>
    {w.shown.title}
    {#if scale}<span class="quiet">{prettyNote(scale)}</span>{/if}
  </h2>
  <p>{w.shown.trains}</p>
  <p class="quiet">{w.shown.tip}</p>
</section>

<TabStaff notes={w.notes} {strings} current={w.note} />

<p class="keys">
  <span>Two notes per click: on the number and on the +</span>
  <span>A click anywhere starts and stops too</span>
  <span><kbd>←</kbd> <kbd>→</kbd> tempo</span>
</p>

<p class="more small">
  <span class="quiet">Not in today's four:</span>
  {#each extra as ex (ex.id)}
    <button class="link" aria-pressed={w.shown === ex} onclick={() => w.select(ex)}>
      {ex.title}
    </button>
  {/each}
</p>

<style>
  .head {
    align-items: baseline;
  }
  .routine {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.5rem;
    list-style: none;
    margin: 1rem 0 1.25rem;
    padding: 0;
  }
  .routine button {
    display: flex;
    align-items: baseline;
    gap: 0.6rem;
    width: 100%;
    height: 100%;
    padding: 0.6rem 0.8rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    text-align: left;
    cursor: pointer;
  }
  .routine button[aria-pressed='true'] {
    border-color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--ink);
    font-weight: 500;
  }
  .routine .done .n {
    color: var(--clean);
  }
  .n {
    color: var(--ink-soft);
  }
  .controls {
    gap: 2rem;
  }
  .off {
    opacity: 0.5;
  }
  .tempo {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
  }
  .bpm {
    min-width: 2ch;
    font-size: var(--t-44);
    font-family: var(--head);
    font-weight: 600;
    line-height: 1;
  }
  .exercise {
    margin: 1.25rem 0 0.75rem;
    max-width: 68ch;
  }
  .exercise h2 .quiet {
    margin-left: 0.5rem;
    font-weight: 400;
  }
  .start {
    min-width: 8.5rem;
    justify-content: center;
  }
  .keys {
    margin-top: 1rem;
  }
  .more {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin-top: 1.5rem;
  }
  @media (max-width: 760px) {
    .routine {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
