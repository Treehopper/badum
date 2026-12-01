<script lang="ts">
  /** The joke card: setup, then the punchline on a tap; drags with rotation and a verdict tint
      (right funny, left not funny, up LOL, down skip). `behind`: the waiting card under the top one. */
  import type { Joke } from '../lib/types';
  import { t } from '../lib/i18n';

  let { joke, revealed = false, dx = 0, dy = 0, fly, behind = false, lift = 0, nudge = false, again }: {
    joke: Joke; revealed?: boolean; dx?: number; dy?: number;
    /** the joke is back on purpose: a laugh from weeks ago, or one the user didn't get (picker.ts) */
    again?: 'lol' | 'retry';
    /** the verdict the card is flying off with */
    fly?: 'right' | 'left' | 'up' | 'down';
    behind?: boolean;
    /** 0–1: how far the top card has been dragged, the card behind grows into place */
    lift?: number;
    nudge?: boolean;
  } = $props();

  const width = () => Math.min(innerWidth * 0.9, 440);
  const x = $derived(fly === 'right' ? innerWidth + 200 : fly === 'left' ? -innerWidth - 200 : dx);
  const y = $derived(fly === 'up' ? -innerHeight - 200 : fly === 'down' ? innerHeight + 200 : dy);
  const rot = $derived(x * 0.05);
  /** which verdict the drag points at, and how strongly (0–1) */
  const aim = $derived.by(() => {
    if (fly) return { dir: fly, k: 1 };
    const kx = Math.abs(dx) / (width() * 0.3), ky = Math.abs(dy) / 90;
    if (kx < 0.08 && ky < 0.08) return undefined;
    if (kx >= ky) return { dir: dx > 0 ? 'right' : 'left', k: Math.min(1, kx) };
    return { dir: dy < 0 ? 'up' : 'down', k: Math.min(1, ky) };
  });
  /** the verdict a drag points at, as a face: the same in every language */
  const STAMP = { right: '😄', left: '😑', up: '🤣', down: '🤔' } as const;
  const twoPart = $derived(!!joke.punchline);
  const long = $derived(joke.setup.length + (joke.punchline?.length ?? 0) > 220);
</script>

<div class="wrap" class:behind class:dragging={(dx !== 0 || dy !== 0) && !fly} class:flying={!!fly} class:nudge
  style:transform={behind ? `scale(${0.94 + 0.06 * lift}) translateY(${14 * (1 - lift)}px)` : `translate(${x}px, ${y}px) rotate(${rot}deg)`}
  aria-hidden={behind}>
  <article class="face" class:long data-testid={behind ? 'card-behind' : 'card'} data-id={joke.id} data-edge={joke.edge} data-kinds={[...joke.styles.map((s) => 's:' + s), ...joke.topics.map((x) => 't:' + x)].join(' ')} data-revealed={revealed || !twoPart}>
    <div class="tags">{#if joke.edge === 2}<span class="pill bad">18+</span>{/if}{#if again}<span class="pill accent" data-testid="again">{again === 'lol' ? t().againLol : t().againRetry}</span>{/if}</div>
    <p class="setup" data-testid="setup">{joke.setup}</p>
    {#if twoPart}
      {#if revealed}
        <p class="punch" data-testid="punchline">{joke.punchline}</p>
      {:else}
        <div class="reveal muted">{t().revealBox}</div>
      {/if}
    {/if}
    <div class="after"></div>
  </article>
  {#if aim && !behind}
    <div class="tint {aim.dir}" style:opacity={aim.k * 0.92} aria-hidden="true"><span>{STAMP[aim.dir as keyof typeof STAMP]}</span></div>
  {/if}
</div>

<style>
  .wrap { position: absolute; inset: 0; transition: transform 0.28s cubic-bezier(.2,.8,.2,1); will-change: transform; touch-action: none; }
  .wrap.behind { transition: transform 0.2s ease-out; pointer-events: none; }
  .wrap.behind .face { filter: brightness(0.97); }
  .wrap.dragging { transition: none; }
  .wrap.flying { transition: transform 0.24s ease-in; } /* Swipe.svelte's FLY_MS: gone exactly when it is removed */
  .wrap.nudge { animation: nudge 0.35s; }
  @keyframes nudge { 25% { translate: -8px 0; } 75% { translate: 8px 0; } }
  .face { position: absolute; inset: 0; background: var(--card); border-radius: var(--card-radius); box-shadow: var(--card-shadow); padding: 22px 24px 24px;
    display: flex; flex-direction: column; overflow: hidden; }
  .tags { display: flex; gap: 6px; flex-wrap: wrap; flex: none; }
  .setup { font-family: var(--joke-font); font-size: clamp(21px, 6.2vw, 27px); line-height: 1.35; font-weight: 600; margin: auto 0 0; white-space: pre-line;
    overflow-wrap: anywhere; }
  .long .setup { font-size: clamp(17px, 4.9vw, 21px); }
  .punch { font-family: var(--joke-font); font-size: clamp(21px, 6.2vw, 27px); line-height: 1.35; font-weight: 800; color: var(--accent); margin: 18px 0 0;
    white-space: pre-line; overflow-wrap: anywhere; animation: pop 0.28s cubic-bezier(.2,1.4,.4,1); }
  .long .punch { font-size: clamp(17px, 4.9vw, 21px); }
  @keyframes pop { from { transform: translateY(8px) scale(0.97); opacity: 0; } to { transform: none; opacity: 1; } }
  .reveal { margin-top: 22px; font-size: 15px; font-weight: 600; border: 2px dashed var(--line); border-radius: 14px; padding: 14px; text-align: center; }
  /* the joke sits in the middle of the card, the 18+ mark stays on top */
  .after { margin-top: auto; min-height: 12px; }
  .tint { position: absolute; inset: 0; border-radius: var(--card-radius); display: grid; place-items: center; pointer-events: none; }
  .tint span { font-size: 104px; line-height: 1; filter: drop-shadow(0 6px 14px rgb(0 0 0 / 0.25)); transform: rotate(-12deg); }
  .tint.right { background: color-mix(in srgb, var(--good) 60%, transparent); }
  .tint.left { background: color-mix(in srgb, var(--bad) 60%, transparent); }
  .tint.left span { transform: rotate(12deg); }
  .tint.up { background: color-mix(in srgb, var(--lol) 65%, transparent); }
  .tint.down { background: color-mix(in srgb, var(--skip) 60%, transparent); }
</style>
