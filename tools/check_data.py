"""Sanity check for data/*.json. Run: python tools/check_data.py  (exits 1 on problems)"""
import json, sys
from pathlib import Path

bad = 0
for f in sorted((Path(__file__).parent.parent / "data").glob("*.json")):
    items = json.load(open(f, encoding="utf-8"))
    seen = set()
    for i, it in enumerate(items):
        need = ["en", "id"] + (["ex"] if "phrases" in f.name else [])
        if any(not str(it.get(k, "")).strip() for k in need) or it["en"].lower() in seen:
            print(f"{f.name}[{i}] missing field or duplicate: {it}"); bad += 1
        seen.add(it["en"].lower())
    assert len(items) >= 200, f"{f.name} has only {len(items)} items"
    print(f"{f.name}: {len(items)} ok")
sys.exit(1 if bad else 0)
