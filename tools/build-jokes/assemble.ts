/**
 * Step 2 of the joke pool: merges the classifier's labels (.cache/labels/*.jsonl, collected into
 * data/labels.jsonl, which is committed) with the candidates, and writes them as two packs:
 * - the core pack, public/jokes.en.json, built into the app: only collections whose terms allow any use,
 *   commercial included (MIT, public domain);
 * - the extra pack, packs/extra.en.json (not committed, see .gitignore): everything else, for personal use, added
 *   in the app's Settings › Joke packs. packs/index.json lists the packs for the local server (vite.config.ts).
 * Both are deduplicated together, so the extra pack never repeats a core joke.
 * `--lang=de`: .cache/de/labels → data/labels.de.jsonl → public/jokes.de.json, packs/extra.de.json.
 * Hard filters run on top of the labels: whatever the classifier said, nothing sexual involving minors and no slurs.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Candidate } from './candidates.ts';
import { qa } from './qa.ts';
import { ascii, pairs } from './similar.ts';
import type { JokePool, JokeSource, PackedJoke, PackEntry } from '../../src/lib/types.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lang = process.argv.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'en';
const cache = root + '.cache/' + (lang === 'en' ? '' : lang + '/');
const labelFile = root + `data/labels${lang === 'en' ? '' : '.' + lang}.jsonl`;

export const STYLES = ['pun', 'dad', 'oneliner', 'dark', 'dry', 'anti', 'absurd', 'observational', 'story', 'clever', 'nerdy', 'formula', 'dirty', 'insult'];
export const TOPICS = ['animals', 'work', 'family', 'relationships', 'food', 'tech', 'science', 'medicine', 'law', 'religion', 'politics', 'sports',
  'school', 'drinking', 'death', 'aging', 'money', 'arts', 'history', 'holidays', 'travel', 'language', 'military', 'nationalities', 'body'];

/** every collection, with the pack it goes into: core only where the terms allow commercial use. `name` is the
    collection or book, `author` its author or editor; a joke can name its own author on top (`credit`). */
const SOURCES: (JokeSource & { pack: 'core' | 'extra' })[] = [
  { id: 'jokeapi', name: 'JokeAPI', author: 'Sv443', url: 'https://v2.jokeapi.dev', license: 'no terms for the jokes', pack: 'extra' },
  { id: 'official-joke-api', name: 'Official Joke API', author: 'David Katz', url: 'https://github.com/15Dkatz/official_joke_api', license: 'MIT', pack: 'core' },
  { id: 'devpun', name: 'devpun', author: 'Elijah Manor', url: 'https://github.com/elijahmanor/devpun', license: 'MIT', pack: 'core' },
  { id: 'icanhazdadjoke', name: 'icanhazdadjoke', url: 'https://icanhazdadjoke.com', license: 'no terms stated', pack: 'extra' },
  { id: 'semeval2021', name: 'SemEval-2021 Task 7 (HaHackathon)', url: 'https://huggingface.co/datasets/hfht/SemEval-2021-Task-7-Jokes', license: 'research dataset, no licence', pack: 'extra' },
  { id: 'reddit-rjokes', name: 'r/Jokes top posts', url: 'https://huggingface.co/datasets/SeppeV/filtered-1M-reddit-jokes', license: 'Reddit content', pack: 'extra' },
  { id: 'wocka', name: 'Wocka (joke-dataset)', url: 'https://github.com/taivop/joke-dataset', license: 'research use only', pack: 'extra' },
  { id: 'stupidstuff', name: 'StupidStuff (joke-dataset)', url: 'https://github.com/taivop/joke-dataset', license: 'research use only', pack: 'extra' },
  { id: 'reddit-witze', name: 'r/Witze (via Arctic Shift)', url: 'https://www.reddit.com/r/Witze/', license: 'Reddit content', pack: 'extra' },
  { id: 'flachwitze', name: 'Flachwitze', author: 'derphilipp', url: 'https://github.com/derphilipp/Flachwitze', license: 'GPL-3.0', pack: 'extra' },
  { id: 'mfietz', name: 'flachwitze', author: 'mfietz', url: 'https://github.com/mfietz/flachwitze', license: 'CC BY-NC 4.0', pack: 'extra' },
  { id: 'tschlumpf', name: 'deutsche-Witze', author: 'tschlumpf', url: 'https://github.com/tschlumpf/deutsche-Witze', license: 'no licence stated', pack: 'extra' },
  { id: 'witzmaschine', name: 'Die Witz-Maschine', author: 'Die Witz-Maschine contributors', url: 'https://github.com/lksmoe/die-witz-maschine', license: 'MIT', pack: 'core' },
  // public domain: authors and editors who died before 1956, anonymous contributions older than 70 years
  { id: 'conundrums', name: 'The Handbook of Conundrums', author: 'Edith B. Ordway', year: 1914, url: 'https://www.gutenberg.org/ebooks/32898', license: 'public domain', pack: 'core' },
  { id: 'best-jokes-1927', name: 'Best Jokes of 1927', author: 'Aubrey C. Roselle (ed.)', year: 1928, url: 'https://www.gutenberg.org/ebooks/79125', license: 'public domain', pack: 'core' },
  { id: 'roda-roda', name: '500 Schwänke', author: 'Roda Roda', year: 1922, url: 'https://www.gutenberg.org/ebooks/70945', license: 'public domain', pack: 'core' },
  { id: 'fliegende-blaetter', name: 'Fliegende Blätter', author: 'Kaspar Braun, Eduard Ille (Hg.)', url: 'https://digi.ub.uni-heidelberg.de/diglit/fb', license: 'public domain', pack: 'core' },
  { id: 'toller-koffer', name: 'Der tolle Koffer', author: 'Felix Schloemp (Hg.)', year: 1910, url: 'https://www.gutenberg.org/ebooks/56483', license: 'public domain', pack: 'core' },
];
const sourceOf = new Map(SOURCES.map((s) => [s.id, s]));
/** the books' jokes are a hundred years old: a groaner (1–2) there is a dated one, so only 3 and up stay */
const OLD_BOOK_MIN_Q = 3;

