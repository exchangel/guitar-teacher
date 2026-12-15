import { afterLoop } from '../../core/scoring/ladder';
import { dayOf } from '../../core/util/date';
import type { Section, Song } from '../../data/models';
import {
  addRecording,
  addSongRun,
  deleteRecording,
  deleteSongRun,
  getSong,
  saveSong,
} from '../../data/repo';
import { clampBars } from '../../notation/bars';
import { ScoreView, type ScoreInfo } from '../../notation/player';
import { settings } from '../../settings/store.svelte';
import { audioState, ensureInput } from './audioState.svelte';
import { TakeCapture } from './takes';

export const isTexFile = (name: string) => /\.(alphatex|atex|tex)$/i.test(name);

/** One open song: the alphaTab view, transport state and section ladder. */
export class SongSession {
  song = $state.raw<Song | null>(null);
  info = $state.raw<ScoreInfo | null>(null);
  ready = $state(false);
  playing = $state(false);
  speed = $state(100);
  track = $state(0);
  muted = $state(false);
  countIn = $state(settings.songs.countIn);
  metronome = $state(false);
  /** Section being looped, or null for the whole song. */
  looping = $state<string | null>(null);
  /** Bars picked on the score (1-based), looping until cleared. */
  selected = $state<{ start: number; end: number } | null>(null);
  /** The last full run, until it is undone or another is marked. */
  lastRun = $state<{ speed: number; runId: number; takeId: number | null } | null>(null);
  loopsHeard = $state(0);
  error = $state('');
  /** Bumped when a take is saved, so the list reloads. */
  takes = $state(0);

  private view: ScoreView | null = null;
  private readonly capture = new TakeCapture(() =>
    settings.songs.recordTakes ? (audioState.input?.stream ?? null) : null,
  );

  get section(): Section | null {
    return this.song?.sections.find((s) => s.id === this.looping) ?? null;
  }

  async open(id: number, el: HTMLElement, scroll: HTMLElement): Promise<void> {
    const song = await getSong(id);
    if (!song) return void (this.error = 'This song is no longer in the library.');
    this.song = song;
    this.speed = song.defaultSpeed;
    if (settings.songs.recordTakes) void ensureInput().catch(() => {});
    const view = await ScoreView.create(el, {
      player: true,
      staves: settings.display.songStaves,
      scrollElement: scroll,
    });
    this.view = view;
    view.onLoaded((info) => (this.info = info));
    view.onReady(() => {
      this.ready = true;
      this.apply();
    });
    view.onState((p) => {
      this.playing = p;
      if (p) this.capture.start();
      else this.capture.cut();
    });
    view.onBarsSelected((start, end) => this.selectBars(start, end));
    view.onLoop(() => {
      this.loopsHeard++;
      this.capture.loop();
    });
    const bytes = new Uint8Array(await song.file.arrayBuffer());
    if (isTexFile(song.fileName)) view.tex(new TextDecoder().decode(bytes));
    else if (!view.load(bytes)) this.error = 'This file could not be read.';
  }

  close(): void {
    this.capture.dispose();
    this.view?.destroy();
    this.view = null;
  }

  /** Pushes transport settings to the player. */
  apply(): void {
    const v = this.view;
    if (!v) return;
    v.speed = this.speed;
    v.countIn = this.countIn;
    v.metronome = this.metronome;
    v.muteTrack(this.track, this.muted);
  }

  playPause(): void {
    this.view?.playPause();
  }

  stop(): void {
    this.view?.stop();
  }

  showTrack(i: number): void {
    this.view?.muteTrack(this.track, false);
    this.track = i;
    this.view?.showTrack(i);
    this.apply();
  }

  /** Loops bars picked on the score; they can then be saved as a section. */
  selectBars(start: number, end: number): void {
    const r = clampBars(start, end, this.info?.bars ?? 0);
    if (!r) return;
    this.view?.stop();
    this.looping = null;
    this.selected = r;
    this.loopsHeard = 0;
    this.view?.loop(r.start, r.end);
  }

  clearSelection(): void {
    this.selected = null;
    this.view?.loop(null);
  }

