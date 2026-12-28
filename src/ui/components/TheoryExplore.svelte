<script lang="ts">
  import { getTuning, TUNINGS } from '../../core/theory/fretboard';
  import { diatonicChords, relativeKey } from '../../core/theory/keys';
  import { MODE_COLOR, scaleNotes, SCALES } from '../../core/theory/scales';
  import { settings } from '../../settings/store.svelte';
  import { prettyDegree, prettyNote } from '../lib/format';
  import { cagedMarks, scaleMarks } from '../lib/theoryMarks';
  import { currentTonic, selectKey, theoryView as v } from '../lib/theoryState.svelte';
  import CircleOfFifths from './CircleOfFifths.svelte';
  import Fretboard from './Fretboard.svelte';

  const LABELS = [
    ['note', 'Notes'],
    ['degree', 'Degrees'],
    ['interval', 'Intervals'],
    ['none', 'None'],
  ] as const;

  const tonic = $derived(currentTonic());
  const tuning = $derived(getTuning(v.tuningId));
  const frets = $derived(settings.display.frets);
  const chords = $derived(diatonicChords(tonic, v.mode, v.sevenths));
  const chord = $derived(v.chord === null ? null : (chords[v.chord] ?? null));
  const scale = $derived(scaleNotes(tonic, v.scaleId));
  const color = $derived(MODE_COLOR[v.scaleId]);
  const range = $derived<[number, number] | null>(v.lock ? [v.lo, Math.max(v.lo, v.hi)] : null);
  const input = $derived({
    tuning,
    frets,
    capo: v.capo,
    tonic,
    scaleId: v.scaleId,
    labels: settings.display.fretLabels,
    chord,
    range,
  });
  const caged = $derived(v.caged ? cagedMarks(input) : null);
  const marks = $derived(caged?.marks ?? scaleMarks(input));
  const relative = $derived(relativeKey(tonic, v.mode));
  const keyName = $derived(`${prettyNote(tonic)} ${v.mode}`);

  function toggleChord(i: number) {
    v.chord = v.chord === i ? null : i;
  }
</script>

<Fretboard {tuning} {frets} capo={v.capo} {marks} {range} />

<div class="flow controls">
  <select bind:value={v.scaleId} aria-label="Scale">
    <optgroup label="Scales">
      {#each SCALES.filter((s) => !s.isMode) as s (s.id)}<option value={s.id}>
          {s.label}
        </option>{/each}
    </optgroup>
    <optgroup label="Modes">
      {#each SCALES.filter((s) => s.isMode) as s (s.id)}<option value={s.id}>
          {s.label}
        </option>{/each}
    </optgroup>
  </select>
  <div class="seg" role="group" aria-label="Labels">
    {#each LABELS as [id, text] (id)}
      <button
        aria-pressed={settings.display.fretLabels === id}
        onclick={() => (settings.display.fretLabels = id)}
      >
        {text}
      </button>
    {/each}
  </div>
  <select bind:value={v.tuningId} aria-label="Tuning">
    {#each TUNINGS as t (t.id)}<option value={t.id}>{t.label}</option>{/each}
  </select>
  <label class="flow">
    Capo <input type="number" min="0" max="9" bind:value={v.capo} class="num" />
  </label>
</div>

<p class="scale">
  {#each scale as n (n.name)}
    <span class:color={n.degree === color}>
      {prettyNote(n.name)}<small>{prettyDegree(n.degree)}</small>
    </span>
  {/each}
  {#if color}<em>Color note: {prettyDegree(color)}, ringed on the neck.</em>{/if}
</p>

<div class="lower">
  <section class="stack">
    <h2>Chords in {keyName}</h2>
    <div class="chords" role="group" aria-label="Diatonic chords">
      {#each chords as c, i (c.symbol)}
        <button aria-pressed={v.chord === i} onclick={() => toggleChord(i)}>
          <span class="roman">{c.roman}</span>
          <span class="sym">{prettyNote(c.symbol)}</span>
        </button>
      {/each}
    </div>
    <div class="flow">
      <label><input type="checkbox" bind:checked={v.sevenths} /> Sevenths</label>
      <label><input type="checkbox" bind:checked={v.caged} /> CAGED shapes</label>
      <label><input type="checkbox" bind:checked={v.lock} /> Only frets</label>
      <input
        type="number"
        min="0"
        max={frets}
        bind:value={v.lo}
        class="num"
        aria-label="From fret"
      />
      <span>to</span>
      <input type="number" min="0" max={frets} bind:value={v.hi} class="num" aria-label="To fret" />
    </div>
    {#if v.caged}
      {#if v.tuningId !== 'standard'}
        <p class="note">CAGED shapes assume standard tuning.</p>
      {:else if !caged}
        <p class="note">Pick a major or minor chord to see its CAGED shapes.</p>
      {:else if caged.shapes.length === 0}
        <p class="note">No complete shape fits in these frets. Widen the range.</p>
      {:else}
        <p class="note">
          {caged.shapes.map((s) => `${s.name} shape, frets ${s.minFret}–${s.maxFret}`).join('; ')}.
          Ringed notes are shared with the next shape.
        </p>
      {/if}
    {:else if chord}
      <p class="note">
        {prettyNote(chord.symbol)}: {chord.notes.map(prettyNote).join(' ')}. Other scale notes are
        dimmed.
      </p>
    {/if}
  </section>

  <aside class="stack">
    <CircleOfFifths index={v.index} mode={v.mode} onselect={selectKey} />
    <p class="note">
      Relative {relative.mode}: {prettyNote(relative.tonic)}. Neighbors on the circle share all but
      one note.
    </p>
  </aside>
</div>

<style>
  .controls {
    margin-top: 0.75rem;
    flex-wrap: wrap;
  }
  .num {
    width: 3.5rem;
  }
  .scale {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 1rem;
    margin: 1rem 0 0;
    font-size: var(--t-20);
  }
  .scale small {
    margin-left: 0.2rem;
    font-size: var(--t-14);
    color: var(--ink-soft);
  }
  .scale .color {
    color: var(--late);
    font-weight: 500;
  }
  .scale em {
    font-style: normal;
    font-size: var(--t-14);
    color: var(--ink-soft);
  }
  .lower {
    display: grid;
    grid-template-columns: 1fr minmax(12rem, 18rem);
    gap: 2rem;
    margin-top: 1.5rem;
  }
  .chords {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 0.375rem;
  }
  .chords button {
    display: grid;
    gap: 0.125rem;
    padding: 0.5rem 0.25rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
  }
  .chords button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--paper);
    border-color: var(--ink);
  }
  .roman {
    font-size: var(--t-20);
    font-weight: 500;
  }
  .sym {
    font-size: var(--t-14);
  }
  .note {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--t-14);
    max-width: 60ch;
  }
  @media (max-width: 760px) {
    .lower {
      grid-template-columns: 1fr;
    }
    .chords {
      grid-template-columns: repeat(4, 1fr);
    }
  }
</style>
