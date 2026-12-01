/**
 * Step 1 of the joke pool: reads the downloaded sources (.cache/src, see download.sh), cleans and dedupes them,
 * and writes a balanced candidate pool in batches for classification (.cache/batches/batch-NN.json).
 * Each candidate keeps its source's own rating, normalised to 0–1 as `crowd`, where the source has one.
 * `--lang=de` builds the German pool from .cache/src/de into .cache/de/ instead.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ascii } from './similar.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lang = process.argv.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'en';
/** where a language's candidates and batches go: .cache/ for English, .cache/de/ for German */
export const cacheDir = (l: string) => root + '.cache/' + (l === 'en' ? '' : l + '/');
const src = (f: string) => root + '.cache/src/' + f;
const json = <T>(f: string): T => JSON.parse(readFileSync(src(f), 'utf8'));

export interface Candidate {
  id: string;
  source: string;
  setup: string;
  punchline?: string;
  /** the source's category, a hint for the classifier */
  hint?: string;
  /** the source's rating, 0–1 */
  crowd?: number;
  /** the source's offensiveness rating, 0–1 (SemEval only) */
  offense?: number;
  /** who the joke is credited to, where the source names someone per joke (a magazine in Best Jokes of 1927) */
  credit?: string;
  /** where in the source: a magazine's volume, year and page ("71 (1879), S. 50") */
  ref?: string;
}

const MAX_LEN = 380;
/** sources whose jokes are anecdotes that need the room: their extraction already cut at about 450 */
const LONGER: Record<string, number> = { 'fliegende-blaetter': 460 };

