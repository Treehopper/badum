/**
 * Fliegende Blätter (see fliegende.py for the download). Two steps around Claude's extraction:
 *
 *   node tools/build-jokes/fliegende.ts batches [n]   → .cache/de/fb-batches/fb-NN.txt, the pages in n batches
 *   (extract and label each batch into .cache/de/fb-extract/fb-NN.jsonl, rules: RUBRIC.fb.md)
 *   node tools/build-jokes/fliegende.ts collect       → data/fliegende-blaetter.jsonl (the jokes, committed: they
 *                                                       are public domain) and .cache/de/labels/fb-NN.jsonl
 *
 * The extraction may only fix OCR errors and spelling, so `collect` checks each joke against its page: nearly all
 * its words must be on the page (or the next one, where an item runs over). One that fails is left out.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ascii } from './similar.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const src = root + '.cache/src/fb/';
const [cmd, arg] = process.argv.slice(2);

const pagesOf = (v: string) => readdirSync(src + v).filter((f) => /^\d+\.txt$/.test(f)).sort().map((f) => f.slice(0, -4));
const volumes = existsSync(src) ? readdirSync(src).filter((v) => /^\d+$/.test(v)).sort((a, b) => +a - +b) : [];

if (cmd === 'batches') {
  const pages = volumes.flatMap((v) => pagesOf(v).map((p) => `${v}/${p}`));
  const n = Number(arg ?? 8), size = Math.ceil(pages.length / n), out = root + '.cache/de/fb-batches/';
  mkdirSync(out, { recursive: true });
  for (let b = 0; b < n; b++) writeFileSync(`${out}fb-${String(b).padStart(2, '0')}.txt`,
    pages.slice(b * size, (b + 1) * size).map((p) => `=== ${p} ===\n${readFileSync(src + p + '.txt', 'utf8')}`).join('\n\n') + '\n');
  console.log(pages.length, 'pages in', n, 'batches');
} else if (cmd === 'collect') {
  /** words as the check compares them: ASCII, old spellings folded (th → t, ss → s, c/k/z → k, ph → f), so
      modernised spelling ("Doctor" → "Doktor", "Medicin" → "Medizin") and fixed OCR letters still match */
  const words = (t: string) => (ascii(t).toLowerCase().replace(/th/g, 't').replace(/s+/g, 's').replace(/[ckz]+/g, 'k').replace(/ph/g, 'f')
    .replace(/ieu/g, 'eu').match(/[a-z]{3,}/g) ?? []);
  const pageWords = new Map<string, Set<string>>();
  const page = (p: string) => {
    if (!pageWords.has(p)) pageWords.set(p, new Set(existsSync(src + p + '.txt') ? words(readFileSync(src + p + '.txt', 'utf8')) : []));
    return pageWords.get(p)!;
  };
  const next = (p: string) => { const [v, n] = p.split('/'); return `${v}/${String(+n + 1).padStart(n.length, '0')}`; };
  type Extract = { id: string; page: string; title?: string; setup: string; punchline?: string; s?: string[]; t?: string[]; q?: number; e?: number };
  const dir = root + '.cache/de/fb-extract/', labels = root + '.cache/de/labels/';
  mkdirSync(labels, { recursive: true });
  /** where the extraction had to make up words the OCR lost, the joke is not the printed one: left out */
  const MADE_UP = new Set(['fb-72-123-1' /* a guessed number */, 'fb-71-175-3' /* a rebuilt French menu */,
    'fb-71-119-2' /* a rebuilt opening line */]);
  const kept: object[] = [], seen = new Set<string>(MADE_UP);
  let rejected = 0;
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort()) {
    const out: string[] = [];
    for (const line of readFileSync(dir + f, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let j: Extract;
      try { j = JSON.parse(line); } catch { rejected++; continue; }
      if (!j.id || seen.has(j.id) || !j.setup || !/^\d+\/\d+$/.test(j.page ?? '')) { rejected++; continue; }
      const own = words(j.setup + ' ' + (j.punchline ?? '')), on = new Set([...page(j.page), ...page(next(j.page))]);
      if (!own.length || own.filter((w) => on.has(w)).length < own.length * 0.85) { rejected++; continue; }
      seen.add(j.id);
      const year = Number(/\.(\d{4})/.exec(JSON.parse(readFileSync(src + j.page.split('/')[0] + '/volume.json', 'utf8')).date)?.[1]);
      kept.push({ id: j.id, page: j.page, year, ...(j.title ? { title: j.title } : {}), setup: j.setup, ...(j.punchline ? { punchline: j.punchline } : {}) });
      out.push(JSON.stringify({ id: j.id, s: j.s, t: j.t, q: j.q, e: j.e }));
    }
    writeFileSync(labels + f, out.join('\n') + '\n');
  }
  writeFileSync(root + 'data/fliegende-blaetter.jsonl', kept.map((j) => JSON.stringify(j)).join('\n') + '\n');
  console.log(kept.length, 'jokes kept,', rejected, 'rejected (not on their page, or broken)');
} else {
  console.log('usage: fliegende.ts batches [n] | collect');
}
