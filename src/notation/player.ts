import type { AlphaTabApi, model } from '@coderline/alphatab';
import { tuningFromMidi } from '../core/theory/fretboard';
import { estimateKey, type KeyEstimate } from '../core/theory/keyFinder';
import { barsBetween } from './bars';

/** alphaTab is large, so it loads only when a score is first shown. */
const loadAlphaTab = () => import('@coderline/alphatab');

export type Staves = 'both' | 'score' | 'tab';

export interface ScoreInfo {
  title: string;
  artist: string;
  bars: number;
  tracks: { index: number; name: string }[];
  /** Id of a known tuning (see core/theory/fretboard), or the name the file gives. */
  tuning: string;
  capo: number;
  /** Estimated from how long each pitch class sounds; null for drums only. */
  key: KeyEstimate | null;
}

export interface ViewOptions {
  player: boolean;
  staves: Staves;
  scrollElement?: HTMLElement;
}

const base = import.meta.env.BASE_URL;

/** Thin wrapper around the alphaTab API: everything the app needs, nothing else. */
export class ScoreView {
  private constructor(
    private readonly api: AlphaTabApi,
    private readonly at: typeof import('@coderline/alphatab'),
  ) {}

  static async create(el: HTMLElement, o: ViewOptions): Promise<ScoreView> {
    const at = await loadAlphaTab();
    const profile = {
      both: at.StaveProfile.ScoreTab,
      score: at.StaveProfile.Score,
      tab: at.StaveProfile.Tab,
    }[o.staves];
    const api = new at.AlphaTabApi(el, {
      core: { fontDirectory: `${base}font/` },
      display: { staveProfile: profile },
      player: {
        playerMode: o.player ? at.PlayerMode.EnabledSynthesizer : at.PlayerMode.Disabled,
        soundFont: `${base}soundfont/sonivox.sf3`,
        scrollElement: o.scrollElement,
      },
    });
    return new ScoreView(api, at);
  }

  get score(): model.Score | null {
    return this.api.score;
  }

  tex(source: string): void {
    this.api.tex(source);
  }

  load(data: Uint8Array): boolean {
    return this.api.load(data);
  }

  onLoaded(cb: (info: ScoreInfo) => void): void {
    this.api.scoreLoaded.on((score) => cb(scoreInfo(score)));
  }

  onState(cb: (playing: boolean) => void): void {
    this.api.playerStateChanged.on((e) => cb(e.state === this.at.synth.PlayerState.Playing));
  }

  onReady(cb: () => void): void {
    this.api.playerReady.on(cb);
  }

  /**
   * Dragging across the score from one beat to another picks whole bars (1-based).
   * A plain click still moves the playhead.
   */
  onBarsSelected(cb: (start: number, end: number) => void): void {
    let from: model.Beat | null = null;
    let to: model.Beat | null = null;
    this.api.beatMouseDown.on((beat) => {
      from = beat;
      to = null;
    });
    this.api.beatMouseMove.on((beat) => {
      if (from && beat !== from) to = beat;
    });
    this.api.beatMouseUp.on(() => {
      if (from && to) {
        const r = barsBetween(from.voice.bar.masterBar.index, to.voice.bar.masterBar.index);
        cb(r.start, r.end);
      }
      from = null;
      to = null;
    });
  }

  /** Fires each time playback jumps back to the start of the loop. */
  onLoop(cb: () => void): void {
    let last = 0;
    this.api.playerPositionChanged.on((e) => {
      if (!e.isSeek && e.currentTick + 960 < last) cb();
      last = e.currentTick;
    });
  }

  showTrack(index: number): void {
    const t = this.api.score?.tracks[index];
    if (t) this.api.renderTracks([t]);
  }

  set speed(percent: number) {
    this.api.playbackSpeed = percent / 100;
  }

  set countIn(on: boolean) {
    this.api.countInVolume = on ? 1 : 0;
  }

  set metronome(on: boolean) {
    this.api.metronomeVolume = on ? 1 : 0;
  }

  muteTrack(index: number, mute: boolean): void {
    const t = this.api.score?.tracks[index];
    if (t) this.api.changeTrackMute([t], mute);
  }

  /** Loops bars [startBar, endBar] (1-based, inclusive); null plays the whole song. */
  loop(startBar: number | null, endBar?: number): void {
    const bars = this.api.score?.masterBars ?? [];
    const first = startBar === null ? undefined : bars[startBar - 1];
    const last = endBar === undefined ? undefined : bars[endBar - 1];
    if (!first || !last) {
      this.api.clearPlaybackRangeHighlight();
      this.api.playbackRange = null;
      this.api.isLooping = false;
      return;
    }
    // Marking the bars' first and last beats shows whole bars on the score and sets
    // the matching playback range, repeats included.
    const staff = this.api.tracks[0]?.staves[0];
    const firstBeat = staff?.bars[first.index]?.voices[0]?.beats[0];
    const lastBeat = staff?.bars[last.index]?.voices[0]?.beats.at(-1);
    if (firstBeat && lastBeat && firstBeat !== lastBeat) {
      this.api.highlightPlaybackRange(firstBeat, lastBeat);
      this.api.applyPlaybackRangeFromHighlight();
      this.api.isLooping = true;
      return;
    }
    // A single beat can't be highlighted as a range: set the ticks directly.
    // Playback ticks count repeats; the score's own ticks don't.
    const ticks = this.api.tickCache;
    const range = ticks
      ? { startTick: ticks.getMasterBar(first).start, endTick: ticks.getMasterBar(last).end }
      : { startTick: first.start, endTick: last.start + last.calculateDuration() };
    this.api.playbackRange = range;
    this.api.isLooping = true;
    this.api.tickPosition = range.startTick;
  }

  playPause(): void {
    this.api.playPause();
  }

  stop(): void {
    this.api.stop();
  }

  destroy(): void {
    this.api.destroy();
  }
}

function scoreInfo(score: model.Score): ScoreInfo {
  const staff = score.tracks[0]?.staves[0];
  const tuning = staff?.stringTuning;
  return {
    title: score.title || 'Untitled',
    artist: score.artist,
    bars: score.masterBars.length,
    tracks: score.tracks.map((t) => ({ index: t.index, name: t.name || `Track ${t.index + 1}` })),
    tuning: tuningFromMidi(tuning?.tunings ?? [])?.id ?? tuning?.name ?? '',
    capo: staff?.capo ?? 0,
    key: estimateKey(pitchWeights(score)),
  };
}

/** How long each pitch class sounds, in ticks, over all pitched tracks (capo included). */
function pitchWeights(score: model.Score): number[] {
  const w = new Array<number>(12).fill(0);
  for (const track of score.tracks) {
    for (const staff of track.staves) {
      if (staff.isPercussion) continue;
      for (const bar of staff.bars) {
        for (const voice of bar.voices) {
          for (const beat of voice.beats) {
            for (const note of beat.notes) {
              if (note.isDead) continue;
              const pc = ((note.realValue % 12) + 12) % 12;
              w[pc] = (w[pc] ?? 0) + beat.playbackDuration;
            }
          }
        }
      }
    }
  }
  return w;
}

/** Parses a file without rendering, to validate an import and read its title. */
export async function readScoreInfo(data: Uint8Array): Promise<ScoreInfo> {
  const at = await loadAlphaTab();
  return scoreInfo(at.importer.ScoreLoader.loadScoreFromBytes(data));
}

export async function readAlphaTexInfo(tex: string): Promise<ScoreInfo> {
  const at = await loadAlphaTab();
  return scoreInfo(at.importer.ScoreLoader.loadAlphaTex(tex));
}
