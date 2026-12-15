<script lang="ts">
  interface Row {
    label: string;
    /** 0–1 share of the bar. */
    value: number;
    text: string;
    /** Extra detail for hover, focus and the table. */
    detail?: string;
  }
  let { title, rows, table = false }: { title: string; rows: Row[]; table?: boolean } = $props();
</script>

{#if table}
  <table class="data">
    <caption class="sr">{title}</caption>
    <tbody>
      {#each rows as r (r.label)}
        <tr>
          <th scope="row">{r.label}</th><td>{r.text}</td><td class="quiet">{r.detail ?? ''}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{:else}
  <ul class="meters" aria-label={title}>
    {#each rows as r (r.label)}
      <li title={r.detail}>
        <span class="label">{r.label}</span>
        <span class="track">
          <span class="fill" style:width="{Math.max(0, Math.min(1, r.value)) * 100}%"></span>
        </span>
        <span class="num">{r.text}</span>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .meters {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: minmax(2rem, max-content) minmax(8rem, 1fr) max-content;
    gap: 0.45rem 1rem;
    max-width: 48rem;
  }
  /* Rows share the list's columns, so labels align without a fixed width. */
  li {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
  }
  .label {
    max-width: 14rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .track {
    height: 8px;
    border-radius: 4px;
    background: var(--rule-soft);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: 4px;
    background: var(--ink);
  }
  .num {
    text-align: right;
  }
</style>
