# Fliegende Blätter: extracting and labelling jokes from OCR pages

Your batch file holds OCR text of pages of the *Fliegende Blätter* (Munich, 1879–1881), each page after a line
`=== <volume>/<page> ===`. The text blocks of a page are in reading order (left column, then right), but an item
can run on across a column or a page, and pages mix jokes with serial stories, poems, picture captions and
advertisements. Read `RUBRIC.md`, `RUBRIC.de.md` and `RUBRIC.old.md` first: everything there applies.

## What to take

Every short, self-contained humorous item that still works as text alone:

- dialogue jokes (`„…“ — „…“`), anecdotes with a punchline, Scherzfragen, short witty exchanges with a title;
- at most about 380 characters, setup and punchline together;
- complete on the pages you have (an item that continues on a page not in your batch is skipped).

Leave out: serial stories and longer narratives, poems and verse (also "Epigramm" in rhyme), captions that
describe or need the picture, riddles and puzzles printed with their solution elsewhere, advertisements, the
table of contents, anything signed with an author's name ("Von …", a name under the piece), and the editors'
notes.

## How to write it down

- **Fix OCR errors only**: misread letters (`cs` → `es`, `lvar` → `war`, `Sic` → `Sie`, `feinen` → `seinen` where
  the sense needs it), words broken over lines (`ver¬\ntheidigte` → `vertheidigte`), stray characters at line
  starts or ends (`|`, `j`, `i`, `(`, `\`), quotation marks in the wrong shape. Then modernise the spelling as
  `RUBRIC.old.md` allows (`daß` → `dass`, `Thür` → `Tür`, `Noth` → `Not`, `—` between speakers kept as ` – `).
  Never change the wording, never shorten, never explain.
- The item's title (the short line above it) goes into `title`. Start the setup with it only when the joke needs
  it, as `RUBRIC.old.md` says.
- Dialogue: one speaker per line; the reveal (usually the last line) is the `punchline`.

## Output

JSON Lines, one line per joke you take (not per page), in page order, to the output file named in your task:

    {"id":"fb-71-050-1","page":"71/050","title":"Neid","setup":"Pfarrer: „Lieber Mann, …“","punchline":"Bauer: „Ja, Herr Pfarrer, …“","s":["dry","story"],"t":["religion"],"q":3,"e":0}

- `id`: `fb-<volume>-<page>-<n>`, n counting the jokes taken from that page from 1 (for an item running over two
  pages, the page it starts on).
- `page`: `<volume>/<page>` as in the `===` line where the item starts.
- `s`, `t`, `q`, `e` as in `RUBRIC.md`, judged as `RUBRIC.old.md` says (a reader today). Take an item even if you
  rate it 1 or 2: the build drops those itself. Leave out items that `RUBRIC.old.md` would drop (`x`); you need
  not list them.

Work through the pages in chunks and write the output file as you go, so nothing is lost. At the end, check the
file: every line valid JSON, ids unique, every `page` one of your batch's pages. Reply with only: pages read,
jokes taken, and anything odd.
