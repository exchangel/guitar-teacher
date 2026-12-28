<script lang="ts">
  import { perfToContextTime } from '../../audio/context';
  import { analyzeTapRun, KEY_WINDOW } from '../../audio/calibration';
  import { settings } from '../../settings/store.svelte';
  import { clickRun } from '../lib/calibrate';
  import { keyName } from '../lib/format';

  const RESERVED = ['Enter', 'Escape', 'Tab'];
  let status = $state('');
  let busy = $state(false);
  let choosing = $state(false);
  const key = $derived(keyName(settings.audio.tapKey));

  function collect(record: (t: number) => void) {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== settings.audio.tapKey || e.repeat) return;
      e.preventDefault();
      record(perfToContextTime(e.timeStamp));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }

  async function run() {
    busy = true;
    // a focused button would also react to space or enter.
    (document.activeElement as HTMLElement | null)?.blur();
    status = `After four count-in clicks, tap ${key} on every click.`;
    const r = await clickRun(80, 4, 16, collect).catch((e: Error) => {
      status = e.message;
      return null;
    });
    busy = false;
    if (!r) return;
    const t = analyzeTapRun(r.clicks, r.onsets, KEY_WINDOW);
    if (t.matched < 12) {
      status = r.onsets.length
        ? `Only ${t.matched} of 16 taps were close enough to a click. Tap with each click and try again.`
        : `No ${key} presses were heard. Click the page once so it has focus, then try again.`;
      return;
    }
    settings.audio.keyboardOffsetMs = Math.round(t.latencyMs);
    status = `Saved: ${Math.round(t.latencyMs)} ms (±${Math.round(t.jitterMs)} ms), ${t.matched} of 16 taps.`;
  }

  function chooseKey(e: KeyboardEvent) {
    if (!choosing || e.repeat) return;
    e.preventDefault();
    if (RESERVED.includes(e.code)) {
      status = `${e.code} is used for other things. Press another key.`;
      return;
    }
    settings.audio.tapKey = e.code;
    choosing = false;
    status = `Tap key: ${keyName(e.code)}.`;
  }
</script>

<svelte:window onkeydown={chooseKey} />

<div class="stack">
  <p class="quiet">
    For Tap mode. Measures how your key taps land against clicks you hear, so the offset can be
    removed from scores.
  </p>
  <div class="flow">
    <button class="btn ghost small" disabled={busy || choosing} onclick={run}>
      Calibrate keyboard
    </button>
    <button class="btn ghost small" disabled={busy} onclick={() => (choosing = !choosing)}>
      {choosing ? 'Press a key…' : `Tap key: ${key}`}
    </button>
    <span class="small quiet num">Current offset: {settings.audio.keyboardOffsetMs} ms</span>
  </div>
  {#if status}<p aria-live="polite">{status}</p>{/if}
</div>
