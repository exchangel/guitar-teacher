/** Keys that start, stop or move on. PageDown is what page-turner pedals send. */
export const MAIN_KEYS: readonly string[] = ['Space', 'Enter', 'NumpadEnter', 'PageDown'];

export interface KeyContext {
  /** The event target takes typed text or its own keys (field, list, player). */
  typing: boolean;
  /** A button or link reached with Tab: Space and Enter belong to it. */
  onControl: boolean;
  /** The screen uses this key itself, such as Space for tapping a rhythm. */
  owned: boolean;
  modified: boolean;
}

/** Whether a key press triggers the screen's main action. */
export function isMainKey(code: string, c: KeyContext): boolean {
  if (!MAIN_KEYS.includes(code) || c.typing || c.owned || c.modified) return false;
  return !(c.onControl && code !== 'PageDown');
}
