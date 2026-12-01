<script lang="ts">
  /** What the model has learned: a summary in words, then per style and topic how likely a joke of that kind lands. */
  import { app, getModel, jokeById } from '../lib/app.svelte';
  import { label, profile, type Trait } from '../lib/profile';
  import { back, go } from '../lib/router.svelte';
  import { share, shareFile } from '../lib/platform';
  import { drawCard } from '../lib/card';
  import { toast } from '../lib/ui.svelte';
  import { t } from '../lib/i18n';

  let allTopics = $state(false);
  const p = $derived.by(() => {
    void app.modelVersion;
    return profile(getModel(), app.ratings, app.jokes, app.pool?.styles ?? [], app.pool?.topics ?? []);
  });
  const favourites = $derived(app.ratings.filter((r) => r.verdict >= 1).sort((a, b) => b.verdict - a.verdict || b.at.localeCompare(a.at))
    .map((r) => ({ r, j: jokeById(r.id) })).filter((x) => !!x.j).slice(0, 30));
  const topics = $derived(allTopics ? p.topics : p.topics.filter((t) => t.seen > 0).slice(0, 10));
  const pct = (x: number) => Math.round(x * 100) + '%';

  const topStyles = $derived(p.styles.filter((s) => s.seen >= 3).slice(0, 3));
  const text = $derived(t().shareText(p.summary, topStyles.map((s) => label(s.key)).join(', ')));

  /** the taste card, drawn ahead of the tap that shares it (iOS opens the share sheet only straight from a tap) */
  let card = $state<{ file: File; url: string }>();
  $effect(() => {
    if (p.rated < 10) return;
    const fav = favourites[0];
    const input = {
      styles: topStyles.map((s) => ({ label: label(s.key), affinity: s.affinity })),
      topics: p.topics.filter((x) => x.seen >= 2 && x.affinity > 0.5).slice(0, 3).map((x) => label(x.key, 't')),
      favourite: fav && { setup: fav.j!.setup, punchline: fav.j!.punchline, lol: fav.r.verdict === 2 },
      rated: p.rated, funnyShare: p.rated ? p.funny / p.rated : 0, lol: p.lol,
    };
    let gone = false;
    drawCard(input).then((blob) => {
      if (gone) return;
      if (card) URL.revokeObjectURL(card.url);
      card = { file: new File([blob], 'badum.png', { type: 'image/png' }), url: URL.createObjectURL(blob) };
    });
    return () => { gone = true; };
  });

  async function shareTaste() {
    if (card) {
      const res = await shareFile(card.file, text);
      if (res === 'saved') toast(t().saved);
      return;
    }
    const res = await share(text);
    if (res === 'copied') toast(t().copied);
  }
</script>

{#snippet bar(x: Trait)}
  <div class="trait" data-testid="trait-{x.kind}-{x.key}">
    <div class="row name"><span>{label(x.key, x.kind)}</span><span class="spacer"></span>
      <span class="small muted">{x.seen ? t().ofSeen(x.funny, x.seen) : t().notSeen}</span></div>
    <div class="track" style:opacity={0.35 + 0.65 * x.confidence}>
      <div class="mid"></div>
      <div class="fill" class:good={x.affinity >= 0.5} class:bad={x.affinity < 0.5}
        style:left="{Math.min(50, x.affinity * 100)}%" style:width="{Math.abs(x.affinity - 0.5) * 100}%"></div>
    </div>
  </div>
{/snippet}

<main class="screen">
  <div class="topbar"><button class="iconbtn" onclick={() => back()} aria-label={t().back}>‹</button><h1>{t().yourTaste}</h1>
    {#if p.rated >= 10}<button class="linkbtn" onclick={shareTaste}>{t().share}</button>{/if}</div>

  <p class="summary" data-testid="summary">{p.summary}</p>
  {#if card}
    <button class="cardpreview" onclick={shareTaste} data-testid="taste-card"><img src={card.url} alt={t().cardAlt} /></button>
  {/if}

  <div class="stats">
    <div><b>{p.rated}</b><span>{t().rated}</span></div>
    <div><b>{p.rated ? pct(p.funny / p.rated) : '–'}</b><span>{t().funny}</span></div>
    <div><b>{p.lol}</b><span>{t().lol}</span></div>
  </div>

  <div class="section-title">{t().styles}</div>
  <p class="small muted legend">{t().stylesLegend}</p>
  <div class="card-box stack">{#each p.styles as s (s.key)}{@render bar(s)}{/each}</div>

  <div class="section-title">{t().topics}</div>
  <div class="card-box stack">
    {#each topics as topic (topic.key)}{@render bar(topic)}{:else}<p class="muted small">{t().topicsEmpty}</p>{/each}
    <button class="linkbtn" onclick={() => (allTopics = !allTopics)}>{allTopics ? t().fewerTopics : t().allTopics}</button>
  </div>

  <div class="section-title row"><span class="spacer">{t().favourites}</span><button class="linkbtn" onclick={() => go('history')} data-testid="to-history">{t().allRatings} ›</button></div>
  <div class="list">
    {#each favourites as { r, j } (r.id)}
      <div class="list-row fav"><span class="v">{r.verdict === 2 ? '😂' : '✓'}</span><span class="spacer">{j!.setup}{#if j!.punchline}<br /><b>{j!.punchline}</b>{/if}</span></div>
    {:else}
      <div class="list-row muted">{t().favEmpty}</div>
    {/each}
  </div>
</main>

<style>
  .summary { font-size: 19px; line-height: 1.4; font-weight: 600; margin: 4px 4px 16px; }
  /* the card to share, small: a tap shares it too */
  .cardpreview { display: block; width: min(60%, 240px); margin: 0 auto 16px; padding: 0; border: none; background: none; }
  .cardpreview img { display: block; width: 100%; border-radius: 14px; box-shadow: 0 8px 24px var(--shadow-soft); }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .stats div { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 12px; display: flex; flex-direction: column; }
  .stats b { font-size: 24px; font-variant-numeric: tabular-nums; }
  .stats span { font-size: 12px; color: var(--muted); }
  .legend { margin: -4px 4px 8px; }
  .trait { display: flex; flex-direction: column; gap: 6px; }
  .name { font-weight: 600; font-size: 15px; }
  .track { position: relative; height: 10px; border-radius: 5px; background: var(--surface-2); }
  .mid { position: absolute; left: 50%; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--line); }
  .fill { position: absolute; top: 0; bottom: 0; border-radius: 5px; }
  .fill.good { background: var(--good); }
  .fill.bad { background: var(--bad); }
  .fav { align-items: flex-start; font-size: 15px; line-height: 1.4; }
  .fav b { color: var(--accent); }
  .v { flex: none; width: 24px; }
  .section-title.row { display: flex; }
  .section-title .linkbtn { text-transform: none; letter-spacing: 0; font-size: 14px; min-height: 0; padding: 0 4px; }
</style>