interface Label { id: string; s?: string[]; t?: string[]; q?: number; e?: number; x?: boolean; setup?: string; punchline?: string }

const MINORS = /\b(kids?|child(ren)?|boys?|girls?|teen(age)?s?|minors?|underage|toddlers?|bab(y|ies)|daughter|son|niece|nephew|school ?girls?|altar boys?|year[- ]old)\b/i;
const SEXUAL = /\b(sex|sexual|rape[ds]?|raping|molest\w*|pedo\w*|paedo\w*|pedophil\w*|naked|nude|porn\w*|erect\w*|orgasm\w*|penis|vagina|blowjob|fuck(ed|ing)?|touch(ed|ing)? (him|her|me)|virgin(ity)?|horny|condom)\b/i;
// the same in German (umlauts are not word characters for \b, so the patterns avoid them at word edges)
const MINORS_DE = /\b(kind(er|es)?|kleinkind\w*|jungen?|mädchen|tochter|töchter|sohn|söhne|nichte|neffe|schüler(in)?|teenager|minderjährig\w*|baby|babys|fritzchen|jährige[nr]?)\b/i;
const SEXUAL_DE = /\b(sex\w*|vergewaltig\w*|nackt\w*|porno\w*|penis|vagina|blasen|ficke?n?|fickt|gefickt|kondom\w*|jungfrau\w*|steif\w*|orgasmus|geil\w*|bumse?n?|bumst|missbr\w*|pädo\w*|befummel\w*)\b/i;
const ALWAYS_OUT_DE = /\b(pädo\w*|paedo\w*|kinderschänd\w*|missbrauch\w*|vergewaltig\w*|neger\w*|kanake\w*|schwuchtel\w*|zigeuner\w*|spast(i|en|is)?|mongo|mongos|tunte\w*|kümmeltürk\w*|judensau|auschwitz|kz|holocaust|vergas\w*|hitler\w*|nazis?)\b/i;
/** the "Poles steal cars" stereotype, all contempt and no joke */
const POLES_THEFT_DE = [/\b(pole|polen|polnisch\w*|polin|warschau)\b/i, /\b(klau\w*|geklaut|stiehl\w*|stehl\w*|gestohlen|diebe?\w*|weg\b)/i];
const ALWAYS_OUT = /\b(pedo\w*|paedo\w*|pedophil\w*|molest\w*|child abuse|n[i1]gg\w*|f[a4]gg?ots?|retard(s|ed)?|tranny|trannies|kike|spic|chink|wetback|gypsy|gypsies|rape[ds]?|raping|rapist)\b/i;

/** the labels: from the classifier's batches (.cache/labels) when there are any, else from data/. A label can
    carry a corrected setup and punchline, which is joke text: for the core pack's jokes it stays in the committed
    data/labels*.jsonl, for the extra pack's it goes to packs/label-text*.jsonl, which is not committed (the extra
    pack's jokes may not be shared, see CONTENT.md). Reading puts the two together again. */
