let ctx: AudioContext | null = null;

/** Shared AudioContext. Create/resume it from a user gesture. */
export function audioContext(): AudioContext {
  if (!ctx) ctx = new AudioContext({ latencyHint: 'interactive' });
  return ctx;
}

export async function resumeAudio(): Promise<AudioContext> {
  const c = audioContext();
  if (c.state !== 'running') await c.resume();
  return c;
}

/**
 * Converts a performance.now()-based timestamp (e.g. KeyboardEvent.timeStamp)
 * to AudioContext time as heard at the speakers, via getOutputTimestamp().
 */
export function perfToContextTime(perfMs: number): number {
  const c = audioContext();
  const ts = c.getOutputTimestamp();
  if (ts.contextTime && ts.performanceTime) {
    return ts.contextTime + (perfMs - ts.performanceTime) / 1000;
  }
  return (
    c.currentTime - c.baseLatency - (c.outputLatency || 0) + (perfMs - performance.now()) / 1000
  );
}

export function latencyInfo(): { baseMs: number; outputMs: number } {
  const c = audioContext();
  return { baseMs: c.baseLatency * 1000, outputMs: (c.outputLatency || 0) * 1000 };
}

export function toBuffer(data: Float32Array): AudioBuffer {
  const c = audioContext();
  const buf = c.createBuffer(1, data.length, c.sampleRate);
  buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
  return buf;
}
