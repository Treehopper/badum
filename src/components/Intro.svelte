<script lang="ts">
  /** First launch: the jokes' language; in a browser first how to install the app to the home screen; then what the
      app does, and how edgy the jokes may get. */
  import { app, finishIntro, setLang, updateSettings } from '../lib/app.svelte';
  import { LANGS, dict, t } from '../lib/i18n';
  import { isStandalone, requestPersistence } from '../lib/platform';
  import type { Settings } from '../lib/types';
  import LeaveOut from './LeaveOut.svelte';
  import Install from './Install.svelte';

  /** in a browser tab, the install screen comes first (an installed app opens straight on the intro) */
  let step = $state<'install' | 'intro'>(isStandalone() ? 'intro' : 'install');

  let switching = $state(false);

  /** offline only where the service worker can run: iOS allows it on HTTPS alone, so over plain HTTP say nothing */
  const offline = 'serviceWorker' in navigator && isSecureContext && import.meta.env.PROD;

  async function choose(lang: Settings['lang']) {
    switching = true;
    try { await setLang(lang); } finally { switching = false; }
  }

  async function start(maxEdge: Settings['maxEdge']) {
    await updateSettings({ maxEdge });
    await finishIntro();
    void requestPersistence();
  }
</script>

<div class="sheet-backdrop" data-testid="intro">
  <div class="sheet full stack">
    <div class="langs" role="radiogroup" aria-label="Language / Sprache">
      {#each LANGS as l (l)}
        <button role="radio" aria-checked={app.settings.lang === l} class:on={app.settings.lang === l} disabled={switching}
          onclick={() => choose(l)} data-testid="lang-{l}"><span class="flag" aria-hidden="true">{l === 'de' ? '🇩🇪' : '🇬🇧'}</span>{dict(l).langName}</button>
      {/each}
    </div>
    <div class="logo" aria-hidden="true">😂</div>
    {#if step === 'install'}
      <h1>{t().installTitle}</h1>
      <p>{t().installWhy}</p>
      <div class="box"><Install /></div>
      <button class="btn block" onclick={() => (step = 'intro')} data-testid="install-skip">{t().installSkip}</button>
    {:else}
      <h1>{t().introTitle}</h1>
      <p>{t().introText}</p>
      <ul class="promise" data-testid="intro-privacy">
        <li><span aria-hidden="true">🔒</span>{t().privateNote}</li>
        {#if offline}<li><span aria-hidden="true">✈️</span>{t().offlineNote}</li>{/if}
      </ul>
      <div class="gestures">
        <div><b>{t().tap}</b><span>{t().tapText}</span></div>
        <div><b class="good">→</b><span>{t().funny}</span></div>
        <div><b class="bad">←</b><span>{t().notFunny}</span></div>
        <div><b class="lol">↑</b><span>{t().lolText}</span></div>
        <div><b class="skip">↓</b><span>{t().skipText}</span></div>
      </div>
      <details class="leave" data-testid="intro-kinds"><summary>{t().kindsIntro}</summary><LeaveOut /></details>
      <div class="section-title">{t().howEdgy}</div>
      <button class="btn block" onclick={() => start(0)} data-testid="start-0">{t().start0}</button>
      <button class="btn block primary" onclick={() => start(1)} data-testid="start-1">{t().start1}</button>
      <button class="btn block" onclick={() => start(2)} data-testid="start-2">{t().start2}</button>
      <p class="small muted">{t().introFoot(app.jokes.length)}</p>
    {/if}
  </div>
</div>

<style>
  .langs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 4px; border-radius: 18px; background: var(--surface-2); }
  .langs button { border: none; background: transparent; border-radius: 14px; min-height: 48px; font-weight: 700; font-size: 16px; color: var(--muted);
    display: flex; align-items: center; justify-content: center; gap: 8px; }
  .langs button.on { background: var(--surface); color: var(--text); box-shadow: 0 2px 8px var(--shadow-soft); }
  .flag { font-size: 20px; }
  .logo { font-size: 56px; text-align: center; margin-top: 4px; }
  h1 { text-align: center; font-size: 28px; font-family: var(--joke-font); }
  p { margin: 0; line-height: 1.45; }
  .gestures { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; align-items: center; background: var(--surface); border: 1px solid var(--line);
    border-radius: var(--radius); padding: 14px 16px; }
  .gestures div { display: contents; }
  .gestures b { font-size: 20px; text-align: center; min-width: 40px; }
  .good { color: var(--good); } .bad { color: var(--bad); } .lol { color: var(--lol); } .skip { color: var(--skip); }
  .box { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; }
  .leave { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 12px 14px; }
  .leave summary { font-weight: 600; cursor: pointer; min-height: 28px; }
  .promise { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 14px; color: var(--muted); line-height: 1.4; }
  .promise li { display: grid; grid-template-columns: 22px 1fr; gap: 8px; }
  .sheet { max-width: 520px; padding-left: 20px; padding-right: 20px; }
</style>
