import { parseSettings } from './parse';
import type { Settings } from './schema';
import { defaultSettings } from './schema';

const KEY = 'guitar-teacher.settings';

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseSettings(JSON.parse(raw)) : defaultSettings();
  } catch {
    return defaultSettings();
  }
}

/** App-wide reactive settings, persisted to localStorage on every change. */
export const settings: Settings = $state(load());

$effect.root(() => {
  $effect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings));
  });
});

export function snapshotSettings(): Settings {
  return $state.snapshot(settings) as Settings;
}

export function replaceSettings(raw: unknown): void {
  const next = parseSettings(raw);
  for (const group of Object.keys(next) as (keyof Settings)[]) {
    Object.assign(settings[group], next[group]);
  }
}

export function resetSettings(): void {
  replaceSettings(defaultSettings());
}
