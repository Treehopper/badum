import { decodeVector } from './vectors';

/** A collection jokes come from: a book, a website, a dataset. */
export interface JokeSource {
  id: string;
  /** the collection's or the book's title */
  name: string;
  /** its author or editor */
  author?: string;
  /** a book's year */
  year?: number;
  url: string;
  license: string;
}

/** A joke pack as built by tools/build-jokes/assemble.ts: the core pack built into the app
    (public/jokes.en.json, public/jokes.de.json), or a pack added in Settings (lib/packs.ts). */
export interface JokePool {
  /** core-en, extra-de, …; packs without one get one from their name when added */
  id?: string;
  name?: string;
  /** core: built into the app; pack: added by the user */
  kind?: 'core' | 'pack';
  version: string;
  lang?: 'en' | 'de';
  /** the terms in a few words, for a pack's row in Settings ("personal use only"); else its sources' licences */
  licence?: string;
  /** the basis of the jokes' content vectors (tools/build-jokes/embed.ts): packs mix vectors only of the same basis */
  vb?: string;
  styles: string[];
  topics: string[];
  sources: JokeSource[];
  jokes: PackedJoke[];
  /** jokes dropped as duplicates → the joke that stayed: a rating of the one counts for the other */
  aliases?: Record<string, string>;
}

/** A pack in a catalog (packs/index.json, served next to the app by the local server, see vite.config.ts) */
export interface PackEntry {
  /** the pack's file, relative to the catalog */
  file: string;
  id: string;
  name: string;
  lang: string;
  version: string;
  jokes: number;
  licence: string;
}

/** One joke in jokes.json: short keys keep the file small. */
export interface PackedJoke {
  /** id, stable across rebuilds */
  i: string;
  /** setup (or the whole joke) */
  s: string;
  /** punchline, revealed by a tap */
  p?: string;
  /** style indices into `styles`, most defining first */
  y: number[];
  /** topic indices into `topics` */
  t: number[];
  /** prior quality 0–1 (crowd rating where the source has one, blended with the classifier's estimate) */
  q: number;
  /** edginess: 0 clean, 1 adult, 2 explicit or shock */
  e: 0 | 1 | 2;
  /** source index into `sources` */
  o: number;
  /** who this joke is credited to, where the source names someone per joke (a magazine in an anthology) */
  a?: string;
  /** where in the source it is: a magazine's volume, year and page ("71 (1879), S. 50") */
  r?: string;
  /** content vector (lib/vectors.ts), base64 */
  v?: string;
}

export interface Joke {
  id: string;
  setup: string;
  punchline?: string;
  styles: string[];
  topics: string[];
  quality: number;
  edge: 0 | 1 | 2;
  source: string;
  /** who wrote it and where it is from, for the credit under the card */
  credit?: { by?: string; from: string; year?: number; ref?: string };
  /** what the joke is about and how it works, as DIMS numbers in standard deviations (lib/vectors.ts) */
  vec?: number[];
}

/** 2 = made me laugh out loud, 1 = funny, 0 = not funny / not for me, -1 = didn't get it (no signal; comes back once) */
export type Verdict = 2 | 1 | 0 | -1;

export interface Rating {
  id: string;
  verdict: Verdict;
  /** ISO time */
  at: string;
  /** given when the joke came back (a replayed laugh, a second try): a didn't-get-it then doesn't come back again */
  again?: boolean;
}

/** The colour themes, in Settings' order (app.css has the originals, themes.css the rest). 'auto' follows the device. */
export const THEMES = {
  light: ['bubblegum', 'pinklemonade', 'sky', 'lagoon', 'coral', 'grape', 'cottoncandy', 'comic', 'tangerine', 'confetti'],
  dark: ['midnight', 'neon', 'velvet', 'arcade', 'lateshow', 'deepsea', 'synthwave', 'spotlight', 'lava', 'graphite'],
  original: ['friendly', 'auto', 'light', 'dark', 'black'],
} as const;

export interface Settings {
  /** the jokes' language, and the interface's */
  lang: 'en' | 'de';
  /** the edgiest jokes shown: 0 clean only, 1 adult, 2 anything */
  maxEdge: 0 | 1 | 2;
  /** explore: mostly learn (Thompson sampling); best: show what the model predicts you like most */
  mode: 'explore' | 'best';
  theme: (typeof THEMES)[keyof typeof THEMES][number];
  hints: boolean;
  haptics: boolean;
  /** styles and topics the user left out: a joke with any of them never comes up */
  hidden: { styles: string[]; topics: string[] };
  /** show who wrote each joke and where it is from, under the card */
  credits: boolean;
}

export const DEFAULT_SETTINGS: Settings = { lang: 'en', maxEdge: 1, mode: 'explore', theme: 'neon', hints: true, haptics: true,
  hidden: { styles: [], topics: [] }, credits: false };

export function unpack(pool: JokePool): Joke[] {
  return pool.jokes.map((j) => {
    const src = pool.sources[j.o];
    return {
      id: j.i,
      setup: j.s,
      punchline: j.p,
      styles: j.y.map((k) => pool.styles[k]),
      topics: j.t.map((k) => pool.topics[k]),
      quality: j.q,
      edge: j.e,
      source: src?.id ?? '',
      // a joke's own credit (a magazine in an anthology); otherwise a book's author. A collection's maintainer
      // (a website, a dataset) did not write its jokes, so a collection is credited by its name alone
      credit: { by: j.a ?? (src?.year ? src.author : undefined), from: src?.name ?? '', year: src?.year, ...(j.r ? { ref: j.r } : {}) },
      vec: j.v ? decodeVector(j.v) : undefined,
    };
  });
}
