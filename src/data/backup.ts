import { db, TABLES } from './db';

const FORMAT = 'guitar-teacher-backup';

interface EncodedBlob {
  __blob: string;
  type: string;
}

const isEncoded = (v: unknown): v is EncodedBlob =>
  typeof v === 'object' && v !== null && '__blob' in v;

async function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

async function encodeRow(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = v instanceof Blob ? { __blob: await blobToDataUrl(v), type: v.type } : v;
  }
  return out;
}

async function decodeRow(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = isEncoded(v) ? await (await fetch(v.__blob)).blob() : v;
  }
  return out;
}

/** Everything (settings, history, songs, recordings) in one JSON file. */
export async function exportBackup(settings: unknown): Promise<Blob> {
  const tables: Record<string, unknown[]> = {};
  for (const name of TABLES) {
    const rows = (await db.table(name).toArray()) as Record<string, unknown>[];
    tables[name] = await Promise.all(rows.map(encodeRow));
  }
  const data = {
    format: FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    tables,
  };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

/** Replaces all data with a backup. Returns the backup's settings. */
export async function importBackup(file: Blob): Promise<unknown> {
  const data = JSON.parse(await file.text()) as {
    format?: string;
    settings?: unknown;
    tables?: Record<string, Record<string, unknown>[]>;
  };
  if (data.format !== FORMAT || !data.tables)
    throw new Error('This file is not a Guitar Teacher backup.');
  const decoded: Record<string, Record<string, unknown>[]> = {};
  for (const name of TABLES)
    decoded[name] = await Promise.all((data.tables[name] ?? []).map(decodeRow));
  await db.transaction(
    'rw',
    TABLES.map((n) => db.table(n)),
    async () => {
      for (const name of TABLES) {
        await db.table(name).clear();
        await db.table(name).bulkPut(decoded[name]!);
      }
    },
  );
  return data.settings;
}

export function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
