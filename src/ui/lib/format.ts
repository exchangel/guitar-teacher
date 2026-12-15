/** "12 ms late", "8 ms early", "on time". */
export function offsetText(ms: number): string {
  const r = Math.round(ms);
  if (Math.abs(r) < 3) return 'on time';
  return `${Math.abs(r)} ms ${r < 0 ? 'early' : 'late'}`;
}

export function percent(x: number): string {
  return `${Math.round(x * 100)}%`;
}

/** "b3" → "♭3", "#4" → "♯4". */
export function prettyDegree(d: string): string {
  return d.replace(/b/g, '♭').replace(/#/g, '♯');
}

export function prettyNote(n: string): string {
  return n.replace(/([A-G])b/g, '$1♭').replace(/#/g, '♯');
}

export function minutes(seconds: number): string {
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** KeyboardEvent.code → what is printed on the key ("KeyJ" → "J"). */
export function keyName(code: string): string {
  return code.replace(/^Key|^Digit|^Numpad/, '').replace(/^Arrow/, 'Arrow ');
}
