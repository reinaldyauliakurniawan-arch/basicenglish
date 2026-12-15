"""Builds data/<level>-phrases.json from tools/phrases/<level>.txt (en|id|ex per line).
A phrase listed in more than one level is kept only in the lowest level."""
import json
from pathlib import Path

HERE = Path(__file__).parent
seen = set()
for lvl in ["a1", "a2", "b1", "b2", "c1", "c2"]:
    items = []
    for n, line in enumerate(open(HERE / "phrases" / f"{lvl}.txt", encoding="utf-8"), 1):
        parts = [p.strip() for p in line.rstrip("\n").split("|")]
        if len(parts) != 3 or not all(parts):
            if line.strip():
                print(f"{lvl}.txt:{n} skipped (need en|id|ex)")
            continue
        en, idn, ex = parts
        if en.lower() in seen:
            continue
        seen.add(en.lower())
        items.append({"en": en, "id": idn, "ex": ex})
    json.dump(items, open(HERE.parent / "data" / f"{lvl}-phrases.json", "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    gap = sum(i["en"].rstrip("?!.").lower() in i["ex"].lower() for i in items)
    print(lvl, len(items), "phrases,", gap, "usable as fill-in-the-gap")
