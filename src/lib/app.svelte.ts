/**
 * App state: the joke pool, the ratings, the model trained on them, and the two cards on the stage (the one on
 * top and the one waiting behind it). Every action goes to IndexedDB before the UI moves on.
 * Each language has its own pool and its own taste: `ratings` holds the current pool's ratings only (the others
 * stay in IndexedDB and come back when the language is switched back). A language's pool is its core pack (built
 * into the app) with the joke packs the user added on top (lib/packs.ts); a pack's ratings stay when it is
 * switched off and count again when it comes back.
 */
import * as db from './db';
import { learn, train, type Model } from './model';
import { addPackFromUrl, listPacks, merge, packsFor, setPackEnabled } from './packs';
import { allowed, pickNext } from './picker';
import { bindLang, deviceLang, LANGS, t, type Lang } from './i18n';
import { DEFAULT_SETTINGS, THEMES, unpack, type Joke, type JokePool, type Rating, type Settings, type Verdict } from './types';

export const app = $state({
  ready: false,
  error: '',
  pool: undefined as JokePool | undefined,
  jokes: [] as Joke[],
  /** how many of them are built in (the core pack), before any added packs */
  coreJokes: 0,
  ratings: [] as Rating[],
  settings: { ...DEFAULT_SETTINGS } as Settings,
  introDone: false,
  /** the gesture hints already shown (each on one card only, see Hints.svelte) */
  hintsSeen: [] as string[],
  current: undefined as Joke | undefined,
  next: undefined as Joke | undefined,
  /** the last verdict, for Undo: with the rating it replaced (a skipped joke rated again) and where that stood */
  last: undefined as { rating: Rating; previous?: Rating; at?: number } | undefined,
  /** bumps whenever the model changes, so views that read it re-derive */
  modelVersion: 0,
});

let model: Model = new Map();
let byId = new Map<string, Joke>();

bindLang(() => app.settings.lang);

export const getModel = () => model;
export const jokeById = (id: string) => byId.get(id);

const pools = new Map<Lang, JokePool>();
async function fetchPool(lang: Lang) {
  let pool = pools.get(lang);
  if (!pool) {
    const res = await fetch(`${import.meta.env.BASE_URL}jokes.${lang}.json`);
    if (!res.ok) throw new Error(t().loadError(res.status));
    pool = (await res.json()) as JokePool;
    pools.set(lang, pool);
  }
  return pool;
}

/** the ratings of this pool's jokes, oldest first. A rating of a joke since dropped as a duplicate counts for the
    one that stayed (pool.aliases), so the same joke doesn't come back in other words; the stayer's own rating wins
    over a duplicate's, and a later duplicate's over an earlier one. */
function poolRatings(ratings: Rating[], aliases: Record<string, string> = {}) {
  const chosen = new Map<string, Rating>();
  for (const r of ratings) {
    const id = aliases[r.id] ?? r.id;
    if (!byId.has(id)) continue;
    const had = chosen.get(id);
    if (!had || r.id === id || had.id !== id) chosen.set(id, r);
  }
  return ratings.filter((r) => chosen.get(aliases[r.id] ?? r.id) === r).map((r) => ({ ...r, id: aliases[r.id] ?? r.id }));
}

/** puts a language's pool on the stage, with its ratings and the model trained on them. Only the latest call
    lands: a quick switch to German and back must not end with the German pool arriving last. */
let poolCalls = 0;
async function usePool(lang: Lang, onScreen?: string | null) {
  const call = ++poolCalls;
  const core = await fetchPool(lang);
  const pool = merge(core, await packsFor(lang));
  const ratings = await db.allRatings();
  if (call !== poolCalls) return;
  app.pool = pool;
  app.coreJokes = core.jokes.length;
  app.jokes = unpack(pool);
  byId = new Map(app.jokes.map((j) => [j.id, j]));
  app.ratings = poolRatings(ratings, pool.aliases);
  app.last = undefined;
  retrain();
  app.current = undefined;
  app.next = undefined;
  // a relaunch shows the joke that was on screen
  app.current = (onScreen && byId.get(onScreen) && !app.ratings.some((r) => r.id === onScreen)) ? byId.get(onScreen) : pick();
  app.next = pick();
}

