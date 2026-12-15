"""Builds data/<level>-vocab.json from CEFR-J (A1-B2) + Octanove (C1-C2) + FreeDict eng-ind + Tatoeba.
Run: python tools/build_vocab.py   (needs tools/raw/ files, see README)"""
import bz2, csv, json, re, xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

RAW = Path(__file__).parent / "raw"
OUT = Path(__file__).parent.parent / "data"
NS = {"t": "http://www.tei-c.org/ns/1.0"}
POS_MAP = {"noun": "noun", "verb": "verb", "adjective": "adj", "adverb": "adv", "preposition": "prep",
           "pronoun": "pron", "conjunction": "conj", "determiner": "det", "interjection": "interj",
           "number": "num", "modal auxiliary": "verb", "be-verb": "verb", "do-verb": "verb",
           "have-verb": "verb", "infinitive-to": "prep", "vern": "verb"}

# FreeDict: word -> pos -> [translations]
dic = defaultdict(lambda: defaultdict(list))
for e in ET.parse(RAW / "eng-ind" / "eng-ind.tei").getroot().iter("{%s}entry" % NS["t"]):
    w = e.findtext("t:form/t:orth", "", NS).strip().lower()
    pos = (e.findtext("t:gramGrp/t:pos", "", NS) or "").strip().lower()
    for q in e.iterfind(".//t:cit[@type='trans']/t:quote", NS):
        t = (q.text or "").strip()
        if t and t not in dic[w][pos]:
            dic[w][pos].append(t)

wikt = json.load(open(RAW / "wikt_id.json", encoding="utf-8"))
manual = dict(l.rstrip("\n").split("|", 1) for l in open(Path(__file__).parent / "manual_id.txt", encoding="utf-8")
              if "|" in l and not l.startswith("#"))  # hand-written gaps; "-" = drop
WANT = {"adj": "adjective", "adv": "adverb", "prep": "preposition", "pron": "pronoun",
        "conj": "conjunction", "det": "determiner", "num": "numeral"}

def translate(word, pos):
    if word.lower() in manual:
        return manual[word.lower()]
    ts = []
    for src, key in ((wikt, word), (wikt, word.lower()), (dic, word.lower())):
        senses = src.get(key) or {}
        want = pos if src is wikt else WANT.get(pos, pos)  # wiktextract already uses short pos names
        ts += senses.get(want, []) or [t for v in senses.values() for t in v]
    seen, out = set(), []
    for t in (p.strip() for t in ts for p in t.split(",")):
        if t and t.lower() not in seen and t.lower() != word.lower():
            seen.add(t.lower()); out.append(t)
    return ", ".join(out[:3]) or None

# CEFR-J + Octanove: keep lowest level per headword, merge pos
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
words = {}
for r in [*csv.DictReader(open(RAW / "cefrj.csv", encoding="utf-8")),
          *csv.DictReader(open(RAW / "octanove-c1c2.csv", encoding="utf-8"))]:
    if r["CEFR"] not in LEVELS or not r["headword"].strip():
        continue
    head = r["headword"].split("/")[0].strip()
    pos = POS_MAP.get(r["pos"].strip(), r["pos"].strip())
    k = head.lower()
    if k in words:
        if LEVELS.index(r["CEFR"]) < LEVELS.index(words[k]["lvl"]):
            words[k]["lvl"] = r["CEFR"]
        if pos not in words[k]["pos"]:
            words[k]["pos"].append(pos)
    else:
        words[k] = {"en": head, "pos": [pos], "lvl": r["CEFR"]}

# Tatoeba: shortest natural sentence (5-12 words) per word form
need = set(words)
ex = {}
for line in bz2.open(RAW / "eng.tsv.bz2", "rt", encoding="utf-8"):
    s = line.rstrip("\n").split("\t")[2]
    toks = re.findall(r"[a-z']+", s.lower())
    if not 5 <= len(toks) <= 12 or not s[0].isupper() or s[-1] not in ".?!":
        continue
    score = len(s) + (60 if re.search(r"\b(Tom|Mary|Ziri|Rima|Skura|Sami|Layla|Yanni|Mennad|Baya)\b", s) else 0)  # Tatoeba overuses a few character names
    for t in set(toks) & need:
        if t not in ex or score < ex[t][0]:
            ex[t] = (score, s)

out = {l: [] for l in LEVELS}
missing = defaultdict(int)
for k, w in words.items():
    tr = next(filter(None, (translate(w["en"], p) for p in w["pos"])), None)
    if tr == "-":
        continue
    if not tr:
        missing[w["lvl"]] += 1
        continue
    item = {"en": w["en"], "pos": ", ".join(w["pos"]), "id": tr}
    if k in ex:
        item["ex"] = ex[k][1]
    out[w["lvl"]].append(item)

OUT.mkdir(exist_ok=True)
for l, items in out.items():
    json.dump(items, open(OUT / f"{l.lower()}-vocab.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(l, len(items), "kept,", missing[l], "no translation,", sum("ex" in i for i in items), "with example")
