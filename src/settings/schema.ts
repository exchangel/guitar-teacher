import { z } from 'zod';

/**
 * Every setting lives here: type, default, range and the label shown on the
 * settings screen (generated from this schema). Read settings only through this.
 */
interface Meta {
  [key: string]: unknown;
  title: string;
  description?: string;
  unit?: string;
  step?: number;
  hidden?: boolean;
  labels?: Record<string, string>;
}

const num = (def: number, min: number, max: number, meta: Meta) =>
  z.number().min(min).max(max).default(def).meta(meta);
const int = (def: number, min: number, max: number, meta: Meta) =>
  z.number().int().min(min).max(max).default(def).meta(meta);
const bool = (def: boolean, meta: Meta) => z.boolean().default(def).meta(meta);
const text = (def: string, meta: Meta) => z.string().default(def).meta(meta);
const choice = <const T extends readonly [string, ...string[]]>(
  values: T,
  def: T[number],
  meta: Meta,
) =>
  z
    .enum(values)
    .default(def as never)
    .meta(meta);

const blocks = (m: [number, number, number, number, number, number]) =>
  z
    .object({
      warmup: int(m[0], 0, 30, { title: 'Warm-up', unit: 'min' }),
      rhythm: int(m[1], 0, 60, { title: 'Rhythm', unit: 'min' }),
      ear: int(m[2], 0, 30, { title: 'Ear', unit: 'min' }),
      theory: int(m[3], 0, 30, { title: 'Theory', unit: 'min' }),
      song: int(m[4], 0, 60, { title: 'Song', unit: 'min' }),
      improvise: int(m[5], 0, 30, { title: 'Improvise over drone', unit: 'min' }),
    })
    .prefault({});

