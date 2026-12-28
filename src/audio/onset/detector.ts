import { Fft, hann } from '../../core/util/fft';

export interface DetectorOptions {
  sampleRate: number;
  /** 0..1; higher finds softer notes but risks false triggers. */
  sensitivity: number;
  refractoryMs: number;
  fftSize?: number;
  hop?: number;
}

export interface Onset {
  /** sample index (same clock as the frames passed to `process`). */
  frame: number;
  strength: number;
}

const HISTORY = 4096;
const BLOCK = 32;
/** blocks (of BLOCK/2 hop) in the refinement baseline: ~5 ms at 48 kHz. */
const BASELINE = 16;

/**
 * spectral-flux onset detector with an adaptive threshold and a refractory period.
 * a detected peak is refined in the time domain to the block where energy rises fastest,
 * which removes most of the hop-size quantization.
 */
export class OnsetDetector {
  private readonly fft: Fft;
  private readonly window: Float32Array;
  private readonly frameBuf: Float32Array;
  private readonly mag: Float32Array;
  private readonly prevLog: Float32Array;
  private readonly history = new Float32Array(HISTORY);
  private readonly fluxes: number[] = [];
  private readonly hop: number;
  private readonly size: number;
  private readonly loBin: number;
  private readonly hiBin: number;
  private written = 0;
  private sinceHop = 0;
  private lastOnset = -Infinity;
  private frames = 0;
  private o: DetectorOptions;

  constructor(o: DetectorOptions) {
    this.o = o;
    this.size = o.fftSize ?? 512;
    this.hop = o.hop ?? 128;
    this.fft = new Fft(this.size);
    this.window = hann(this.size);
    this.frameBuf = new Float32Array(this.size);
    this.mag = new Float32Array(this.size / 2 + 1);
    this.prevLog = new Float32Array(this.size / 2 + 1);
    const binHz = o.sampleRate / this.size;
    this.loBin = Math.max(1, Math.floor(60 / binHz));
    this.hiBin = Math.min(this.size / 2, Math.ceil(8000 / binHz));
  }

  configure(o: Partial<Pick<DetectorOptions, 'sensitivity' | 'refractoryMs'>>): void {
    this.o = { ...this.o, ...o };
  }

  /** feeds samples whose first sample has index `startFrame`; returns onsets found. */
  process(samples: Float32Array, startFrame: number): Onset[] {
    const out: Onset[] = [];
    for (let i = 0; i < samples.length; i++) {
      this.history[(startFrame + i) % HISTORY] = samples[i]!;
      this.written = startFrame + i + 1;
      if (++this.sinceHop >= this.hop) {
        this.sinceHop = 0;
        const onset = this.analyzeFrame();
        if (onset) out.push(onset);
      }
    }
    return out;
  }

  private sample(index: number): number {
    return index < 0 || index < this.written - HISTORY ? 0 : this.history[index % HISTORY]!;
  }

  private analyzeFrame(): Onset | null {
    const end = this.written;
    let energy = 0;
    for (let i = 0; i < this.size; i++) {
      const s = this.sample(end - this.size + i);
      energy += s * s;
      this.frameBuf[i] = s * this.window[i]!;
    }
    this.fft.magnitudes(this.frameBuf, this.mag);
    let flux = 0;
    for (let k = this.loBin; k <= this.hiBin; k++) {
      const l = Math.log1p(20 * this.mag[k]!);
      const d = l - this.prevLog[k]!;
      if (d > 0) flux += d;
      this.prevLog[k] = l;
    }
    const rms = Math.sqrt(energy / this.size);
    this.fluxes.push(rms < this.gate() ? 0 : flux);
    if (this.fluxes.length > 64) this.fluxes.shift();
    // skip the first frames while the window fills from silence.
    if (++this.frames < this.size / this.hop + 4) return null;
    return this.pickPeak(end - this.hop);
  }

  private gate(): number {
    // -66 dBFS at full sensitivity, -40 dBFS at zero.
    return 10 ** ((-40 - 26 * this.o.sensitivity) / 20);
  }

  /** checks whether the previous frame (ending at `prevEnd`) is a peak above the threshold. */
  private pickPeak(prevEnd: number): Onset | null {
    const f = this.fluxes;
    const n = f.length - 2;
    if (n < 1) return null;
    const v = f[n]!;
    if (!(v > f[n - 1]! && v >= f[n + 1]!)) return null;
    const past = f.slice(Math.max(0, n - 24), n);
    const avg = past.reduce((a, b) => a + b, 0) / Math.max(1, past.length);
    const delta = 2 + (1 - this.o.sensitivity) * 20;
    if (v < avg * 1.3 + delta) return null;
    const frame = this.refine(prevEnd);
    if ((frame - this.lastOnset) / this.o.sampleRate < this.o.refractoryMs / 1000) return null;
    this.lastOnset = frame;
    return { frame, strength: v };
  }

  /**
   * finds the block where high-passed energy jumps most above the preceding few ms.
   * the first difference favors the broadband pick attack over a ringing low note.
   */
  private refine(prevEnd: number): number {
    const step = BLOCK / 2;
    const from = prevEnd - this.size - this.hop - BASELINE * step;
    const to = this.written;
    const energies: number[] = [];
    let best = prevEnd - this.size / 2;
    let bestRise = 0;
    for (let start = from; start + BLOCK <= to; start += step) {
      let e = 1e-12;
      for (let i = 0; i < BLOCK; i++)
        e += (this.sample(start + i) - this.sample(start + i - 1)) ** 2;
      if (energies.length >= BASELINE) {
        const base = energies.slice(-BASELINE).reduce((a, b) => a + b, 0) / BASELINE;
        const rise = e / base;
        if (rise > bestRise) {
          bestRise = rise;
          best = start;
        }
      }
      energies.push(e);
    }
    return best;
  }
}
