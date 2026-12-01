# Badum

(Called Laughprint until November 2026: the database, the backup format and the local CA keep that name, so
existing ratings and backups still work.)

The icon: a laughing snare drum, one stick on the drum (“ba-dum”) and one on the cymbal (“tss”).
`public/favicon.svg` is its source; `npm run icons` renders the home-screen icons and splash screens from it.

A PWA for the iPhone 15 (and any phone) that learns your taste in jokes, in English or German (chosen at the
start, switchable in Settings; the interface follows). One joke per card: tap for the punchline, then swipe.
Opened in a browser, it starts with how to install it to the home screen for that platform (the Share steps on
iPhone and iPad, the browser's own Install button or menu steps in Chrome and Edge, File › Add to Dock in Safari on
a Mac); Settings keeps the same steps. The installed app opens straight on the intro.

| Gesture | Meaning |
|---|---|
| tap | reveal the punchline |
| → | funny |
| ← | not funny, not for me |
| ↑ | laughed out loud (counts double) |
| ↓ | didn't get it (no signal; the joke comes back once, a few days later) |

There are no buttons under the card: the card is the control (the arrow keys and Space work too). Undo appears
below the card for a few seconds. Each language has its own pool and its own learned taste.
**Your taste** shows the learned profile in words and as bars per style and topic, plus your favourites, and a
**taste card**: an image of your top styles, topics, the joke that got you and your numbers, to share (the share
sheet on iPhone and Android, a download elsewhere);
**All ratings** lets you change any verdict.

Built like Chapter 0 (a sibling project): Svelte 5 + Vite + vite-plugin-pwa, its Pointer Events swipe recogniser
(axis lock, velocity commit, iOS edge guard), safe areas, a translucent status bar, iPhone 15 splash screens, a
manifest injected by a head script, IndexedDB with persistent storage, and offline use via a precached service worker.

## Run it

```sh
npm install
npx playwright install webkit chromium   # once, for the e2e tests and icon rendering

npm test             # unit tests (model, picker, profile)
npm run check        # svelte-check
npm run dev          # http://localhost:5173 (also on your LAN)
npm run build && npm run preview
npm run e2e          # Playwright: iPhone 15 (WebKit) + @android subset (Pixel 7)
SHOTS=/some/dir npx playwright test screens --project iphone-15   # screenshots for review
npm run icons        # re-render icons and splash screens from public/favicon.svg
```

As with Chapter 0, installing to the home screen needs HTTPS: deploy (`.github/workflows/pages.yml` →
GitHub Pages, `BASE_PATH=/<repo>/`), or serve it from this Mac over the home network (below).

### On the iPhone over Wi-Fi

```sh
tools/local-https.sh                       # once, and again when the Mac's IP changes
npm run build && npm run preview           # https://<Mac>.local:4173/ and https://<IP>:4173/
```

`local-https.sh` makes a private certificate authority (`.cache/certs/ca.*`, stays on the Mac) and a certificate
for the Mac's `.local` name and IPs. The iPhone trusts it after one setup:

1. In Safari open `https://<Mac>.local:4173/ca.crt`. Tap through the warning (Show Details › visit this website),
   then Allow the download.
2. Settings › General › VPN & Device Management (or "Profile Downloaded" at the top of Settings) › Install.
3. Settings › General › About › Certificate Trust Settings › switch on *Laughprint local CA*.
4. Open `https://<Mac>.local:4173/` (typed by hand, nothing after the `/`, see the gist on browser controls),
   Share › Add to Home Screen with *Open as Web App* on.

With the certificate trusted, the service worker runs: the app works offline, so the Mac only needs to be on for
the first visit and for updates. `NO_HTTPS=1` serves plain HTTP (the e2e tests do).

## How it learns

`src/lib/model.ts` is a Bayesian probit regression (the AdPredictor update). Each joke is a bundle of
features: its styles, topics, edginess, length, setup/punchline vs one-liner, a prior-quality bucket, and its
**content vector**: 16 numbers for what the joke is about and how it works (see the pipeline below), so jokes alike
in content move together where styles can't tell them apart. Each feature weight has a mean and a variance, and
every swipe updates them in closed form. In a simulation with users who like jokes similar to a few favourites, the
vector raised the share of jokes that land after 100 swipes from 64% to 72%; for users whose taste is all styles it
made no real difference. A ↑ counts as two "funny"
updates. Replaying the stored ratings rebuilds the same model, so Undo and re-rating are exact.

