<script lang="ts">
  import { onMount } from 'svelte';
  import type { Clef, EarScore, ScoreChord, StaffNote } from '../../core/ear/notation';
  import { prettyDegree, prettyNote } from '../lib/format';
  import { GLYPH, loadMusicFont } from '../lib/musicFont';

  let { score, correct }: { score: EarScore; correct: boolean } = $props();

  let ready = $state(false);
  onMount(() => void loadMusicFont().then(() => (ready = true)));

  /** staff space; the music font's em is four of them. */
  const SP = 9;
  const BOTTOM: Record<Clef, number> = { treble: 84, bass: 84 + 4 * SP + 66 };
  const COL = 54;
  const HEAD = 7;
  const y = (clef: Clef, pos: number) => BOTTOM[clef] - (pos * SP) / 2;
  const lines = (clef: Clef) => [0, 2, 4, 6, 8].map((p) => y(clef, p));

  // key signature positions on the treble staff; the bass staff sits two steps lower.
  const SHARPS = [8, 5, 9, 6, 3, 7, 4];
  const FLATS = [4, 7, 3, 6, 2, 5, 1];
  const sigPos = (clef: Clef) =>
    (score.fifths > 0 ? SHARPS : FLATS)
      .slice(0, Math.abs(score.fifths))
      .map((p) => (clef === 'bass' ? p - 2 : p));
  const sigGlyph = $derived(score.fifths > 0 ? GLYPH.sharp : GLYPH.flat);

  const ACC: Record<number, string> = {
    [-2]: GLYPH.doubleFlat,
    [-1]: GLYPH.flat,
    0: GLYPH.natural,
    1: GLYPH.sharp,
    2: GLYPH.doubleSharp,
  };

  const start = $derived(52 + Math.abs(score.fifths) * 10 + 14);
  /** column x for each chord, with a barline gap between bars. */
  const columns = $derived.by(() => {
    const out: { chord: ScoreChord; x: number }[] = [];
    const bars: number[] = [];
    let x = start + COL / 2;
    score.bars.forEach((bar, b) => {
      if (b > 0) {
        bars.push(x - COL / 2 + 6);
        x += 12;
      }
      for (const chord of bar) {
        out.push({ chord, x });
        x += COL;
      }
    });
    return { out, bars, width: x - COL / 2 + 14 };
  });

  /** ledger lines a note needs above or below its staff. */
  function ledgers(n: StaffNote): number[] {
    const out: number[] = [];
    for (let p = -2; p >= n.pos; p -= 2) out.push(p);
    for (let p = 10; p <= n.pos; p += 2) out.push(p);
    return out;
  }

  const TOP = y('treble', 8);
  const BASS_BOTTOM = y('bass', 0);
  const LABEL_Y = BASS_BOTTOM + 44;
  const HEIGHT = LABEL_Y + 24;

  const describe = $derived(
    score.bars
      .flat()
      .filter((c) => c.role !== 'cadence')
      .map((c) => `${c.label} ${c.name}`)
      .join(', '),
  );
</script>

<figure class="ear-staff" class:ready>
  <svg
    viewBox="0 0 {columns.width} {HEIGHT}"
    width={columns.width}
    height={HEIGHT}
    role="img"
    aria-label="Cadence in {prettyNote(score.tonic)} {score.mode}, then {describe}"
  >
    {#each ['treble', 'bass'] as const as clef (clef)}
      {#each lines(clef) as ly (ly)}
        <line class="line" x1="4" x2={columns.width - 4} y1={ly} y2={ly} />
      {/each}
      <text class="m" x="10" y={clef === 'treble' ? y(clef, 2) : y(clef, 6)}>
        {clef === 'treble' ? GLYPH.gClef : GLYPH.fClef}
      </text>
      {#each sigPos(clef) as p, i (i)}
        <text class="m" x={50 + i * 10} y={y(clef, p)}>{sigGlyph}</text>
      {/each}
    {/each}
    <line class="bar" x1="4" x2="4" y1={TOP} y2={BASS_BOTTOM} />
    {#each columns.bars as bx (bx)}
      <line class="bar" x1={bx} x2={bx} y1={TOP} y2={BASS_BOTTOM} />
    {/each}
    <line class="bar end" x1={columns.width - 4} x2={columns.width - 4} y1={TOP} y2={BASS_BOTTOM} />

    {#each columns.out as { chord, x }, i (i)}
      <g class="chord {chord.role}" class:right={chord.role === 'heard' && correct}>
        {#each chord.notes as n (n.name)}
          {#each ledgers(n) as p (p)}
            <line
              class="ledger"
              x1={x - HEAD - 5}
              x2={x + HEAD + 5}
              y1={y(n.clef, p)}
              y2={y(n.clef, p)}
            />
          {/each}
          {#if n.accidental !== null}
            <text class="m acc" x={x - HEAD - 6} y={y(n.clef, n.pos)}>{ACC[n.accidental]}</text>
          {/if}
          <text class="m head" {x} y={y(n.clef, n.pos)}>{GLYPH.noteWhole}</text>
        {/each}
        <text class="label" {x} y={LABEL_Y}>
          {chord.role === 'cadence' ? chord.label : prettyDegree(chord.label)}
        </text>
        {#if chord.name}<text class="name" {x} y={LABEL_Y + 17}>{prettyNote(chord.name)}</text>{/if}
      </g>
    {/each}
  </svg>
</figure>

<style>
  .ear-staff {
    margin: 1.5rem 0;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .ear-staff.ready {
    opacity: 1;
  }
  svg {
    display: block;
    max-width: 100%;
    height: auto;
    overflow: visible;
  }
  .line,
  .ledger {
    stroke: var(--ink-soft);
    stroke-width: 1;
  }
  .bar {
    stroke: var(--ink-soft);
    stroke-width: 1.2;
  }
  .bar.end {
    stroke-width: 3;
  }
  .m {
    font-family: 'Music Glyphs';
    font-size: 36px;
    fill: var(--ink);
  }
  .head {
    text-anchor: middle;
  }
  .acc {
    text-anchor: end;
  }
  .label,
  .name {
    text-anchor: middle;
    fill: var(--ink-soft);
  }
  .label {
    font-size: 16px;
    font-weight: 500;
  }
  .name {
    font-size: 13px;
  }
  .cadence .m {
    fill: var(--ink-soft);
  }
  .heard .m,
  .heard .label {
    fill: var(--ink);
  }
  .heard.right .m,
  .heard.right .label {
    fill: var(--clean);
  }
  .answer .m,
  .answer .label,
  .answer .name {
    fill: var(--warn);
  }
  .resolution .m {
    fill: var(--ink-soft);
  }
</style>
