<script lang="ts">
  /** How to put the app on the home screen, for the platform at hand: the browser's own install button where it
      offers one (Chrome, Edge), the steps otherwise. On the intro and in Settings. */
  import { install, installPlatform, promptInstall } from '../lib/install.svelte';
  import { t } from '../lib/i18n';

  const platform = installPlatform();
  /** Safari's share icon, inline in the step that names it */
  const SHARE = '<svg class="glyph" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const steps = $derived(t().installSteps[platform].map((s) => s.replace('{share}', SHARE)));
</script>

<div class="install" data-testid="install-steps" data-platform={platform}>
  {#if install.installed}
    <p class="done">{t().installDone}</p>
  {:else if install.prompt}
    <button class="btn primary block" onclick={promptInstall} data-testid="install-now">{t().installNow}</button>
  {:else}
    <ol class:single={steps.length === 1}>
      {#each steps as step, i (i)}<li><span>{@html step}</span></li>{/each}
    </ol>
  {/if}
</div>

<style>
  ol { margin: 0; padding: 0; list-style: none; counter-reset: step; display: flex; flex-direction: column; gap: 12px; }
  li { counter-increment: step; display: grid; grid-template-columns: 30px 1fr; gap: 12px; align-items: start; line-height: 1.45; }
  li::before { content: counter(step); width: 30px; height: 30px; border-radius: 15px; background: var(--accent); color: var(--accent-ink);
    font-weight: 800; display: grid; place-items: center; font-size: 15px; }
  ol.single li { grid-template-columns: 1fr; }
  ol.single li::before { display: none; }
  li :global(.glyph) { vertical-align: -3px; color: var(--accent); }
  .done { margin: 0; font-weight: 600; }
</style>
