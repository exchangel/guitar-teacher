<script lang="ts">
  import { latencyInfo } from '../../audio/context';
  import { analyzeTapRun, combineRuns, reliability, type TapRun } from '../../audio/calibration';
  import type { InputHandle } from '../../audio/input';
  import { db } from '../../data/db';
  import type { DeviceProfile } from '../../data/models';
  import { refreshProfile } from '../lib/audioState.svelte';
  import { clickRun } from '../lib/calibrate';

  let { input, onsaved }: { input: InputHandle; onsaved: () => void } = $props();

  const RUNS = 3;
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
      status = `Run ${i + 1} of ${RUNS}: after four count-in clicks, hit the muted strings on every click.`;
      const r = await clickRun(80, 4, 16, collect, controller.signal);
      if (!r) return finish('Stopped.');
      runs = [...runs, analyzeTapRun(r.clicks, r.onsets)];
    }
    const c = combineRuns(runs);
    if (c.matchRate < 0.75)
      return finish('Too few hits were detected. Check the level and try again.');
    await save({ latencyMs: c.latencyMs, jitterMs: c.jitterMs, spreadMs: c.spreadMs });
    finish(`Saved: ${Math.round(c.latencyMs)} ms latency.`);
  }

  async function testReliability() {
    const profile = await db.devices.get(input.label);
    if (!profile) return (status = 'Calibrate latency first.');
    busy = true;
    controller = new AbortController();
    status = 'After four count-in clicks, play steady 16ths (four per click) for two bars.';
    const r = await clickRun(80, 4, 8, collect, controller.signal);
    if (!r) return finish('Stopped.');
    const spb = 60 / 80;
    const expected = Array.from({ length: 32 }, (_, k) => r.start + (k * spb) / 4);
    const offset = (profile.latencyMs + profile.manualOffsetMs) / 1000;
    const rel = reliability(
      expected,
      r.onsets.map((t) => t - offset),
      0.045,
    );
    await save({ detectionRate: rel.rate, extraRate: rel.extra / rel.expected });
    finish(
      `Detected ${rel.detected} of ${rel.expected}, missed ${rel.missed}, extra ${rel.extra}.`,
    );
  }

  function finish(message: string) {
    status = message;
    busy = false;
    controller = null;
  }
</script>

<div class="stack">
  <p class="quiet">
    Calibration measures the delay between a click and your note arriving back. Plug in the guitar,
    mute the strings with your fretting hand and strike them on each click.
  </p>
  <div class="row">
    <button class="btn primary" disabled={busy} onclick={calibrate}>Calibrate latency</button>
    <button class="btn" disabled={busy} onclick={testReliability}>Test note detection</button>
    {#if busy}<button class="btn" onclick={() => controller?.abort()}>Stop</button>{/if}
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
