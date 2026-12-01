<script lang="ts">
  import { app, exportData, importData, ratingCount, resetAll, setLang, updateSettings } from '../lib/app.svelte';
  import { back } from '../lib/router.svelte';
  import { applyTheme } from '../lib/theme';
  import { download, isStandalone } from '../lib/platform';
  import Install from '../components/Install.svelte';
  import { toast } from '../lib/ui.svelte';
  import { LANGS, dict, t } from '../lib/i18n';
  import { THEMES, type Settings } from '../lib/types';
  import LeaveOut from '../components/LeaveOut.svelte';
  import JokePacks from '../components/JokePacks.svelte';

  let file = $state<HTMLInputElement>();
  let confirmReset = $state(false);
  /** every language's ratings, which Start over deletes: not only this pool's */
  let total = $state(0);
  let switching = $state(false);

  const counts = $derived([0, 1, 2].map((e) => app.jokes.filter((j) => j.edge <= e).length));

  async function switchLang(l: (typeof LANGS)[number]) {
    switching = true;
    try { await setLang(l); } catch (e) { toast(e instanceof Error ? e.message : String(e)); } finally { switching = false; }
  }
  async function setTheme(theme: Settings['theme']) {
    applyTheme(theme);
    await updateSettings({ theme });
  }
  async function doExport() {
    download(`badum-${new Date().toISOString().slice(0, 10)}.json`, await exportData());
  }
  async function doImport(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    try {
      toast(t().restored(await importData(await f.text())));
      applyTheme(app.settings.theme);
    } catch (err) { toast(err instanceof Error ? err.message : String(err)); }
    input.value = '';
  }
  async function doReset() {
    confirmReset = false;
    await resetAll();
    applyTheme(app.settings.theme);
    toast(t().resetDone);
  }
</script>

