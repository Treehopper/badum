/**
 * Joke packs: jokes added after install, from a link or a file, next to the core pack built into the app. They
 * keep the app apart from jokes whose terms forbid selling them: the app ships only jokes it may sell, and anyone
 * can add a pack for their own use. A pack has the core pack's format (lib/types.ts JokePool, built by
 * tools/build-jokes/assemble.ts) and lives in IndexedDB, so it works offline.
 *
 * Joke ids are global: a joke keeps its id in whichever pack it comes, so its ratings follow it, and a joke the
 * app already has (the core pack's, or an earlier pack's) is not added again.
 */
import * as db from './db';
import type { JokePool, PackEntry } from './types';

export interface PackInfo {
  id: string;
  name: string;
  lang: string;
  version: string;
  jokes: number;
  /** where it came from, for updates; a file has none */
  url?: string;
  enabled: boolean;
  /** the collections' licences, as the pack states them */
  licences: string[];
}

const LIST = 'packs';
const key = (id: string) => 'pack:' + id;

export const listPacks = async () => (await db.getKv<PackInfo[]>(LIST)) ?? [];
const saveList = (list: PackInfo[]) => db.setKv(LIST, list);

/** the enabled packs of a language, as stored */
export async function packsFor(lang: string): Promise<JokePool[]> {
  const list = (await listPacks()).filter((p) => p.enabled && p.lang === lang);
  return (await Promise.all(list.map((p) => db.getKv<JokePool>(key(p.id))))).filter((p): p is JokePool => !!p);
}

/** a pack as read from a file or a link: the checks that keep a broken one from breaking the app */
export function parsePack(text: string): JokePool {
  let p: JokePool;
  try { p = JSON.parse(text); } catch { throw new Error('not-a-pack'); }
  const ok = p && typeof p === 'object' && Array.isArray(p.jokes) && Array.isArray(p.styles) && Array.isArray(p.topics) && Array.isArray(p.sources)
    && (p.lang === 'en' || p.lang === 'de')
    && p.jokes.every((j) => j && typeof j.i === 'string' && typeof j.s === 'string' && Array.isArray(j.y) && Array.isArray(j.t) && typeof j.o === 'number');
  if (!ok) throw new Error('not-a-pack');
  if (p.kind === 'core') throw new Error('not-a-pack');
  const id = (p.id || p.name || 'pack').toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40);
  return { ...p, id, name: p.name || id, kind: 'pack' };
}

/** adds a pack, or replaces the one with the same id (an update keeps it switched on or off as it was) */
export async function addPack(pool: JokePool, url?: string): Promise<PackInfo> {
  const list = await listPacks();
  const had = list.find((p) => p.id === pool.id);
  const info: PackInfo = {
    id: pool.id!, name: pool.name!, lang: pool.lang!, version: pool.version, jokes: pool.jokes.length,
    ...(url ?? had?.url ? { url: url ?? had?.url } : {}),
    enabled: had?.enabled ?? true,
    licences: pool.licence ? [pool.licence] : [...new Set(pool.sources.map((s) => s.license))],
  };
  await db.setKv(key(info.id), pool);
  await saveList([...list.filter((p) => p.id !== info.id), info]);
  return info;
}

export async function fetchPack(url: string): Promise<JokePool> {
  let res: Response;
  try { res = await fetch(url, { cache: 'no-cache' }); } catch { throw new Error('unreachable'); }
  if (!res.ok) throw new Error('unreachable');
  return parsePack(await res.text());
}

export const addPackFromUrl = async (url: string) => addPack(await fetchPack(url), url);

export async function removePack(id: string) {
  await db.deleteKv(key(id));
  await saveList((await listPacks()).filter((p) => p.id !== id));
}

export async function setPackEnabled(id: string, enabled: boolean) {
  await saveList((await listPacks()).map((p) => (p.id === id ? { ...p, enabled } : p)));
}

/** the packs offered next to the app (packs/index.json, served by the local server only: see vite.config.ts);
    none where there is no such list, as on GitHub Pages or in a store build */
export async function catalog(): Promise<(PackEntry & { url: string })[]> {
  const base = new URL(`${import.meta.env.BASE_URL}packs/`, location.href);
  try {
    const res = await fetch(new URL('index.json', base), { cache: 'no-cache' });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return [];
    const list = (await res.json()) as PackEntry[];
    return Array.isArray(list) ? list.map((p) => ({ ...p, url: new URL(p.file, base).href })) : [];
  } catch {
    return [];
  }
}

/** the core pack with the packs on top: styles and topics matched by name (a pack's unknown ones are dropped), the
    sources appended, jokes the app already has left out, and a pack's content vectors kept only where they share
    the core pack's basis (vectors of another basis point in other directions) */
export function merge(core: JokePool, packs: JokePool[]): JokePool {
  if (!packs.length) return core;
  const jokes = [...core.jokes], sources = [...core.sources], aliases = { ...core.aliases };
  const have = new Set(jokes.map((j) => j.i));
  for (const p of packs) {
    const style = p.styles.map((s) => core.styles.indexOf(s)), topic = p.topics.map((t) => core.topics.indexOf(t));
    const offset = sources.length;
    sources.push(...p.sources);
    const vectors = !!core.vb && p.vb === core.vb;
    for (const j of p.jokes) {
      if (have.has(j.i)) continue;
      have.add(j.i);
      const y = j.y.map((k) => style[k]).filter((k) => k >= 0);
      if (!y.length) continue;
      const { v, ...rest } = j;
      jokes.push({ ...rest, y, t: j.t.map((k) => topic[k]).filter((k) => k >= 0), o: j.o + offset, e: ([0, 1, 2].includes(j.e) ? j.e : 2) as 0 | 1 | 2,
        q: typeof j.q === 'number' ? j.q : 0.5, ...(vectors && v ? { v } : {}) });
    }
    for (const [from, to] of Object.entries(p.aliases ?? {})) aliases[from] ??= to;
  }
  return { ...core, sources, jokes, aliases };
}