function clean(s: string) {
  return s.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
    // reddit edits and credits: a line of their own ("Edit 2:", "Second edit:", "Credit:"), never mid-sentence ("credit: they laughed")
    .replace(/\n[ \t*([]*(?:[a-z]+ )?(edit|e d i t|update|credit)\s*\d*\s*:[\s\S]*$/i, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x200B;/g, '')
    .split('\n').map((l) => l.trim()).join('\n').trim();
}

/** "Q? A" → setup and punchline, when the answer is short */
function split(text: string): { setup: string; punchline?: string } {
  const m = /^(.{8,260}?[?])\s+([^?]{2,160})$/s.exec(text);
  if (m) return { setup: m[1].trim(), punchline: m[2].replace(/^(a[.:]|answer:)\s*/i, '').trim() };
  const parts = text.split(/\n\n+/);
  if (parts.length === 2 && parts[1].length < 200) return { setup: parts[0], punchline: parts[1] };
  return { setup: text };
}

/** the dedupe key; umlauts as their ASCII spelling, which some sources use */
const norm = (s: string) => ascii(s).replace(/[^a-z0-9]+/g, '');
const pool = new Map<string, Candidate>();
function add(c: Candidate) {
  c.setup = clean(c.setup);
  if (c.punchline !== undefined) c.punchline = clean(c.punchline) || undefined;
  const len = c.setup.length + (c.punchline?.length ?? 0);
  if (len < 12 || len > (LONGER[c.source] ?? MAX_LEN)) return false;
  if (/https?:\/\/|\[removed\]|\[deleted\]|r\/\w+|reddit|upvote|karma|\bOP\b/i.test(c.setup + ' ' + (c.punchline ?? ''))) return false;
  const k = norm(c.setup + (c.punchline ?? '')).slice(0, 80);
  if (pool.has(k)) return false;
  pool.set(k, c);
  return true;
}

/** deterministic shuffle, so a rebuild picks the same jokes */
function shuffled<T>(a: T[], seed = 42): T[] {
  const r = [...a];
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

const counts: Record<string, number> = {};
function take<T>(name: string, items: T[], limit: number, map: (x: T, i: number) => Candidate | undefined) {
  let n = 0;
  for (let i = 0; i < items.length && n < limit; i++) {
    const c = map(items[i], i);
    if (c && add(c)) n++;
  }
  counts[name] = n;
}

/** a stable short id for sources without ids (FNV-1a of the text) */
function hash(t: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** r/Witze via the Arctic Shift archive (download.sh): the only German source with real ratings, so it goes first
    and wins the dedupe. Upvotes grew with the subreddit, so `crowd` is a post's rank among the posts of its year. */
function redditWitze() {
  type Post = { id: string; title: string; selftext: string; score: number; created_utc: number; over_18: boolean; link_flair_text: string | null };
  const posts = [...new Map(readFileSync(src('de/reddit-witze.jsonl'), 'utf8').split('\n').filter(Boolean)
    .map((l) => JSON.parse(l) as Post).map((p) => [p.id, p])).values()]
    .filter((p) => !/^\[(removed|deleted)\]$/.test(p.selftext.trim()) && !/Sammlung|Wettbewerb/.test(p.link_flair_text ?? ''));
  // the last two weeks have not collected their votes yet; the small early years are ranked together
  const newest = Math.max(...posts.map((p) => p.created_utc));
  const year = (p: Post) => Math.max(2021, new Date(p.created_utc * 1000).getUTCFullYear());
  const rated = posts.filter((p) => p.created_utc < newest - 14 * 86400);
  const byYear = new Map<number, number[]>();
  for (const p of rated) byYear.set(year(p), [...(byYear.get(year(p)) ?? []), p.score]);
  for (const v of byYear.values()) v.sort((a, b) => a - b);
  const rank = (p: Post) => { const v = byYear.get(year(p))!; return v.filter((x) => x < p.score).length / v.length; };
  const md = (t: string) => t.replace(/&nbsp;|&#x200B;/g, ' ').replace(/\*\*|__|~~|^#+\s*/gm, '').replace(/\\([-*_>#.!()[\]])/g, '$1')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?![*\w])/g, '$1$2').replace(/^\s*>\s?(?!!)/gm, '').replace(/ {2,}\n/g, '\n');
  const dots = /^\s*(\.{2,}|…)\s*|\s*(\.{2,}|…)\s*$/g;
  function text(p: Post): { setup: string; punchline?: string; hint: string } {
    const title = md(p.title).trim();
    let body = md(p.selftext).trim();
    const hint = 'Titel: ' + title + (p.over_18 ? ' (nsfw)' : '');
    // a spoiler is the punchline
    const spoiler = /^(.*?)>!\s*([\s\S]+?)\s*!<\s*$/s.exec(body);
    let punchline: string | undefined;
    if (spoiler) { body = spoiler[1].trim(); punchline = spoiler[2]; }
    body = body.replace(/>!|!</g, '');
    // the title starts the joke when it runs on ("Kommt ein Mann zum Arzt:", "Treffen sich zwei …") or asks the question
    const runsOn = /[:…?]$|\.\.\.$|,$/.test(title) || /^(Kommt|Treffen|Sitzen|Gehen|Geht|Sagt|Fragt|Was|Wie|Warum|Wieso|Weshalb|Wo|Wer|Welche[rsn]?|Ein|Eine|Zwei|Drei)\b/.test(title);
    const repeats = norm(body).startsWith(norm(title).slice(0, 30));
    let setup = !body ? title : repeats || !runsOn ? body : title.replace(dots, '') + (/^(\.{2,}|…)/.test(body) ? ' ' : '\n') + body.replace(dots, '');
    if (!body && punchline) setup = title;
    if (punchline) return { setup, punchline, hint };
    if (!repeats && runsOn && body && /\?$/.test(title) && body.length < 200 && !body.includes('\n')) return { setup: title, punchline: body, hint };
    return { ...split(setup), hint };
  }
  const ranked = rated.map((p) => ({ p, r: rank(p) })).filter(({ p, r }) => r >= 0.3 && p.score >= 3).sort((a, b) => b.r - a.r);
  take('reddit-witze', ranked, 2200, ({ p, r }) => ({ id: `rw-${p.id}`, source: 'reddit-witze', ...text(p), crowd: r }));
}

/** the text of a Project Gutenberg book (download.sh), without its header, licence and footer (the trademark terms
    only cover the PG edition, not the public-domain text) and without the transcribers' markup for bold, spaced,
    roman and italic type, illustrations and footnote marks */
function gutenberg(n: number, markup = false) {
  const t = readFileSync(src(`pd/${n}.txt`), 'utf8').replace(/\r/g, '');
  const body = t.split(/^\*\*\* START OF TH[EI]S? PROJECT GUTENBERG EBOOK.*$/m)[1].split(/^\*\*\* END OF TH[EI]S? PROJECT GUTENBERG EBOOK/m)[0];
  return markup ? body : unmark(body);
}
const unmark = (t: string) => t.replace(/\[Illustration[^\]]*\]/g, '').replace(/([=+~_$])([^\n=+~_$][^=+~_$]*?)\1/g, '$2');
/** paragraphs (separated by blank lines), each joined into one line */
const paragraphs = (t: string) => t.split(/\n[ \t]*\n/).map((p) => p.split('\n').map((l) => l.trim()).join(' ').trim()).filter(Boolean);
/** a dialogue or anecdote: the last paragraph is the punchline */
const lastIsPunch = (ps: string[]) => ps.length > 1 ? { setup: ps.slice(0, -1).join('\n'), punchline: ps.at(-1) } : split(ps[0] ?? '');
/** a short line on its own, without closing punctuation: the title of a Schwank */
const isTitle = (p: string) => p.length <= 40 && !/[.!?:;,“”"‘’«»–-]$/.test(p) && !/^[„“"‚(]/.test(p) && /^[A-ZÄÖÜ]/.test(p);

/** Roda Roda, 500 Schwänke (1922; Roda Roda died 1945): titled pieces, a title line, then the text */
function rodaRoda() {
  const items: { title: string; ps: string[] }[] = [];
  for (const p of paragraphs(gutenberg(70945))) {
    if (isTitle(p)) items.push({ title: p, ps: [] });
    else items.at(-1)?.ps.push(p);
  }
  take('roda-roda', items.filter((x) => x.ps.length), 700, (x) => ({ id: `rr-${hash(x.title + x.ps.join())}`, source: 'roda-roda',
    hint: 'Titel: ' + x.title, ...lastIsPunch(x.ps) }));
}

/** Felix Schloemp (ed.), Der tolle Koffer (1910s; Schloemp died 1916): titled pieces between asterisks. Verse and
    footnoted pieces are quoted from other authors, so they stay out. */
function tollerKoffer() {
  const chunks = gutenberg(56483).split(/^[ \t]*\*[ \t]*$/m);
  take('toller-koffer', chunks, 400, (c) => {
    if (/\[\d+\]|^ {2,}\S/m.test(c)) return undefined;
    const [title, ...ps] = paragraphs(c);
    if (!title || !isTitle(title) || !ps.length) return undefined;
    return { id: `tk-${hash(title + ps.join())}`, source: 'toller-koffer', hint: 'Titel: ' + title, ...lastIsPunch(ps) };
  });
}

/** Fliegende Blätter (1879–1881, volumes marked public domain): the jokes Claude took from the OCR pages, already
    checked against them (fliegende.ts collect) and committed in data/ */
function fliegendeBlaetter() {
  type Fb = { id: string; page: string; year: number; title?: string; setup: string; punchline?: string };
  const file = root + 'data/fliegende-blaetter.jsonl';
  const items = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Fb) : [];
  take('fliegende-blaetter', items, 5000, (j) => {
    const [volume, page] = j.page.split('/');
    // already split and corrected by the extraction: no split() here
    return { id: j.id, source: 'fliegende-blaetter', ...(j.title ? { hint: 'Titel: ' + j.title } : {}), setup: j.setup, punchline: j.punchline,
      ref: `${volume} (${j.year}), S. ${Number(page)}` };
  });
}

function german() {
  const lines = (f: string) => readFileSync(src('de/' + f), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);

  redditWitze();

  // derphilipp/Flachwitze (GPL-3.0): puns, one per list item in the README
  const flach = readFileSync(src('de/flachwitze.md'), 'utf8').split('## Die Flachwitze')[1].split('\n')
    .filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
  take('flachwitze', flach, 600, (t, i) => ({ id: `fw-${i}`, source: 'flachwitze', hint: 'Flachwitz', ...split(t) }));

  // mfietz/flachwitze: trick questions, anti-jokes, sayings, dialogues, Chuck Norris
  const MFIETZ = [['scherzfragen', 'Scherzfrage', 500], ['anti', 'Antiwitz', 60], ['sprueche', 'Spruch', 110],
    ['gespraeche', 'Dialog', 30], ['chuck-norris', 'Chuck Norris', 60]] as const;
  for (const [f, hint, n] of MFIETZ) take('mfietz-' + f, shuffled(lines(`mfietz-${f}.txt`)), n, (t) =>
    ({ id: `mf-${hash(t)}`, source: 'mfietz', hint, ...split(t) }));

  // JokeAPI, German
  type JokeApi = { id: number; category: string; type: string; joke?: string; setup?: string; delivery?: string; flags: Record<string, boolean> };
  take('jokeapi-de', json<JokeApi[]>('de/jokeapi-de.json'), 60, (j) => j.flags.racist || j.flags.sexist ? undefined : {
    id: `jad-${j.id}`, source: 'jokeapi', hint: j.category + (j.flags.nsfw || j.flags.explicit ? ' (nsfw)' : ''),
    ...(j.type === 'twopart' ? { setup: j.setup!, punchline: j.delivery } : split(j.joke!)),
  });

  // lksmoe/die-witz-maschine (MIT)
  type Wm = { id: string; setup: string; punchline?: string; category?: string };
  take('witzmaschine', json<Wm[]>('de/witzmaschine.json'), 60, (j) => ({ id: `wm-${j.id}`, source: 'witzmaschine', hint: j.category, setup: j.setup, punchline: j.punchline }));

  // tschlumpf/deutsche-Witze: 6,500 classic jokes collected from the web; escaped quotes, some ASCII umlauts
  const classic = json<{ witze: string[] }>('de/tschlumpf.json').witze.map((t) => t.replace(/\\"/g, '"'))
    .filter((t) => !/^[^a-zäöüß]*$/.test(t) && /[.!?"“”)]$/.test(t.trim()));
  take('tschlumpf', shuffled(classic), 1800, (t) => ({ id: `ts-${hash(t)}`, source: 'tschlumpf', ...split(t) }));

  // public domain, last so that the collections above keep their candidates
  rodaRoda();
  tollerKoffer();
  fliegendeBlaetter();
}

/** Edith B. Ordway, The Handbook of Conundrums (1914; Ordway died 1944): the chapters of letter and general
    conundrums, one per paragraph (the earlier chapters are historical, biblical and literary, which have aged worst) */
function conundrums() {
  const book = gutenberg(32898);
  const part = book.slice(book.indexOf('CONUNDRUMS ON THE ALPHABET'), book.indexOf('\nECHOES'));
  const items = paragraphs(part).filter((p) => !/^(CHAPTER|[A-Z ,.'-]+$)/.test(p));
  take('conundrums', items, 2000, (t) => ({ id: `cn-${hash(t)}`, source: 'conundrums', hint: 'conundrum, 1914', ...split(t) }));
}

/** Best Jokes of 1927 (Little Blue Book 869): jokes from college humour magazines, each credited to its magazine
    ("--Life."), between rows of asterisks */
function bestJokes1927() {
  const book = gutenberg(79125, true);
  const body = book.slice(book.lastIndexOf('BEST JOKES OF 1927') + 18, book.indexOf('Transcriber’s note'));
  const chunks = body.split(/^[ \t]*\*(?:[ \t]+\*){4}[ \t]*$/m);
  take('best-jokes-1927', chunks.map((c, i) => [c, i] as const), 400, ([c, i]) => {
    // the magazine, in italics after a double dash at the very end ("--_Columbian\nJester._")
    const m = /--_([^_]+?)\.?_(\s*\([^)]*\))?\.?\s*$/.exec(c.trim());
    const credit = m && (m[1] + (m[2] ?? '')).replace(/\s+/g, ' ').trim();
    // a speaker before a double dash ("Belle--I'm going to …") reads as "Belle: I'm going to …"
    const ps = paragraphs(unmark(m ? c.trim().slice(0, m.index) : c)).map((p) => p.replace(/^([A-Z][\w .’'()]{0,40}?)\s*:?--\s*/, '$1: '));
    if (!ps.length) return undefined;
    return { id: `bj-${i}`, source: 'best-jokes-1927', hint: 'college humour magazine, 1927', ...lastIsPunch(ps), ...(credit ? { credit } : {}) };
  });
}

function english() {
  // JokeAPI (v2.jokeapi.dev): categories incl. Dark and Pun, content flags
  type JokeApi = { id: number; category: string; type: string; joke?: string; setup?: string; delivery?: string; flags: Record<string, boolean> };
  take('jokeapi', json<JokeApi[]>('jokeapi-en.json'), 400, (j) => j.flags.racist || j.flags.sexist ? undefined : {
    id: `ja-${j.id}`, source: 'jokeapi', hint: j.category + (j.flags.nsfw || j.flags.explicit ? ' (nsfw)' : ''),
    ...(j.type === 'twopart' ? { setup: j.setup!, punchline: j.delivery } : split(j.joke!)),
  });

  // Official Joke API (MIT)
  type Official = { type: string; setup: string; punchline: string };
  take('official', json<Official[]>('index.json'), 400, (j, i) => ({ id: `oj-${i}`, source: 'official-joke-api', hint: j.type, setup: j.setup, punchline: j.punchline }));

  // devpun (MIT): programming puns
  type Devpun = { text: string; question?: string; answer?: string };
  take('devpun', json<Devpun[]>('jokes.json'), 60, (j, i) => ({ id: `dp-${i}`, source: 'devpun', hint: 'programming pun', ...(j.question ? { setup: j.question, punchline: j.answer } : split(j.text)) }));

  // icanhazdadjoke
  type Dad = { id: string; joke: string };
  take('dad', shuffled(json<Dad[]>('icanhazdadjoke.json')), 380, (j) => ({ id: `dj-${j.id}`, source: 'icanhazdadjoke', hint: 'dad joke', ...split(j.joke) }));

  // SemEval-2021 Task 7 (HaHackathon): human funniness (0–5) and offensiveness (0–5) ratings
  function csv(text: string): Record<string, string>[] {
    const rows: string[][] = [];
    let row: string[] = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const [head, ...rest] = rows;
    return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
  }
  const sem = csv(readFileSync(src('hahackathon_train.csv'), 'utf8'))
    .filter((r) => r.is_humor === '1' && r.humor_rating && Number(r.offense_rating) < 3)
    .sort((a, b) => Number(b.humor_rating) - Number(a.humor_rating));
  // the best rated half, plus a spread of the rest so the ratings mean something
  const semPick = [...sem.slice(0, 600), ...shuffled(sem.slice(600)).slice(0, 400)];
  take('semeval', semPick, 950, (r) => ({ id: `se-${r.id}`, source: 'semeval2021', ...split(r.text),
    crowd: Number(r.humor_rating) / 4, offense: Number(r.offense_rating) / 5 }));

  // Reddit r/Jokes, top posts by score (title = setup, body = punchline)
  type Reddit = { score: number; jokeText: string };
  const reddit = json<Reddit[]>('reddit-top.json');
  const logMax = Math.log(reddit[0].score), logMin = Math.log(reddit[reddit.length - 1].score);
  take('reddit', reddit, 950, (r, i) => {
    const [title, ...body] = r.jokeText.split('\n');
    const rest = body.join('\n').trim();
    if (!rest) return undefined;
    return { id: `rd-${i}`, source: 'reddit-rjokes', setup: title, punchline: rest,
      crowd: 0.5 + 0.5 * (Math.log(r.score) - logMin) / (logMax - logMin) };
  });

  // Wocka (categories), short ones, spread over the categories
  type Wocka = { id: number; body: string; category: string; title: string };
  const SKIP_WOCKA = new Set(['Yo Momma', 'Yo Mama', 'Redneck', 'Blond', 'Blonde', 'Insults', 'Gross']);
  const wocka = shuffled(json<Wocka[]>('wocka.json').filter((w) => !SKIP_WOCKA.has(w.category) && w.body.length < 300));
  const perCat: Record<string, number> = {};
  take('wocka', wocka, 450, (w) => {
    if ((perCat[w.category] = (perCat[w.category] ?? 0) + 1) > 40) return undefined;
    return { id: `wk-${w.id}`, source: 'wocka', hint: w.category, ...split(w.body) };
  });

  // StupidStuff (rated 1–5 by visitors), the better rated short ones
  type Stupid = { id: number; body: string; category: string; rating: number };
  take('stupidstuff', json<Stupid[]>('stupidstuff.json').filter((s) => s.rating >= 3.5 && s.body.length < 340 && !/Yo Mama|Blonde|Insults/.test(s.category))
    .sort((a, b) => b.rating - a.rating), 250, (s) => ({ id: `ss-${s.id}`, source: 'stupidstuff', hint: s.category, ...split(s.body), crowd: s.rating / 5 }));

  // public domain, last so that the collections above keep their candidates
  conundrums();
  bestJokes1927();
}

if (lang === 'de') german(); else english();

const all = shuffled([...pool.values()], 7);
const out = cacheDir(lang) + 'batches/';
mkdirSync(out, { recursive: true });
const N = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 8);
const size = Math.ceil(all.length / N);
for (let b = 0; b < N; b++) {
  const batch = all.slice(b * size, (b + 1) * size);
  writeFileSync(`${out}batch-${String(b).padStart(2, '0')}.json`, JSON.stringify(batch.map(({ id, setup, punchline, hint }) => ({ id, setup, punchline, hint })), null, 1));
}
writeFileSync(cacheDir(lang) + 'candidates.json', JSON.stringify(all));
console.log(counts, 'total', all.length, 'batches of', size);

// the candidates without a label yet, in batches of their own (new-NN.json), so that a new source needs only its
// own jokes classified
const labelFile = root + `data/labels${lang === 'en' ? '' : '.' + lang}.jsonl`;
const labelled = new Set(readFileSync(labelFile, 'utf8').split('\n').filter((l) => l.trim()).map((l) => (JSON.parse(l) as { id: string }).id));
const fresh = all.filter((c) => !labelled.has(c.id));
const newBatch = Number(process.argv.find((a) => a.startsWith('--new-batch='))?.slice(12) ?? 300);
for (let b = 0; b * newBatch < fresh.length; b++) {
  writeFileSync(`${out}new-${String(b).padStart(2, '0')}.json`, JSON.stringify(fresh.slice(b * newBatch, (b + 1) * newBatch)
    .map(({ id, setup, punchline, hint }) => ({ id, setup, punchline, hint })), null, 1));
}
console.log('unlabelled', fresh.length, 'in', Math.ceil(fresh.length / newBatch), 'new batches');
