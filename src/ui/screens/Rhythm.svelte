<script lang="ts">
  import { onDestroy } from 'svelte';
  import { rhythmUnits } from '../../core/curriculum/content';
  import { getMeter } from '../../core/rhythm/meter';
  import { settings } from '../../settings/store.svelte';
  import NextIn from '../components/NextIn.svelte';
  import RhythmResults from '../components/RhythmResults.svelte';
  import RhythmStaff from '../components/RhythmStaff.svelte';
  import { audioState } from '../lib/audioState.svelte';
  import { keyName } from '../lib/format';
  import { useMainAction } from '../lib/mainAction';
  import { GLYPH } from '../lib/musicFont';
  import { go, route } from '../lib/router.svelte';
  import { RhythmPractice } from '../lib/rhythmPractice.svelte';
  import type { RunMode } from '../lib/rhythmRun';

  const p = new RhythmPractice();
  $effect(() => {
    void p.init(route.param);
  });
  onDestroy(() => p.stop());

  const running = $derived(p.run !== null);
  const needsInput = $derived(p.mode === 'string' && !audioState.profile);
  const modes: [RunMode, string][] = [
    ['listen', 'Listen'],
    ['tap', 'Tap'],
    ['string', 'Guitar'],
  ];
  const hint = $derived(
    p.mode === 'tap'
      ? `Tap ${keyName(settings.audio.tapKey)} on each note, Esc stops`
      : p.mode === 'string'
        ? 'Play muted notes on one string'
        : 'Count along',
  );

  useMainAction({
    run: () => needsInput || void p.toggle(),
    stop: () => p.stop(),
    // in tap mode a click could be a slip while tapping, so it only starts.
    anywhere: () => !needsInput && !(running && p.mode === 'tap'),
    owns: (code) => p.mode === 'tap' && code === settings.audio.tapKey && (running || p.settling),
  });

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof Element && e.target.closest('input, select')) return;
    if (running || e.ctrlKey || e.metaKey) return;
    if (e.key === 'n' || e.key === 'N') p.newExercise();
    else if (e.key === 'ArrowRight') p.nudgeBpm(e.shiftKey ? 5 : 1);
    else if (e.key === 'ArrowLeft') p.nudgeBpm(e.shiftKey ? -5 : -1);
  }
</script>

<svelte:window onkeydown={onKey} />

