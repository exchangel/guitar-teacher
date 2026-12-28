<script lang="ts">
  import { onMount } from 'svelte';
  import { heardClick } from '../../audio/calibration';
  import { listInputs, realInputId, type InputDevice } from '../../audio/input';
  import { db } from '../../data/db';
  import type { DeviceProfile } from '../../data/models';
  import { settings } from '../../settings/store.svelte';
  import InputCalibration from '../components/InputCalibration.svelte';
  import KeyboardCalibration from '../components/KeyboardCalibration.svelte';
  import LevelMeter from '../components/LevelMeter.svelte';
  import { audioState, closeInput, ensureInput, refreshProfile } from '../lib/audioState.svelte';
  import { percent } from '../lib/format';

  let devices = $state<InputDevice[]>([]);
  let profiles = $state<DeviceProfile[]>([]);
  let listError = $state('');

  async function refresh() {
    try {
      devices = await listInputs();
      listError = '';
      const id = await realInputId(settings.audio.inputDeviceId);
      if (id !== settings.audio.inputDeviceId) await choose(id);
    } catch {
      listError = 'The browser did not allow access to audio inputs.';
    }
    profiles = await db.devices.toArray();
  }

  async function choose(id: string) {
    settings.audio.inputDeviceId = id;
    closeInput();
    await ensureInput().catch(() => {});
  }

  async function setOffset(p: DeviceProfile, value: number) {
    await db.devices.update(p.id, { manualOffsetMs: value });
    await refreshProfile();
    await refresh();
  }

  async function remove(p: DeviceProfile) {
    await db.devices.delete(p.id);
    await refreshProfile();
    await refresh();
  }

  const best = $derived(
    [...profiles]
      .filter((p) => p.detectionRate !== null && !heardClick(p.jitterMs))
      .sort((a, b) => b.detectionRate! - a.detectionRate! || a.jitterMs - b.jitterMs)[0],
  );

  // opening the input first means one permission question; firefox names the inputs
  // only while one of them is open.
  onMount(async () => {
    await ensureInput().catch(() => {});
    await refresh();
  });
</script>

<h1>Audio setup</h1>
<p class="quiet intro">
  Hear yourself through the amp or headphones; the computer only measures. Use wired speakers or
  headphones for the click, because Bluetooth adds a delay that keeps changing. With a microphone,
  wear headphones so the click doesn't count as a note.
</p>

<section class="section stack">
  <h2>Input</h2>
  <div class="flow">
    <select
      aria-label="Input device"
      value={settings.audio.inputDeviceId}
      onchange={(e) => choose(e.currentTarget.value)}
    >
      <option value="">System default</option>
      {#each devices as d (d.id)}
        <option value={d.id}>{d.label}</option>
      {/each}
    </select>
    <button class="btn ghost small" onclick={refresh}>Refresh list</button>
  </div>
  {#if listError}<p class="bad">{listError}</p>{/if}
  {#if audioState.error}<p class="bad">{audioState.error}</p>{/if}
  {#if audioState.input}
    <p class="small">Listening to {audioState.input.label}</p>
    <LevelMeter level={audioState.level} />
    <p class="small quiet">Aim for -30 to -10 dBFS when you pick hard.</p>
  {:else if !audioState.error}
    <p class="quiet">Press any key or click the page to open the input.</p>
  {/if}
</section>

{#if audioState.input}
  <section class="section">
    <h2>Calibrate this input</h2>
    <InputCalibration input={audioState.input} onsaved={refresh} />
  </section>
{/if}

<section class="section stack">
  <h2>Compare inputs</h2>
  {#if profiles.length === 0}
    <p class="quiet">Calibrate at least one input to compare them here.</p>
  {:else}
    <table class="data">
      <thead>
        <tr>
          <th>Input</th>
          <th>Latency</th>
          <th>Jitter</th>
          <th>Repeatability</th>
          <th>Detected</th>
          <th>Extra</th>
          <th>Manual offset</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {#each profiles as p (p.id)}
          <tr>
            <td>
              {p.id}{p === best ? ' (most reliable)' : ''}
              {#if heardClick(p.jitterMs)}<br /><span class="small bad">Heard the click</span>{/if}
            </td>
            <td>{Math.round(p.latencyMs)} ms</td>
            <td>±{Math.round(p.jitterMs)} ms</td>
            <td>{Math.round(p.spreadMs)} ms</td>
            <td>{p.detectionRate === null ? '–' : percent(p.detectionRate)}</td>
            <td>{p.extraRate === null ? '–' : percent(p.extraRate)}</td>
            <td>
              <input
                type="number"
                class="offset"
                value={p.manualOffsetMs}
                aria-label="Manual offset for {p.id} in ms"
                onchange={(e) => setOffset(p, Number(e.currentTarget.value))}
              /> ms
            </td>
            <td class="flow">
              {#if p.deviceId !== settings.audio.inputDeviceId}
                <button class="link" onclick={() => choose(p.deviceId)}>Use</button>
              {/if}
              <button class="link" onclick={() => remove(p)}>Delete</button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p class="small quiet">
      Jitter is the spread within a run; repeatability is how far the three runs disagree. Lower is
      better for both.
    </p>
  {/if}
</section>

<section class="section">
  <h2>Keyboard</h2>
  <KeyboardCalibration />
</section>

<style>
  .intro {
    margin-top: 0.5rem;
    max-width: 62ch;
  }
  .offset {
    width: 5rem;
  }
</style>
