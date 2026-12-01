# Fliegende Blätter (Munich, 1845–1944), digitised with OCR by Heidelberg University Library. Downloads the OCR text
# of the volumes given (default 71–74, 1879–1881) into .cache/src/fb/<volume>/<page>.txt, one text block per
# paragraph, the page's two columns in reading order. Only volumes 1–74 (up to 1881): Heidelberg marks those with
# the Public Domain Mark and the later ones "In Copyright". Run with python3 -I from the repository root.
import json, os, sys, time, urllib.request, re
import xml.etree.ElementTree as ET

OAI = 'https://digi.ub.uni-heidelberg.de/cgi-bin/digioai.cgi?verb=GetRecord&metadataPrefix=mets&identifier=oai:digi.ub.uni-heidelberg.de:'
IIIF = 'https://digi.ub.uni-heidelberg.de/diglit/iiif/fb{}/manifest.json'
UA = {'User-Agent': 'Badum joke dataset build (public-domain volumes, slow)'}
volumes = [int(v) for v in sys.argv[1:]] or [71, 72, 73, 74]
assert all(1 <= v <= 74 for v in volumes), 'only volumes 1–74 are marked public domain'

def get(url, tries=5):
    for a in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except Exception: time.sleep(3 + 5 * a)
    raise SystemExit('failed: ' + url)

def text(xml):
    root = ET.fromstring(xml)
    page = next(e for e in root.iter() if e.tag.endswith('Page'))
    mid = int(page.get('WIDTH', '2400')) / 2
    blocks = []
    for b in root.iter():
        if not b.tag.endswith('TextBlock'): continue
        lines = [' '.join(s.get('CONTENT') for s in l if s.tag.endswith('String') and s.get('CONTENT')) for l in b if l.tag.endswith('TextLine')]
        t = '\n'.join(x for x in lines if x).strip()
        if not t: continue
        x, y, w = int(b.get('HPOS')), int(b.get('VPOS')), int(b.get('WIDTH'))
        # a block over both columns (a title, a picture's caption) reads before the columns below it
        col = -1 if w > mid * 1.2 else (0 if x + w / 2 < mid else 1)
        blocks.append((y if col == -1 else 0, col, y, t))
    blocks.sort(key=lambda b: (b[1] != -1, b[1], b[2]))
    return '\n\n'.join(b[3] for b in blocks)

for v in volumes:
    manifest = json.loads(get(IIIF.format(v)))
    assert 'publicdomain/mark' in manifest.get('license', ''), f'volume {v} is not marked public domain'
    meta = {m['label']: m['value'] for m in manifest.get('metadata', [])}
    oai = re.search(r'diglit\.(\d+)', str(meta.get('Identifier (DOI)'))).group(1)
    pages = re.findall(r"get_ocr\.cgi\?src=fb\d+%2F([^'\"]+)", get(OAI + oai).decode())
    out = f'.cache/src/fb/{v}'
    os.makedirs(out, exist_ok=True)
    json.dump({'volume': v, 'date': meta.get('Date'), 'license': manifest['license']}, open(out + '/volume.json', 'w'), ensure_ascii=False)
    for p in pages:
        f = f'{out}/{p}.txt'
        if os.path.exists(f): continue
        open(f, 'w').write(text(get(f'https://digi.ub.uni-heidelberg.de/cgi-bin/get_ocr.cgi?src=fb{v}%2F{p}')))
        time.sleep(0.4)
    print(v, meta.get('Date'), len(pages), 'pages')
