<script lang="ts">
  /** Gesture hints over the first cards (as in Chapter 0): each goes away once its gesture has been used. */
  import { t } from '../lib/i18n';
  let { used, needsReveal }: { used: Set<string>; needsReveal: boolean } = $props();
</script>

<div class="hints" aria-hidden="true" data-testid="hints">
  {#if needsReveal && !used.has('tap')}<div class="h mid">{t().hintTap}</div>{/if}
  {#if !needsReveal && !used.has('side')}
    <div class="h left"><span class="arrow">←</span><br />{@html t().hintNot}</div>
    <div class="h right"><span class="arrow">→</span><br />{t().hintFunny}</div>
  {/if}
  {#if !needsReveal && !used.has('up')}<div class="h top">{t().hintUp}</div>{/if}
  {#if !used.has('down') && used.has('side') && used.has('up')}<div class="h bottom">{t().hintDown}</div>{/if}
</div>

<style>
  .hints { position: absolute; inset: 0; pointer-events: none; color: white; font-weight: 700; z-index: 3; }
  .h { position: absolute; text-align: center; font-size: 15px; padding: 6px 10px; border-radius: 12px; background: rgba(0, 0, 0, 0.66);
    animation: pulse 1.6s ease-in-out infinite; }
  .h.mid, .h.top, .h.bottom { left: 0; right: 0; margin: 0 auto; width: fit-content; max-width: calc(100% - 32px); }
  .h.mid { top: 62%; }
  .h.top { bottom: calc(var(--safe-bottom) + 88px); }
  .h.bottom { bottom: calc(var(--safe-bottom) + 88px); }
  .arrow { font-size: 26px; line-height: 1; }
  .h.left { left: 4px; top: 48%; font-size: 14px; animation: drift-left 1.6s ease-in-out infinite; }
  .h.right { right: 4px; top: 48%; font-size: 14px; animation: drift-right 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: 0.7; } }
  @keyframes drift-left { 0%, 100% { transform: translateX(6px); opacity: 1; } 60% { transform: translateX(-4px); opacity: 0.7; } }
  @keyframes drift-right { 0%, 100% { transform: translateX(-6px); opacity: 1; } 60% { transform: translateX(4px); opacity: 0.7; } }
  @media (prefers-reduced-motion: reduce) { .h.left, .h.right { animation: pulse 1.6s ease-in-out infinite; } }
</style>
