<script lang="ts">
  import { onMount } from 'svelte';
  import demoTex from '../../../content/songs/demo.alphatex?raw';
  import { dayOf } from '../../core/util/date';
  import type { Song } from '../../data/models';
  import { deleteSong, listSongs, saveSong } from '../../data/repo';
  import { readAlphaTexInfo, readScoreInfo, type ScoreInfo } from '../../notation/player';
  import SongPlayer from '../components/SongPlayer.svelte';
  import SongWishlist from '../components/SongWishlist.svelte';
  import { shortDay } from '../lib/chartScale';
  import { route } from '../lib/router.svelte';
  import { isTexFile } from '../lib/songSession.svelte';

  const ACCEPT = '.gp,.gp3,.gp4,.gp5,.gpx,.gp7,.musicxml,.xml,.mxl,.alphatex,.atex,.tex';

  let songs = $state.raw<Song[]>([]);
  let busy = $state(false);
  let error = $state('');
  let over = $state(false);
  const openId = $derived(Number(route.param) || null);

  const refresh = async () => (songs = await listSongs());
  onMount(refresh);

  /** Reads a score into the library; `title` names it when added from the list. */
  async function addFile(file: File, title?: string) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let info: ScoreInfo;
    try {
      info = isTexFile(file.name)
        ? await readAlphaTexInfo(new TextDecoder().decode(bytes))
        : await readScoreInfo(bytes);
    } catch {
      throw new Error(
        `${file.name} could not be read. Use Guitar Pro (gp3 to gp7, gpx), MusicXML or alphaTex.`,
      );
    }
    await saveSong({
      title: title ?? (info.title === 'Untitled' ? file.name.replace(/\.[^.]+$/, '') : info.title),
      fileName: file.name,
      file: new Blob([bytes]),
      addedAt: dayOf(),
      tuning: info.tuning,
      capo: info.capo,
      defaultSpeed: 100,
      sections: [],
      milestones: [],
    });
  }

  async function importFiles(files: Iterable<File>) {
    busy = true;
    error = '';
    for (const f of files) await addFile(f).catch((e: Error) => (error = e.message));
    busy = false;
    await refresh();
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    over = false;
    if (e.dataTransfer) void importFiles(e.dataTransfer.files);
  }

  const addDemo = () => importFiles([new File([demoTex], 'arpeggio-study.alphatex')]);

  async function addWished(file: File, title: string) {
    error = '';
    try {
      await addFile(file, title);
    } catch (e) {
      error = (e as Error).message;
      throw e;
    }
    await refresh();
  }

  async function remove(s: Song) {
    if (!confirm(`Remove ${s.title} and its practice history?`)) return;
    await deleteSong(s.id!);
    await refresh();
  }

  const best = (s: Song) => s.milestones.reduce((m, x) => Math.max(m, x.speed), 0);
  const last = (s: Song) =>
    s.sections
      .map((x) => x.lastPracticed ?? '')
      .sort()
      .at(-1) ||
    s.milestones.at(-1)?.day ||
    '';
</script>

{#if openId}
  {#key openId}<SongPlayer id={openId} />{/key}
{:else}
  <h1>Songs</h1>

  <label
    class="drop"
    class:over
    ondragover={(e) => {
      e.preventDefault();
      over = true;
    }}
    ondragleave={() => (over = false)}
    ondrop={onDrop}
  >
    <input
      type="file"
      accept={ACCEPT}
      multiple
      onchange={(e) => void importFiles(e.currentTarget.files ?? [])}
    />
    <strong>{busy ? 'Reading…' : 'Drop a score here or choose a file'}</strong>
    <span class="quiet small">Guitar Pro, MusicXML or alphaTex. Files stay in this browser.</span>
  </label>
  {#if error}<p class="bad">{error}</p>{/if}

  {#if songs.length}
    <table class="data list">
      <thead>
        <tr>
          <th>Song</th><th>Sections</th><th>Best full run</th><th>Last practiced</th><th></th>
        </tr>
      </thead>
      <tbody>
        {#each songs as s (s.id)}
          <tr>
            <td><a href="#/songs/{s.id}">{s.title}</a></td>
            <td class="num">{s.sections.length}</td>
            <td class="num">{best(s) ? `${best(s)}%` : ''}</td>
            <td>{last(s) ? shortDay(last(s)) : 'Not yet'}</td>
            <td><button class="btn link quiet" onclick={() => void remove(s)}>Remove</button></td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p class="quiet empty">
      No songs yet. Import a score you are learning, or
      <button class="btn link" onclick={addDemo}>add a short demo study</button> to try the player.
    </p>
  {/if}

  <SongWishlist have={songs.map((x) => x.title)} onimport={addWished} />
{/if}

<style>
  .drop {
    display: grid;
    gap: 0.25rem;
    margin-top: 1.25rem;
    padding: 1.5rem;
    border: 1.5px dashed var(--rule);
    border-radius: var(--r-ctl);
    cursor: pointer;
  }
  .drop.over,
  .drop:hover {
    border-color: var(--ink-2);
  }
  .drop:focus-within {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .drop input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }
  .list {
    margin-top: 1.5rem;
  }
  .list a {
    color: inherit;
    font-weight: 600;
  }
  .empty {
    margin-top: 1.5rem;
  }
</style>