function collectLabels(): Label[] {
  const dir = cache + 'labels/';
  const textFile = root + `packs/label-text${lang === 'en' ? '' : '.' + lang}.jsonl`;
  const parse = (text: string, file: string) => text.split('\n').flatMap((l, i) => {
    if (!l.trim()) return [];
    try { return [JSON.parse(l) as Label]; } catch { console.warn('bad label line', file, i + 1); return []; }
  });
  if (existsSync(dir)) {
    const batch = readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort().flatMap((f) => parse(readFileSync(dir + f, 'utf8'), f));
    if (batch.length) {
      const shareable = (l: Label) => sourceOf.get(byId.get(l.id)?.source ?? '')?.pack === 'core';
      const committed = batch.map((l) => (shareable(l) || (l.setup === undefined && l.punchline === undefined) ? l
        : Object.fromEntries(Object.entries(l).filter(([k]) => k !== 'setup' && k !== 'punchline')) as Label));
      writeFileSync(labelFile, committed.map((l) => JSON.stringify(l)).join('\n') + '\n');
      mkdirSync(root + 'packs', { recursive: true });
      writeFileSync(textFile, batch.filter((l) => !shareable(l) && (l.setup !== undefined || l.punchline !== undefined))
        .map(({ id, setup, punchline }) => JSON.stringify({ id, setup, punchline })).join('\n') + '\n');
    }
  }
  const text = new Map(existsSync(textFile) ? parse(readFileSync(textFile, 'utf8'), textFile).map((l) => [l.id, l] as const) : []);
  return parse(readFileSync(labelFile, 'utf8'), labelFile).map((l) => {
    const t = text.get(l.id);
    return t ? { ...l, setup: t.setup, punchline: t.punchline } : l;
  });
}

