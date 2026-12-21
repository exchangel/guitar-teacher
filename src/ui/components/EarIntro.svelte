<script lang="ts">
  import { getKV, setKV } from '../../data/repo';
  import { settings } from '../../settings/store.svelte';
  import { percent } from '../lib/format';

  /** Open on the first visits; once closed it stays closed. */
  let open = $state(false);
  void getKV('earIntroOpen', true).then((o) => (open = o));
</script>

<details bind:open ontoggle={(e) => void setKV('earIntroOpen', e.currentTarget.open)}>
  <summary>What this trains</summary>
  <p>
    You learn to hear <strong>where a note sits in a key</strong>, so you can find a melody on the
    neck without guessing. Note names don't matter here: the key changes, the steps stay the same.
  </p>
  <p>
    You start with only 1 and 5. In listening tests these fit a key best, so they are steady
    landmarks. The other steps join one at a time once you get
    {percent(settings.ear.promoteThreshold)} of the last {settings.ear.promoteWindow} answers right.
  </p>
  <p>Can't tell them apart yet? Open <em>Explore</em>, play 1 and 5 a few times, then come back.</p>
</details>

<style>
  details {
    max-width: 68ch;
    margin: 1rem 0 1.25rem;
  }
  summary {
    width: fit-content;
    cursor: pointer;
    font-weight: 600;
  }
  p {
    margin-top: 0.5rem;
  }
</style>