<header class="flow head">
  <h1>Rhythm</h1>
  <select
    value={p.unitId}
    aria-label="Unit"
    disabled={running}
    onchange={(e) => go(`rhythm/${e.currentTarget.value}`)}
  >
    {#each rhythmUnits as u (u.id)}
      <option value={u.id}>{u.id} {u.title}{u.id === p.suggestedId ? ' (suggested)' : ''}</option>
    {/each}
  </select>
  {#if p.unit.meters.length > 1}
    <div class="seg" role="group" aria-label="Meter">
      {#each p.unit.meters as m (m)}
        <button aria-pressed={p.meterId === m} disabled={running} onclick={() => p.selectMeter(m)}>
          {getMeter(m).label}
        </button>
      {/each}
    </div>
  {/if}
</header>
<p class="quiet summary">{p.unit.summary}</p>

<div class="flow controls">
  <div class="tempo">
    <span class="bpm num">{p.bpm}</span><span class="quiet">bpm</span>
    <div class="steps">
      <button
        class="btn ghost small"
        aria-label="Slower"
        disabled={running}
        onclick={() => p.nudgeBpm(-1)}
      >
        −
      </button>
      <button
        class="btn ghost small"
        aria-label="Faster"
        disabled={running}
        onclick={() => p.nudgeBpm(1)}
      >
        +
      </button>
    </div>
  </div>
  <div class="goal small">
    <p>Target {p.unit.targetBpm} bpm</p>
    <p class="quiet">Clean at target on {p.cleanDays} of {settings.curriculum.masteryDays} days</p>
  </div>
  <div class="seg mode" role="group" aria-label="Mode">
    {#each modes as [m, label] (m)}
      <button aria-pressed={p.mode === m} disabled={running} onclick={() => p.setMode(m)}>
        {label}
      </button>
    {/each}
  </div>
</div>

{#if needsInput}
  <p class="notice">
    Guitar mode needs a calibrated input. <a href="#/audio">Set up audio</a> first, or use Tap.
  </p>
{/if}

<div class="flow practice">
  <div class="opt">
    <span class="small quiet" id="bars-label">Bars</span>
    <div class="seg" role="group" aria-labelledby="bars-label">
      {#each [1, 2, 4, 8] as n (n)}
        <button
          aria-pressed={settings.curriculum.bars === n}
          disabled={running}
          onclick={() => p.setBars(n)}
        >
          {n}
        </button>
      {/each}
    </div>
  </div>
  {#if p.base.bars.length > 1}
    <div class="opt">
      <span class="small quiet" id="focus-label">Practise one bar</span>
      <div class="seg" role="group" aria-labelledby="focus-label">
        <button aria-pressed={p.focusBar === null} disabled={running} onclick={() => p.focus(null)}>
          All
        </button>
        {#each p.base.bars as _, i (i)}
          <button aria-pressed={p.focusBar === i} disabled={running} onclick={() => p.focus(i)}>
            {i + 1}
          </button>
        {/each}
      </div>
    </div>
  {/if}
  <div class="opt">
    <span class="small quiet" id="repeat-label">Play</span>
    <div class="seg" role="group" aria-labelledby="repeat-label">
      {#each [1, 2, 4] as n (n)}
        <button
          aria-pressed={settings.curriculum.repeats === n}
          disabled={running}
          onclick={() => {
            settings.curriculum.repeats = n;
            p.reset();
          }}
        >
          {n}×
        </button>
      {/each}
    </div>
  </div>
</div>

<RhythmStaff
  ex={p.ex}
  expanded={p.expanded}
  syllables={p.syllables}
  windowSec={p.run?.windowSec ?? 0.06}
  hits={p.hits}
  missed={p.missed}
  extras={p.extras}
  cursor={p.cursor}
  showCounting={settings.display.showCounting}
  showPicking={settings.display.showPicking}
  tolerance={settings.curriculum.maxMeanMs / 2}
/>

<div class="flow transport">
  <button class="btn" onclick={() => p.toggle()} disabled={needsInput}>
    {running ? 'Stop' : 'Start'}
  </button>
  <button class="btn ghost small" onclick={() => p.newExercise()} disabled={running}>
    New exercise
  </button>
  <label><input type="checkbox" bind:checked={settings.flow.keepGoing} /> Keep going</label>
  <NextIn
    countdown={p.countdown}
    what={p.result?.fresh ? 'Clean twice: a new exercise' : 'Next attempt'}
  />
</div>
<p class="keys">
  <span><kbd>Space</kbd> or a click anywhere starts</span>
  <span>{hint}</span>
  <span><kbd>N</kbd> new exercise</span>
  <span><kbd>←</kbd> <kbd>→</kbd> tempo</span>
  {#if settings.display.showPicking}
    <span>
      <span class="glyph">{GLYPH.downStroke}</span> down
      <span class="glyph">{GLYPH.upStroke}</span> up
    </span>
  {/if}
</p>

{#if p.uncounted}
  <p class="notice">
    {p.uncounted === 'no-notes'
      ? "No notes were heard, so this attempt wasn't counted."
      : "Notes were heard, but none near the beat, so this attempt wasn't counted."}
  </p>
{/if}

{#if p.result}
  <RhythmResults
    metrics={p.result.metrics}
    issues={p.result.issues}
    bpm={p.result.bpm}
    nextBpm={p.result.next}
    scored
  />
{/if}

<style>
  .head {
    gap: 1.25rem;
  }
  .summary {
    margin: 0.5rem 0 1.75rem;
    max-width: 60ch;
  }
  .controls {
    gap: 1rem 2.5rem;
    margin-bottom: 1.5rem;
    align-items: flex-end;
  }
  .tempo {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
  }
  .bpm {
    font-size: var(--t-72);
    font-family: var(--head);
    font-weight: 600;
    line-height: 0.9;
    letter-spacing: -0.03em;
  }
  .steps {
    display: flex;
    gap: 0.35rem;
    margin-left: 0.75rem;
    align-self: center;
  }
  @media (min-width: 820px) {
    .mode {
      margin-left: auto;
    }
  }
  .transport {
    margin: 1.5rem 0 0.75rem;
  }
  .practice {
    gap: 1.25rem;
    margin-bottom: 1rem;
  }
  .opt {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .keys {
    margin-bottom: 2rem;
  }
  .glyph {
    font-family: 'Music Glyphs';
    font-size: 1.4em;
    line-height: 0;
  }
  .notice {
    max-width: 40rem;
    margin-bottom: 1.5rem;
  }
</style>
