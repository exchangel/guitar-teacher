<script lang="ts">
  import { z } from 'zod';
  import { SettingsSchema } from './schema';
  import { settings } from './store.svelte';

  /** the settings form, generated from the zod schema: add a setting there and it shows up here. */
  interface Field {
    type?: string;
    title?: string;
    description?: string;
    unit?: string;
    step?: number;
    hidden?: boolean;
    minimum?: number;
    maximum?: number;
    enum?: string[];
    labels?: Record<string, string>;
    properties?: Record<string, Field>;
  }

  const schema = z.toJSONSchema(SettingsSchema, { io: 'input' }) as {
    properties: Record<string, Field>;
  };
  const groups = Object.entries(schema.properties);

  type Bag = Record<string, unknown>;
  const read = (path: string[]) => path.reduce<unknown>((o, k) => (o as Bag)[k], settings);
  function write(path: string[], value: unknown) {
    const parent = path.slice(0, -1).reduce<unknown>((o, k) => (o as Bag)[k], settings) as Bag;
    parent[path.at(-1)!] = value;
  }

  function setNumber(path: string[], f: Field, raw: string) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    write(path, Math.min(f.maximum ?? Infinity, Math.max(f.minimum ?? -Infinity, n)));
  }

  const isRange = (f: Field) => (f.maximum ?? 0) - (f.minimum ?? 0) <= 1;
  const id = (path: string[]) => `set-${path.join('-')}`;
</script>

{#snippet field(path: string[], f: Field)}
  <div class="field">
    {#if f.type === 'boolean'}
      <label class="check">
        <input
          type="checkbox"
          checked={read(path) as boolean}
          onchange={(e) => write(path, e.currentTarget.checked)}
        />
        {f.title}
      </label>
    {:else}
      <label for={id(path)}>{f.title}{f.unit ? ` (${f.unit})` : ''}</label>
      {#if f.enum}
        <select
          id={id(path)}
          value={read(path)}
          onchange={(e) => write(path, e.currentTarget.value)}
        >
          {#each f.enum as v (v)}<option value={v}>{f.labels?.[v] ?? v}</option>{/each}
        </select>
      {:else if f.type === 'number' || f.type === 'integer'}
        <div class="flow">
          <input
            id={id(path)}
            type={isRange(f) ? 'range' : 'number'}
            min={f.minimum}
            max={f.maximum}
            step={f.step ?? (f.type === 'integer' ? 1 : 0.01)}
            value={read(path)}
            onchange={(e) => setNumber(path, f, e.currentTarget.value)}
            oninput={(e) => isRange(f) && setNumber(path, f, e.currentTarget.value)}
          />
          {#if isRange(f)}<span class="num small">{read(path)}</span>{/if}
        </div>
      {:else}
        <input
          id={id(path)}
          type="text"
          value={read(path)}
          onchange={(e) => write(path, e.currentTarget.value)}
        />
      {/if}
    {/if}
    {#if f.description}<p class="small quiet">{f.description}</p>{/if}
  </div>
{/snippet}

{#each groups as [g, group] (g)}
  <details>
    <summary><h2>{group.title}</h2></summary>
    <div class="fields">
      {#each Object.entries(group.properties ?? {}) as [k, f] (k)}
        {#if f.type === 'object'}
          <fieldset>
            <legend>{f.title}</legend>
            {#each Object.entries(f.properties ?? {}) as [k2, f2] (k2)}
              {@render field([g, k, k2], f2)}
            {/each}
          </fieldset>
        {:else if !f.hidden}
          {@render field([g, k], f)}
        {/if}
      {/each}
    </div>
  </details>
{/each}

<style>
  .fields {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
    gap: 1.25rem 2.5rem;
    margin: 1rem 0 2rem;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    max-width: 22rem;
  }
  .field > label:not(.check) {
    font-weight: 500;
    font-size: var(--t-14);
  }
  .check {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  fieldset {
    grid-column: 1 / -1;
    border: none;
    border-top: 1px solid var(--line);
    padding: 0.75rem 0 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
    gap: 1rem 1.5rem;
  }
  legend {
    font-weight: 500;
    padding-right: 0.5rem;
  }
  input[type='number'] {
    width: 7rem;
  }
</style>
