import type { Rng } from '../core/util/rng';
import { createRng } from '../core/util/rng';

/** Pure sample generators. Used for playback and for synthetic test signals. */

export type ClickSound = 'click' | 'wood';

export function click(
  sampleRate: number,
  freq: number,
  sound: ClickSound = 'click',
  gain = 1,
): Float32Array {
  const len = Math.round(sampleRate * 0.04);
  const out = new Float32Array(len);
  const rng = createRng(1);
  const tau = sound === 'wood' ? 0.004 : 0.008;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t / tau);
    const tone = Math.sin(2 * Math.PI * freq * t);
    const noise = sound === 'wood' ? (rng() * 2 - 1) * Math.exp(-t / 0.001) * 0.5 : 0;
    out[i] = gain * env * (tone + noise) * 0.8;
  }
  return out;
}

export interface PluckOptions {
  duration: number;
  /** 0..1, how quickly the string loses energy each period. */
  damping?: number;
  /** Palm-muted: short exponential envelope. */
  muted?: boolean;
  gain?: number;
  rng?: Rng;
}

/** Karplus–Strong plucked string. */
export function pluck(sampleRate: number, freq: number, o: PluckOptions): Float32Array {
  const len = Math.round(sampleRate * o.duration);
  const out = new Float32Array(len);
  const period = Math.max(2, Math.round(sampleRate / freq));
  const rng = o.rng ?? createRng(Math.round(freq * 1000));
  const buf = new Float32Array(period);
  let prev = 0;
  for (let i = 0; i < period; i++) {
    // Lightly low-passed noise: a softer, pick-like excitation.
    const n = rng() * 2 - 1;
    prev = 0.6 * n + 0.4 * prev;
    buf[i] = prev;
  }
  const decay = 1 - (o.damping ?? 0.004);
  const gain = o.gain ?? 0.6;
  for (let i = 0; i < len; i++) {
    const j = i % period;
    const y = buf[j]!;
    buf[j] = decay * 0.5 * (y + buf[(j + 1) % period]!);
    const env = o.muted ? Math.exp(-i / sampleRate / 0.045) : 1;
    out[i] = y * env * gain;
  }
  // Short fade-out to avoid a click at the end.
  const fade = Math.min(len, Math.round(sampleRate * 0.01));
  for (let i = 0; i < fade; i++) out[len - 1 - i]! *= i / fade;
  return out;
}

export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Mixes `src` into `dst` starting at `offset` samples. */
export function mixInto(dst: Float32Array, src: Float32Array, offset: number, gain = 1): void {
  for (let i = 0; i < src.length && offset + i < dst.length; i++) {
    if (offset + i >= 0) dst[offset + i]! += src[i]! * gain;
  }
}
