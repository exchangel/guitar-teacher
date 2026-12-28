<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { resumeAudio } from '../../audio/context';
  import { startRecording, type Recorder } from '../../audio/recorder';
  import { startDrone } from '../../audio/sounds';
  import { getTuning } from '../../core/theory/fretboard';
  import type { RecordingRow } from '../../data/models';
  import { addRecording, getKV, recordingsOf } from '../../data/repo';
  import { settings } from '../../settings/store.svelte';
  import Fretboard from '../components/Fretboard.svelte';
  import TakeList from '../components/TakeList.svelte';
  import { audioState, ensureInput } from '../lib/audioState.svelte';
  import { TONICS, tonicMidi } from '../lib/earSound';
  import { prettyNote } from '../lib/format';
  import { useMainAction } from '../lib/mainAction';
  import { scaleMarks } from '../lib/theoryMarks';

  let tonic = $state('C');
  let mode = $state<'major' | 'minor'>('major');
  let full = $state(false);
  let stopDrone = $state.raw<(() => void) | null>(null);
  let recorder = $state.raw<Recorder | null>(null);
  let elapsed = $state(0);
  let rows = $state.raw<RecordingRow[]>([]);
  let tick: ReturnType<typeof setInterval> | undefined;

  const key = $derived(`${prettyNote(tonic)} ${mode}`);
  const scaleId = $derived(full ? mode : `${mode}-pent`);
  const marks = $derived(
    scaleMarks({
      tuning: getTuning('standard'),
      frets: settings.display.frets,
      capo: 0,
      tonic,
      scaleId,
      labels: settings.display.fretLabels,
      chord: null,
      range: null,
    }),
  );

  const load = async () => (rows = await recordingsOf('improv'));
  onMount(async () => {
    const [t, m] = (await getKV('earKey', 'C major')).split(' ');
    if (t && TONICS.includes(t)) tonic = t;
    mode = m === 'minor' ? 'minor' : 'major';
    await load();
  });

  async function toggleDrone() {
    if (stopDrone) {
      stopDrone();
      stopDrone = null;
      return;
    }
    await resumeAudio();
    stopDrone = startDrone(tonicMidi(tonic));
  }

  function retune() {
    if (!stopDrone) return;
    stopDrone();
    stopDrone = startDrone(tonicMidi(tonic));
  }

  async function saveRecording() {
    clearInterval(tick);
    const rec = recorder;
    recorder = null;
    if (!rec) return;
    const label = `Improvising in ${key}`;
    await addRecording({ kind: 'improv', label, ...(await rec.stop()) });
  }

  async function toggleRecording() {
    if (recorder) {
      await saveRecording();
      return load();
    }
    const input = await ensureInput().catch(() => null);
    if (!input) return;
    recorder = startRecording(input.stream);
    const started = Date.now();
    elapsed = 0;
    tick = setInterval(() => (elapsed = (Date.now() - started) / 1000), 250);
  }

  useMainAction({ run: () => void toggleDrone(), anywhere: () => true });

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof Element && e.target.closest('input, select')) return;
    if (e.key === 'r' && !e.repeat && !e.ctrlKey && !e.metaKey) void toggleRecording();
  }

  // leaving the screen keeps what was recorded.
  onDestroy(() => {
    stopDrone?.();
    void saveRecording();
  });
</script>

<svelte:window onkeydown={onKey} />

<h1>Improvise</h1>
<p class="quiet intro">
  Aim for the root and the other chord tones on strong beats. Repeat a short idea before you change
  it.
</p>

<div class="flow controls">
  <select
    aria-label="Key"
    value={tonic}
    onchange={(e) => {
      tonic = e.currentTarget.value;
      retune();
    }}
  >
    {#each TONICS as t (t)}<option value={t}>{prettyNote(t)}</option>{/each}
  </select>
  <div class="seg" role="group" aria-label="Mode">
    <button aria-pressed={mode === 'major'} onclick={() => (mode = 'major')}>Major</button>
    <button aria-pressed={mode === 'minor'} onclick={() => (mode = 'minor')}>Minor</button>
  </div>
  <div class="seg" role="group" aria-label="Notes shown">
    <button aria-pressed={!full} onclick={() => (full = false)}>Pentatonic</button>
    <button aria-pressed={full} onclick={() => (full = true)}>Full scale</button>
  </div>
  <button class="btn ghost small" aria-pressed={!!stopDrone} onclick={toggleDrone}>
    {stopDrone ? 'Stop drone' : `Drone on ${prettyNote(tonic)}`}
  </button>
</div>

<Fretboard tuning={getTuning('standard')} frets={settings.display.frets} {marks} />

<section class="section stack">
  <div class="flow">
    <button class="btn" onclick={toggleRecording}>
      {recorder
        ? `Stop recording (${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')})`
        : 'Record'}
    </button>
    {#if audioState.error}<span class="bad small">{audioState.error}</span>{/if}
    <p class="keys">
      <span><kbd>Space</kbd> or a click anywhere: drone</span>
      <span><kbd>R</kbd> record</span>
    </p>
  </div>
  {#if rows.length}
    <TakeList {rows} describe={(r) => r.label} onchange={load} />
  {/if}
</section>

<style>
  .intro {
    max-width: 62ch;
    margin: 0.5rem 0 1.5rem;
  }
  .controls {
    gap: 1rem;
    margin-bottom: 1.25rem;
  }
</style>
