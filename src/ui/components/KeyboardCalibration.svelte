<script lang="ts">
  import { perfToContextTime } from '../../audio/context';
  import { analyzeTapRun } from '../../audio/calibration';
  import { settings } from '../../settings/store.svelte';
  import { clickRun } from '../lib/calibrate';

  let status = $state('');
  let busy = $state(false);

  function collect(record: (t: number) => void) {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      record(perfToContextTime(e.timeStamp));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }

  async function run() {
    busy = true;
    status = 'After four count-in clicks, tap Space on every click.';
    const r = await clickRun(80, 4, 16, collect).catch((e: Error) => {
      status = e.message;
      return null;
    });
    busy = false;
    if (!r) return;
    const t = analyzeTapRun(r.clicks, r.onsets);
    if (t.matched < 12) {
      status = 'Too few taps were caught. Try again.';
      return;
    }
    settings.audio.keyboardOffsetMs = Math.round(t.latencyMs);
    status = `Saved: ${Math.round(t.latencyMs)} ms (±${Math.round(t.jitterMs)} ms).`;
  }
</script>

<div class="stack">
  <p class="quiet">
    For Tap mode. Measures how late your Space taps land against clicks you hear, so the offset can
    be removed from scores.
  </p>
  <div class="row">
    <button class="btn" disabled={busy} onclick={run}>Calibrate keyboard</button>
    <span class="small quiet num">Current offset: {settings.audio.keyboardOffsetMs} ms</span>
  </div>
  {#if status}<p aria-live="polite">{status}</p>{/if}
</div>
