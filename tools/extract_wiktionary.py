"""Reads the kaikki.org English Wiktionary dump and keeps Indonesian translations for
CEFR-J + Octanove C1/C2 headwords, main sense first. Output: raw/wikt_id.json  {word: {pos: [translations]}}
Download first: curl -L -o tools/raw/en.jsonl.gz https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz"""
import csv, gzip, json
from collections import Counter
from pathlib import Path

RAW = Path(__file__).parent / "raw"
need = set()
for r in [*csv.DictReader(open(RAW / "cefrj.csv", encoding="utf-8")),
          *csv.DictReader(open(RAW / "octanove-c1c2.csv", encoding="utf-8"))]:
    for v in r["headword"].split("/"):
        need.update((v.strip(), v.strip().lower()))

out = {}
for line in gzip.open(RAW / "en.jsonl.gz", "rt", encoding="utf-8"):
    if '"code": "id"' not in line:  # cheap prefilter
        continue
    e = json.loads(line)
    if e.get("word") not in need:
        continue
    tr = e.get("translations", []) + [t for s in e.get("senses", []) for t in s.get("translations", [])]
    # the main sense is the one translated into the most languages
    weight = Counter(t.get("sense", "") for t in tr)
    ids = sorted((t for t in tr if t.get("code") == "id" and t.get("word")), key=lambda t: -weight[t.get("sense", "")])
    ts = out.setdefault(e["word"], {}).setdefault(e.get("pos", ""), [])
    ts += [t["word"] for t in ids if t["word"] not in ts]

out = {w: {p: v for p, v in ps.items() if v} for w, ps in out.items()}
out = {w: ps for w, ps in out.items() if ps}
json.dump(out, open(RAW / "wikt_id.json", "w", encoding="utf-8"), ensure_ascii=False)
print(len(out), "words with Indonesian translations")
