<script lang="ts">
  /** The swipe stage: right funny, left not funny, up LOL, down skip; tap reveals the punchline.
      Every verdict is stored before the next card comes up. */
  import { onDestroy } from 'svelte';
  import { app, rate, seeHints, undo } from '../lib/app.svelte';
  import { gestures } from '../lib/gestures';
  import { go } from '../lib/router.svelte';
  import { toast, hideToast, ui } from '../lib/ui.svelte';
  import { vibrate } from '../lib/platform';
  import { t } from '../lib/i18n';
  import type { Verdict } from '../lib/types';
  import JokeCard from '../components/JokeCard.svelte';
  import Hints from '../components/Hints.svelte';
  import Toast from '../components/Toast.svelte';

  type Dir = 'right' | 'left' | 'up' | 'down';
  const VERDICT: Record<Dir, Verdict> = { right: 1, left: 0, up: 2, down: -1 };
  /** how long a card flies off before the next one takes its place (JokeCard's .flying transition) */
  const FLY_MS = 240;

  let dx = $state(0);
  let dy = $state(0);
  /** the card flying off and the card whose punchline is showing, by joke id: the next card must not inherit either */
  let flying = $state<{ id: string; dir: Dir }>();
  let revealedId = $state<string>();
  let nudge = $state(false);
  let undoPill = $state(false);
  let undoTimer: ReturnType<typeof setTimeout> | undefined;
  let live = $state('');

  const joke = $derived(app.current);
  /** a joke rated before is back on purpose (a laugh from weeks ago, a second try): the card says so */
  const before = $derived(joke && app.ratings.find((r) => r.id === joke.id));
  const again = $derived(before?.verdict === 2 ? 'lol' : before?.verdict === -1 ? 'retry' : undefined);
  const fly = $derived(flying && flying.id === joke?.id ? flying.dir : undefined);
  const revealed = $derived(!!joke && revealedId === joke.id);
  const needsReveal = $derived(!!joke?.punchline && !revealed);
  const lift = $derived(fly ? 1 : Math.min(1, Math.max(Math.abs(dx) / 160, Math.abs(dy) / 120)));
  const signal = $derived(app.ratings.filter((r) => r.verdict !== -1).length);
  /** the next gesture hint not shown yet, once the punchline is up (each on one card, then never again) */
  const hint = $derived(app.settings.hints && joke && !needsReveal && !flying
    ? (['side', 'up', 'down'] as const).find((h) => !app.hintsSeen.includes(h)) : undefined);

  onDestroy(() => clearTimeout(undoTimer));

  function reveal() {
    if (!joke || fly) return;
    if (joke.punchline && !revealed) {
      revealedId = joke.id;
      live = joke.punchline;
    }
  }

  function shake(text: string) {
    nudge = true; setTimeout(() => (nudge = false), 400);
    toast(text);
  }

  /** actions run one after another: a quick tap-then-swipe must not lose the swipe */
  let chain: Promise<unknown> = Promise.resolve();
  function decide(dir: Dir) {
    if (!joke || flying) return;
    // a verdict needs the punchline; skipping does not
    if (needsReveal && dir !== 'down') { dx = 0; dy = 0; return shake(t().tapFirst); }
    // the hint on this card has been seen, and so has the gesture just used
    void seeHints(...(hint ? [hint] : []), dir === 'up' || dir === 'down' ? dir : 'side');
    const id = joke.id;
    flying = { id, dir };
    if (app.settings.haptics) vibrate(dir === 'up' ? 18 : 8);
    clearTimeout(undoTimer);
    undoPill = false;
    if (ui.toast) hideToast();
    chain = chain.then(async () => {
      try {
        // the card flies off first, then the verdict is stored and the next card moves up
        await new Promise((r) => setTimeout(r, FLY_MS));
        await rate(VERDICT[dir], id);
        undoPill = true;
        undoTimer = setTimeout(() => (undoPill = false), 3500);
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e));
      } finally {
        dx = 0; dy = 0;
        flying = undefined;
        if (app.current) live = app.current.setup;
      }
    });
  }

  function doUndo() {
    clearTimeout(undoTimer);
    undoPill = false;
    // like a verdict, a failed undo must not leave the chain rejected: every later swipe would hang on it
    chain = chain.then(async () => {
      try { if (await undo()) revealedId = app.current?.id; } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
    });
  }

  function key(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    // the intro covers the stage: its keys are not for the card underneath
    if (!app.introDone || el.closest('input, textarea, select')) return;
    if ((e.key === 'Enter' || e.key === ' ') && el.closest('button, a')) return;
    switch (e.key) {
      case ' ': case 'Enter': e.preventDefault(); reveal(); break;
      case 'ArrowRight': e.preventDefault(); decide('right'); break;
      case 'ArrowLeft': e.preventDefault(); decide('left'); break;
      case 'ArrowUp': e.preventDefault(); decide('up'); break;
      case 'ArrowDown': e.preventDefault(); decide('down'); break;
      case 'z': case 'Z': if (undoPill) doUndo(); break;
    }
  }