`src/lib/picker.ts`:
- **The tour (first swipes):** one well-rated joke of each style that hasn't come up yet, until all 14 have.
- **Learn my taste (default):** Thompson sampling. It draws the weights from the posterior, narrowed to 40% of its
  spread, and shows the best-scoring unseen joke. On a quarter of the swipes it deliberately shows the style or topic
  with the fewest verdicts instead (until each has three), so kinds you haven't rated get a real try. In simulations
  with the real pool, that gave 3–4 more of the 39 kinds a fair try in the first 100 swipes at no measurable cost.
- **Just make me laugh:** the highest predicted probability.
- **Both modes:** a small penalty for styles just shown keeps the deck varied, and the content level filters by edginess.
  Styles and topics you crossed out (on the intro or in Settings › Kinds of jokes) never come up: a joke with any of
  them is left out.
- **Jokes that come back:** on about one swipe in twelve, a joke you laughed out loud at at least two weeks ago, or
  one you didn't get, once, after three days. The card says so ("You laughed at this before", "Second try").
  Once everything has been seen, these are all that is left.

## The jokes

The jokes come in **packs**, so the app can be sold without jokes it may not sell:

- **The core pack** is built into the app: `public/jokes.en.json` (860 jokes) and `public/jokes.de.json` (1,137).
  It holds only collections free for any use, commercial included: MIT-licensed collections and public-domain
  books. A test (`tools/build-jokes/pool.test.ts`) fails if anything else gets in.
- **The extra pack**, `packs/extra.en.json` (2,639) and `packs/extra.de.json` (1,986), holds everything else:
  Reddit, joke websites, research datasets. Their terms allow personal use at most, so `packs/` is not
  committed (`.gitignore`). This Mac's dev and preview servers serve it at `<base>packs/` (`vite.config.ts`),
  and Settings › Joke packs offers it from `packs/index.json`; GitHub Pages and a store build have no such
  list, so nothing is offered there.

Settings › Joke packs adds a pack from that list, from a link or from a file; a pack can be switched off,
updated from its link or removed (`src/lib/packs.ts`). A pack lives in IndexedDB, so it works offline. Joke ids
are global: a pack never repeats a joke the app already has, and a joke's ratings follow it into whichever pack
it comes, so switching a pack off hides its ratings and switching it back on restores them. A backup stores the
packs' links, and a restore fetches them again. Start over keeps the packs.

