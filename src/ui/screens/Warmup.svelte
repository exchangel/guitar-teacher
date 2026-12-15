<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Note } from 'tonal';
  import { audioContext } from '../../audio/context';
  import { startMetronome, type Metronome } from '../../audio/metronome';
  import { getTuning } from '../../core/theory/fretboard';
  import { patternForDay, warmupNotes, WARMUP_PATTERNS } from '../../core/session/warmup';
  import { dayOf } from '../../core/util/date';
  import { getKV, logPractice, setKV } from '../../data/repo';
  import { settings } from '../../settings/store.svelte';
  import TabStaff from '../components/TabStaff.svelte';

  const STARTS = [1, 5, 7, 9];
  let bpm = $state(60);
  let startFret = $state(5);
  let perBeat = $state(2);
  let pattern = $state(patternForDay(dayOf()));
  let metro = $state<Metronome | null>(null);
  let current = $state<number | null>(null);
  let startedAt = 0;

  const strings = getTuning('standard').strings.map((s) => Note.pitchClass(s));
  const notes = $derived(warmupNotes(pattern, startFret));

  onMount(async () => {
    bpm = await getKV('warmupBpm', 60);
    startFret = await getKV('warmupFret', 5);
  });

  async function toggle() {
    if (metro) return stop();
    const m = await startMetronome(bpm, 4, settings.metronome.sound, settings.metronome.volume);
    metro = m;
    startedAt = Date.now();
    // One bar of clicks first, then the cursor walks the tab.
    const first = m.start + 4 * m.spb;
    const step = m.spb / perBeat;
    const follow = () => {
      if (metro !== m) return;
      const i = Math.floor((audioContext().currentTime - first) / step);
      current = i < 0 ? null : i % notes.length;
      requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);
  }

  function stop() {
    metro?.stop();
    metro = null;
    current = null;
    void logPractice('warmup', (Date.now() - startedAt) / 1000);
  }

  async function nudge(d: number) {
    bpm = Math.min(200, Math.max(30, bpm + d));
    await setKV('warmupBpm', bpm);
    if (metro) {
      stop();
      await toggle();
    }
  }

  function anotherPattern() {
    const i = WARMUP_PATTERNS.indexOf(pattern);
    pattern = WARMUP_PATTERNS[(i + 1) % WARMUP_PATTERNS.length]!;
  }

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof HTMLSelectElement) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      void toggle();
    } else if (e.key === 'ArrowRight') void nudge(e.shiftKey ? 5 : 1);
    else if (e.key === 'ArrowLeft') void nudge(e.shiftKey ? -5 : -1);
  }

  onDestroy(() => metro && stop());
</script>

<svelte:window onkeydown={onKey} />

<h1>Warm-up</h1>
<p class="quiet intro">
  One finger per fret, one string at a time: up from the low E, then back down. Alternate down and
  up strokes. Today's finger order is
  <strong class="num">{[...pattern].join(' ')}</strong>; a new one comes each day.
</p>

<div class="row controls">
  <div class="tempo">
    <span class="bpm num">{bpm}</span><span class="quiet">bpm</span>
    <button class="btn" aria-label="Slower" onclick={() => nudge(-2)}>−</button>
    <button class="btn" aria-label="Faster" onclick={() => nudge(2)}>+</button>
  </div>
  <label class="row">
    Start at fret
    <select
      value={startFret}
      disabled={!!metro}
      onchange={(e) => {
        startFret = Number(e.currentTarget.value);
        void setKV('warmupFret', startFret);
      }}
    >
      {#each STARTS as f (f)}<option value={f}>{f}</option>{/each}
    </select>
  </label>
  <div class="seg" role="group" aria-label="Notes per click">
    <button aria-pressed={perBeat === 2} disabled={!!metro} onclick={() => (perBeat = 2)}>
      2 per click
    </button>
    <button aria-pressed={perBeat === 4} disabled={!!metro} onclick={() => (perBeat = 4)}>
      4 per click
    </button>
  </div>
</div>

<TabStaff {notes} {strings} {perBeat} {current} />

<div class="row transport">
  <button class="btn primary" onclick={toggle}>{metro ? 'Stop' : 'Start'}</button>
  <button class="btn" disabled={!!metro} onclick={anotherPattern}>Another finger order</button>
  <span class="quiet small">
    Enter starts and stops, arrows change tempo. One bar of clicks first.
  </span>
</div>

<style>
  .intro {
    max-width: 62ch;
    margin: 0.5rem 0 1.5rem;
  }
  .controls {
    gap: 2rem;
    margin-bottom: 1.25rem;
    align-items: center;
  }
  .tempo {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
  }
  .bpm {
    font-size: var(--t-44);
    font-weight: 700;
    line-height: 1;
  }
  .transport {
    margin-top: 1.25rem;
  }
</style>