export async function boot() {
  try {
    const [settings, introDone, hintsSeen] = await Promise.all([db.getKv<Partial<Settings>>('settings'), db.getKv<boolean>('introDone'),
      db.getKv<string[]>('hintsSeen')]);
    // settings from before the language choice: they still had the first, earthy theme, so they get today's default
    const upgrade = settings && !settings.lang ? { theme: DEFAULT_SETTINGS.theme } : {};
    app.settings = { ...DEFAULT_SETTINGS, lang: deviceLang(), ...settings, ...upgrade };
    app.introDone = !!introDone;
    app.hintsSeen = hintsSeen ?? [];
    await usePool(app.settings.lang, await db.getKv<string>('current'));
    void saveCurrent();
    app.ready = true;
  } catch (e) {
    app.error = e instanceof Error ? e.message : String(e);
  }
}

/** after a joke pack was added, updated, switched or removed: the pool again, with the joke on screen kept if it
    is still there */
export async function reloadPacks() {
  await usePool(app.settings.lang, app.current?.id);
  await saveCurrent();
}

/** switches the jokes (and the interface) to another language */
export async function setLang(lang: Lang) {
  if (lang === app.settings.lang && app.pool) return;
  await updateSettings({ lang });
  await usePool(lang);
  await saveCurrent();
}

function retrain() {
  model = train(app.ratings, byId);
  app.modelVersion++;
}

function pick() {
  const exclude = new Set([app.current?.id, app.next?.id].filter((x): x is string => !!x));
  return pickNext({ jokes: app.jokes, ratings: app.ratings, model, settings: app.settings, exclude });
}

const saveCurrent = () => db.setKv('current', app.current?.id ?? null);

/** the verdict on the joke on top (`id`: the card that was swiped, which must still be on top); the waiting card
    moves up and a new one is picked behind it. A joke rated before (a skip offered again once everything is seen)
    gets the new verdict in place of the old one. */
export async function rate(verdict: Verdict, id = app.current?.id) {
  const joke = app.current;
  if (!joke || joke.id !== id) return;
  const at = app.ratings.findIndex((r) => r.id === joke.id);
  const previous = at < 0 ? undefined : app.ratings[at];
  const rating: Rating = { id: joke.id, verdict, at: new Date().toISOString(), ...(previous ? { again: true } : {}) };
  await db.putRating(rating);
  app.ratings = [...app.ratings.filter((r) => r.id !== joke.id), rating];
  if (previous) retrain();
  else { learn(model, joke, verdict); app.modelVersion++; }
  app.last = { rating, previous, at };
  app.current = app.next;
  app.next = undefined;
  app.next = pick();
  await saveCurrent();
}

/** takes the last verdict back; true when there was one */
export async function undo() {
  const last = app.last;
  if (!last) return false;
  app.last = undefined;
  const others = app.ratings.filter((r) => r.id !== last.rating.id);
  if (last.previous) {
    // a snapshot: the state holds a proxy, which IndexedDB can't store ("the object can not be cloned")
    await db.putRating($state.snapshot(last.previous));
    app.ratings = [...others.slice(0, last.at), last.previous, ...others.slice(last.at)];
  } else {
    await db.deleteRating(last.rating.id);
    app.ratings = others;
  }
  retrain();
  app.next = app.current;
  app.current = byId.get(last.rating.id);
  await saveCurrent();
  return true;
}

/** change a past verdict from the history (kept in its original place in the learning order) */
export async function rerate(id: string, verdict: Verdict) {
  const old = app.ratings.find((r) => r.id === id);
  const rating: Rating = { id, verdict, at: old?.at ?? new Date().toISOString() };
  await db.putRating(rating);
  app.ratings = app.ratings.map((r) => (r.id === id ? rating : r));
  if (!old) app.ratings = [...app.ratings, rating];
  if (app.last?.rating.id === id) app.last = undefined;
  retrain();
}

export async function updateSettings(patch: Partial<Settings>) {
  app.settings = { ...app.settings, ...patch };
  await db.setKv('settings', $state.snapshot(app.settings));
  // a stricter content level or a kind left out must not leave such a joke on screen
  if (patch.maxEdge !== undefined || patch.mode !== undefined || patch.hidden !== undefined) {
    if (app.current && !allowed(app.current, app.settings)) app.current = undefined;
    app.next = undefined;
    app.current ??= pick();
    app.next = pick();
    await saveCurrent();
  }
}

