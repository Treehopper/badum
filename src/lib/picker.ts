/**
 * Picks the next joke.
 * - The tour: the first swipes show one well-rated joke of each style the user hasn't seen yet, until every style
 *   has come up once.
 * - Again: now and then a joke from before comes back: one that made the user laugh out loud, weeks ago, or one
 *   they didn't get (swiped down), once, a few days later.
 * - Learn my taste: Thompson sampling (one draw of the weights from a narrowed posterior, the best-scoring unseen joke
 *   wins), and on some swipes deliberately a joke of a style or topic rated least so far.
 * - Just make me laugh: the highest predicted chance.
 * Styles and topics the user left out (Settings) never come up. A small penalty for styles just shown keeps the
 * deck varied.
 */
import { predict, sampledScore, weightSampler, type Model } from './model';
import type { Joke, Rating, Settings } from './types';

/** the tour stops after this many swipes even if a style never came up (it may have run out of jokes) */
export const TOUR_MAX = 24;
/** Thompson draws at a fraction of the posterior's spread: the deck follows the taste learned so far
    and still tries the unknown now and then (a full-spread draw kept the deck nearly random for dozens of swipes) */
const SPREAD = 0.4;
/** recent jokes whose styles count against a repeat */
const RECENT = 4;
/** Learn my taste: the share of swipes that go to a style or topic with fewer than DISCOVER_UNTIL verdicts */
export const DISCOVER_RATE = 0.25;
const DISCOVER_UNTIL = 3;
/** a laugh-out-loud joke comes back after this many days, a joke the user didn't get after RETRY_DAYS (once) */
export const REPLAY_DAYS = 14;
export const RETRY_DAYS = 3;
/** the share of swipes that go to such a joke when one is due */
export const AGAIN_RATE = 1 / 12;
const DAY = 86_400_000;

export interface PickInput {
  jokes: Joke[];
  ratings: Rating[];
  model: Model;
  settings: Pick<Settings, 'maxEdge' | 'mode'> & Partial<Pick<Settings, 'hidden'>>;
  /** ids not to pick (the joke on screen, the one queued behind it) */
  exclude?: Set<string>;
  rnd?: () => number;
  /** the time, for jokes coming back (ms) */
  now?: number;
}

/** whether a joke may come up at all: within the content level, and none of its styles and topics left out */
export function allowed(j: Joke, settings: PickInput['settings']) {
  const hidden = settings.hidden;
  return j.edge <= settings.maxEdge && !(hidden && (j.styles.some((s) => hidden.styles.includes(s)) || j.topics.some((t) => hidden.topics.includes(t))));
}

/** a rated joke that may come back now: a laugh out loud after REPLAY_DAYS, a didn't-get-it once after RETRY_DAYS */
export function dueAgain(r: Rating, now: number) {
  const age = (now - Date.parse(r.at)) / DAY;
  if (!(age >= 0)) return false;
  return (r.verdict === 2 && age >= REPLAY_DAYS) || (r.verdict === -1 && !r.again && age >= RETRY_DAYS);
}

export function pickNext({ jokes, ratings, model, settings, exclude = new Set(), rnd = Math.random, now = Date.now() }: PickInput): Joke | undefined {
  const byRating = new Map(ratings.map((r) => [r.id, r]));
  const open = jokes.filter((j) => !exclude.has(j.id) && allowed(j, settings));
  let pool = open.filter((j) => !byRating.has(j.id));
  const again = open.filter((j) => { const r = byRating.get(j.id); return !!r && dueAgain(r, now); })
    .sort((a, b) => byRating.get(a.id)!.at.localeCompare(byRating.get(b.id)!.at));
  // everything seen: what is due again first, then any joke the user didn't get that hasn't had its second try
  if (!pool.length) pool = again.length ? again : open.filter((j) => { const r = byRating.get(j.id); return r?.verdict === -1 && !r.again; });
  if (!pool.length) return undefined;

  const byId = new Map(jokes.map((j) => [j.id, j]));
  const recent = ratings.slice(-RECENT).map((r) => byId.get(r.id)).filter((j): j is Joke => !!j);
  const recentStyles = new Map<string, number>();
  for (const j of recent) for (const s of j.styles) recentStyles.set(s, (recentStyles.get(s) ?? 0) + 1);
  const repeatPenalty = (j: Joke) => j.styles.reduce((a, s, i) => a + (recentStyles.get(s) ?? 0) * (i === 0 ? 0.1 : 0.05), 0);

  // how often each style and topic has come up (any verdict) and been rated (funny or not)
  const shown = new Map<string, number>(), rated = new Map<string, number>();
  for (const r of ratings) {
    const j = byId.get(r.id);
    if (!j) continue;
    for (const k of [...j.styles.map((x) => 's:' + x), ...j.topics.map((x) => 't:' + x)]) {
      shown.set(k, (shown.get(k) ?? 0) + 1);
      if (r.verdict !== -1) rated.set(k, (rated.get(k) ?? 0) + 1);
    }
  }
  const fresh = pool.filter((j) => !byRating.has(j.id));
  const pickOf = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];

  // the tour: a well-rated joke of a style that hasn't come up yet, until every style has
  const unseen = [...new Set(fresh.map((j) => j.styles[0]))].filter((x) => !shown.has('s:' + x));
  if (unseen.length && ratings.length < TOUR_MAX) {
    const style = pickOf(unseen);
    const ofStyle = fresh.filter((j) => j.styles[0] === style).sort((a, b) => b.quality - a.quality);
    // one of the better ones, not always the very best
    return pickOf(ofStyle.slice(0, Math.max(1, Math.ceil(ofStyle.length * 0.25))));
  }

  // a joke from before, now and then
  if (again.length && fresh.length && rnd() < AGAIN_RATE) return again[0];

  let best: Joke | undefined, bestScore = -Infinity;
  if (settings.mode === 'explore') {
    // on some swipes, deliberately the style or topic rated least so far (while there is one with too few verdicts)
    const kinds = [...new Set(fresh.flatMap((j) => [...j.styles.map((x) => 's:' + x), ...j.topics.map((x) => 't:' + x)]))]
      .filter((k) => (rated.get(k) ?? 0) < DISCOVER_UNTIL);
    if (kinds.length && rnd() < DISCOVER_RATE) {
      const least = Math.min(...kinds.map((k) => rated.get(k) ?? 0));
      const kind = pickOf(kinds.filter((k) => (rated.get(k) ?? 0) === least));
      const has = (j: Joke) => (kind[0] === 's' ? j.styles : j.topics).includes(kind.slice(2));
      for (const j of fresh) {
        if (!has(j)) continue;
        const s = predict(model, j) + 0.1 * rnd();
        if (s > bestScore) { bestScore = s; best = j; }
      }
      return best;
    }
    const draw = weightSampler(model, rnd, SPREAD);
    for (const j of pool) {
      const s = sampledScore(draw, j) - repeatPenalty(j) + 0.15 * (rnd() - 0.5);
      if (s > bestScore) { bestScore = s; best = j; }
    }
  } else {
    for (const j of pool) {
      const s = predict(model, j) - 0.25 * repeatPenalty(j) + 0.02 * rnd();
      if (s > bestScore) { bestScore = s; best = j; }
    }
  }
  return best;
}
