import { trackPitch, type StableNote } from '../../audio/pitch';
import { settings } from '../../settings/store.svelte';
import { ensureInput } from './audioState.svelte';

/**
 * listens for answers played on the guitar while the setting is on. the choice is
 * shared by every drill and remembered. call it while a component sets up.
 */
export function listenForAnswers(onNote: (n: StableNote) => void): void {
  $effect(() => {
    if (!settings.flow.answerByGuitar) return;
    let stop: (() => void) | null = null;
    let left = false;
    ensureInput().then(
      (input) => {
        if (!left) stop = trackPitch(input.source, onNote);
      },
      () => {}, // audioState.error says why
    );
    return () => {
      left = true;
      stop?.();
    };
  });
}
