<script lang="ts" module>
  export interface WishedSong {
    title: string;
    artist?: string;
    focus?: string;
    stage?: 'first' | 'goal' | 'later';
  }

  // a personal list kept out of the repository; absent in a fresh clone.
  const files = import.meta.glob<WishedSong[]>('../../../content/songs/wishlist.json', {
    eager: true,
    import: 'default',
  });
  export const WISHLIST: WishedSong[] = Object.values(files)[0] ?? [];
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { getKV, setKV } from '../../data/repo';

  interface Props {
    /** titles already in the library. */
    have: string[];
    onimport: (file: File, title: string) => Promise<void>;
  }
  let { have, onimport }: Props = $props();

  const STAGES = [
    ['first', 'Start with'],
    ['goal', 'Big goals'],
    ['later', 'Later'],
  ] as const;

  let done = $state<string[]>([]);
  onMount(async () => (done = await getKV<string[]>('wishlistDone', [])));

  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const owned = $derived(new Set(have.map(norm)));
  const open = $derived(
    WISHLIST.filter((w) => !done.includes(w.title) && !owned.has(norm(w.title))),
  );
  const query = (w: WishedSong) => encodeURIComponent(`${w.title} ${w.artist ?? ''}`.trim());

  async function attach(w: WishedSong, files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    // a file that can't be read leaves the song on the list; the screen shows why.
    if (
      !(await onimport(file, w.title).then(
        () => true,
        () => false,
      ))
    )
      return;
    done = [...done, w.title];
    await setKV('wishlistDone', done);
  }
</script>

{#if open.length}
  <section class="wish">
    <h2>Songs to learn</h2>
    <p class="quiet small">
      Find a Guitar Pro tab, download it, then add the file here. Check it against the recording:
      community tabs vary in quality.
    </p>
    {#each STAGES as [stage, label] (stage)}
      {@const list = open.filter((w) => (w.stage ?? 'later') === stage)}
      {#if list.length}
        <h3>{label}</h3>
        <ul>
          {#each list as w (w.title)}
            <li>
              <div>
                <strong>{w.title}</strong>{#if w.artist}<span class="quiet">, {w.artist}</span>{/if}
                {#if w.focus}<p class="small quiet">{w.focus}</p>{/if}
              </div>
              <div class="flow small links">
                <a
                  href="https://www.songsterr.com/?pattern={query(w)}"
                  target="_blank"
                  rel="noreferrer"
                >
                  Songsterr
                </a>
                <a
                  href="https://www.ultimate-guitar.com/search.php?search_type=title&value={query(
                    w,
                  )}"
                  target="_blank"
                  rel="noreferrer"
                >
                  Ultimate Guitar
                </a>
                <label class="btn add ghost small">
                  Add its file
                  <input
                    type="file"
                    accept=".gp,.gp3,.gp4,.gp5,.gpx,.gp7,.musicxml,.xml,.mxl"
                    onchange={(e) => void attach(w, e.currentTarget.files)}
                  />
                </label>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    {/each}
  </section>
{/if}

<style>
  .wish {
    margin-top: 2rem;
  }
  h2 {
    font-size: var(--t-20);
    margin: 0 0 0.25rem;
  }
  h3 {
    font-size: var(--t-16);
    margin: 1.25rem 0 0.25rem;
    color: var(--ink-soft);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem 1.5rem;
    padding: 0.65rem 0;
    border-bottom: 1px solid var(--line);
  }
  li p {
    margin: 0.15rem 0 0;
  }
  .links {
    gap: 1rem;
  }
  .add {
    position: relative;
    cursor: pointer;
  }
  .add input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }
  .add:focus-within {
    outline: 2px solid var(--needle);
    outline-offset: 2px;
  }
</style>
