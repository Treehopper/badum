<script lang="ts">
  /** Every rating, newest first; a verdict can be changed here (the model is retrained from all ratings). */
  import { app, jokeById, rerate } from '../lib/app.svelte';
  import { back } from '../lib/router.svelte';
  import type { Verdict } from '../lib/types';
  import { t } from '../lib/i18n';

  let shown = $state(60);
  let filter = $state<'all' | 'funny' | 'not' | 'skipped'>('all');
  const rows = $derived([...app.ratings].reverse()
    .filter((r) => filter === 'all' || (filter === 'funny' ? r.verdict >= 1 : filter === 'not' ? r.verdict === 0 : r.verdict === -1))
    .map((r) => ({ r, j: jokeById(r.id) })).filter((x) => !!x.j));
  const CHOICES = $derived<{ v: Verdict; label: string; aria: string }[]>([
    { v: 2, label: '😂', aria: t().lolAria }, { v: 1, label: '✓', aria: t().funnyAria }, { v: 0, label: '✕', aria: t().notAria }, { v: -1, label: '↓', aria: t().skippedAria }]);
  const FILTERS = $derived([['all', t().filterAll], ['funny', t().filterFunny], ['not', t().filterNot], ['skipped', t().filterSkipped]]);
</script>

<main class="screen">
  <div class="topbar"><button class="iconbtn" onclick={() => back('taste')} aria-label={t().back}>‹</button><h1>{t().allRatings}</h1></div>
  <div class="row filters" role="radiogroup" aria-label={t().filterAria}>
    {#each FILTERS as [k, l] (k)}
      <button class="chip" class:on={filter === k} role="radio" aria-checked={filter === k} onclick={() => { filter = k as typeof filter; shown = 60; }}>{l}</button>
    {/each}
  </div>
  <div class="list" data-testid="history">
    {#each rows.slice(0, shown) as { r, j } (r.id)}
      <div class="item">
        <p>{j!.setup}{#if j!.punchline}<br /><b>{j!.punchline}</b>{/if}</p>
        <div class="row verdicts">
          {#each CHOICES as c (c.v)}
            <button class="v" class:on={r.verdict === c.v} aria-label={c.aria} aria-pressed={r.verdict === c.v} onclick={() => rerate(r.id, c.v)}>{c.label}</button>
          {/each}
        </div>
      </div>
    {:else}
      <div class="item muted">{t().nothing}</div>
    {/each}
  </div>
  {#if rows.length > shown}<button class="btn block more" onclick={() => (shown += 60)}>{t().more}</button>{/if}
</main>

<style>
  .filters { gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  .chip { border: 1px solid var(--line); background: var(--surface); color: var(--text); border-radius: 999px; padding: 0 14px; min-height: 36px; font-weight: 600; }
  .chip.on { background: var(--text); color: var(--bg); border-color: var(--text); }
  .item { padding: 12px 16px; background: var(--surface); }
  .item p { margin: 0 0 8px; line-height: 1.4; white-space: pre-line; }
  .item b { color: var(--accent); }
  .verdicts { gap: 8px; }
  .v { width: 44px; height: 36px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); font-weight: 800; opacity: 0.55; }
  .v.on { opacity: 1; border-color: var(--text); background: var(--surface-2); }
  .more { margin-top: 12px; }
</style>
