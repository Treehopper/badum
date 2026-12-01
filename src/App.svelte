<script lang="ts">
  import { onMount } from 'svelte';
  import { app, boot } from './lib/app.svelte';
  import { router } from './lib/router.svelte';
  import { applyTheme } from './lib/theme';
  import Swipe from './screens/Swipe.svelte';
  import Taste from './screens/Taste.svelte';
  import History from './screens/History.svelte';
  import Settings from './screens/Settings.svelte';
  import Intro from './components/Intro.svelte';
  import Toast from './components/Toast.svelte';
  import { t } from './lib/i18n';

  onMount(async () => {
    await boot();
    applyTheme(app.settings.theme);
  });
  $effect(() => { document.documentElement.lang = app.settings.lang; });
</script>

{#if app.error}
  <main class="screen"><h1>{t().wentWrong}</h1><p class="error">{app.error}</p><button class="btn" onclick={() => location.reload()}>{t().reload}</button></main>
{:else if app.ready}
  {#if router.route.name === 'taste'}<Taste />
  {:else if router.route.name === 'history'}<History />
  {:else if router.route.name === 'settings'}<Settings />
  {:else}<Swipe />
  {/if}
  {#if !app.introDone}<Intro />{/if}
  <!-- the swipe stage draws its own toast (inside the stage, see Toast.svelte) -->
  {#if ['taste', 'history', 'settings'].includes(router.route.name)}<Toast />{/if}
{:else}
  <main class="screen boot" aria-busy="true"><div class="logo">Badum</div></main>
{/if}

<style>
  .boot { display: grid; place-items: center; }
  .logo { font-size: 28px; font-weight: 800; opacity: 0.6; }
</style>
