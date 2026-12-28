import { openInput, type InputHandle } from '../../audio/input';
import type { DeviceProfile } from '../../data/models';
import { deviceProfile } from '../../data/repo';
import { settings } from '../../settings/store.svelte';

/** the one open guitar input, shared by every screen that listens. */
export const audioState = $state<{
  input: InputHandle | null;
  profile: DeviceProfile | null;
  level: number;
  error: string;
}>({ input: null, profile: null, level: 0, error: '' });

let opening: Promise<InputHandle> | null = null;

export async function ensureInput(): Promise<InputHandle> {
  if (audioState.input) return audioState.input;
  opening ??= (async () => {
    try {
      const handle = await openInput(settings.audio.inputDeviceId || null, {
        sensitivity: settings.audio.sensitivity,
        refractoryMs: settings.audio.refractoryMs,
      });
      handle.onLevel((rms) => (audioState.level = rms));
      audioState.input = handle;
      audioState.profile = (await deviceProfile(handle.label)) ?? null;
      audioState.error = '';
      return handle;
    } catch (e) {
      audioState.error =
        e instanceof Error && e.name === 'NotAllowedError'
          ? 'Microphone access is blocked. Allow it in the browser address bar, then try again.'
          : `Could not open the input: ${e instanceof Error ? e.message : String(e)}`;
      throw e;
    } finally {
      opening = null;
    }
  })();
  return opening;
}

export function closeInput(): void {
  audioState.input?.close();
  audioState.input = null;
  audioState.profile = null;
  audioState.level = 0;
}

export async function refreshProfile(): Promise<void> {
  if (audioState.input) audioState.profile = (await deviceProfile(audioState.input.label)) ?? null;
}

$effect.root(() => {
  $effect(() => {
    const cfg = {
      sensitivity: settings.audio.sensitivity,
      refractoryMs: settings.audio.refractoryMs,
    };
    audioState.input?.configure(cfg);
  });
});
