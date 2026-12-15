<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { startRecording, type Recorder } from '../../audio/recorder';
  import { dayOf } from '../../core/util/date';
  import { db } from '../../data/db';
  import type { RecordingRow } from '../../data/models';
  import { audioState, ensureInput } from '../lib/audioState.svelte';
  import { shortDay } from '../lib/chartScale';

  let rows = $state.raw<RecordingRow[]>([]);
  let recorder: Recorder | null = null;
  let recording = $state(false);
  let elapsed = $state(0);
  let label = $state(`Week of ${shortDay(dayOf())}`);
  let beforeId = $state<number | null>(null);
  let afterId = $state<number | null>(null);
  let tick: ReturnType<typeof setInterval> | undefined;
  const urls: Record<number, string> = {};

  const url = (r: RecordingRow) => (urls[r.id!] ??= URL.createObjectURL(r.blob));
  const byId = (id: number | null) => rows.find((r) => r.id === id) ?? null;
  const mmss = (s: number) =>
    `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  async function refresh() {
    rows = await db.recordings.orderBy('at').reverse().toArray();
    afterId ??= rows[0]?.id ?? null;
    beforeId ??= rows.at(-1)?.id ?? null;
  }
  onMount(refresh);

  async function toggle() {
    if (recording && recorder) {
      clearInterval(tick);
      recording = false;
      const r = await recorder.stop();
      recorder = null;
      const now = new Date();
      const id = await db.recordings.add({
        at: now.toISOString(),
        day: dayOf(now),
        label: label.trim() || shortDay(dayOf(now)),
        blob: r.blob,
        mimeType: r.mimeType,
        durationSec: r.durationSec,
      });
      afterId = id ?? null;
      await refresh();
      return;
    }
    const input = await ensureInput().catch(() => null);
    if (!input) return;
    recorder = startRecording(input.stream);
    recording = true;
    elapsed = 0;
    const started = Date.now();
    tick = setInterval(() => (elapsed = (Date.now() - started) / 1000), 250);
  }

  async function remove(r: RecordingRow) {
    if (!confirm(`Delete the recording "${r.label}"?`)) return;
    await db.recordings.delete(r.id!);
    if (beforeId === r.id) beforeId = null;
    if (afterId === r.id) afterId = null;
    await refresh();
  }

  onDestroy(() => {
    clearInterval(tick);
    void recorder?.stop();
    for (const u of Object.values(urls)) URL.revokeObjectURL(u);
  });
</script>

<p class="quiet">
  Record the same passage once a week. Hearing last month next to today shows progress that daily
  practice hides.
</p>
<div class="row">
  <input type="text" bind:value={label} aria-label="Recording name" disabled={recording} />
  <button class="btn primary" onclick={toggle}>
    {recording ? `Stop (${mmss(elapsed)})` : 'Record'}
  </button>
  {#if audioState.error}<span class="bad small">{audioState.error}</span>{/if}
</div>

{#if rows.length >= 2}
  <div class="compare">
    {#each [['Before', beforeId], ['After', afterId]] as const as [name, id], i (name)}
      {@const r = byId(id)}
      <div class="stack">
        <select
          value={id}
          aria-label="{name} recording"
          onchange={(e) => {
            const v = Number(e.currentTarget.value);
            if (i === 0) beforeId = v;
            else afterId = v;
          }}
        >
          {#each rows as x (x.id)}<option value={x.id}>{x.label}, {shortDay(x.day)}</option>{/each}
        </select>
        {#if r}<audio controls src={url(r)}></audio>{/if}
      </div>
    {/each}
  </div>
{/if}

{#if rows.length}
  <table class="data list">
    <thead><tr><th>Name</th><th>Day</th><th>Length</th><th></th><th></th></tr></thead>
    <tbody>
      {#each rows as r (r.id)}
        <tr>
          <td>{r.label}</td>
          <td>{shortDay(r.day)}</td>
          <td class="num">{mmss(r.durationSec)}</td>
          <td><audio controls preload="none" src={url(r)}></audio></td>
          <td><button class="btn link quiet" onclick={() => void remove(r)}>Delete</button></td>
        </tr>
      {/each}
    </tbody>
  </table>
{/if}

<style>
  .row {
    margin-top: 0.75rem;
  }
  .compare {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5rem;
    margin-top: 1.25rem;
  }
  .list {
    margin-top: 1.25rem;
  }
  audio {
    height: 2rem;
    max-width: 100%;
  }
  @media (max-width: 640px) {
    .compare {
      grid-template-columns: 1fr;
    }
  }
</style>