export async function seeHints(...hints: string[]) {
  if (hints.every((h) => app.hintsSeen.includes(h))) return;
  const seen = [...new Set([...app.hintsSeen, ...hints])];
  app.hintsSeen = seen;
  await db.setKv('hintsSeen', seen);
}

export async function finishIntro() {
  app.introDone = true;
  await db.setKv('introDone', true);
}

/** every rating in every language, and the links of the joke packs (not the packs themselves: they are big, and
    a restore fetches them again) */
export async function exportData() {
  const packs = (await listPacks()).filter((p) => p.url).map(({ id, url, enabled }) => ({ id, url, enabled }));
  // 'laughprint': the app's first name, kept so backups from before the rename still restore
  return JSON.stringify({ app: 'laughprint', version: 1, exportedAt: new Date().toISOString(), settings: app.settings, packs,
    ratings: await db.allRatings() }, null, 1);
}

/** the settings of a backup that this version understands; anything else (a hand-edited file, a newer version) is
    left as it is rather than stored and failing on every launch */
function knownSettings(s: unknown): Partial<Settings> {
  if (!s || typeof s !== 'object') return {};
  const v = s as Record<string, unknown>, out: Partial<Settings> = {};
  if (LANGS.includes(v.lang as Lang)) out.lang = v.lang as Lang;
  if ([0, 1, 2].includes(v.maxEdge as number)) out.maxEdge = v.maxEdge as Settings['maxEdge'];
  if (v.mode === 'explore' || v.mode === 'best') out.mode = v.mode;
  if ((Object.values(THEMES).flat() as string[]).includes(v.theme as string)) out.theme = v.theme as Settings['theme'];
  if (typeof v.hints === 'boolean') out.hints = v.hints;
  if (typeof v.haptics === 'boolean') out.haptics = v.haptics;
  const h = v.hidden as Settings['hidden'] | undefined;
  const strings = (x: unknown) => Array.isArray(x) && x.every((y) => typeof y === 'string');
  if (h && strings(h.styles) && strings(h.topics)) out.hidden = { styles: h.styles, topics: h.topics };
  if (typeof v.credits === 'boolean') out.credits = v.credits;
  return out;
}

export async function importData(text: string) {
  let data: { app?: string; ratings?: Rating[]; settings?: unknown; packs?: { id?: unknown; url?: unknown; enabled?: unknown }[] };
  try { data = JSON.parse(text); } catch { throw new Error(t().notBackup); }
  if (data?.app !== 'laughprint' || !Array.isArray(data.ratings)) throw new Error(t().notBackup);
  const valid = data.ratings.filter((r) => typeof r?.id === 'string' && [2, 1, 0, -1].includes(r.verdict) && typeof r.at === 'string');
  const settings = { ...app.settings, ...knownSettings(data.settings) };
  // the pool first: if it can't load, nothing has been changed yet
  await fetchPool(settings.lang);
  await db.replaceRatings(valid);
  // the backup's joke packs that aren't here, from their links; one that can't be reached is left out
  const have = new Set((await listPacks()).map((p) => p.id));
  for (const p of Array.isArray(data.packs) ? data.packs : []) {
    if (typeof p?.url !== 'string' || have.has(p.id as string)) continue;
    try {
      const info = await addPackFromUrl(p.url);
      if (p.enabled === false) await setPackEnabled(info.id, false);
    } catch { /* unreachable: the ratings stay and count again once the pack is added */ }
  }
  app.settings = settings;
  await db.setKv('settings', $state.snapshot(app.settings));
  await usePool(app.settings.lang);
  await saveCurrent();
  return valid.length;
}

/** how many ratings there are in all languages (Start over deletes them all) */
export const ratingCount = async () => (await db.allRatings()).length;

export async function resetAll() {
  await db.clearAll();
  app.ratings = [];
  app.last = undefined;
  // the language stays, as the interface is in it; everything else goes back to the defaults
  app.settings = { ...DEFAULT_SETTINGS, lang: app.settings.lang };
  await db.setKv('settings', $state.snapshot(app.settings));
  app.introDone = false;
  app.hintsSeen = [];
  await usePool(app.settings.lang);
}
