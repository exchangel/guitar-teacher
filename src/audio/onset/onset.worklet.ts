// AudioWorklet globals are declared in worklet-globals.d.ts.
import { OnsetDetector } from './detector';

/** Messages to the main thread. Times are in AudioContext seconds. */
export type WorkletMessage =
  { type: 'onset'; time: number; strength: number } | { type: 'level'; rms: number; peak: number };

export interface WorkletConfig {
  sensitivity: number;
  refractoryMs: number;
}

const LEVEL_INTERVAL = 0.05;

class OnsetProcessor extends AudioWorkletProcessor {
  private detector: OnsetDetector;
  private mono = new Float32Array(128);
  private levelAcc = 0;
  private levelPeak = 0;
  private levelCount = 0;

  constructor(options?: { processorOptions?: WorkletConfig }) {
    super();
    const cfg = options?.processorOptions ?? { sensitivity: 0.5, refractoryMs: 40 };
    this.detector = new OnsetDetector({ sampleRate, ...cfg });
    this.port.onmessage = (e: MessageEvent<Partial<WorkletConfig>>) =>
      this.detector.configure(e.data);
  }

  process(inputs: Float32Array[][]): boolean {
    const channels = inputs[0];
    if (!channels || channels.length === 0) return true;
    const len = channels[0]!.length;
    if (this.mono.length !== len) this.mono = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      let s = 0;
      for (const ch of channels) s += ch[i]!;
      const v = s / channels.length;
      this.mono[i] = v;
      this.levelAcc += v * v;
      this.levelPeak = Math.max(this.levelPeak, Math.abs(v));
    }
    for (const o of this.detector.process(this.mono, currentFrame)) {
      this.port.postMessage({ type: 'onset', time: o.frame / sampleRate, strength: o.strength });
    }
    this.levelCount += len;
    if (this.levelCount >= sampleRate * LEVEL_INTERVAL) {
      const rms = Math.sqrt(this.levelAcc / this.levelCount);
      this.port.postMessage({ type: 'level', rms, peak: this.levelPeak });
      this.levelAcc = 0;
      this.levelPeak = 0;
      this.levelCount = 0;
    }
    return true;
  }
}

registerProcessor('onset-processor', OnsetProcessor);
