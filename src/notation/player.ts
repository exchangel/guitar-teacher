import type { AlphaTabApi, model } from '@coderline/alphatab';
import { tuningFromMidi } from '../core/theory/fretboard';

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
      this.api.playbackRange = null;
      this.api.isLooping = false;
      return;
    }
    this.api.playbackRange = {
      startTick: first.start,
      endTick: last.start + last.calculateDuration(),
    };
    this.api.isLooping = true;
    this.api.tickPosition = first.start;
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
  };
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
