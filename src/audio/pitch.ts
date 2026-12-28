import { PitchDetector } from 'pitchy';
import { audioContext } from './context';

export function freqToMidi(freq: number): number {
  return 69 + 12 * Math.log2(freq / 440);
}

export interface PitchReading {
  freq: number;
  clarity: number;
  rms: number;
}

export interface StableNote {
  midi: number;
  cents: number;
}

/**
 * turns noisy frame-by-frame pitch readings into note events: a note is reported
 * once after it stays on the same semitone for `frames` readings, and again only
 * after silence or a different note.
 */
export class PitchStabilizer {
  private candidate: number | null = null;
  private count = 0;
  private reported: number | null = null;

  constructor(
    private readonly frames = 4,
    private readonly minClarity = 0.9,
    private readonly minRms = 0.01,
  ) {}

  push(r: PitchReading): StableNote | null {
    const ok = r.clarity >= this.minClarity && r.rms >= this.minRms && r.freq > 60 && r.freq < 1400;
    if (!ok) {
      this.candidate = null;
      this.count = 0;
      if (r.rms < this.minRms) this.reported = null;
      return null;
    }
    const exact = freqToMidi(r.freq);
    const midi = Math.round(exact);
    if (midi === this.candidate) this.count++;
    else {
      this.candidate = midi;
      this.count = 1;
    }
    if (this.count >= this.frames && this.reported !== midi) {
      this.reported = midi;
      return { midi, cents: Math.round((exact - midi) * 100) };
    }
    return null;
  }
}

/** tracks pitch on an input source; calls back with stable notes. returns a stop function. */
export function trackPitch(source: AudioNode, onNote: (n: StableNote) => void): () => void {
  const c = audioContext();
  const analyser = c.createAnalyser();
  analyser.fftSize = 4096;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const detector = PitchDetector.forFloat32Array(analyser.fftSize);
  const stabilizer = new PitchStabilizer();
  let raf = 0;
  const loop = () => {
    analyser.getFloatTimeDomainData(buf);
    let acc = 0;
    for (const v of buf) acc += v * v;
    const [freq, clarity] = detector.findPitch(buf, c.sampleRate);
    const note = stabilizer.push({ freq, clarity, rms: Math.sqrt(acc / buf.length) });
    if (note) onNote(note);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    source.disconnect(analyser);
  };
}
