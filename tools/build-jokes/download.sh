#!/bin/sh
# Downloads the joke sources into .cache/src (not committed). Then:
#   npm run jokes:candidates   → .cache/candidates.json and .cache/batches/batch-NN.json (German: .cache/de/…)
#   (classify the batches into .cache/labels/batch-NN.jsonl, rubric: tools/build-jokes/RUBRIC.md, + RUBRIC.de.md)
#   npm run jokes:assemble     → data/labels.jsonl, data/labels.de.jsonl (committed), public/jokes.{en,de}.json
set -e
cd "$(dirname "$0")/../.."
mkdir -p .cache/src && cd .cache/src
gh='https://raw.githubusercontent.com'
curl -sfLO $gh/taivop/joke-dataset/master/stupidstuff.json
curl -sfLO $gh/taivop/joke-dataset/master/wocka.json
curl -sfL $gh/15Dkatz/official_joke_api/master/jokes/index.json -o index.json
curl -sfL $gh/elijahmanor/devpun/master/jokes.json -o jokes.json
curl -sfLO https://huggingface.co/datasets/hfht/SemEval-2021-Task-7-Jokes/resolve/main/hahackathon_train.csv
python3 -I - <<'PY'
import json, time, urllib.request
def get(url, headers={}):
    for a in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60))
        except Exception: time.sleep(3 + a * 5)
    raise SystemExit('failed: ' + url)
# JokeAPI, English
out = []
for s in range(0, 319, 10):
    d = get(f'https://v2.jokeapi.dev/joke/Any?idRange={s}-{min(s + 9, 318)}&amount=10&lang=en')
    out += d.get('jokes', [d] if 'id' in d else []); time.sleep(0.6)
json.dump(sorted({j['id']: j for j in out}.values(), key=lambda j: j['id']), open('jokeapi-en.json', 'w'))
# icanhazdadjoke
out, p = [], 1
while True:
    d = get(f'https://icanhazdadjoke.com/search?limit=30&page={p}', {'Accept': 'application/json', 'User-Agent': 'laughprint dataset build'})
    out += d['results']
    if p >= d['total_pages']: break
    p += 1; time.sleep(0.4)
json.dump(out, open('icanhazdadjoke.json', 'w'))
# r/Jokes top posts (sorted by score)
out = []
for off in range(0, 5000, 100):
    out += [r['row'] for r in get(f'https://datasets-server.huggingface.co/rows?dataset=SeppeV/filtered-1M-reddit-jokes&config=default&split=train&offset={off}&length=100')['rows']]
    time.sleep(0.3)
json.dump(out, open('reddit-top.json', 'w'))
PY
# German
mkdir -p de
curl -sfL $gh/derphilipp/Flachwitze/HEAD/README.md -o de/flachwitze.md
for f in scherzfragen anti sprueche gespraeche chuck-norris; do curl -sfL $gh/mfietz/flachwitze/HEAD/assets/$f.txt -o de/mfietz-$f.txt; done
curl -sfL $gh/tschlumpf/deutsche-Witze/HEAD/witze.json -o de/tschlumpf.json
curl -sfL $gh/lksmoe/die-witz-maschine/HEAD/backend/app/data/jokes.json -o de/witzmaschine.json
python3 -I - <<'PY'
import json, time, urllib.request
out = []
for s in range(0, 36, 10):
    d = json.load(urllib.request.urlopen(f'https://v2.jokeapi.dev/joke/Any?idRange={s}-{min(s + 9, 35)}&amount=10&lang=de', timeout=60))
    out += d.get('jokes', [d] if 'id' in d else []); time.sleep(0.6)
json.dump(sorted({j['id']: j for j in out}.values(), key=lambda j: j['id']), open('de/jokeapi-de.json', 'w'), ensure_ascii=False)
PY
# r/Witze with vote scores, from the Arctic Shift Reddit archive (Reddit itself blocks scripts); paged by date, slowly
python3 - <<'PY'
import json, subprocess, time
out, before, fails = {}, None, 0
while fails < 8:
    url = ('https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=Witze&limit=100&sort=desc'
           '&fields=id,title,selftext,score,created_utc,over_18,num_comments,link_flair_text,author') + (f'&before={before}' if before else '')
    try: data = json.loads(subprocess.run(['curl', '-s', '-m', '90', url], capture_output=True, text=True).stdout).get('data')
    except ValueError: data = None
    if data is None: fails += 1; time.sleep(10 * fails); continue
    if not data: break
    fails = 0
    for p in data: out[p['id']] = p
    before = data[-1]['created_utc']
    time.sleep(2)
with open('de/reddit-witze.jsonl', 'w') as f:
    for p in out.values(): f.write(json.dumps(p, ensure_ascii=False) + '\n')
print(len(out), 'r/Witze posts')
PY

# public-domain books from Project Gutenberg (gutenberg.org itself often refuses scripts; pglaf.org is its own mirror):
# The Handbook of Conundrums (Ordway 1914), Best Jokes of 1927, 500 Schwänke (Roda Roda 1922), Der tolle Koffer (Schloemp)
mkdir -p pd
for n in 32898 79125 70945 56483; do
  [ -s pd/$n.txt ] || curl -sfL https://gutenberg.pglaf.org/cache/epub/$n/pg$n.txt -o pd/$n.txt || curl -sfL https://www.gutenberg.org/cache/epub/$n/pg$n.txt -o pd/$n.txt
done

# Fliegende Blätter 1879–1881, OCR from Heidelberg University Library (volumes marked public domain); then
#   node tools/build-jokes/fliegende.ts batches, extract (RUBRIC.fb.md), node tools/build-jokes/fliegende.ts collect
cd ../.. && python3 -I tools/build-jokes/fliegende.py 71 72 73 74 && cd .cache/src

ls -la . de pd