</script>

<svelte:window onkeydown={key} />

<main class="stage" data-testid="stage" aria-label={t().jokesAria}
  use:gestures={{ onTap: reveal,
    onDragX: (x) => { if (!flying) { dx = x; dy = 0; } },
    onDragY: (y) => { if (!flying) { dy = y; dx = 0; } },
    onSwipeX: (d) => decide(d === 1 ? 'right' : 'left'),
    onSwipeY: (d) => decide(d === 1 ? 'down' : 'up'),
    onCancel: () => { dx = 0; dy = 0; },
    width: () => Math.min(innerWidth * 0.9, 440) }}>

  <header class="bar">
    <button class="iconbtn" onclick={() => go('taste')} aria-label={t().yourTaste} data-testid="to-taste" data-nogesture>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    </button>
    <div class="count" aria-live="off"><b data-testid="count">{signal}</b> {t().rated}</div>
    <button class="iconbtn" onclick={() => go('settings')} aria-label={t().settings} data-testid="to-settings" data-nogesture>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></g></svg>
    </button>
  </header>

  {#if hint}<Hints {hint} />{/if}

  <div class="deck">
    {#if joke}
      {#if app.next}
        {#key app.next.id}<JokeCard joke={app.next} behind {lift} />{/key}
      {/if}
      {#key joke.id}<JokeCard {joke} {revealed} {again} dx={flying && !fly ? 0 : dx} dy={flying && !fly ? 0 : dy} {fly} {nudge} />{/key}
    {:else}
      <div class="empty" data-testid="empty">
        <h2>{t().allSeen}</h2>
        <p class="muted">{t().allSeenText}</p>
        <button class="btn primary" onclick={() => go('taste')} data-nogesture>{t().seeTaste}</button>
      </div>
    {/if}
  </div>

  <!-- who wrote the joke on top (Settings › Show who wrote each joke); one line of its own, so the card stays put -->
  {#if app.settings.credits && joke?.credit}
    <p class="credit" data-testid="credit">{t().creditBy(joke.credit.by, joke.credit.from, joke.credit.year, joke.credit.ref)}</p>
  {/if}

  <!-- Undo below the card for a few seconds after each swipe; the row keeps its height, so the card never moves -->
  <div class="foot">
    {#if undoPill}<button class="undo" onclick={doUndo} data-testid="undo" data-nogesture>↶ {t().undo}</button>{/if}
  </div>

  <div class="sr-only" aria-live="polite">{live}</div>
  <!-- the swipes as buttons, for VoiceOver (a sighted keyboard has the arrow keys and Space) -->
  <div class="sr-only" role="group" aria-label={t().jokesAria}>
    {#if needsReveal}<button onclick={reveal}>{t().revealBox}</button>{/if}
    <button onclick={() => decide('right')}>{t().funnyAria}</button>
    <button onclick={() => decide('left')}>{t().notAria}</button>
    <button onclick={() => decide('up')}>{t().lolAria}</button>
    <button onclick={() => decide('down')}>{t().skippedAria}</button>
  </div>
  <Toast inStage />
</main>

<style>
  .stage { position: fixed; inset: 0; touch-action: none; overscroll-behavior: none; user-select: none; -webkit-user-select: none;
    overflow: hidden; display: flex; flex-direction: column; padding: calc(var(--safe-top) + 14px) 0 var(--safe-bottom); }
  .bar { display: flex; align-items: center; justify-content: space-between; padding: 4px 8px; min-height: 52px; flex: none; }
  .count { font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .count b { color: var(--text); }
  /* the card is the whole control: swipes and taps, no buttons below it */
  .deck { position: relative; flex: 1; width: min(90vw, 440px); margin: 8px auto 0; max-height: 640px; }
  .foot { flex: none; height: 64px; display: grid; place-items: center; }
  .credit { flex: none; margin: 10px auto 0; width: min(90vw, 440px); padding: 0 12px; text-align: center; font-size: 13px; color: var(--muted);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .empty { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 12px; align-items: center; justify-content: center; text-align: center; padding: 24px; }
  .undo { border: none; border-radius: 999px; padding: 0 18px; min-height: 44px; font-size: 16px; background: var(--text); color: var(--bg); font-weight: 700;
    animation: sheet-in 0.2s ease-out; }
</style>
