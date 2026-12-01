# Joke content

The joke texts are **not** covered by LICENSE.md. They belong to their authors or are in the public domain, and
come from the collections below, each under its own terms. They are split into two packs:

- **Core pack**, built into the app and committed (`public/jokes.en.json`, `public/jokes.de.json`): only
  collections free for any use, commercial included (MIT, public domain).
- **Extra pack**, not committed (`packs/`, see `.gitignore`): everything else, for personal use only. Users add
  it themselves in Settings › Joke packs; the app does not ship or offer it outside the local server.

The derived data in `data/` (styles, topics, quality estimates, duplicate verdicts, content vectors) holds joke ids
and labels, and is covered by LICENSE.md. Its only joke text is corrected wording of core-pack jokes; the
corrections of extra-pack jokes are kept in `packs/label-text*.jsonl`, which is not committed.

| Collection | Language | Terms as found (2026-12) | Use |
|---|---|---|---|
| [The Handbook of Conundrums](https://www.gutenberg.org/ebooks/32898), Edith B. Ordway, 1914 | EN | public domain (author died 1944) | any; core pack |
| [Best Jokes of 1927](https://www.gutenberg.org/ebooks/79125), ed. Aubrey C. Roselle, 1928 | EN | public domain (anonymous magazine contributions from 1927; each joke credited to its magazine) | any; core pack |
| [500 Schwänke](https://www.gutenberg.org/ebooks/70945), Roda Roda, 1922 | DE | public domain (author died 1945) | any; core pack |
| [Fliegende Blätter](https://digi.ub.uni-heidelberg.de/diglit/fb71), volumes 71–74, 1879–1881 | DE | public domain (Heidelberg University Library marks these volumes with the Public Domain Mark; unsigned items only) | any; core pack; credit "Universitätsbibliothek Heidelberg" for the scans |
| [Der tolle Koffer](https://www.gutenberg.org/ebooks/56483), Felix Schloemp, 1910 | DE | public domain (editor died 1916; quoted verse left out) | any; core pack |
| [devpun](https://github.com/elijahmanor/devpun) | EN | MIT, (c) 2013 Elijah Manor | any, with notice; core pack |
| [Official Joke API](https://github.com/15Dkatz/official_joke_api) | EN | MIT, (c) 2022 David Katz | any, with notice; core pack |
| [Die Witz-Maschine](https://github.com/lksmoe/die-witz-maschine) | DE | MIT, (c) 2026 Die Witz-Maschine contributors | any, with notice; core pack |
| [JokeAPI](https://v2.jokeapi.dev) | EN, DE | code MIT; no terms for the submitted jokes | non-commercial; ask before commercial use |
| [icanhazdadjoke](https://icanhazdadjoke.com) | EN | no terms stated | non-commercial; ask before commercial use |
| [flachwitze (mfietz)](https://github.com/mfietz/flachwitze) | DE | CC BY-NC 4.0 | non-commercial, with attribution |
| [Flachwitze (derphilipp)](https://github.com/derphilipp/Flachwitze) | DE | GPL-3.0 | under GPL-3.0 |
| [SemEval-2021 Task 7](https://huggingface.co/datasets/hfht/SemEval-2021-Task-7-Jokes) | EN | no licence; research dataset | research and personal use |
| [r/Jokes](https://huggingface.co/datasets/SeppeV/filtered-1M-reddit-jokes) | EN | Reddit content; posts belong to their authors | personal use |
| [r/Witze](https://www.reddit.com/r/Witze/) | DE | Reddit content; posts belong to their authors | personal use |
| [deutsche-Witze (tschlumpf)](https://github.com/tschlumpf/deutsche-Witze) | DE | no licence | personal use |
| [Wocka](https://github.com/taivop/joke-dataset), [StupidStuff](https://github.com/taivop/joke-dataset) | EN | research use; wocka.com forbids redistribution | personal use |

The public-domain texts come from Project Gutenberg without its header, licence and trademark, which cover only
its own edition. Aubrey C. Roselle's death year is not confirmed; the selection is used in part, and each joke is
an anonymous contribution of 1927 credited to its magazine. A commercial build of Badum ships only the core pack.

If you are an author or rights holder and want a joke removed, open an issue.
