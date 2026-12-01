/**
 * IndexedDB storage: one rating per joke (keyed by joke id; re-rating replaces it) and a small key-value store
 * for settings. Every swipe is committed before the next card animates in, so a killed app loses nothing.
 */
import type { Rating } from './types';

/** the app's first name: renaming the database would lose every rating */
const NAME = 'laughprint';
const VERSION = 1;

let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  return (opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('ratings')) db.createObjectStore('ratings', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => {
      const db = req.result;
      // iOS closes a backgrounded app's connection: open a new one on the next call instead of failing from now on
      db.onclose = () => { opening = undefined; };
      db.onversionchange = () => { db.close(); opening = undefined; };
      resolve(db);
    };
    req.onerror = () => { opening = undefined; reject(req.error); };
  }));
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
}

/** a transaction on a fresh connection if the cached one was closed under us (`close` doesn't always fire first) */
async function transaction(store: string, mode: IDBTransactionMode = 'readonly') {
  try { return (await open()).transaction(store, mode); } catch (e) {
    if (!(e instanceof DOMException && e.name === 'InvalidStateError')) throw e;
    opening = undefined;
    return (await open()).transaction(store, mode);
  }
}

function tx(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => void): Promise<void> {
  return transaction(store, mode).then((t) => new Promise((resolve, reject) => {
    fn(t.objectStore(store));
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

/** all ratings, oldest first (the order the model learns them in) */
export async function allRatings(): Promise<Rating[]> {
  const rows = await done((await transaction('ratings')).objectStore('ratings').getAll() as IDBRequest<Rating[]>);
  return rows.sort((a, b) => a.at.localeCompare(b.at));
}

export const putRating = (r: Rating) => tx('ratings', 'readwrite', (s) => s.put(r));
export const deleteRating = (id: string) => tx('ratings', 'readwrite', (s) => s.delete(id));

export async function replaceRatings(rs: Rating[]) {
  await tx('ratings', 'readwrite', (s) => { s.clear(); for (const r of rs) s.put(r); });
}

export async function getKv<T>(key: string): Promise<T | undefined> {
  return done((await transaction('kv')).objectStore('kv').get(key) as IDBRequest<T | undefined>);
}

export const setKv = (key: string, value: unknown) => tx('kv', 'readwrite', (s) => s.put(value, key));

export const deleteKv = (key: string) => tx('kv', 'readwrite', (s) => s.delete(key));

/** the ratings and settings; the joke packs stay (keys starting with "pack"), they are content, not progress */
export async function clearAll() {
  await tx('ratings', 'readwrite', (s) => s.clear());
  await tx('kv', 'readwrite', (s) => {
    s.openCursor().onsuccess = (e) => {
      const c = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
      if (!c) return;
      if (!String(c.key).startsWith('pack')) c.delete();
      c.continue();
    };
  });
}
