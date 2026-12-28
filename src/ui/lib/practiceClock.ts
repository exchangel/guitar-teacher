import { soundsPlaying } from '../../audio/engine';
import { PracticeClock } from '../../core/session/clock';
import type { BlockKind } from '../../core/session/planner';
import { logPractice } from '../../data/repo';
import { audioState } from './audioState.svelte';
import { route, type Screen } from './router.svelte';
import { session } from './session.svelte';

const AREAS: Partial<Record<Screen, BlockKind>> = {
  warmup: 'warmup',
  rhythm: 'rhythm',
  songs: 'song',
  improvise: 'improvise',
  ear: 'ear',
  theory: 'theory',
};
/** input level that means someone is playing, not hum or room noise. */
const PLAYING_RMS = 0.01;
const SAVE_EVERY_MS = 15_000;

const clock = new PracticeClock<BlockKind>((area, seconds) => void logPractice(area, seconds));

/** marks the player as present, for sounds the app's own engine doesn't play. */
export const touchPractice = () => clock.touch(performance.now());

/** what is being practised on this screen; the song list is not practice. */
const area = () => (route.screen === 'songs' && !route.param ? null : AREAS[route.screen]) ?? null;

/** the only place practice time is counted, so nothing is logged twice. */
export function runPracticeClock(): () => void {
  const flush = () => clock.flush();
  const tick = setInterval(() => {
    const busy = session.running || soundsPlaying() || audioState.level > PLAYING_RMS;
    if (busy) touchPractice();
    clock.tick(performance.now(), area());
  }, 1000);
  const save = setInterval(flush, SAVE_EVERY_MS);
  touchPractice();
  window.addEventListener('keydown', touchPractice);
  window.addEventListener('pointerdown', touchPractice);
  window.addEventListener('pagehide', flush);
  return () => {
    clearInterval(tick);
    clearInterval(save);
    flush();
    window.removeEventListener('keydown', touchPractice);
    window.removeEventListener('pointerdown', touchPractice);
    window.removeEventListener('pagehide', flush);
  };
}
