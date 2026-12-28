<script lang="ts">
  import type { Component } from 'svelte';
  import { unlockAudioOnFirstGesture } from '../audio/context';
  import { settings } from '../settings/store.svelte';
  import { version } from '../../package.json';
  import Icon from './components/Icon.svelte';
  import TimeUp from './components/TimeUp.svelte';
  import { listenForMainAction } from './lib/mainAction';
  import { runPracticeClock } from './lib/practiceClock';
  import { route, type Screen } from './lib/router.svelte';
  import { current, formatClock, next, session, togglePause } from './lib/session.svelte';

  type Loader = () => Promise<{ default: Component }>;
  const loaders: Record<Screen, Loader> = {
    today: () => import('./screens/Today.svelte'),
    more: () => import('./screens/More.svelte'),
    warmup: () => import('./screens/Warmup.svelte'),
    rhythm: () => import('./screens/Rhythm.svelte'),
    songs: () => import('./screens/Songs.svelte'),
    improvise: () => import('./screens/Improvise.svelte'),
    ear: () => import('./screens/Ear.svelte'),
    theory: () => import('./screens/Theory.svelte'),
    progress: () => import('./screens/Progress.svelte'),
    audio: () => import('./screens/AudioSetup.svelte'),
    settings: () => import('./screens/Settings.svelte'),
  };
  const cache: Partial<Record<Screen, ReturnType<Loader>>> = {};
  const load = (s: Screen) => (cache[s] ??= loaders[s]());

  // five fit under a thumb, the rest is listed on "more"
  const menu = ['today', 'rhythm', 'songs', 'ear', 'more'] as const;
  const inMenu = $derived((menu as readonly string[]).includes(route.screen));

  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  let systemDark = $state(dark.matches);
  dark.addEventListener('change', (e) => (systemDark = e.matches));
  $effect(() => {
    const t = settings.display.theme;
    document.documentElement.dataset.theme = t === 'system' ? (systemDark ? 'dark' : 'light') : t;
  });

  unlockAudioOnFirstGesture();
  $effect(listenForMainAction);
  $effect(runPracticeClock);

  const block = $derived(session.index >= 0 ? current() : null);
  const upNext = $derived(session.blocks[session.index + 1] ?? null);
</script>

<header class="top" data-own-clicks>
  <a class="logo" href="#/today">
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      stroke-width="5.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M9 17C20 8 44 8 55 17C57 33 43 55 32 57C21 55 7 33 9 17Z" /><path
        d="M23 19V40M32 19V46M41 19V40"
      />
    </svg>
    guitar teacher
  </a>
  <nav class="menu-bar" aria-label="Main">
    <div class="menu">
      {#each menu as id (id)}
        <a
          href="#/{id}"
          aria-current={route.screen === id || (id === 'more' && !inMenu) ? 'page' : undefined}
        >
          <Icon name={id} />
          {id}
        </a>
      {/each}
    </div>
  </nav>
  <span class="version">gt {version.replace(/\.0$/, '')}</span>
</header>

{#if block}
  <div class="timer" class:up={session.timeUp} data-own-clicks>
    <span class="clock">{formatClock(session.remaining)}</span>
    <span class="name">{block.title}</span>
    <button class="link" disabled={session.timeUp} onclick={togglePause}>
      {session.running || session.timeUp ? 'Pause' : 'Resume'}
    </button>
    <button class="link" onclick={next}>{upNext ? 'Next' : 'Finish'}</button>
  </div>
{/if}

<main>
  {#await load(route.screen) then mod}
    {#key route.screen}
      <mod.default />
    {/key}
  {:catch err}
    <p class="bad">This screen failed to load: {err.message}</p>
  {/await}
  <footer class="made" data-own-clicks>
    made by levent berk in dresden · <a href="https://github.com/exchangel/guitar-teacher">code</a> ·
    notation: alphatab
  </footer>
</main>
<TimeUp />

<style>
  main {
    max-width: 1000px;
  }
  .timer {
    position: sticky;
    top: var(--top);
    z-index: 15;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 2px 16px;
    border-bottom: var(--border);
    background: var(--pastel);
  }
  .clock {
    font: 600 22px/1 var(--head);
    font-variant-numeric: tabular-nums;
  }
  .name {
    flex: 1;
    overflow: hidden;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .up .clock {
    text-decoration: underline 3px var(--needle);
  }
</style>
