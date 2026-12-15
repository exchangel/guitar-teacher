export type BlockKind = 'warmup' | 'rhythm' | 'ear' | 'theory' | 'song' | 'improvise';

export const BLOCK_ORDER: BlockKind[] = ['warmup', 'rhythm', 'ear', 'theory', 'song', 'improvise'];

export interface PlanBlock {
  kind: BlockKind;
  minutes: number;
  title: string;
  detail: string;
  route: string;
}

export interface SongSectionRef {
  songId: number;
  sectionId: string;
  label: string;
  speed: number;
  lastPracticed: string | null;
}

export interface PlannerInput {
  minutes: Record<BlockKind, number>;
  rhythm: { suggested: { id: string; title: string }; due: { id: string; title: string }[] };
  ear: { stageTitle: string; dueCount: number };
  theory: { id: string; title: string };
  sections: SongSectionRef[];
  key: string;
  tomorrowFirst?: BlockKind | null;
}

/** Longest-unpracticed section first (never practiced comes first), then the slowest. */
export function pickSection(sections: readonly SongSectionRef[]): SongSectionRef | null {
  const sorted = [...sections].sort((a, b) => {
    const da = a.lastPracticed ?? '';
    const db = b.lastPracticed ?? '';
    return da === db ? a.speed - b.speed : da < db ? -1 : 1;
  });
  return sorted[0] ?? null;
}

function block(kind: BlockKind, input: PlannerInput): Omit<PlanBlock, 'minutes'> {
  switch (kind) {
    case 'warmup':
      return {
        kind,
        title: 'Warm-up',
        detail: 'Chromatic finger order with the metronome, one string at a time.',
        route: 'warmup',
      };
    case 'rhythm': {
      const { suggested, due } = input.rhythm;
      const review = due.length ? `, then review ${due.map((d) => d.id).join(', ')}` : '';
      return {
        kind,
        title: `${suggested.id} ${suggested.title}`,
        detail: `Single-string mode${review}.`,
        route: `rhythm/${suggested.id}`,
      };
    }
    case 'ear':
      return {
        kind,
        title: input.ear.stageTitle,
        detail: input.ear.dueCount
          ? `${input.ear.dueCount} degrees still being learned.`
          : 'Explore first, then quiz.',
        route: 'ear',
      };
    case 'theory':
      return {
        kind,
        title: `${input.theory.id} ${input.theory.title}`,
        detail: '',
        route: 'theory',
      };
    case 'song': {
      const s = pickSection(input.sections);
      return s
        ? { kind, title: s.label, detail: `Loop at ${s.speed}%.`, route: `songs/${s.songId}` }
        : {
            kind,
            title: 'Add a song',
            detail: 'Import a Guitar Pro or MusicXML file.',
            route: 'songs',
          };
    }
    case 'improvise':
      return {
        kind,
        title: `Improvise in ${input.key}`,
        detail: 'Over a drone: aim for chord tones, repeat a short motif.',
        route: 'improvise',
      };
  }
}

export function planToday(input: PlannerInput): PlanBlock[] {
  const order = [...BLOCK_ORDER];
  const first = input.tomorrowFirst;
  if (first && first !== 'warmup' && order.includes(first)) {
    order.splice(order.indexOf(first), 1);
    order.splice(1, 0, first);
  }
  return order
    .filter((k) => input.minutes[k] > 0)
    .map((k) => ({ ...block(k, input), minutes: input.minutes[k] }));
}
