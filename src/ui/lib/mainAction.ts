import { onMount } from 'svelte';
import { isMainKey } from './keys';

/**
 * The one thing a screen does with your hands on the guitar: Space, Enter, a pedal
 * or a click on any empty part of the page runs it, so no button has to be aimed at.
 */
export interface MainAction {
  run(): void;
  /** Escape. */
  stop?(): void;
  /** Whether a click on the empty page counts right now. */
  anywhere?(): boolean;
  /** Keys the screen handles itself right now. */
  owns?(code: string): boolean;
}

const actions: MainAction[] = [];

/** Registers the action while the calling component is on screen. */
export function useMainAction(action: MainAction): void {
  onMount(() => {
    actions.push(action);
    return () => actions.splice(actions.indexOf(action), 1);
  });
}

const TYPING = 'input:not([type=checkbox]):not([type=range]), select, textarea, audio';
const CONTROL = 'a, button, summary, input, [role=button], [role=slider]';
const NOT_EMPTY = `${TYPING}, ${CONTROL}, label, nav, [data-own-clicks]`;

const matches = (t: EventTarget | null, selector: string) =>
  t instanceof Element && t.closest(selector) !== null;

/** Listens on the window for the main action. Returns a cleanup function. */
export function listenForMainAction(): () => void {
  /** Focus was moved with Tab, so the focused control keeps its keys. */
  let tabbing = false;
  let handled = '';

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Tab') tabbing = true;
    const action = actions.at(-1);
    if (!action || e.defaultPrevented) return;
    if (e.code === 'Escape') return action.stop?.();
    const owned = action.owns?.(e.code) ?? false;
    const main = isMainKey(e.code, {
      typing: matches(e.target, TYPING),
      onControl: tabbing && matches(e.target, CONTROL),
      owned,
      modified: e.ctrlKey || e.metaKey || e.altKey,
    });
    if (main || owned) handled = e.code;
    if (!main) return;
    e.preventDefault();
    if (!e.repeat) action.run();
  };

  // Firefox presses a focused button when Space is released, whatever keydown did.
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === handled) e.preventDefault();
    handled = '';
  };

  const onPointerDown = () => (tabbing = false);

  /** A control used with the mouse gives its focus back, so Space stays the main key. */
  const release = () => {
    const el = document.activeElement;
    if (!tabbing && el instanceof HTMLElement && el.matches(`${CONTROL}, select`)) {
      if (!el.matches('input[type=text], input[type=number]')) el.blur();
    }
  };

  const onClick = (e: MouseEvent) => {
    if (e.detail === 0 || e.button !== 0) return;
    if (!matches(e.target, 'select')) release();
    const action = actions.at(-1);
    if (!action?.anywhere?.() || e.defaultPrevented || matches(e.target, NOT_EMPTY)) return;
    if (!document.getSelection()?.isCollapsed) return;
    action.run();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('click', onClick);
  window.addEventListener('change', release);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('click', onClick);
    window.removeEventListener('change', release);
  };
}