export const SettingsSchema = z.object({
  audio: z
    .object({
      inputDeviceId: text('', { title: 'Input device', hidden: true }),
      sensitivity: num(0.5, 0, 1, {
        title: 'Onset sensitivity',
        description: 'Higher catches softer notes but may add false hits.',
        step: 0.05,
      }),
      refractoryMs: int(40, 20, 120, {
        title: 'Minimum gap between notes',
        description: 'Hits closer than this count as one (a strum across strings).',
        unit: 'ms',
        step: 5,
      }),
      windowMs: int(60, 20, 100, {
        title: 'Scoring window cap',
        description: 'A hit must be within half a 16th of the note, and never further than this.',
        unit: 'ms',
        step: 5,
      }),
      tapKey: text('Space', { title: 'Tap key', hidden: true }),
      keyboardOffsetMs: int(0, -300, 300, {
        title: 'Keyboard tap offset',
        description: 'Set by keyboard calibration on the Audio setup screen.',
        unit: 'ms',
      }),
    })
    .prefault({})
    .meta({ title: 'Audio' }),

  flow: z
    .object({
      keepGoing: bool(true, {
        title: 'Go on without a key press',
        description: 'The next question or attempt starts by itself.',
      }),
      pauseSec: int(5, 1, 20, {
        title: 'Pause before going on',
        description: 'After a wrong answer or a rhythm attempt.',
        unit: 's',
      }),
      answerByGuitar: bool(false, {
        title: 'Answer drills on the guitar',
        description: 'Theory and Ear listen for the note you play. Needs the guitar input.',
      }),
      guideNotes: bool(false, { title: 'Play the warm-up notes along with the click' }),
    })
    .prefault({})
    .meta({ title: 'Hands-free' }),

  metronome: z
    .object({
      sound: choice(['click', 'wood'], 'click', {
        title: 'Sound',
        labels: { click: 'Click', wood: 'Wood' },
      }),
      volume: num(0.8, 0, 1, { title: 'Volume', step: 0.05 }),
      accent: bool(true, { title: 'Accent beat 1' }),
      subdivision: choice(['none', '8th', '16th', 'triplet'], 'none', {
        title: 'Subdivision clicks',
        labels: { none: 'None', '8th': '8ths', '16th': '16ths', triplet: 'Triplets' },
      }),
      placement: choice(['all', 'backbeat', 'offbeat', 'bar'], 'all', {
        title: 'Click on',
        description: 'Fewer clicks make you keep time yourself.',
        labels: { all: 'Every beat', backbeat: '2 and 4', offbeat: 'Offbeats', bar: 'Beat 1 only' },
      }),
      countInBars: int(1, 0, 4, { title: 'Count-in', unit: 'bars' }),
      gapPlay: int(0, 0, 8, {
        title: 'Gap click: bars on',
        description: '0 turns the gap click off.',
        unit: 'bars',
      }),
      gapMute: int(2, 1, 8, { title: 'Gap click: bars muted', unit: 'bars' }),
    })
    .prefault({})
    .meta({ title: 'Metronome' }),

  display: z
    .object({
      theme: choice(['system', 'light', 'dark'], 'system', {
        title: 'Theme',
        labels: { system: 'Follow system', light: 'Light', dark: 'Dark' },
      }),
      counting: choice(['english', 'german', 'takadimi', 'kodaly', 'custom'], 'english', {
        title: 'Counting system',
        labels: {
          english: 'English (1 e + a)',
          german: 'German (1 e und e)',
          takadimi: 'Takadimi',
          kodaly: 'Kodály',
          custom: 'Custom',
        },
      }),
      customSixteenth: text('# e + a', {
        title: 'Custom 16th syllables',
        description: 'Four syllables separated by spaces. # is the beat number.',
      }),
      customTriplet: text('# trip let', {
        title: 'Custom triplet syllables',
        description: 'Three syllables.',
      }),
      showCounting: bool(true, { title: 'Show counting row' }),
      showPicking: bool(true, { title: 'Show pick direction' }),
      groupSyllables: bool(false, { title: 'Group syllables in odd meters (ta-ka ta-ki-ta)' }),
      songStaves: choice(['both', 'score', 'tab'], 'both', {
        title: 'Song notation',
        labels: { both: 'Score and tab', score: 'Score', tab: 'Tab' },
      }),
      fretLabels: choice(['note', 'degree', 'interval', 'none'], 'note', {
        title: 'Fretboard labels',
        labels: { note: 'Note names', degree: 'Degrees', interval: 'Intervals', none: 'None' },
      }),
      frets: int(15, 12, 24, { title: 'Frets shown' }),
    })
    .prefault({})
    .meta({ title: 'Display' }),

  curriculum: z
    .object({
      masteryDays: int(3, 1, 10, {
        title: 'Days to master',
        description: 'Clean at the target tempo on this many different days.',
      }),
      minHitRate: num(0.95, 0.7, 1, { title: 'Clean: notes hit', step: 0.01 }),
      maxMeanMs: int(20, 5, 60, { title: 'Clean: max average offset', unit: 'ms' }),
      maxSdMs: int(30, 5, 80, { title: 'Clean: max spread', unit: 'ms' }),
      maxExtraRate: num(0.05, 0, 0.3, { title: 'Clean: max extra notes', step: 0.01 }),
      newRatio: num(0.5, 0, 1, { title: 'Share of new cells', step: 0.1 }),
      bars: int(4, 1, 8, { title: 'Bars per exercise' }),
      repeats: int(1, 1, 8, { title: 'Play the exercise this many times in a row' }),
      startBpm: int(60, 30, 160, { title: 'Starting tempo', unit: 'bpm' }),
      minBpm: int(60, 30, 160, {
        title: 'Lowest tempo',
        unit: 'bpm',
        description: 'Misses never step the tempo down below this. Very slow tempos are hard too.',
      }),
      tempoStep: int(4, 1, 20, { title: 'Tempo step', unit: 'bpm' }),
      failsBeforeStepDown: int(2, 1, 6, {
        title: 'Misses before stepping down',
        description: 'Failed attempts in a row before the tempo drops one step.',
      }),
    })
    .prefault({})
    .meta({ title: 'Rhythm curriculum' }),

  session: z
    .object({
      warmupSeconds: int(45, 15, 180, { title: 'Time per warm-up exercise', unit: 's', step: 5 }),
      length: choice(['30', '60'], '30', {
        title: 'Default session',
        labels: { '30': '30 min', '60': '60 min' },
      }),
      blocks30: blocks([3, 10, 5, 5, 7, 0]).meta({ title: '30-minute plan' }),
      blocks60: blocks([5, 20, 10, 10, 15, 0]).meta({ title: '60-minute plan' }),
    })
    .prefault({})
    .meta({ title: 'Daily plan' }),

  ear: z
    .object({
      cadence: choice(['I-IV-V-I', 'I-V-I'], 'I-IV-V-I', { title: 'Cadence' }),
      promoteWindow: int(20, 10, 50, { title: 'Answers counted for the next stage' }),
      promoteThreshold: num(0.9, 0.6, 1, {
        title: 'Accuracy needed for the next stage',
        step: 0.05,
      }),
      resolve: bool(true, { title: 'Resolve to the tonic after each answer' }),
      singFirst: bool(false, {
        title: 'Sing first',
        description: 'Pause before the answer buttons appear, to sing the note back.',
      }),
    })
    .prefault({})
    .meta({ title: 'Ear training' }),

  songs: z
    .object({
      speedStep: int(5, 1, 20, { title: 'Speed step', unit: '%' }),
      cleanLoops: int(3, 1, 10, { title: 'Clean loops before speeding up' }),
      countIn: bool(true, { title: 'Count-in' }),
      recordTakes: bool(true, {
        title: 'Record every pass',
        description:
          'Needs the guitar input. Each section keeps its first take, its fastest clean one and the latest four.',
      }),
    })
    .prefault({})
    .meta({ title: 'Songs' }),
});

export type Settings = z.infer<typeof SettingsSchema>;
export type SettingsGroup = keyof Settings;

export const defaultSettings = (): Settings => SettingsSchema.parse({});
