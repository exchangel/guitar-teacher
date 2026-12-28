<script lang="ts">
  import { rhythmUnits } from '../../core/curriculum/content';
  import {
    accuracyByDegree,
    accuracyByItem,
    minutesByArea,
    weeklyMinutes,
  } from '../../core/session/progress';
  import { addDays, dayOf, weekStart } from '../../core/util/date';
  import type { RhythmAttempt, RhythmMode } from '../../data/models';
  import ColumnChart from '../components/charts/ColumnChart.svelte';
  import MeterList from '../components/charts/MeterList.svelte';
  import ProgressRhythm from '../components/ProgressRhythm.svelte';
  import Recordings from '../components/Recordings.svelte';
  import { shortDay } from '../lib/chartScale';
  import { minutes, percent, prettyDegree, prettyNote } from '../lib/format';
  import {
    exportWeeklySummary,
    loadProgress,
    type ProgressData,
    type Range,
  } from '../lib/progressData';

  const AREAS: Record<string, string> = {
    warmup: 'Warm-up',
    rhythm: 'Rhythm',
    ear: 'Ear',
    theory: 'Theory',
    song: 'Songs',
    improvise: 'Improvising',
    free: 'Free practice',
  };

  let range = $state<Range>('90');
  let chosenMode = $state<RhythmMode | null>(null);
  let unitId = $state<string | null>(null);
  let table = $state(false);
  let data = $state.raw<ProgressData | null>(null);

  $effect(() => {
    void loadProgress(range).then((d) => (data = d));
  });

  const today = dayOf();
  const practiced = $derived(
    rhythmUnits.filter((u) => data?.attempts.some((a) => a.unitId === u.id)),
  );
  /** opens on what was practiced last, so the first look is never an empty chart. */
  const latest = (xs: RhythmAttempt[]) =>
    xs.reduce<RhythmAttempt | null>((a, b) => (a && a.at > b.at ? a : b), null);
  const unit = $derived(unitId ?? latest(data?.attempts ?? [])?.unitId ?? 'R1');
  const mode = $derived(
    chosenMode ?? latest(data?.attempts.filter((a) => a.unitId === unit) ?? [])?.mode ?? 'string',
  );
  const attempts = $derived(
    data?.attempts.filter((a) => a.unitId === unit && a.mode === mode) ?? [],
  );
  const otherMode = $derived(
    data?.attempts.filter((a) => a.unitId === unit && a.mode !== mode).length ?? 0,
  );
  const drills = $derived(
    (
      [
        ['note', 'Find the note'],
        ['chord', 'Chords of a key'],
      ] as const
    )
      .map(([id, title]) => ({
        title,
        items: accuracyByItem((data?.theory ?? []).filter((a) => a.drill === id)),
      }))
      .filter((d) => d.items.length),
  );
  const ear = $derived(accuracyByDegree(data?.ear ?? []));
  const weeks = $derived(weeklyMinutes(data?.practice ?? [], today));
  const thisWeek = $derived(
    minutesByArea((data?.practice ?? []).filter((p) => p.day >= weekStart(today))),
  );
  const songs = $derived((data?.songs ?? []).filter((s) => s.sections.length));
</script>

<h1>Progress</h1>

