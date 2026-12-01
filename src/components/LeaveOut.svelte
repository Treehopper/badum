<script lang="ts">
  /** Styles and topics as chips: a tap leaves one out (a joke with any left-out kind never comes up) or brings it
      back. On the intro and in Settings. */
  import { app, updateSettings } from '../lib/app.svelte';
  import { allowed } from '../lib/picker';
  import { label } from '../lib/profile';
  import { t } from '../lib/i18n';

  const hidden = $derived(app.settings.hidden);
  const left = $derived(app.jokes.filter((j) => allowed(j, app.settings)).length);

  function toggle(kind: 'styles' | 'topics', key: string) {
    const list = hidden[kind].includes(key) ? hidden[kind].filter((k) => k !== key) : [...hidden[kind], key];
    void updateSettings({ hidden: { ...hidden, [kind]: list } });
  }
</script>

<div class="kinds" data-testid="leave-out">
  <p class="small muted">{t().kindsHint}</p>
  {#each [['styles', app.pool?.styles ?? [], t().styles], ['topics', app.pool?.topics ?? [], t().topics]] as const as [kind, keys, title] (kind)}
    <div class="small muted group">{title}</div>
    <div class="chips">
      {#each keys as key (key)}
        {@const out = hidden[kind].includes(key)}
        <button class="chip" class:out aria-pressed={!out} onclick={() => toggle(kind, key)} data-testid="kind-{kind}-{key}">
          {label(key, kind === 'styles' ? 's' : 't')}</button>
      {/each}
    </div>
  {/each}
  <div class="row foot">
    <span class="small muted spacer" data-testid="kinds-left">{t().nJokes(left)}</span>
    {#if hidden.styles.length || hidden.topics.length}
      <button class="linkbtn" onclick={() => updateSettings({ hidden: { styles: [], topics: [] } })}>{t().kindsAll}</button>
    {/if}
  </div>
</div>

<style>
  .kinds { display: flex; flex-direction: column; gap: 6px; }
  .kinds p { margin: 0 2px 4px; }
  .group { font-weight: 600; margin: 6px 2px 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--text); border-radius: 999px;
    padding: 0 12px; min-height: 36px; font-size: 14px; font-weight: 600; }
  .chip.out { border-color: var(--line); background: transparent; color: var(--muted); text-decoration: line-through; }
  .foot { min-height: 44px; }
</style>
