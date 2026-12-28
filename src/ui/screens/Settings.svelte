<script lang="ts">
  import { download, exportBackup, importBackup } from '../../data/backup';
  import { dayOf } from '../../core/util/date';
  import SettingsView from '../../settings/SettingsView.svelte';
  import { replaceSettings, resetSettings, snapshotSettings } from '../../settings/store.svelte';

  let status = $state('');

  async function backup() {
    status = 'Preparing backup…';
    download(await exportBackup(snapshotSettings()), `guitar-teacher-${dayOf()}.json`);
    status = 'Backup downloaded.';
  }

  async function restore(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    if (!confirm('Replace all practice data and settings with this backup?')) return;
    try {
      replaceSettings(await importBackup(file));
      status = 'Backup restored.';
    } catch (err) {
      status = err instanceof Error ? err.message : String(err);
    }
  }

  function exportSettings() {
    const blob = new Blob([JSON.stringify(snapshotSettings(), null, 2)], {
      type: 'application/json',
    });
    download(blob, 'guitar-teacher-settings.json');
  }

  async function importSettings(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    if (file) replaceSettings(JSON.parse(await file.text()));
    status = 'Settings imported.';
  }
</script>

<h1>Settings</h1>
<p class="quiet intro">Changes are saved as you make them.</p>

<section class="section stack">
  <h2>Data</h2>
  <p class="quiet">
    Everything stays in this browser. A backup holds settings, history, songs and recordings.
  </p>
  <div class="flow">
    <button class="btn ghost small" onclick={backup}>Download backup</button>
    <label class="btn ghost small">
      Restore backup<input type="file" accept=".json" hidden onchange={restore} />
    </label>
    <button class="btn ghost small" onclick={exportSettings}>Export settings</button>
    <label class="btn ghost small">
      Import settings<input type="file" accept=".json" hidden onchange={importSettings} />
    </label>
    <button
      class="btn ghost small"
      onclick={() => confirm('Reset all settings to defaults?') && resetSettings()}
    >
      Reset settings
    </button>
  </div>
  {#if status}<p aria-live="polite">{status}</p>{/if}
</section>

<SettingsView />

<style>
  .intro {
    margin-top: 0.5rem;
  }
  section {
    margin-bottom: 16px;
  }
</style>
