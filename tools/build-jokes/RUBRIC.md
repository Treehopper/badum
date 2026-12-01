# Joke classification rubric

You label English jokes for a swipe app that learns a person's sense of humour. Every joke in your batch file
gets exactly one output line. Judge each joke yourself; `hint` is the source's own category and may be wrong.

## Output

A JSON Lines file (one JSON object per line, no array, no prose), in the same order as the input:

    {"id":"se-29","s":["dry","oneliner"],"t":["family"],"q":3,"e":0}

Fields:

- `id` — copied from the input.
- `s` — styles, 1 to 3, most defining first, from this list only:
  - `pun` — hinges on wordplay: double meaning, homophone, sound-alike ("I'll beheading there shortly").
  - `dad` — clean, groan-worthy, family-friendly, usually a Q/A pun a dad would tell. Use together with `pun` when both fit.
  - `oneliner` — a single short sentence or two with no setup/punchline dialogue.
  - `dark` — gets its laugh from death, disease, tragedy, violence, disability or other grim taboo.
  - `dry` — deadpan, understated, sarcastic or ironic delivery.
  - `anti` — anti-joke: the punchline is disappointingly literal or subverts the joke format itself.
  - `absurd` — surreal, nonsensical, silly logic.
  - `observational` — a recognisable truth about everyday life.
  - `story` — a narrative with characters and a reveal at the end (several sentences or dialogue).
  - `clever` — witty misdirection, logic twist, satisfying "aha".
  - `nerdy` — needs insider knowledge: programming, maths, science, grammar.
  - `formula` — a classic template: knock-knock, light bulb, "walks into a bar", "what's the difference".
  - `dirty` — sexual innuendo or explicit sexual content.
  - `insult` — a put-down of a person or group (lawyers, blondes, nationalities, spouses…).
- `t` — topics, 0 to 3, from this list only: `animals`, `work`, `family`, `relationships`, `food`, `tech`, `science`,
  `medicine`, `law`, `religion`, `politics`, `sports`, `school`, `drinking`, `death`, `aging`, `money`, `arts`
  (music, film, books, celebrities), `history`, `holidays`, `travel` (cars, planes, places), `language` (words,
  grammar, spelling), `military`, `nationalities`, `body` (toilets, bodily functions, looks).
- `q` — your honest funniness estimate for a broad adult audience, 1 (groan without the charm) to 5 (genuinely
  great). Use the full range; most jokes are 2–3.
- `e` — edginess: 0 = clean enough for a family dinner, 1 = adult themes / mild innuendo / mild swearing,
  2 = explicit sex, strong slurs-free offensiveness, or shock humour.
- `x` — set `"x":true` (and omit nothing else) to DROP the joke when any of these holds: it is hateful toward a
  group (racism, homophobia, misogyny, transphobia, ableism as the whole point); it is a slur; it is not a joke
  (a list title, a fragment, a rant, meta Reddit text); it only works with an image or formatting that is lost;
  it is broken or truncated; it depends on a news event or person most people no longer know; or it is a
  near-duplicate of another joke in your batch (keep the better one).
- `setup` / `punchline` — ONLY when the existing split is wrong or missing and the joke has a clear reveal:
  give both fields, copying the original words exactly (you may fix an obvious typo, missing line break or
  "Q:"/"A:" prefix, never rephrase). A one-liner with no reveal keeps `setup` only and needs no fields.

## Process

Read the batch file, then work through ALL entries in chunks of about 60, appending each chunk's lines to your
output file (write the file after the first chunk, then rewrite it with all lines so far each time, or append),
so nothing is lost. Do not skip entries and do not stop early. At the end, check the output has exactly one line
per input id (e.g. with a short script) and fix any gaps. Reply with only: the number of lines written, how many
were dropped, and anything odd you noticed.
