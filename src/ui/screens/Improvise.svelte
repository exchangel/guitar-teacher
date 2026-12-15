<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { resumeAudio } from '../../audio/context';
  import { startRecording, type Recorder } from '../../audio/recorder';
  import { startDrone } from '../../audio/sounds';
  import { getTuning } from '../../core/theory/fretboard';
  import type { RecordingRow } from '../../data/models';
  import { addRecording, getKV, logPractice, recordingsOf } from '../../data/repo';
  import { settings } from '../../settings/store.svelte';
  import Fretboard from '../components/Fretboard.svelte';
  import TakeList from '../components/TakeList.svelte';
  import { audioState, ensureInput } from '../lib/audioState.svelte';
  import { TONICS, tonicMidi } from '../lib/earSound';
  import { prettyNote } from '../lib/format';
  import { scaleMarks } from '../lib/theoryMarks';

  let tonic = $state('C');
  let mode = $state<'major' | 'minor'>('major');
  let full = $state(false);
  let stopDrone = $state<(() => void) | null>(null);
  let recorder = $state<Recorder | null>(null);
  let elapsed = $state(0);
  let rows = $state.raw<RecordingRow[]>([]);
  let tick: ReturnType<typeof setInterval> | undefined;
  const opened = Date.now();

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

  async function toggleRecording() {
    if (recorder) {
      clearInterval(tick);
      const r = await recorder.stop();
      recorder = null;
      await addRecording({ kind: 'improv', label: `Improvising in ${key}`, ...r });
      await load();
      return;
    }
    const input = await ensureInput().catch(() => null);
    if (!input) return;
    recorder = startRecording(input.stream);
    const started = Date.now();
    elapsed = 0;
    tick = setInterval(() => (elapsed = (Date.now() - started) / 1000), 250);
  }

  onDestroy(() => {
    stopDrone?.();
    clearInterval(tick);
    void recorder?.stop();
    void logPractice('improvise', (Date.now() - opened) / 1000);
  });
</script>

<h1>Improvise</h1>
<p class="quiet intro">
  Play over the drone. Aim for the root and the other chord tones on strong beats, and repeat a
  short idea before changing it. Record, then listen back.
</p>

<div class="row controls">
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
  <button class="btn" aria-pressed={!!stopDrone} onclick={toggleDrone}>
    {stopDrone ? 'Stop drone' : `Drone on ${prettyNote(tonic)}`}
  </button>
</div>

<Fretboard tuning={getTuning('standard')} frets={settings.display.frets} {marks} />

<section class="section stack">
  <div class="row">
    <button class="btn primary" onclick={toggleRecording}>
      {recorder
        ? `Stop recording (${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')})`
        : 'Record'}
    </button>
    {#if audioState.error}<span class="bad small">{audioState.error}</span>{/if}
  </div>
  {#if rows.length}
    <TakeList {rows} describe={(r) => r.label} onchange={load} />
  {:else}
    <p class="quiet small">Your recordings will be listed here.</p>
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
