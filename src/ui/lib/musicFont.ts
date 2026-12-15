import fontUrl from '@coderline/alphatab/font/Bravura.woff2?url';

/** SMuFL music font (Bravura, SIL OFL), shipped with alphaTab. One em is four staff spaces. */
export const MUSIC_FONT = 'Music Glyphs';

let loading: Promise<void> | null = null;

export function loadMusicFont(): Promise<void> {
  loading ??= (async () => {
    const face = new FontFace(MUSIC_FONT, `url(${fontUrl})`);
    document.fonts.add(face);
    await face.load();
  })();
  return loading;
}

/** SMuFL code points used by the app. */
export const GLYPH = {
  noteBlack: '',
  noteHalf: '',
  noteWhole: '',
  restWhole: '',
  restHalf: '',
  restQuarter: '',
  rest8th: '',
  rest16th: '',
  flag8thUp: '',
  flag16thUp: '',
  dot: '',
  percussionClef: '',
  downStroke: '',
  upStroke: '',
  gClef: '\uE050',
  fClef: '\uE062',
  flat: '\uE260',
  natural: '\uE261',
  sharp: '\uE262',
  doubleSharp: '\uE263',
  doubleFlat: '\uE264',
} as const;

/** Time signature digits as SMuFL glyphs. */
export const timeSigGlyphs = (n: number) =>
  [...String(n)].map((d) => String.fromCharCode(0xe080 + Number(d))).join('');