<div class="flow filters">
  <div class="seg" role="group" aria-label="Period">
    {#each [['30', '30 days'], ['90', '90 days'], ['all', 'All time']] as const as [id, label] (id)}
      <button aria-pressed={range === id} onclick={() => (range = id)}>{label}</button>
    {/each}
  </div>
  <select value={unit} aria-label="Rhythm unit" onchange={(e) => (unitId = e.currentTarget.value)}>
    {#each [['Practiced', practiced], ['Not practiced yet', rhythmUnits.filter((u) => !practiced.includes(u))]] as const as [label, units] (label)}
      {#if units.length}
        <optgroup {label}>
          {#each units as u (u.id)}<option value={u.id}>{u.id} {u.title}</option>{/each}
        </optgroup>
      {/if}
    {/each}
  </select>
  <div class="seg" role="group" aria-label="Input">
    <button aria-pressed={mode === 'string'} onclick={() => (chosenMode = 'string')}>
      Guitar
    </button>
    <button aria-pressed={mode === 'tap'} onclick={() => (chosenMode = 'tap')}>Tap</button>
  </div>
  <label><input type="checkbox" bind:checked={table} /> Show as tables</label>
</div>

<section class="section">
  <h2>Rhythm</h2>
  {#if attempts.length}
    <ProgressRhythm {attempts} unitId={unit} {table} />
  {:else}
    <p class="quiet">
      No {mode === 'string' ? 'guitar' : 'tap'} attempts for {unit} in this period.
      {#if otherMode}Switch the input above to see the {otherMode} others.{/if}
      <a href="#/rhythm/{unit}">Practice {unit}</a>
    </p>
  {/if}
</section>

<section class="section">
  <h2>Ear</h2>
  {#if ear.length}
    <MeterList
      title="Ear accuracy by degree"
      {table}
      rows={ear.map((d) => ({
        label: prettyDegree(d.degree),
        value: d.accuracy,
        text: percent(d.accuracy),
        detail: `${d.n} answers`,
      }))}
    />
  {:else}
    <p class="quiet">No ear answers in this period.</p>
  {/if}
</section>

<section class="section">
  <h2>Theory</h2>
  {#each drills as d (d.title)}
    <h3>{d.title}</h3>
    <MeterList
      title="{d.title}: right answers, weakest first"
      {table}
      rows={d.items.map((x) => ({
        label: prettyNote(x.item),
        value: x.accuracy,
        text:
          x.seconds === null
            ? percent(x.accuracy)
            : `${percent(x.accuracy)}, ${x.seconds.toFixed(1)} s`,
        detail: `${x.n} answers`,
      }))}
    />
  {:else}
    <p class="quiet">No drill answers in this period.</p>
  {/each}
</section>

<section class="section">
  <h2>Practice time</h2>
  <p class="quiet small">Minutes per week, last eight weeks.</p>
  <ColumnChart
    title="Minutes per week, last 8 weeks"
    columns={weeks.map((w) => ({ label: shortDay(w.week), value: w.minutes }))}
    format={(v) => minutes(v * 60)}
    {table}
  />
  {#if thisWeek.length}
    <h3>This week</h3>
    <MeterList
      title="Minutes this week by area"
      {table}
      rows={thisWeek.map((a) => ({
        label: AREAS[a.area] ?? a.area,
        value: a.minutes / thisWeek[0]!.minutes,
        text: minutes(a.minutes * 60),
      }))}
    />
  {/if}
</section>

{#if songs.length}
  <section class="section">
    <h2>Songs</h2>
    {#each songs as s (s.id)}
      <h3><a href="#/songs/{s.id}">{s.title}</a></h3>
      <MeterList
        title="Section speeds, {s.title}"
        {table}
        rows={s.sections.map((x) => ({
          label: x.name,
          value: x.speed / 100,
          text: `${x.speed}%`,
          detail: x.lastPracticed
            ? `Last practiced ${shortDay(x.lastPracticed)}`
            : 'Not practiced yet',
        }))}
      />
    {/each}
  </section>
{/if}

<section class="section">
  <h2>Weekly recording</h2>
  <Recordings />
</section>

<section class="section">
  <h2>Weekly summary</h2>
  <p class="quiet">
    The last seven days as a small JSON file, from {shortDay(addDays(today, -6))} to {shortDay(
      today,
    )}: tempo gains, weakest cells, rushing or dragging by position, stalled song sections and ear
    accuracy.
  </p>
  <button class="btn ghost small" onclick={() => void exportWeeklySummary()}>
    Export weekly summary (JSON)
  </button>
</section>

<style>
  .filters {
    margin-top: 1.25rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid var(--line);
  }
  h2 {
    margin-bottom: 0.75rem;
  }
  h3 {
    margin: 1.25rem 0 0.5rem;
  }
  h3 a {
    color: inherit;
  }
  .section p.quiet + .btn {
    margin-top: 0.75rem;
  }
</style>
