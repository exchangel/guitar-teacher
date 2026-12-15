import type { ZodType } from 'zod';
import { defaultSettings, SettingsSchema, type Settings } from './schema';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Keeps every valid field of a group; invalid or unknown fields fall back to defaults. */
function parseGroup(schema: ZodType, defaults: Obj, raw: unknown): Obj {
  const full = schema.safeParse(raw);
  if (full.success) return full.data as Obj;
  let acc = { ...defaults };
  if (!isObj(raw)) return acc;
  for (const [k, v] of Object.entries(raw)) {
    if (!(k in defaults)) continue;
    const r = schema.safeParse({ ...acc, [k]: v });
    if (r.success) acc = r.data as Obj;
  }
  return acc;
}

/** Parses stored settings, tolerating old or partly invalid data. */
export function parseSettings(raw: unknown): Settings {
  const defaults = defaultSettings() as unknown as Record<string, Obj>;
  const out: Record<string, Obj> = {};
  const shape = SettingsSchema.shape as Record<string, ZodType>;
  for (const group of Object.keys(shape)) {
    out[group] = parseGroup(shape[group]!, defaults[group]!, isObj(raw) ? raw[group] : undefined);
  }
  return out as unknown as Settings;
}
