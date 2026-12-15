<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { RecordingRow } from '../../data/models';
  import { deleteRecording } from '../../data/repo';
  import { shortDay } from '../lib/chartScale';

  interface Props {
    rows: RecordingRow[];
    /** What the take is, e.g. "Chorus at 80%". */
    describe: (r: RecordingRow) => string;
    onchange: () => void;
  }
  let { rows, describe, onchange }: Props = $props();

  // Object URLs are made once per take and released when the list goes away.
  const urls: Record<number, string> = {};
  const url = (r: RecordingRow) => (urls[r.id!] ??= URL.createObjectURL(r.blob));
  const mmss = (s: number) =>
    `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  async function remove(r: RecordingRow) {
    if (!confirm(`Delete this take (${describe(r)})?`)) return;
    await deleteRecording(r.id!);
    onchange();
  }

  onDestroy(() => Object.values(urls).forEach((u) => URL.revokeObjectURL(u)));
</script>

<table class="data takes">
  <tbody>
    {#each rows as r (r.id)}
      <tr>
        <td>{describe(r)}</td>
        <td>{shortDay(r.day)}</td>
        <td class="num">{mmss(r.durationSec)}</td>
        <td><audio controls preload="none" src={url(r)}></audio></td>
        <td><button class="btn link quiet" onclick={() => void remove(r)}>Delete</button></td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  audio {
    height: 2rem;
    max-width: 100%;
  }
</style>