  /**
   * A speed set by hand is kept: for the looped section its ladder continues from
   * there, otherwise the song opens at it next time.
   */
  async rememberSpeed(): Promise<void> {
    const song = this.song;
    if (!song) return;
    const s = this.section;
    if (s && s.speed !== this.speed) {
      const section: Section = { ...s, speed: this.speed, cleanLoops: 0 };
      await this.update({
        ...song,
        sections: song.sections.map((x) => (x.id === s.id ? section : x)),
      });
    } else if (!s && !this.selected && song.defaultSpeed !== this.speed) {
      await this.update({ ...song, defaultSpeed: this.speed });
    }
  }

  loopSection(id: string | null): void {
    const s = this.song?.sections.find((x) => x.id === id) ?? null;
    this.view?.stop();
    this.selected = null;
    this.looping = s ? s.id : null;
    this.loopsHeard = 0;
    this.speed = s ? s.speed : (this.song?.defaultSpeed ?? 100);
    this.view?.loop(s ? s.startBar : null, s?.endBar);
    this.apply();
  }

  /** Self-marked loop result: feeds the section's tempo ladder. */
  async markLoop(clean: boolean): Promise<void> {
    const song = this.song;
    const s = this.section;
    if (!song || !s) return;
    const next = afterLoop(s, clean, {
      step: settings.songs.speedStep,
      cleanLoops: settings.songs.cleanLoops,
      maxSpeed: 100,
    });
    const section: Section = { ...s, ...next, lastPracticed: dayOf() };
    await this.update({
      ...song,
      sections: song.sections.map((x) => (x.id === s.id ? section : x)),
    });
    await addSongRun({ songId: song.id!, sectionId: s.id, speed: s.speed, clean });
    if (clean) await this.keepTake(s.id, s.name, s.speed);
    else await this.capture.take();
    if (next.speed !== this.speed) {
      this.speed = next.speed;
      this.apply();
    }
  }

  async markFullRun(): Promise<void> {
    const song = this.song;
    if (!song) return;
    const speed = this.speed;
    await this.update({ ...song, milestones: [...song.milestones, { day: dayOf(), speed }] });
    const runId = await addSongRun({ songId: song.id!, sectionId: 'full', speed, clean: true });
    if (this.playing) this.capture.loop();
    const takeId = await this.keepTake('full', 'Full song', speed);
    this.lastRun = { speed, runId, takeId };
  }

  /** Takes back the last full run: its milestone, its log entry and its take. */
  async undoFullRun(): Promise<void> {
    const run = this.lastRun;
    const song = this.song;
    if (!run || !song) return;
    this.lastRun = null;
    const i = song.milestones.map((m) => m.speed).lastIndexOf(run.speed);
    if (i >= 0) {
      await this.update({ ...song, milestones: song.milestones.filter((_, j) => j !== i) });
    }
    await deleteSongRun(run.runId);
    if (run.takeId !== null) {
      await deleteRecording(run.takeId);
      this.takes++;
    }
  }

  /** Saves the last finished take, if there is one, and returns its id. */
  private async keepTake(sectionId: string, name: string, speed: number): Promise<number | null> {
    const take = await this.capture.take();
    const song = this.song;
    if (!take || !song) return null;
    const id = await addRecording({
      kind: 'song',
      songId: song.id!,
      sectionId,
      speed,
      label: `${song.title}: ${name}`,
      blob: take.blob,
      mimeType: take.mimeType,
      durationSec: take.durationSec,
    });
    this.takes++;
    return id;
  }

  /** Adds a section and returns its id. Bars picked on the score become it, at the current speed. */
  async addSection(name: string, startBar: number, endBar: number): Promise<string | null> {
    const song = this.song;
    if (!song) return null;
    const section: Section = {
      id: crypto.randomUUID(),
      name,
      startBar: Math.min(startBar, endBar),
      endBar: Math.max(startBar, endBar),
      speed: this.selected ? this.speed : Math.min(song.defaultSpeed, 70),
      cleanLoops: 0,
      bestSpeed: 0,
      lastPracticed: null,
    };
    const sections = [...song.sections, section].sort((a, b) => a.startBar - b.startBar);
    await this.update({ ...song, sections });
    return section.id;
  }

  async removeSection(id: string): Promise<void> {
    if (!this.song) return;
    if (this.looping === id) this.loopSection(null);
    await this.update({ ...this.song, sections: this.song.sections.filter((s) => s.id !== id) });
  }

  async update(song: Song): Promise<void> {
    this.song = song;
    await saveSong(song);
  }
}
