import { afterLoop } from '../../core/scoring/ladder';
import { dayOf } from '../../core/util/date';
import type { Section, Song } from '../../data/models';
import { addSongRun, getSong, saveSong } from '../../data/repo';
import { ScoreView, type ScoreInfo } from '../../notation/player';
import { settings } from '../../settings/store.svelte';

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
  loopsHeard = $state(0);
  error = $state('');

  private view: ScoreView | null = null;

  get section(): Section | null {
    return this.song?.sections.find((s) => s.id === this.looping) ?? null;
  }

  async open(id: number, el: HTMLElement, scroll: HTMLElement): Promise<void> {
    const song = await getSong(id);
    if (!song) return void (this.error = 'This song is no longer in the library.');
    this.song = song;
    this.speed = song.defaultSpeed;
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
    view.onState((p) => (this.playing = p));
    view.onLoop(() => this.loopsHeard++);
    const bytes = new Uint8Array(await song.file.arrayBuffer());
    if (isTexFile(song.fileName)) view.tex(new TextDecoder().decode(bytes));
    else if (!view.load(bytes)) this.error = 'This file could not be read.';
  }

  close(): void {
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

  loopSection(id: string | null): void {
    const s = this.song?.sections.find((x) => x.id === id) ?? null;
    this.view?.stop();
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
    if (next.speed !== this.speed) {
      this.speed = next.speed;
      this.apply();
    }
  }

  async markFullRun(): Promise<void> {
    const song = this.song;
    if (!song) return;
    const milestones = [...song.milestones, { day: dayOf(), speed: this.speed }];
    await this.update({ ...song, milestones });
    await addSongRun({ songId: song.id!, sectionId: 'full', speed: this.speed, clean: true });
  }

  async addSection(name: string, startBar: number, endBar: number): Promise<void> {
    const song = this.song;
    if (!song) return;
    const section: Section = {
      id: crypto.randomUUID(),
      name,
      startBar: Math.min(startBar, endBar),
      endBar: Math.max(startBar, endBar),
      speed: Math.min(song.defaultSpeed, 70),
      cleanLoops: 0,
      bestSpeed: 0,
      lastPracticed: null,
    };
    const sections = [...song.sections, section].sort((a, b) => a.startBar - b.startBar);
    await this.update({ ...song, sections });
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
