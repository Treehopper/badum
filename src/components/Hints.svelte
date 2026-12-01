<script lang="ts">
  /** One gesture hint, in a line of its own above the card so it never covers the joke. Swipe.svelte shows each
      once, in turn: left/right, up, down. Tapping needs none: the card's own box says "tap for the punchline". */
  import { t } from '../lib/i18n';
  let { hint }: { hint: 'side' | 'up' | 'down' } = $props();
</script>

<div class="hints" aria-hidden="true" data-testid="hints" data-hint={hint}>
  {#if hint === 'side'}
    <span class="h left">{t().hintSide[0]}</span><span class="h right">{t().hintSide[1]}</span>
  {:else}
    <span class="h">{hint === 'up' ? t().hintUp : t().hintDown}</span>
  {/if}
</div>

<style>
  .hints { flex: none; display: flex; justify-content: center; gap: 10px; width: min(90vw, 440px); margin: 2px auto 0; pointer-events: none; }
  .hints:has(.left) { justify-content: space-between; }
  .h { font-size: 14px; font-weight: 700; padding: 6px 12px; border-radius: 12px; background: var(--text); color: var(--bg);
    animation: pulse 1.6s ease-in-out infinite; }
  .h.left { animation-name: drift-left; }
  .h.right { animation-name: drift-right; }
  @keyframes pulse { 50% { opacity: 0.7; } }
  @keyframes drift-left { 0%, 100% { transform: translateX(4px); opacity: 1; } 60% { transform: translateX(-3px); opacity: 0.7; } }
  @keyframes drift-right { 0%, 100% { transform: translateX(-4px); opacity: 1; } 60% { transform: translateX(3px); opacity: 0.7; } }
  @media (prefers-reduced-motion: reduce) { .h.left, .h.right { animation-name: pulse; } }
</style>
