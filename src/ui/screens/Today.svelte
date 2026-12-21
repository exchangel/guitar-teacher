<script lang="ts">
  import type { PlanBlock } from '../../core/session/planner';
  import { settings } from '../../settings/store.svelte';
  import { buildPlan, minutesThisWeek, recordingDue } from '../lib/todayPlan';
  import { go } from '../lib/router.svelte';
  import { useMainAction } from '../lib/mainAction';
  import { current, finish, later, session, skip, startSession } from '../lib/session.svelte';

  let length = $state<'30' | '60'>(settings.session.length);
  let plan = $state<PlanBlock[]>([]);
  let weekMinutes = $state(0);
  let showRecording = $state(false);

  $effect(() => {
    void buildPlan(length).then((p) => (plan = p));
  });
  $effect(() => {
    void minutesThisWeek().then((m) => (weekMinutes = Math.round(m)));
    void recordingDue().then((d) => (showRecording = d));
  });

  const active = $derived(session.index >= 0);
  // Space starts the day; during a session it returns to the running block.
  useMainAction({
    run: () => {
      const b = current();
      if (b) go(b.route);
      else if (plan.length) startSession(plan);
    },
  });
  const blocks = $derived(active ? session.blocks : plan);
  const total = $derived(blocks.reduce((a, b) => a + b.minutes, 0));
  const date = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
</script>

<header class="head">
  <h1>{date}</h1>
  <p class="quiet">
    {weekMinutes
      ? `${weekMinutes} minutes practiced in the last seven days.`
      : 'No practice in the last seven days yet.'}
  </p>
</header>

{#if showRecording}
  <p class="notice">
    Weekly recording is due. <a href="#/progress">Record the same passage</a> to compare with last week.
  </p>
{/if}

<section class="plan">
  <div class="row bar">
    <h2>{active ? 'Session' : 'Plan'}, {total} minutes</h2>
    {#if !active}
      <div class="seg" role="group" aria-label="Session length">
        <button aria-pressed={length === '30'} onclick={() => (length = '30')}>30 min</button>
        <button aria-pressed={length === '60'} onclick={() => (length = '60')}>60 min</button>
      </div>
    {/if}
  </div>

  <ol>
    {#each blocks as b, i (b.kind)}
      <li class:current={active && i === session.index} class:done={active && i < session.index}>
        <span class="min num">{b.minutes}′</span>
        <div>
          <a href="#/{b.route}" class="title">{b.title}</a>
          {#if b.detail}<p class="quiet small">{b.detail}</p>{/if}
        </div>
      </li>
    {/each}
  </ol>

  <div class="row">
    {#if active}
      <button class="btn" onclick={skip}>Skip this block</button>
      {#if session.index < session.blocks.length - 1}
        <button class="btn" onclick={later}>Do this later</button>
      {/if}
      <button class="btn" onclick={finish}>End session</button>
    {:else}
      <button class="btn primary start" onclick={() => startSession(plan)} disabled={!plan.length}>
        Start {total}-minute session <kbd>Space</kbd>
      </button>
    {/if}
  </div>
  {#if session.finished && !active}
    <p class="quiet small">Session saved. Anything you skipped comes first tomorrow.</p>
  {/if}
</section>

<style>
  .head {
    margin-bottom: 2rem;
  }
  .head p {
    margin-top: 0.35rem;
  }
  .notice {
    padding: 0.75rem 1rem;
    border-left: 3px solid var(--early);
    margin-bottom: 2rem;
    max-width: 40rem;
  }
  .plan {
    max-width: 40rem;
  }
  .bar {
    justify-content: space-between;
    margin-bottom: 1rem;
  }
  ol {
    list-style: none;
    margin: 0 0 1.75rem;
    padding: 0;
    border-top: 1px solid var(--rule);
  }
  li {
    display: grid;
    grid-template-columns: 3.5rem 1fr;
    gap: 1rem;
    padding: 0.9rem 0;
    border-bottom: 1px solid var(--rule);
  }
  .min {
    font-size: var(--t-20);
    font-weight: 650;
    color: var(--ink-2);
  }
  .title {
    color: inherit;
    font-weight: 600;
    text-decoration: none;
  }
  .title:hover {
    text-decoration: underline;
  }
  li.current .min,
  li.current .title {
    color: var(--early);
  }
  li.done {
    opacity: 0.5;
  }
  .start {
    font-size: var(--t-20);
    padding: 0.6em 1.4em;
  }
</style>
