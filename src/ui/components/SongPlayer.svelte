<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { logPractice } from '../../data/repo';
  import { SongSession } from '../lib/songSession.svelte';
  import { TUNINGS } from '../../core/theory/fretboard';
  import SongSections from './SongSections.svelte';
  import SongSettings from './SongSettings.svelte';
  import SongTakes from './SongTakes.svelte';

  let { id }: { id: number } = $props();

  const s = new SongSession();
  const opened = Date.now();
  let scoreEl: HTMLDivElement;
  let scrollEl: HTMLDivElement;

  onMount(() => void s.open(id, scoreEl, scrollEl));
  onDestroy(() => {
    s.close();
    void logPractice('song', (Date.now() - opened) / 1000);
  });

  const best = $derived(s.song?.milestones.reduce((m, x) => Math.max(m, x.speed), 0) ?? 0);

  function setSpeed(v: number) {
    s.speed = v;
    s.apply();
  }

  function onKey(e: KeyboardEvent) {
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement) return;
    if (e.key === ' ') {
      e.preventDefault();
      s.playPause();
    } else if (e.key === 'c' && s.looping) void s.markLoop(true);
    else if (e.key === 'x' && s.looping) void s.markLoop(false);
  }
</script>

<svelte:window onkeydown={onKey} />

<header class="row head">
  <div>
    <a href="#/songs" class="quiet small">All songs</a>
    <h1>{s.info?.title ?? s.song?.title ?? 'Loading'}</h1>
    {#if s.song}
      <p class="quiet small">
        {[
          s.info?.artist,
          TUNINGS.find((t) => t.id === s.song?.tuning)?.label ?? s.song.tuning,
          s.song.capo ? `Capo ${s.song.capo}` : '',
        ]
          .filter(Boolean)
          .join(', ')}
      </p>
      <SongSettings session={s} song={s.song} />
    {/if}
  </div>
</header>

{#if s.error}<p class="bad">{s.error}</p>{/if}

<div class="transport row">
  <button class="btn primary" disabled={!s.ready} onclick={() => s.playPause()}>
    {s.playing ? 'Pause' : 'Play'}
  </button>
  <button class="btn" disabled={!s.ready} onclick={() => s.stop()}>Stop</button>
  <label class="row speed">
    Speed
    <input
      type="range"
      min="25"
      max="150"
      step="5"
      value={s.speed}
      oninput={(e) => setSpeed(Number(e.currentTarget.value))}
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
</div>

{#if s.song}
  <SongSections session={s} bars={s.info?.bars ?? 0} />

  <div class="row full">
    <span>
      Whole song{best ? `: best full run at ${best}%` : ''}.
    </span>
    {#if s.looping}
      <button class="btn" onclick={() => s.loopSection(null)}>Play whole song</button>
    {:else}
      <button class="btn" onclick={() => void s.markFullRun()}>
        Played it through at {s.speed}%
      </button>
    {/if}
  </div>

  <SongTakes song={s.song} version={s.takes} />
{/if}

<div class="score-scroll" bind:this={scrollEl}>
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
    border-bottom: 1px solid var(--rule);
  }
  .speed input {
    width: 10rem;
  }
  .full {
    margin-top: 1rem;
  }
  .score-scroll {
    margin-top: 1.25rem;
    max-height: 70vh;
    overflow: auto;
    border: 1px solid var(--rule);
    border-radius: var(--r-ctl);
    background: #fff;
  }
  .score {
    min-height: 12rem;
    color: #1e2633;
  }
</style>