Every joke keeps its origin: its collection (with the book's author and year) and, where the source names one
per joke, its own credit (the magazine each joke of *Best Jokes of 1927* comes from). Settings › About lists the
collections with their authors and licences; **Show who wrote each joke** (off by default) puts the credit under
the card, for example "Arizona Kitty Kat · Best Jokes of 1927 (1928)" or "Roda Roda · 500 Schwänke (1922)". A
collection's maintainer did not write its jokes, so a website or dataset is credited by its name alone.

| Collection | Pack | Notes |
|---|---|---|
| [The Handbook of Conundrums](https://www.gutenberg.org/ebooks/32898), Edith B. Ordway (1914) | core EN | riddles; public domain (Ordway died 1944) |
| [Best Jokes of 1927](https://www.gutenberg.org/ebooks/79125), ed. Aubrey C. Roselle (1928) | core EN | college humour magazines, each joke credited to its magazine; public domain |
| Official Joke API, devpun | core EN | MIT |
| [500 Schwänke](https://www.gutenberg.org/ebooks/70945), Roda Roda (1922) | core DE | public domain (Roda Roda died 1945) |
| [Der tolle Koffer](https://www.gutenberg.org/ebooks/56483), Felix Schloemp (1910) | core DE | public domain (Schloemp died 1916); the verse and quoted pieces stay out |
| [Fliegende Blätter](https://digi.ub.uni-heidelberg.de/diglit/fb71), volumes 71–74 (1879–1881) | core DE | Heidelberg's OCR, the jokes taken out and corrected by Claude (`RUBRIC.fb.md`, `fliegende.ts`); unsigned items only; Heidelberg marks volumes up to 74 public domain, later ones "In Copyright" |
| Die Witz-Maschine | core DE | MIT |
| SemEval-2021 Task 7, r/Jokes, StupidStuff, Wocka, JokeAPI, icanhazdadjoke | extra EN | human or crowd ratings where there are any |
| r/Witze (via Arctic Shift), deutsche-Witze, Flachwitze, flachwitze (mfietz), JokeAPI | extra DE | |

The public-domain books are old, so they were labelled with `RUBRIC.old.md` on top: judged as a reader today,
without stereotypes, dialect, puns on dead words or jokes that need a footnote, spelling modernised but never the
wording; only jokes rated 3 of 5 or better stay. Of 1,133 conundrums, 235 made it; of 315 jokes of 1927, 216; of
Roda Roda's Schwänke, 258; of the Koffer, 74; of the 891 items Claude took from 832 pages of the
*Fliegende Blätter*, 778. The texts come from Project Gutenberg without its header and
licence (its trademark terms cover only its own edition), via `download.sh`.

The *Fliegende Blätter* come as OCR of magazine pages, where jokes run across columns between serial stories,
poems and captions, so no script can cut them out. `fliegende.py` downloads the text of volumes 71–74 from
Heidelberg (it refuses any volume not marked public domain); `fliegende.ts batches` groups the pages; Claude takes
the jokes out of each batch and labels them in one pass (`RUBRIC.fb.md`), fixing OCR errors and spelling but never
the wording; and `fliegende.ts collect` keeps only jokes whose words are on their page, writing them to the
committed `data/fliegende-blaetter.jsonl` (public domain). Each keeps its volume, year and page, shown in its
credit: "Fliegende Blätter 71 (1879), S. 50".

r/Witze is the only German source with ratings, so it leads. Its upvotes grew with the subreddit, so a post's crowd
score is its rank among the posts of its year (the last two weeks are left out, their votes are not in yet); the top
62% by that rank were labelled, and the title goes to the labeller as a hint, since some jokes need it. The unrated
collections felt flat next to it: of those, only jokes the classifier rated 4 of 5 or better stay.

Everything was labelled with the same rubric plus `RUBRIC.de.md` (umlaut and spacing repairs, German formats,
Blondinen/Ostfriesen rules). The labels dropped Blondinen jokes whose only point is that women are stupid, dated
politicians, requests and collections, and jokes that need their missing title; German hard filters drop slurs,
Nazi jokes, anything sexual with children and the "Poles steal cars" stereotype; and a pool-wide check drops jokes
that share nearly all their words with a better-rated one (Reddit reposts).

The pipeline is in `tools/build-jokes/`:

1. `download.sh` fetches the sources into `.cache/src`.
2. `candidates.ts` cleans and dedupes them, keeps texts up to 380 characters, and picks a balanced pool
   of candidates. It normalises each source's own rating to 0–1. Candidates without a label yet also go into
   `batches/new-NN.json`, so a new source needs only its own jokes classified.
3. Classification: each candidate was labelled against `RUBRIC.md`, in 8 parallel batches with Claude. The
   labels are 14 styles, 25 topics, a 1–5 funniness estimate and an edginess level 0–2. The classifier also
   dropped hateful, broken, non-joke and dated entries and near-duplicates (370), and fixed 58 setup/punchline
   splits. The labels are committed in `data/labels.jsonl`, so a rebuild does not need this step; corrected
   wording of extra-pack jokes is joke text, so it goes to `packs/label-text.jsonl` instead (not committed).
4. `assemble.ts` merges everything and writes the core pack to `public/` and the extra pack to `packs/`
   (both deduplicated together; of the same joke in both, the core pack's copy stays). Hard filters run on top of the labels: no slurs, and nothing sexual
   involving minors, whatever the label says (37 more dropped). Prior quality is the crowd rating blended
   50/50 with the classifier's estimate where the source has one, otherwise the estimate alone.
   English "Q: … A: …" jokes get the answer on the back; lists of several Q/A jokes in one entry are dropped.
5. Duplicates: the same joke told again with other names or words. `similar.ts` lines up the words of every
   likely pair (a name swapped throughout counts as the same) and also compares the punchlines alone.
   Near-verbatim copies go without asking; Claude judged the other pairs "same joke or only the same
   template", and the verdicts are committed in `data/dupes.jsonl` and `data/dupes.de.jsonl`. Of each
   group of the same joke the best-rated one stays (221 English and 127 German duplicates removed).
   New jokes that form unjudged pairs are listed in `.cache/[de/]dupe-pairs.json` by `assemble.ts`.
6. Content vectors: `embed.ts --lang=en|de` embeds every joke of both packs with a multilingual sentence model
   (paraphrase-multilingual-MiniLM-L12-v2, run locally with Transformers.js, about a minute per language) and keeps
   the 16 directions in which the pool's jokes differ most (PCA), one signed byte each. They are committed in
   `data/vectors.en.json` and `data/vectors.de.json`; run `assemble.ts` again afterwards to attach them. A joke
   without a vector still works, on its styles and topics alone.

Styles: pun, dad, one-liner, dark, dry, anti-joke, absurd, observational, story, clever, nerdy, classic
format, dirty, put-down. Content levels, English with both packs: clean (2,607), adult (+678), anything (+214).

## File formats

All files are UTF-8 JSON. The TypeScript types are in `src/lib/types.ts`.

### Joke pack: `public/jokes.<lang>.json`, `packs/*.json`

The core pack and every added pack share one format. Short keys keep the files small.

```json
{
  "id": "extra-en", "name": "Jokes from the internet", "kind": "pack", "version": "2026-12-01", "lang": "en",
  "licence": "personal use only", "vb": "en-2026-12-01",
  "styles": ["pun", "dad", "oneliner", "…"],
  "topics": ["animals", "work", "…"],
  "sources": [{ "id": "best-jokes-1927", "name": "Best Jokes of 1927", "author": "Aubrey C. Roselle (ed.)",
                "year": 1928, "url": "https://www.gutenberg.org/ebooks/79125", "license": "public domain" }],
  "jokes": [{ "i": "bj-163", "s": "Long Suffering Tailor: You recently inherited money. Why not pay me what you owe me?",
              "p": "His Client: I wouldn’t like people to think that inheriting money has changed my habits.",
              "y": [4, 9], "t": [16], "q": 0.75, "e": 0, "o": 0, "a": "Answers", "v": "NQYT3C/m7Qa/3TbJ78r/7Q==" }],
  "aliases": { "ja-222": "oj-34" }
}
```

| Field | Meaning |
|---|---|
| `id` | The pack's id. When a pack is added, its id is cleaned to `a-z0-9-`. Adding a pack with the same id replaces it (an update). |
| `name` | Shown in Settings › Joke packs. |
| `kind` | `core` for the pack built into the app, `pack` for any other. The app refuses to add a `core` pack. |
| `version` | Shown in Settings › About. |
| `lang` | `en` or `de`. A pack is used only with jokes in its language. |
| `licence` | Optional. The terms in a few words, shown on the pack's row. Without it, the row lists the sources' licences. |
| `vb` | Optional. The basis of the content vectors (see vectors below). A pack's vectors are used only if its `vb` matches the core pack's; otherwise its jokes go by styles and topics alone. |
| `styles`, `topics` | The names the jokes' indices refer to. On merging they are matched by name; a pack's unknown names are dropped. The known ones are listed under *The jokes*. |
| `sources` | The collections. `name` is the book or collection, `author` its author or editor, and `year` a book's year. `license` is shown in Settings › About. |
| `aliases` | Jokes dropped as duplicates, each pointing to the joke that stayed. A rating of the dropped joke counts for the one that stayed. |

Each joke:

| Key | Meaning |
|---|---|
| `i` | Id, global and stable. A joke keeps it in whichever pack it comes, and the ratings are keyed by it. The prefix names the source (`bj-`, `fb-`, `rw-`, …). A pack's joke whose id the app already has is skipped. |
| `s` | The setup, or the whole joke. Line breaks are kept. |
| `p` | Optional. The punchline, revealed by a tap. |
| `y` | Style indices into `styles`, most defining first, 1 to 3. A joke left with no known style after merging is dropped. |
| `t` | Topic indices into `topics`, 0 to 3. |
| `q` | The prior quality, 0–1: a crowd rating blended with the classifier's estimate, or the estimate alone. |
| `e` | Edginess: 0 clean, 1 adult, 2 explicit or shock. |
| `o` | The source's index into `sources`. |
| `a` | Optional. The joke's own credit, where the source names one per joke (a magazine in *Best Jokes of 1927*). |
| `r` | Optional. Where in the source the joke is, e.g. `"71 (1879), S. 50"` for a magazine's volume, year and page. |
| `v` | Optional. The content vector: 16 signed bytes, base64. Each byte divided by 32 is the joke's position on one of the 16 axes, in standard deviations. |

A third-party pack needs only `name`, `version`, `lang`, `styles`, `topics`, `sources` and `jokes` with `i`, `s`,
`y`, `t` and `o`. A missing `q` counts as 0.5. A missing or unknown `e` counts as 2, so the joke only shows at the
most permissive content level. Give the ids a prefix of the pack's own, so they never
collide with the app's.

### Pack list: `packs/index.json`

The packs this Mac's server offers, written by `assemble.ts`:

```json
[{ "file": "extra.en.json", "id": "extra-en", "name": "Jokes from the internet", "lang": "en", "version": "2026-12-01", "jokes": 2639, "licence": "personal use only" }]
```

`file` is relative to the list.

### Build data in `data/` (committed)

| File | One line or entry | Format |
|---|---|---|
| `labels.jsonl`, `labels.de.jsonl` | the classifier's verdict on a candidate (rules: `RUBRIC*.md`) | `{"id","s":[styles],"t":[topics],"q":1–5,"e":0–2}`. A dropped joke has `{"id","x":true}`. Corrected wording comes as `"setup"`/`"punchline"`, but only for core-pack jokes; that of extra-pack jokes is in `packs/label-text*.jsonl`, which is not committed and has the same keys. |
| `dupes.jsonl`, `dupes.de.jsonl` | Claude's verdict on a likely duplicate pair | `{"a":id,"b":id,"same":true\|false}` |
| `vectors.en.json`, `vectors.de.json` | the content vectors (`embed.ts`) | `{"model","basis","dims":16,"scale":32,"vectors":{id: base64}}`. `basis` becomes the packs' `vb`; re-embedding makes a new one. |
| `fliegende-blaetter.jsonl` | a joke taken from a *Fliegende Blätter* page and checked against it (`fliegende.ts collect`) | `{"id":"fb-71-005-1","page":"71/005","year":1879,"title","setup","punchline"}` |

### Backup: `badum-<date>.json`

Written by Settings › Save a backup, read by Restore a backup:

```json
{ "app": "laughprint", "version": 1, "exportedAt": "2026-12-01T10:00:00.000Z",
  "settings": { "lang": "en", "maxEdge": 1, "mode": "explore", "theme": "neon", "hints": true, "haptics": true,
                "hidden": { "styles": [], "topics": [] }, "credits": false },
  "packs": [{ "id": "extra-en", "url": "http://my-mac.local:4173/packs/extra.en.json", "enabled": true }],
  "ratings": [{ "id": "bj-163", "verdict": 2, "at": "2026-12-01T09:58:00.000Z" }] }
```

- **`app`** keeps the app's first name, so that old backups still restore.
- **`verdict`**: 2 = laughed out loud, 1 = funny, 0 = not funny / not for me, -1 = didn't get it.
- **`again: true`** marks a rating given when the joke came back.
- **Settings:** a restore keeps only the settings it understands.
- **Packs:** a restore fetches the backup's packs from their links again; a pack added from a file has no link, so it isn't in the backup.
- **Ratings** cover all languages. Ratings of jokes the app doesn't have are kept, and count again once their pack is added.

## Licence

The code, icons and the derived data in `data/` are under the [PolyForm Noncommercial License 1.0.0](LICENSE.md):
free for personal, hobby, research and educational use; commercial use needs a separate licence (ask). Third-party
software is listed in [NOTICE.md](NOTICE.md). The jokes are not covered by that licence: they belong to their
authors, and [CONTENT.md](CONTENT.md) lists each collection's terms (also shown in Settings › About). Contributions:
[CONTRIBUTING.md](CONTRIBUTING.md).

## Not done / next

- Not tested on a physical iPhone yet.
- A "more like this" view of jokes near your favourites (the content vectors make it cheap).
- A daily deck as a paid feature: a set of 15 or so of the best jokes for you each day, then "come back tomorrow",
  instead of the endless stack. It stretches the pool over months and makes a habit of it.
- More dry, absurd and anti-jokes. The pool leans towards puns and dad jokes because the open sources do.