/** missing spaces in the sources: "countries.The", "Pop,goes" */
const tidy = (s: string) => s.replace(/([a-zäöüß][.!?]["”“]?)([A-ZÄÖÜ])/g, '$1 $2').replace(/([a-zäöüß]),([a-zA-ZäöüÄÖÜß])/g, '$1, $2').replace(/ {2,}/g, ' ');

/** the old books' double dashes ("Hardly--I said") as the dash of today */
const dashes = (src: JokeSource, s: string) => (src.license === 'public domain' ? s.replace(/\s*--\s*/g, ' – ') : s);
const norm = (s: string) => ascii(s).replace(/[^a-z0-9]+/g, '');
const wordsOf = (s: string) => ascii(s).match(/[a-z']+/g) ?? [];

/** edit distance, for the letters of a joke before and after a correction */
function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** a corrected split must keep the joke's own words: nearly the same letters (spaces, punctuation and umlaut
    spellings don't count), give or take a removed prefix or a typo, or the same words where text was dropped */
function plausibleFix(c: Candidate, setup: string, punchline: string) {
  // a Reddit post's title is the poster's own words too, and some jokes need it back
  const title = /^Titel: (.*?)( \(nsfw\))?$/.exec(c.hint ?? '')?.[1] ?? '';
  const before = norm(c.setup + (c.punchline ?? '')), after = norm(setup + punchline);
  if (!after || after.length < before.length * 0.6 || after.length > before.length * 1.1 + norm(title).length) return false;
  if (distance(before, after) <= Math.max(4, before.length * 0.12)) return true;
  if (title && distance(norm(title) + before, after) <= Math.max(4, before.length * 0.12)) return true;
  const words = wordsOf(setup + ' ' + punchline);
  const orig = new Set(wordsOf(title + ' ' + c.setup + ' ' + (c.punchline ?? '')));
  return words.filter((w) => orig.has(w)).length >= words.length * 0.9;
}

const candidates: Candidate[] = JSON.parse(readFileSync(cache + 'candidates.json', 'utf8'));
const byId = new Map(candidates.map((c) => [c.id, c]));
const labels = collectLabels();
const stats = { labels: labels.length, unknown: 0, repeatedLabels: 0, droppedByLabel: 0, droppedByFilter: 0, fixedSplits: 0, rejectedFixes: 0, droppedAsList: 0, droppedAsDuplicate: 0, unjudgedPairs: 0, withoutVector: 0, kept: 0 };
const seen = new Set<string>();
const jokes: PackedJoke[] = [];
for (const l of labels) {
  const c = byId.get(l.id);
  if (!c) { stats.unknown++; continue; }
  if (seen.has(l.id)) { stats.repeatedLabels++; continue; }
  seen.add(l.id);
  if (l.x) { stats.droppedByLabel++; continue; }
  // German jokes without a crowd rating need a very good label: the unrated collections felt flat next to r/Witze
  const src = sourceOf.get(c.source)!;
  if (lang === 'de' && c.crowd === undefined && src.pack === 'extra' && (l.q ?? 0) < 4) { stats.droppedByLabel++; continue; }
  if (src.license === 'public domain' && (l.q ?? 0) < OLD_BOOK_MIN_Q) { stats.droppedByLabel++; continue; }
  let setup = c.setup, punchline = c.punchline;
  if (typeof l.setup === 'string' && l.setup.trim()) {
    const p = typeof l.punchline === 'string' ? l.punchline.trim() : '';
    if (plausibleFix(c, l.setup.trim(), p)) { setup = l.setup.trim(); punchline = p || undefined; stats.fixedSplits++; }
    else stats.rejectedFixes++;
  }
  if (lang === 'en') {
    const split = qa(setup, punchline);
    if (!split) { stats.droppedAsList++; continue; }
    ({ setup, punchline } = split);
  }
  const text = setup + ' ' + (punchline ?? '');
  if (ALWAYS_OUT.test(text) || (MINORS.test(text) && SEXUAL.test(text))
    || (lang === 'de' && (ALWAYS_OUT_DE.test(text) || (MINORS_DE.test(text) && SEXUAL_DE.test(text)) || POLES_THEFT_DE.every((r) => r.test(text))))) { stats.droppedByFilter++; continue; }
  const styles = (l.s ?? []).filter((s) => STYLES.includes(s)).slice(0, 3);
  if (!styles.length) { stats.droppedByFilter++; continue; }
  const topics = [...new Set((l.t ?? []).filter((t) => TOPICS.includes(t)))].slice(0, 3);
  const qModel = (Math.max(1, Math.min(5, l.q ?? 2.5)) - 1) / 4;
  const quality = c.crowd !== undefined ? 0.5 * Math.min(1, c.crowd) + 0.5 * qModel : qModel;
  let edge = Math.max(0, Math.min(2, Math.round(l.e ?? 0)));
  if (styles.includes('dirty') || (c.offense ?? 0) > 0.4 || /nsfw/.test(c.hint ?? '')) edge = Math.max(edge, 1);
  jokes.push({
    i: c.id, s: dashes(src, tidy(setup)), ...(punchline ? { p: dashes(src, tidy(punchline)) } : {}),
    y: styles.map((s) => STYLES.indexOf(s)), t: topics.map((t) => TOPICS.indexOf(t)),
    q: Math.round(quality * 100) / 100, e: edge as PackedJoke['e'], o: SOURCES.findIndex((s) => s.id === c.source),
    ...(c.credit ? { a: c.credit } : {}),
    ...(c.ref ? { r: c.ref } : {}),
  });
  stats.kept++;
}

// the same joke told again: candidate pairs from similar.ts. Near-verbatim copies go without asking; the others
// need Claude's verdict in data/dupes*.jsonl ({"a","b","same"}), and the rest are listed in dupe-pairs.json to judge.
// Of each group of the same joke, the best-rated one stays.
const dupeFile = root + `data/dupes${lang === 'en' ? '' : '.' + lang}.jsonl`;
const pairKey = (a: string, b: string) => [a, b].sort().join(' ');
const verdicts = new Map<string, boolean>();
if (existsSync(dupeFile)) for (const l of readFileSync(dupeFile, 'utf8').split('\n')) {
  if (!l.trim()) continue;
  const v = JSON.parse(l) as { a: string; b: string; same: boolean };
  verdicts.set(pairKey(v.a, v.b), v.same);
}
const group = jokes.map((_, i) => i);
const top = (i: number): number => (group[i] === i ? i : (group[i] = top(group[i])));
const unjudged: { a: string; b: string; whole: number; punch: number; texts: [string, string] }[] = [];
for (const { a, b, whole, punch } of pairs(jokes)) {
  const key = pairKey(jokes[a].i, jokes[b].i);
  if (whole >= 0.9 || verdicts.get(key)) group[top(a)] = top(b);
  else if (!verdicts.has(key)) {
    const text = (j: PackedJoke) => j.s + (j.p ? ' // ' + j.p : '');
    unjudged.push({ a: jokes[a].i, b: jokes[b].i, whole, punch, texts: [text(jokes[a]), text(jokes[b])] });
  }
}
writeFileSync(cache + 'dupe-pairs.json', JSON.stringify(unjudged, null, 1));
stats.unjudgedPairs = unjudged.length;
// a core joke stays over its copies in the extra pack, whatever their ratings: the core pack must stand on its own
const rank = (j: PackedJoke) => (SOURCES[j.o].pack === 'core' ? 10 : 0) + j.q;
const best = new Map<number, number>();
jokes.forEach((j, i) => { const g = top(i), k = best.get(g); if (k === undefined || rank(j) > rank(jokes[k])) best.set(g, i); });
const gone = new Set(jokes.map((_, i) => i).filter((i) => best.get(top(i)) !== i));
const aliases = Object.fromEntries([...gone].map((i) => [jokes[i].i, jokes[best.get(top(i))!].i]));
stats.droppedAsDuplicate = gone.size;
stats.kept -= gone.size;
jokes.splice(0, jokes.length, ...jokes.filter((_, i) => !gone.has(i)));

// content vectors (embed.ts), for the jokes they were computed for; a joke without one simply has none
const vectorFile = root + `data/vectors.${lang}.json`;
const vectorData = existsSync(vectorFile) ? JSON.parse(readFileSync(vectorFile, 'utf8')) as { basis?: string; vectors: Record<string, string> } : undefined;
const vectors = vectorData?.vectors ?? {};
for (const j of jokes) if (vectors[j.i]) j.v = vectors[j.i];
stats.withoutVector = jokes.filter((j) => !j.v).length;

// the packs: each with only the collections it uses, its jokes' source indices renumbered to match, and the
// aliases whose surviving joke it holds. `vb` names the vectors' basis: packs mix their vectors only when it matches.
const version = new Date().toISOString().slice(0, 10);
const NAMES = { en: ['Badum', 'Jokes from the internet'], de: ['Badum', 'Witze aus dem Netz'] } as const;
function pack(kind: 'core' | 'extra'): JokePool {
  const mine = jokes.filter((j) => SOURCES[j.o].pack === kind).map((j) => ({ ...j }));
  const used = SOURCES.filter((_, i) => mine.some((j) => j.o === i));
  for (const j of mine) j.o = used.indexOf(SOURCES[j.o]);
  const ids = new Set(mine.map((j) => j.i));
  return {
    id: `${kind}-${lang}`, name: NAMES[lang as 'en' | 'de'][kind === 'core' ? 0 : 1], kind: kind === 'core' ? 'core' : 'pack', version, lang: lang as 'en' | 'de',
    ...(kind === 'extra' ? { licence: 'personal use only' } : {}),
    ...(vectorData?.basis ? { vb: vectorData.basis } : {}),
    styles: STYLES, topics: TOPICS, sources: used.map(({ pack: _, ...s }) => s), jokes: mine,
    aliases: Object.fromEntries(Object.entries(aliases).filter(([, to]) => ids.has(to))),
  };
}
const core = pack('core'), extra = pack('extra');
writeFileSync(root + `public/jokes.${lang}.json`, JSON.stringify(core));
mkdirSync(root + 'packs', { recursive: true });
writeFileSync(root + `packs/extra.${lang}.json`, JSON.stringify(extra));
// all of it, for embed.ts: the vectors of both packs share one basis
writeFileSync(cache + 'pool-all.json', JSON.stringify({ ...core, jokes }));
const indexFile = root + 'packs/index.json';
const index = (existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : []) as PackEntry[];
writeFileSync(indexFile, JSON.stringify([...index.filter((p) => p.id !== extra.id),
  { file: `extra.${lang}.json`, id: extra.id!, name: extra.name!, lang, version, jokes: extra.jokes.length, licence: 'personal use only' }]
  .sort((a, b) => a.id.localeCompare(b.id)), null, 1));

const count = (k: 'y' | 't', names: string[]) => Object.fromEntries(names.map((n, i) => [n, jokes.filter((j) => j[k].includes(i)).length]));
const bySource = Object.fromEntries(SOURCES.map((s) => [s.id, jokes.filter((j) => SOURCES[j.o] === s).length]).filter(([, n]) => n));
console.log(stats, '\nstyles', count('y', STYLES), '\ntopics', count('t', TOPICS),
  '\nedge', [0, 1, 2].map((e) => jokes.filter((j) => j.e === e).length), '\nunlabelled', candidates.filter((c) => !seen.has(c.id)).length,
  '\nsources', bySource, '\ncore', core.jokes.length, 'extra', extra.jokes.length);
