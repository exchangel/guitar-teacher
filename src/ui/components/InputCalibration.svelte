<script lang="ts">
  import { latencyInfo } from '../../audio/context';
  import {
    analyzeTapRun,
    combineRuns,
    heardClick,
    reliability,
    type Reliability,
    type TapRun,
  } from '../../audio/calibration';
  import type { InputHandle } from '../../audio/input';
  import { db } from '../../data/db';
  import type { DeviceProfile } from '../../data/models';
  import { refreshProfile } from '../lib/audioState.svelte';
  import { clickRun } from '../lib/calibrate';

  let { input, onsaved }: { input: InputHandle; onsaved: () => void } = $props();

  const RUNS = 3;
  const DETECT_BPM = 100;
  const DETECT_BEATS = 24;
  let status = $state('');
  let busy = $state(false);
  let runs = $state<TapRun[]>([]);
  let controller: AbortController | null = null;

  const collect = (record: (t: number) => void) => input.onOnset((t) => record(t));

  async function save(update: Partial<DeviceProfile>) {
    const prev = await db.devices.get(input.label);
    const lat = latencyInfo();
    await db.devices.put({
      id: input.label,
      deviceId: input.deviceId,
      latencyMs: 0,
      jitterMs: 0,
      spreadMs: 0,
      detectionRate: null,
      extraRate: null,
      manualOffsetMs: 0,
      ...prev,
      outputLatencyMs: lat.outputMs,
      baseLatencyMs: lat.baseMs,
      measuredAt: new Date().toISOString(),
      ...update,
    });
    await refreshProfile();
    onsaved();
  }

  async function calibrate() {
    busy = true;
    runs = [];
    controller = new AbortController();
    for (let i = 0; i < RUNS; i++) {
      status = `Run ${i + 1} of ${RUNS}: after four count-in clicks, pick the muted A string on every click.`;
      const r = await clickRun(80, 4, 16, collect, controller.signal);
      if (!r) return finish('Stopped.');
      runs = [...runs, analyzeTapRun(r.clicks, r.onsets)];
    }
    const c = combineRuns(runs);
    if (c.matchRate < 0.75)
      return finish('Too few hits were detected. Check the level and try again.');
    await save({ latencyMs: c.latencyMs, jitterMs: c.jitterMs, spreadMs: c.spreadMs });
    finish(
      `Saved: ${Math.round(c.latencyMs)} ms latency.` +
        (heardClick(c.jitterMs)
          ? ' The hits are too even for a hand: this input heard the click, not the guitar. Use headphones.'
          : ''),
    );
  }

  function explainExtras(rel: Reliability): string {
    const stray = rel.extra - rel.doubled;
    let text = '';
    if (rel.doubled)
      text += ` ${rel.doubled} came right after a note, so one pick counted twice: raise "Minimum gap between notes" in Settings to 60–80 ms.`;
    if (stray)
      text += ` ${stray} came between notes: string noise, or an echo from a delay or reverb effect.`;
    return text;
  }

  /** runs a test and shows a failure (such as a stalled audio clock) as the status. */
  const guarded = (test: () => Promise<unknown>) => () =>
    test().catch((e: unknown) => finish(e instanceof Error ? e.message : String(e)));

  async function testReliability() {
    const profile = await db.devices.get(input.label);
    if (!profile) return (status = 'Calibrate latency first.');
    busy = true;
    controller = new AbortController();
    status = `After four count-in clicks, pick the held note once on each of the next ${DETECT_BEATS} clicks.`;
    const r = await clickRun(DETECT_BPM, 4, DETECT_BEATS, collect, controller.signal);
    if (!r) return finish('Stopped.');
    const offset = (profile.latencyMs + profile.manualOffsetMs) / 1000;
    // one note per click, so a wide window: only a missing or doubled note counts.
    const rel = reliability(
      r.clicks,
      r.onsets.map((t) => t - offset),
      0.15,
    );
    await save({ detectionRate: rel.rate, extraRate: rel.extra / rel.expected });
    finish(
      `Detected ${rel.detected} of ${rel.expected}, missed ${rel.missed}, extra ${rel.extra}.` +
        explainExtras(rel),
    );
  }

  function finish(message: string) {
    status = message;
    busy = false;
    controller = null;
  }
</script>

<div class="stack">
  <dl class="quiet how">
    <dt>Calibrate latency</dt>
    <dd>
      Rest your fretting-hand fingers lightly on the strings so nothing rings. On every click, pick
      the A string once, downstroke only. One string gives a sharper attack than a strum.
    </dd>
    <dt>Test note detection</dt>
    <dd>
      Hold one note, say the 5th fret on the A string. Pick it once on every click and let it ring
      until the next one. This checks that no note is missed or counted twice.
    </dd>
  </dl>
  <div class="flow">
    <button class="btn" disabled={busy} onclick={guarded(calibrate)}> Calibrate latency </button>
    <button class="btn ghost small" disabled={busy} onclick={guarded(testReliability)}>
      Test note detection
    </button>
    {#if busy}<button class="btn ghost small" onclick={() => controller?.abort()}>Stop</button>{/if}
  </div>
  {#if status}<p aria-live="polite">{status}</p>{/if}
  {#if runs.length}
    <table class="data small">
      <thead><tr><th>Run</th><th>Latency</th><th>Jitter</th><th>Hits</th></tr></thead>
      <tbody>
        {#each runs as r, i (i)}
          <tr>
            <td>{i + 1}</td>
            <td>{Math.round(r.latencyMs)} ms</td>
            <td>±{Math.round(r.jitterMs)} ms</td>
            <td>{r.matched} of {r.total}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>

<style>
  .how {
    margin: 0;
    max-width: 68ch;
  }
  .how dt {
    color: var(--ink);
    font-weight: 500;
  }
  .how dd {
    margin: 0 0 0.5rem;
  }
</style>
