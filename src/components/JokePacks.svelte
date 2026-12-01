<script lang="ts">
  /** Settings › Joke packs: the jokes built in, the packs added (switch, update, remove), the packs this server
      offers (only the local one has any, see vite.config.ts), and adding one from a link or a file. */
  import { onMount } from 'svelte';
  import { app, reloadPacks } from '../lib/app.svelte';
  import { addPack, addPackFromUrl, catalog, listPacks, parsePack, removePack, setPackEnabled, type PackInfo } from '../lib/packs';
  import type { PackEntry } from '../lib/types';
  import { toast } from '../lib/ui.svelte';
  import { t } from '../lib/i18n';

  let packs = $state<PackInfo[]>([]);
  let offered = $state<(PackEntry & { url: string })[]>([]);
  let link = $state('');
  let busy = $state(false);
  let file = $state<HTMLInputElement>();

  const here = $derived(packs.filter((p) => p.lang === app.settings.lang));
  const available = $derived(offered.filter((o) => o.lang === app.settings.lang && !packs.some((p) => p.id === o.id)));

  async function refresh() { packs = await listPacks(); }
  onMount(async () => { await refresh(); offered = await catalog(); });

  /** runs a change, then reloads the pool; errors as a toast */
  async function run(fn: () => Promise<unknown>, done?: (r: unknown) => string) {
    busy = true;
    try {
      const r = await fn();
      await refresh();
      await reloadPacks();
      if (done) toast(done(r));
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      toast(m === 'unreachable' ? t().packUnreachable : m === 'not-a-pack' ? t().packInvalid : m);
    } finally { busy = false; }
  }
  const added = (r: unknown) => t().packAdded((r as PackInfo).name, (r as PackInfo).jokes);

  function fromLink(e: Event) {
    e.preventDefault();
    const url = link.trim();
    if (!url) return;
    void run(() => addPackFromUrl(new URL(url, location.href).href), (r) => { link = ''; return added(r); });
  }
  async function fromFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) await run(async () => addPack(parsePack(await f.text())), added);
  }
</script>

<div class="stack" data-testid="packs">
  <p class="small muted note">{t().packsNote(app.coreJokes)}</p>
  {#if here.length}
    <div class="list">
      {#each here as p (p.id)}
        <div class="list-row pack stacked" data-testid="pack-{p.id}">
          <label>
            <input type="checkbox" checked={p.enabled} disabled={busy} data-testid="pack-on-{p.id}"
              onchange={(e) => run(() => setPackEnabled(p.id, (e.currentTarget as HTMLInputElement).checked))} />
            <span><b>{p.name}</b><br /><span class="small muted">{t().nJokes(p.jokes)} · {p.licences.join(', ')}</span></span>
          </label>
          <div class="actions">
            {#if p.url}<button class="btn small" disabled={busy} onclick={() => run(() => addPackFromUrl(p.url!), () => t().packUpdated(p.name))}>{t().packUpdate}</button>{/if}
            <button class="btn small danger" disabled={busy} data-testid="pack-remove-{p.id}" onclick={() => run(() => removePack(p.id), () => t().packRemoved(p.name))}>{t().packRemove}</button>
          </div>
        </div>
      {/each}
    </div>
  {/if}
  {#if available.length}
    <div class="small muted">{t().packsOffered}</div>
    <div class="list">
      {#each available as o (o.id)}
        <div class="list-row pack">
          <span class="spacer"><b>{o.name}</b><br /><span class="small muted">{t().nJokes(o.jokes)} · {o.licence}</span></span>
          <button class="btn small primary" disabled={busy} data-testid="pack-add-{o.id}" onclick={() => run(() => addPackFromUrl(o.url), added)}>{t().packAdd}</button>
        </div>
      {/each}
    </div>
  {/if}
  <form class="row" onsubmit={fromLink}>
    <input class="spacer field" type="url" inputmode="url" placeholder={t().packLink} aria-label={t().packLink} bind:value={link} data-testid="pack-link" />
    <button class="btn" disabled={busy || !link.trim()} type="submit">{t().packAdd}</button>
  </form>
  <button class="btn block" disabled={busy} onclick={() => file?.click()}>{t().packFromFile}</button>
  <input type="file" accept="application/json,.json" bind:this={file} onchange={fromFile} hidden data-testid="pack-file" />
</div>

<style>
  .note { margin: 0 4px; }
  .pack { gap: 10px; align-items: center; }
  .pack label { display: flex; gap: 10px; align-items: center; }
  .pack.stacked { flex-direction: column; align-items: stretch; }
  .actions { display: flex; gap: 8px; justify-content: flex-end; }
  .field { min-height: 44px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface); color: var(--text); padding: 0 12px; font-size: 16px; min-width: 0; }
  .row { display: flex; gap: 8px; }
</style>
