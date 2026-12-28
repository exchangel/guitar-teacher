<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { SongSession } from '../lib/songSession.svelte';
  import { TUNINGS } from '../../core/theory/fretboard';
  import { shapeKey } from '../../core/theory/keyFinder';
  import { prettyNote } from '../lib/format';
  import { useMainAction } from '../lib/mainAction';
  import { touchPractice } from '../lib/practiceClock';
  import SongSections from './SongSections.svelte';
  import SongSettings from './SongSettings.svelte';
  import SongTakes from './SongTakes.svelte';
  import TakeStatus from './TakeStatus.svelte';

  let { id }: { id: number } = $props();

  const s = new SongSession();
  let scoreEl: HTMLDivElement;
  let scrollEl: HTMLDivElement;

  onMount(() => void s.open(id, scoreEl, scrollEl));
  onDestroy(() => s.close());
  useMainAction({
    run: () => s.ready && s.playPause(),
    stop: () => s.stop(),
    anywhere: () => s.ready,
  });
  // the score engine makes its own sound, so the practice clock has to be told.
  $effect(() => {
    if (!s.playing) return;
    const id = setInterval(touchPractice, 5000);
    return () => clearInterval(id);
  });

  const best = $derived(s.song?.milestones.reduce((m, x) => Math.max(m, x.speed), 0) ?? 0);
  const keyText = $derived.by(() => {
    const k = s.info?.key;
    if (!k || k.confidence < 0.5) return '';
    const capo = s.song?.capo ?? 0;
    const shapes = capo ? `, played as ${prettyNote(shapeKey(k, capo))} ${k.mode} shapes` : '';
    return `probably ${prettyNote(k.tonic)} ${k.mode}${shapes}`;
  });

  function setSpeed(v: number) {
    s.speed = v;
    s.apply();
  }

  function onKey(e: KeyboardEvent) {
    const t = e.target;
    if (t instanceof Element && t.closest('input:not([type=range], [type=checkbox]), select'))
      return;
    if (e.key === 'c' && s.looping) void s.markLoop(true);
    else if (e.key === 'x' && s.looping) void s.markLoop(false);
  }
</script>

<svelte:window onkeydown={onKey} />

<header class="flow head">
  <div>
    <a href="#/songs" class="quiet small">All songs</a>
    <h1>{s.info?.title ?? s.song?.title ?? 'Loading'}</h1>
    {#if s.song}
      <p class="quiet small">
        {[
          s.info?.artist,
          TUNINGS.find((t) => t.id === s.song?.tuning)?.label ?? s.song.tuning,
          s.song.capo ? `Capo ${s.song.capo}` : '',
          keyText,
        ]
          .filter(Boolean)
          .join(', ')}
      </p>
      <SongSettings session={s} song={s.song} />
    {/if}
  </div>
</header>

{#if s.error}<p class="bad">{s.error}</p>{/if}

<div class="transport flow">
  <button class="btn" disabled={!s.ready} onclick={() => s.playPause()}>
    {s.playing ? 'Pause' : 'Play'}
  </button>
  <button class="btn ghost small" disabled={!s.ready} onclick={() => s.stop()}>Stop</button>
  <label class="flow speed">
    Speed
    <input
      type="range"
      min="25"
      max="150"
      step="5"
      value={s.speed}
      oninput={(e) => setSpeed(Number(e.currentTarget.value))}
      onchange={() => void s.rememberSpeed()}
    />
    <span class="num">{s.speed}%</span>
  </label>
  <label>
    <input type="checkbox" bind:checked={s.countIn} onchange={() => s.apply()} /> Count-in
  </label>
  <label>
    <input type="checkbox" bind:checked={s.metronome} onchange={() => s.apply()} /> Click
  </label>
  {#if s.info && s.info.tracks.length > 1}
    <select
      value={s.track}
      aria-label="Track"
      onchange={(e) => s.showTrack(Number(e.currentTarget.value))}
    >
      {#each s.info.tracks as t (t.index)}<option value={t.index}>{t.name}</option>{/each}
    </select>
  {/if}
  <label>
    <input type="checkbox" bind:checked={s.muted} onchange={() => s.apply()} /> Mute this track
  </label>
  <TakeStatus takes={s.takes} />
</div>

{#if s.song}
  <SongSections session={s} bars={s.info?.bars ?? 0} />

  <div class="flow full">
    <span>
      Whole song{best ? `: best full run at ${best}%` : ''}.
    </span>
    {#if s.looping}
      <button class="btn ghost small" onclick={() => s.loopSection(null)}>Play whole song</button>
    {:else}
      <button class="btn ghost small" onclick={() => void s.markFullRun()}>
        Played it through at {s.speed}%
      </button>
      {#if s.lastRun}
        <span class="ok small">Saved a full run at {s.lastRun.speed}%.</span>
        <button class="link" onclick={() => void s.undoFullRun()}>Undo</button>
      {/if}
    {/if}
  </div>

  <SongTakes song={s.song} version={s.takes.version} />
{/if}

<p class="quiet small hint">
  <kbd>Space</kbd> plays and pauses. Drag across the score to loop those bars; a click moves the playhead.
</p>
<div class="score-scroll" data-own-clicks bind:this={scrollEl}>
  <div class="score" bind:this={scoreEl}></div>
</div>

<style>
  .head h1 {
    margin-top: 0.25rem;
  }
  .transport {
    position: sticky;
    top: 0;
    z-index: 2;
    margin-top: 1.25rem;
    padding: 0.75rem 0;
    background: var(--paper);
    border-bottom: 1px solid var(--line);
  }
  .speed input {
    width: 10rem;
  }
  .full {
    margin-top: 1rem;
  }
  .hint {
    margin-top: 1.25rem;
  }
  .score-scroll {
    margin-top: 0.5rem;
    max-height: 70vh;
    overflow: auto;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: #fff;
  }
  .score {
    min-height: 12rem;
    color: #1e2633;
  }
  /* alphaTab's playback cursor and selection; the score sits on white in both themes. */
  .score :global(.at-cursor-bar) {
    background: rgb(47 100 200 / 0.08);
  }
  .score :global(.at-cursor-beat) {
    background: #2f64c8;
    width: 3px;
  }
  /* opacity on the layer, so overlapping pieces of the selection don't darken. */
  .score :global(.at-selection) {
    opacity: 0.16;
  }
  .score :global(.at-selection div) {
    background: #2f64c8;
  }
  .score :global(.at-highlight *) {
    fill: #2f64c8;
    stroke: #2f64c8;
  }
</style>
