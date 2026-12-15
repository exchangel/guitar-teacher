import { audioContext, resumeAudio } from './context';
import type { WorkletConfig, WorkletMessage } from './onset/onset.worklet';
import workletUrl from './onset/onset.worklet.ts?worker&url';

export interface InputDevice {
  id: string;
  label: string;
}

/**
 * Chrome adds "default" and "communications" entries that follow whatever the
 * system picks, so a calibration saved on them can end up on another device.
 */
const ALIASES = new Set(['default', 'communications']);

async function audioInputs(): Promise<MediaDeviceInfo[]> {
  let devices = await navigator.mediaDevices.enumerateDevices();
  if (devices.some((d) => d.kind === 'audioinput' && !d.label)) {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    devices = await navigator.mediaDevices.enumerateDevices();
  }
  return devices.filter((d) => d.kind === 'audioinput');
}

/** Lists real audio inputs. Asks for permission first so labels are available. */
export async function listInputs(): Promise<InputDevice[]> {
  return (await audioInputs())
    .filter((d) => !ALIASES.has(d.deviceId))
    .map((d) => ({ id: d.deviceId, label: d.label || 'Unnamed input' }));
}

/** Maps an alias id to the device it currently stands for ('' if none). */
export async function realInputId(id: string): Promise<string> {
  if (!ALIASES.has(id)) return id;
  const inputs = await audioInputs();
  const alias = inputs.find((d) => d.deviceId === id);
  const real = inputs.find((d) => !ALIASES.has(d.deviceId) && d.groupId === alias?.groupId);
  return real?.deviceId ?? '';
}

export interface InputHandle {
  deviceId: string;
  label: string;
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  onOnset(cb: (time: number, strength: number) => void): () => void;
  onLevel(cb: (rms: number, peak: number) => void): () => void;
  configure(cfg: Partial<WorkletConfig>): void;
  close(): void;
}

let workletLoaded: Promise<void> | null = null;

function loadWorklet(): Promise<void> {
  workletLoaded ??= audioContext().audioWorklet.addModule(workletUrl);
  return workletLoaded;
}

/**
 * Opens an input with all browser voice processing off: echo cancellation,
 * noise suppression and auto gain would smear note onsets and levels.
 */
export async function openInput(deviceId: string | null, cfg: WorkletConfig): Promise<InputHandle> {
  const c = await resumeAudio();
  await loadWorklet();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: deviceId ? { exact: deviceId } : undefined,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  const track = stream.getAudioTracks()[0]!;
  const source = c.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(c, 'onset-processor', { processorOptions: cfg });
  // Keep the node pulled by the graph without making it audible.
  const sink = c.createGain();
  sink.gain.value = 0;
  source.connect(node).connect(sink).connect(c.destination);

  const onsetCbs = new Set<(t: number, s: number) => void>();
  const levelCbs = new Set<(r: number, p: number) => void>();
  node.port.onmessage = (e: MessageEvent<WorkletMessage>) => {
    const m = e.data;
    if (m.type === 'onset') onsetCbs.forEach((cb) => cb(m.time, m.strength));
    else levelCbs.forEach((cb) => cb(m.rms, m.peak));
  };

  return {
    deviceId: track.getSettings().deviceId ?? deviceId ?? '',
    label: track.label,
    stream,
    source,
    onOnset(cb) {
      onsetCbs.add(cb);
      return () => onsetCbs.delete(cb);
    },
    onLevel(cb) {
      levelCbs.add(cb);
      return () => levelCbs.delete(cb);
    },
    configure(update) {
      node.port.postMessage(update);
    },
    close() {
      node.port.onmessage = null;
      source.disconnect();
      node.disconnect();
      sink.disconnect();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
