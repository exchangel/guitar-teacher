<script lang="ts">
  import { onDestroy } from 'svelte';
  import { trackPitch } from '../../audio/pitch';
  import { startDrone } from '../../audio/sounds';
  import { earStages } from '../../core/curriculum/content';
  import { degreeForChroma } from '../../core/ear/degrees';
  import { earScore } from '../../core/ear/notation';
  import { degreeSemitones } from '../../core/theory/scales';
  import { logPractice } from '../../data/repo';
  import { settings } from '../../settings/store.svelte';
  import EarStaff from '../components/EarStaff.svelte';
  import { audioState, ensureInput } from '../lib/audioState.svelte';
  import { playCadence, stopEarSound, tonicMidi } from '../lib/earSound';
  import { EarTrainer } from '../lib/earTrainer.svelte';
  import { percent, prettyDegree, prettyNote } from '../lib/format';

  const t = new EarTrainer();
  const opened = Date.now();
  let view = $state<'explore' | 'quiz'>('explore');
  let droneStop = $state<(() => void) | null>(null);
  let byGuitar = $state(false);
  let stopPitch: (() => void) | null = null;

  $effect(() => {
    void t.init();
  });

  /** What the round played, written out once it is answered. */
  const score = $derived.by(() => {
    const q = t.question;
    const f = t.feedback;
    if (!q || !f) return null;
    return earScore({
      tonic: t.tonic,
      mode: t.stage.mode,
      cadence: settings.ear.cadence,
      root: tonicMidi(t.tonic) + 12,
      heard: { midi: q.midi, degree: q.degree },
      answered: f.answeredMidi === null ? undefined : { midi: f.answeredMidi, degree: f.answer },
      resolution: settings.ear.resolve,
    });
  });

  const pads = $derived(
    [...t.stage.degrees].sort((a, b) => degreeSemitones(a) - degreeSemitones(b)),
  );

  function toggleDrone() {
    if (droneStop) {
      droneStop();
      droneStop = null;
    } else droneStop = startDrone(tonicMidi(t.tonic));
  }

  async function toggleGuitar() {
    byGuitar = !byGuitar;
    stopPitch?.();
    stopPitch = null;
    if (!byGuitar) return;
    const input = await ensureInput().catch(() => null);
    if (!input) return (byGuitar = false);
    stopPitch = trackPitch(input.source, (n) => {
      const d = degreeForChroma(n.midi % 12, tonicMidi(t.tonic) % 12, t.stage.degrees);
      if (d && view === 'quiz') void t.answer(d);
    });
  }

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof HTMLSelectElement || view !== 'quiz') return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!t.question || t.feedback) void t.ask();
    } else if (e.key === 'r') void t.replay();
    else if (/^[1-7]$/.test(e.key)) {
      const d = pads.find((p) => p.replace(/[b#]/g, '') === e.key);
      if (d) void t.answer(d);
    }
  }

  onDestroy(() => {
    droneStop?.();
    stopPitch?.();
    stopEarSound();
    void logPractice('ear', (Date.now() - opened) / 1000);
  });
</script>

<svelte:window onkeydown={onKey} />

<header class="row head">
  <h1>Ear</h1>
  <select
    value={t.stageId}
    aria-label="Stage"
    onchange={(e) => t.selectStage(e.currentTarget.value)}
  >
    {#each earStages as s, i (s.id)}
      <option value={s.id} disabled={i > t.unlocked}>
        {s.title}{i > t.unlocked ? ' (locked)' : ''}
      </option>
    {/each}
  </select>
  <div class="seg" role="group" aria-label="View">
    <button aria-pressed={view === 'explore'} onclick={() => (view = 'explore')}>Explore</button>
    <button aria-pressed={view === 'quiz'} onclick={() => (view = 'quiz')}>Quiz</button>
  </div>
</header>

<div class="row key">
  <p>Key of <strong>{prettyNote(t.tonic)} {t.stage.mode}</strong></p>
  <button class="btn link" onclick={() => t.newKey()}>New key</button>
  <button class="btn link" onclick={toggleDrone}>{droneStop ? 'Stop drone' : 'Drone'}</button>
  <button class="btn link" onclick={() => playCadence(t.tonic, t.stage.mode, settings.ear.cadence)}>
    Cadence
  </button>
</div>

{#if view === 'explore'}
  <p class="quiet lead">
    Play the cadence, then each degree. Notice how each note leans: 7 pulls up to 1, 4 leans down to
    3. Compare two degrees back to back before you quiz.
  </p>
  <div class="pads">
    {#each pads as d (d)}
      <button class="pad" onclick={() => t.explore(d)}>{prettyDegree(d)}</button>
    {/each}
  </div>
{:else}
  <div class="row quiz-bar">
    <button
      class="btn primary"
      onclick={() => t.ask()}
      disabled={t.waiting || (!!t.question && !t.feedback)}
    >
      {t.question ? 'Next' : 'Start'}
    </button>
    <button class="btn" onclick={() => t.replay()} disabled={!t.question || t.waiting}>
      Replay
    </button>
    <label class="row small">
      <input type="checkbox" checked={byGuitar} onchange={toggleGuitar} /> Answer on guitar
    </label>
  </div>
  {#if t.waiting && settings.ear.singFirst}<p class="quiet">Sing the note, then answer.</p>{/if}

  <div class="pads">
    {#each pads as d (d)}
      <button
        class="pad"
        class:right={t.feedback && d === t.feedback.degree}
        class:wrong={t.feedback && !t.feedback.correct && d === t.feedback.answer}
        disabled={!t.question || !!t.feedback || t.waiting}
        onclick={() => t.answer(d)}
      >
        {prettyDegree(d)}
      </button>
    {/each}
  </div>

  <p class="feedback" aria-live="polite">
    {#if t.feedback?.correct}<span class="ok">Correct: {prettyDegree(t.feedback.degree)}</span>
    {:else if t.feedback}
      <span class="bad">That was {prettyDegree(t.feedback.degree)}</span>, you answered {prettyDegree(
        t.feedback.answer,
      )}.
    {:else if byGuitar && audioState.input}<span class="quiet">
        Play your answer on the guitar.
      </span>
    {/if}
  </p>

  {#if score}<EarStaff {score} correct={!!t.feedback?.correct} />{/if}

  <p class="small quiet">
    {#if t.accuracy !== null}Last {t.recent.length}: {percent(t.accuracy)} correct.{/if}
    {percent(settings.ear.promoteThreshold)} over the last {settings.ear.promoteWindow} answers unlocks
    the next stage. Enter for the next note, R replays, number keys answer.
  </p>
{/if}

<style>
  .head {
    gap: 1.25rem;
  }
  .key {
    margin: 1rem 0 1.5rem;
  }
  .lead {
    max-width: 58ch;
    margin-bottom: 1.5rem;
  }
  .quiz-bar {
    margin-bottom: 1.5rem;
  }
  .pads {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    margin-bottom: 1.5rem;
  }
  .pad {
    min-width: 4.5rem;
    padding: 0.9rem 1rem;
    font-size: var(--t-28);
    font-weight: 650;
    border: 1px solid var(--rule);
    border-radius: var(--r-ctl);
    background: var(--surface);
    cursor: pointer;
  }
  .pad:hover:not(:disabled) {
    border-color: var(--ink);
  }
  .pad:disabled {
    cursor: default;
  }
  .pad.right {
    background: var(--clean);
    border-color: var(--clean);
    color: #fff;
  }
  .pad.wrong {
    background: var(--miss);
    border-color: var(--miss);
    color: #fff;
  }
  .feedback {
    min-height: 1.5rem;
    font-size: var(--t-20);
    margin-bottom: 1rem;
  }
</style>
