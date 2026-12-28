import { audioContext, toBuffer } from './context';
import { click, midiToFreq, pluck, type ClickSound } from './synth';

export type ClickLevel = 'accent' | 'beat' | 'sub';

const clickCache = new Map<string, AudioBuffer>();
const noteCache = new Map<string, AudioBuffer>();

const CLICK_FREQ: Record<ClickLevel, number> = { accent: 2000, beat: 1400, sub: 1000 };
const CLICK_GAIN: Record<ClickLevel, number> = { accent: 1, beat: 0.75, sub: 0.35 };

export function clickBuffer(level: ClickLevel, sound: ClickSound): AudioBuffer {
  const key = `${level}:${sound}`;
  let b = clickCache.get(key);
  if (!b) {
    b = toBuffer(click(audioContext().sampleRate, CLICK_FREQ[level], sound, CLICK_GAIN[level]));
    clickCache.set(key, b);
  }
  return b;
}

/** plucked note; `muted` gives the short chuck used for rhythm playback. */
export function noteBuffer(midi: number, muted = false): AudioBuffer {
  const key = `${midi}:${muted}`;
  let b = noteCache.get(key);
  if (!b) {
    const sr = audioContext().sampleRate;
    const data = pluck(sr, midiToFreq(midi), { duration: muted ? 0.25 : 1.6, muted, gain: 0.7 });
    b = toBuffer(data);
    noteCache.set(key, b);
  }
  return b;
}

export interface Sound {
  time: number;
  buffer: AudioBuffer;
  gain: number;
}

/** starts one buffer at an exact context time through `dest`. */
export function playAt(s: Sound, dest: AudioNode): AudioBufferSourceNode {
  const c = audioContext();
  const src = c.createBufferSource();
  src.buffer = s.buffer;
  const g = c.createGain();
  g.gain.value = s.gain;
  src.connect(g).connect(dest);
  src.start(Math.max(s.time, c.currentTime));
  src.addEventListener('ended', () => g.disconnect());
  return src;
}

/** a sustained drone (tonic + fifth) for ear training and improvising. */
export function startDrone(midi: number, volume = 0.15): () => void {
  const c = audioContext();
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(volume, c.currentTime + 0.5);
  out.connect(c.destination);
  const oscs = [midi - 12, midi, midi + 7].map((m, i) => {
    const o = c.createOscillator();
    o.type = i === 0 ? 'sine' : 'triangle';
    o.frequency.value = midiToFreq(m);
    const g = c.createGain();
    g.gain.value = i === 0 ? 0.6 : 0.25;
    o.connect(g).connect(out);
    o.start();
    return o;
  });
  return () => {
    const t = c.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0, t + 0.3);
    oscs.forEach((o) => o.stop(t + 0.35));
    setTimeout(() => out.disconnect(), 500);
  };
}