<main class="screen">
  <div class="topbar"><button class="iconbtn" onclick={() => back()} aria-label={t().back}>‹</button><h1>{t().settings}</h1></div>

  <div class="section-title">{t().language}</div>
  <div class="seg two" role="radiogroup" aria-label={t().language}>
    {#each LANGS as l (l)}
      <button role="radio" aria-checked={app.settings.lang === l} class:on={app.settings.lang === l} data-testid="set-lang-{l}"
        disabled={switching} onclick={() => switchLang(l)}><b>{l === 'de' ? '🇩🇪' : '🇬🇧'} {dict(l).langName}</b></button>
    {/each}
  </div>

  <div class="section-title">{t().content}</div>
  <div class="seg" role="radiogroup" aria-label={t().content}>
    {#each t().edge as [name, hint], v (v)}
      <button role="radio" aria-checked={app.settings.maxEdge === v} class:on={app.settings.maxEdge === v} data-testid="edge-{v}"
        onclick={() => updateSettings({ maxEdge: v as Settings['maxEdge'] })}><b>{name}</b><span>{hint}</span><span>{t().nJokes(counts[v])}</span></button>
    {/each}
  </div>

  <div class="section-title">{t().kinds}</div>
  <div class="card-box"><LeaveOut /></div>

  <div class="section-title">{t().packs}</div>
  <JokePacks />

  <div class="section-title">{t().picking}</div>
  <div class="seg" role="radiogroup" aria-label={t().picking}>
    <button role="radio" aria-checked={app.settings.mode === 'explore'} class:on={app.settings.mode === 'explore'} onclick={() => updateSettings({ mode: 'explore' })}>
      <b>{t().explore}</b><span>{t().exploreText}</span></button>
    <button role="radio" aria-checked={app.settings.mode === 'best'} class:on={app.settings.mode === 'best'} onclick={() => updateSettings({ mode: 'best' })} data-testid="mode-best">
      <b>{t().best}</b><span>{t().bestText}</span></button>
  </div>

  <div class="section-title">{t().look}</div>
  <!-- each swatch wears its own theme (data-theme), so it shows the real background, card, text and accent -->
  <div class="themes" role="radiogroup" aria-label={t().theme} data-testid="theme">
    {#each Object.entries(THEMES) as [group, ids] (group)}
      <div class="small muted group">{t().themeGroups[group as keyof typeof THEMES]}</div>
      <div class="swatches">
        {#each ids as th (th)}
          <button class="swatch" role="radio" aria-checked={app.settings.theme === th} class:on={app.settings.theme === th} onclick={() => setTheme(th)} data-testid="theme-{th}">
            <span class="previews">
              {#each th === 'auto' ? ['light', 'dark'] : [th] as look (look)}
                <span class="preview" data-theme={look}><span class="mini"><b>Aa</b><i></i></span></span>
              {/each}
            </span>
            <span class="name">{t().themes[th]}</span>
          </button>
        {/each}
      </div>
    {/each}
  </div>
  <div class="list">
    <label class="list-row"><span class="spacer">{t().hints}</span>
      <input type="checkbox" checked={app.settings.hints} onchange={(e) => updateSettings({ hints: (e.currentTarget as HTMLInputElement).checked })} /></label>
    <label class="list-row"><span class="spacer">{t().credits} <span class="small muted">{t().creditsHint}</span></span>
      <input type="checkbox" checked={app.settings.credits} data-testid="credits" onchange={(e) => updateSettings({ credits: (e.currentTarget as HTMLInputElement).checked })} /></label>
    <label class="list-row"><span class="spacer">{t().haptics} <span class="small muted">{t().where}</span></span>
      <input type="checkbox" checked={app.settings.haptics} onchange={(e) => updateSettings({ haptics: (e.currentTarget as HTMLInputElement).checked })} /></label>
  </div>

  {#if !isStandalone()}
    <div class="section-title">{t().install}</div>
    <div class="card-box"><Install /></div>
  {/if}

  <div class="section-title">{t().data}</div>
  <p class="small muted note">{t().dataNote}</p>
  <div class="stack">
    <button class="btn block" onclick={doExport}>{t().backup}</button>
    <button class="btn block" onclick={() => file?.click()}>{t().restore}</button>
    <input type="file" accept="application/json,.json" bind:this={file} onchange={doImport} hidden data-testid="restore-file" />
    {#if confirmReset}
      <div class="card-box stack"><b>{t().resetQ(total)}</b>
        <div class="row"><button class="btn danger spacer" onclick={doReset} data-testid="confirm-reset">{t().resetYes}</button><button class="btn spacer" onclick={() => (confirmReset = false)}>{t().cancel}</button></div></div>
    {:else}
      <button class="btn block danger" onclick={async () => { total = await ratingCount(); confirmReset = true; }}>{t().reset}</button>
    {/if}
  </div>

  <div class="section-title">{t().about}</div>
  <div class="card-box small stack about">
    <p>{t().aboutText(app.jokes.length, app.pool?.sources.length ?? 0)}</p>
    <ul data-testid="sources">{#each app.pool?.sources ?? [] as s (s.id)}<li><a href={s.url} target="_blank" rel="noopener">{s.name}</a>{#if s.author}, {s.author}{/if}{#if s.year}, {s.year}{/if}
      <span class="muted">({s.license})</span></li>{/each}</ul>
    <p class="muted">{t().poolVersion} {app.pool?.version}</p>
    <p class="muted" data-testid="app-licence">{t().appLicence}</p>
  </div>
</main>

<style>
  .seg { display: flex; flex-direction: column; gap: 8px; }
  .seg.two { display: grid; grid-template-columns: 1fr 1fr; }
  .seg.two button { align-items: center; }
  .seg button { text-align: left; border: 1px solid var(--line); background: var(--surface); border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
  .seg button span { font-size: 13px; color: var(--muted); }
  .seg button.on { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent) inset; }
  .group { margin: 4px 4px 6px; font-weight: 600; }
  .swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 10px; margin-bottom: 12px; }
  .swatch { border: none; background: none; padding: 0; display: flex; flex-direction: column; gap: 6px; align-items: stretch; color: var(--text); font-size: 13px; font-weight: 600; }
  .previews { display: flex; height: 76px; border-radius: 16px; overflow: hidden; border: 1px solid var(--line); }
  .swatch.on .previews { outline: 3px solid var(--accent); outline-offset: 2px; }
  .preview { flex: 1; display: grid; place-items: center; background-color: var(--bg); background-image: var(--bg-image); background-repeat: no-repeat; }
  .mini { width: 70%; max-width: 64px; height: 44px; border-radius: 10px; background: var(--card); box-shadow: var(--card-shadow); color: var(--text);
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; font-family: var(--joke-font); }
  .mini b { font-size: 15px; line-height: 1; }
  .mini i { width: 60%; height: 6px; border-radius: 3px; background: var(--accent); }
  .previews .preview + .preview .mini { width: 80%; }
  .note { margin: -4px 4px 8px; }
  .about p { margin: 0; }
  .about ul { margin: 0; padding-left: 18px; }
</style>
