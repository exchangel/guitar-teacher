<script lang="ts">
  import { onDestroy } from 'svelte';
  import { startDrone } from '../../audio/sounds';
  import { earStages } from '../../core/curriculum/content';
  import { degreeFeel, degreeForChroma } from '../../core/ear/degrees';
  import { earScore } from '../../core/ear/notation';
  import { degreeSemitones } from '../../core/theory/scales';
  import { settings } from '../../settings/store.svelte';
  import AnswerByGuitar from '../components/AnswerByGuitar.svelte';
  import EarIntro from '../components/EarIntro.svelte';
  import EarRound from '../components/EarRound.svelte';
  import EarStaff from '../components/EarStaff.svelte';
  import NextIn from '../components/NextIn.svelte';
  import { playCadence, tonicMidi } from '../lib/earSound';
  import { EarTrainer } from '../lib/earTrainer.svelte';
  import { percent, prettyDegree, prettyNote } from '../lib/format';
  import { useMainAction } from '../lib/mainAction';
  import { listenForAnswers } from '../lib/pitchAnswers.svelte';

  const t = new EarTrainer();
  void t.init();
  let view = $state<'quiz' | 'explore'>('quiz');
  let droneStop = $state.raw<(() => void) | null>(null);

  /** what the round played, written out once it is answered. */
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

  function show(v: typeof view) {
    t.stop();
    view = v;
  }

  const cadence = () => void playCadence(t.tonic, t.stage.mode, settings.ear.cadence);

  function stopDrone() {
    droneStop?.();
    droneStop = null;
  }

  function toggleDrone() {
    if (droneStop) stopDrone();
    else droneStop = startDrone(tonicMidi(t.tonic));
  }

  function newKey() {
    const droning = !!droneStop;
    stopDrone();
    t.newKey();
    if (droning) toggleDrone();
  }

  const press = (d: string) => void (view === 'quiz' ? t.answer(d) : t.explore(d));

  listenForAnswers((n) => {
    // the guitar hears the app too, so it answers only once the note has rung out.
    if (view !== 'quiz' || t.phase !== 'answer') return;
    const d = degreeForChroma(n.midi % 12, tonicMidi(t.tonic) % 12, t.stage.degrees);
    if (d) void t.answer(d);
  });

  useMainAction({
    run: () => (view === 'quiz' ? void t.main() : cadence()),
    stop: () => t.stop(),
    anywhere: () => view === 'quiz' && (t.phase === 'idle' || t.phase === 'feedback'),
  });

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof Element && e.target.closest('input, select')) return;
    if (e.key === 'r' && view === 'quiz') void t.replay();
    else if (/^[1-7]$/.test(e.key)) {
      const d = pads.find((p) => p.replace(/[b#]/g, '') === e.key);
      if (d) press(d);
    }
  }

  onDestroy(() => {
    stopDrone();
    t.stop();
  });
</script>

<svelte:window onkeydown={onKey} />

<header class="flow head">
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
    <button aria-pressed={view === 'quiz'} onclick={() => show('quiz')}>Quiz</button>
    <button aria-pressed={view === 'explore'} onclick={() => show('explore')}>Explore</button>
  </div>
  <p class="key">
    Key of <strong>{prettyNote(t.tonic)} {t.stage.mode}</strong>
    <button class="link" onclick={newKey}>New key</button>
  </p>
</header>

<EarIntro />

{#if view === 'quiz'}
  <EarRound {t} />
{:else}
  <div class="flow lead">
    <button class="btn ghost small" onclick={cadence}>Play the chords</button>
    <button class="btn ghost small" onclick={toggleDrone}>
      {droneStop ? 'Stop the drone' : 'Hold the home note'}
    </button>
    <span class="quiet">Then play the steps one by one and compare each with home.</span>
  </div>
{/if}

<div class="pads" role="group" aria-label="Scale steps">
  {#each pads as d (d)}
    <button
      class="pad"
      class:right={view === 'quiz' && t.feedback && d === t.feedback.degree}
      class:wrong={view === 'quiz' && t.feedback && !t.feedback.correct && d === t.feedback.answer}
      disabled={view === 'quiz' && !t.canAnswer}
      onclick={() => press(d)}
    >
      {prettyDegree(d)}<small>{degreeFeel(d)}</small>
    </button>
  {/each}
</div>

{#if view === 'quiz'}
  <div class="flow">
    <button class="btn" class:ghost={t.phase !== 'idle'} onclick={() => t.main()}>
      {t.phase === 'idle' ? 'Start' : t.phase === 'feedback' ? 'Next' : 'Hear it again'}
      <kbd>Space</kbd>
    </button>
    <NextIn countdown={t.countdown} />
    <AnswerByGuitar />
    {#if t.accuracy !== null}
      <span class="num score">
        {percent(t.accuracy)} of the last {t.recent.length} right
      </span>
    {/if}
  </div>
  {#if t.promoted}
    <p class="flow promoted">
      <strong class="ok">Next stage unlocked.</strong>
      <button class="btn" onclick={() => t.nextStage()}>
        {earStages[t.unlocked]?.title}
      </button>
    </p>
  {/if}
  {#if score}<EarStaff {score} correct={!!t.feedback?.correct} />{/if}
{/if}

<style>
  .head {
    gap: 1.25rem;
  }
  .key {
    margin-left: auto;
  }
  .key .link {
    margin-left: 0.75rem;
  }
  .lead {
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
    font-weight: 500;
    line-height: 1.2;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    cursor: pointer;
  }
  .pad small {
    display: block;
    font-size: var(--t-14);
    font-weight: 400;
    color: var(--ink-soft);
  }
  .pad.right small,
  .pad.wrong small {
    color: inherit;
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
    background: var(--warn);
    border-color: var(--warn);
    color: #fff;
  }
  .score {
    margin-left: auto;
  }
  .promoted {
    margin-top: 1rem;
  }
</style>
