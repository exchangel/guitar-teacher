<script lang="ts">
  import type { Component } from 'svelte';
  import { settings } from '../settings/store.svelte';
  import { route, type Screen } from './lib/router.svelte';
  import { current, formatClock, next, session, togglePause } from './lib/session.svelte';

  type Loader = () => Promise<{ default: Component }>;
  const loaders: Record<Screen, Loader> = {
    today: () => import('./screens/Today.svelte'),
    rhythm: () => import('./screens/Rhythm.svelte'),
    songs: () => import('./screens/Songs.svelte'),
    ear: () => import('./screens/Ear.svelte'),
    theory: () => import('./screens/Theory.svelte'),
    progress: () => import('./screens/Progress.svelte'),
    audio: () => import('./screens/AudioSetup.svelte'),
    settings: () => import('./screens/Settings.svelte'),
  };
  const cache: Partial<Record<Screen, ReturnType<Loader>>> = {};
  const load = (s: Screen) => (cache[s] ??= loaders[s]());

  const practice: [Screen, string][] = [
    ['today', 'Today'],
    ['rhythm', 'Rhythm'],
    ['songs', 'Songs'],
    ['ear', 'Ear'],
    ['theory', 'Theory'],
    ['progress', 'Progress'],
  ];
  const setup: [Screen, string][] = [
    ['audio', 'Audio setup'],
    ['settings', 'Settings'],
  ];

  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  let systemDark = $state(dark.matches);
  dark.addEventListener('change', (e) => (systemDark = e.matches));
  $effect(() => {
    const t = settings.display.theme;
    document.documentElement.dataset.theme = t === 'system' ? (systemDark ? 'dark' : 'light') : t;
  });

  const block = $derived(session.index >= 0 ? current() : null);
</script>

<div class="shell">
  <nav aria-label="Main">
    <a class="brand" href="#/today">Guitar Teacher</a>
    <ul>
      {#each practice as [id, label] (id)}
        <li>
          <a href="#/{id}" aria-current={route.screen === id ? 'page' : undefined}>{label}</a>
        </li>
      {/each}
    </ul>
    <ul class="setup">
      {#each setup as [id, label] (id)}
        <li>
          <a href="#/{id}" aria-current={route.screen === id ? 'page' : undefined}>{label}</a>
        </li>
      {/each}
    </ul>
    {#if block}
      <div class="timer" aria-live="polite">
        <span class="small quiet">{block.title}</span>
        <span class="clock num">{formatClock(session.remaining)}</span>
        <div class="row small">
          <button class="btn link" onclick={togglePause}>
            {session.running ? 'Pause' : 'Resume'}
          </button>
          <button class="btn link" onclick={next}>Next block</button>
        </div>
      </div>
    {/if}
  </nav>

  <main>
    {#await load(route.screen) then mod}
      {#key route.screen}
        <mod.default />
      {/key}
    {:catch err}
      <p class="bad">This screen failed to load: {err.message}</p>
    {/await}
  </main>
</div>

<style>
  .shell {
    display: grid;
    grid-template-columns: 11rem 1fr;
    min-height: 100vh;
  }
  nav {
    position: sticky;
    top: 0;
    height: 100vh;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    padding: 1.5rem 1rem 1.5rem 1.25rem;
    border-right: 1px solid var(--rule);
  }
  .brand {
    font-weight: 700;
    color: inherit;
    text-decoration: none;
    letter-spacing: -0.01em;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }
  .setup {
    margin-top: auto;
  }
  nav a:not(.brand) {
    display: block;
    padding: 0.3rem 0.6rem;
    margin-left: -0.6rem;
    border-radius: var(--r-ctl);
    color: var(--ink-2);
    text-decoration: none;
  }
  nav a:not(.brand):hover {
    color: var(--ink);
  }
  nav a[aria-current='page'] {
    color: var(--ink);
    font-weight: 650;
    background: var(--rule-soft);
  }
  .timer {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding-top: 1rem;
    border-top: 1px solid var(--rule);
  }
  .clock {
    font-size: var(--t-28);
    font-weight: 700;
  }
  main {
    padding: 2rem 2.5rem 4rem;
    max-width: 64rem;
    width: 100%;
  }
  @media (max-width: 720px) {
    .shell {
      grid-template-columns: 1fr;
    }
    nav {
      position: static;
      height: auto;
      flex-direction: row;
      flex-wrap: wrap;
      border-right: none;
      border-bottom: 1px solid var(--rule);
    }
    ul {
      flex-direction: row;
      flex-wrap: wrap;
    }
    .setup {
      margin-top: 0;
    }
    main {
      padding: 1.25rem;
    }
  }
</style>
