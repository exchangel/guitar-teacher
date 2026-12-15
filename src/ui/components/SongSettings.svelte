<script lang="ts">
  import { TUNINGS } from '../../core/theory/fretboard';
  import { prettyNote } from '../lib/format';
  import { clamp } from '../../core/util/stats';
  import type { Song } from '../../data/models';
  import { go } from '../lib/router.svelte';
  import type { SongSession } from '../lib/songSession.svelte';
  import { selectKey, theoryView } from '../lib/theoryState.svelte';

  let { session: s, song }: { session: SongSession; song: Song } = $props();

  const known = $derived(TUNINGS.some((t) => t.id === song.tuning));
  const save = (patch: Partial<Song>) => void s.update({ ...song, ...patch });
  const num = (e: Event, lo: number, hi: number) =>
    clamp(Number((e.currentTarget as HTMLInputElement).value) || lo, lo, hi);

  const key = $derived(s.info?.key && s.info.key.confidence >= 0.5 ? s.info.key : null);

  /** Opens the theory fretboard in this song's tuning, capo and estimated key. */
  function showOnNeck() {
    theoryView.tuningId = known ? song.tuning : 'standard';
    theoryView.capo = song.capo;
    if (key) {
      selectKey(key.index, key.mode);
      theoryView.scaleId = key.mode;
    }
    go('theory/explore');
  }
</script>

<details>
  <summary>Tuning and capo</summary>
  <div class="row fields">
    <label class="row">
      Tuning
      <select
        value={known ? song.tuning : ''}
        onchange={(e) => save({ tuning: e.currentTarget.value })}
      >
        {#if !known}<option value="" disabled>{song.tuning || 'Not recognized'}</option>{/if}
        {#each TUNINGS as t (t.id)}<option value={t.id}>{t.label}</option>{/each}
      </select>
    </label>
    <label class="row">
      Capo
      <input
        type="number"
        min="0"
        max="12"
        value={song.capo}
        onchange={(e) => save({ capo: num(e, 0, 12) })}
      />
    </label>
    <button class="btn link" onclick={showOnNeck}>
      {key ? `See ${prettyNote(key.tonic)} ${key.mode} on the fretboard` : 'See the fretboard'}
    </button>
  </div>
</details>

<style>
  details {
    margin-top: 0.75rem;
  }
  summary {
    cursor: pointer;
    color: var(--ink-2);
  }
  .fields {
    margin-top: 0.75rem;
  }
  input {
    width: 4.5rem;
  }
</style>
