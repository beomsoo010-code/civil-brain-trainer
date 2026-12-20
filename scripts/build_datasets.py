#!/usr/bin/env python3
"""Master dataset builder & cross-reference integrity verifier for CIVIL CORTEX."""
import json
import os
import random
import re

ROOT = "/home/antigravity/civil-brain-trainer"
SCRIPTS = os.path.join(ROOT, "scripts")

# Fix JS-style true/false if present in gen_reversals.py
rev_path = os.path.join(SCRIPTS, "gen_reversals.py")
with open(rev_path, "r", encoding="utf-8") as f:
  rev_src = f.read()
if '"isNoise": false' in rev_src or '"isNoise": true' in rev_src or '"finalOutcome": true' in rev_src:
  rev_src = re.sub(r'\btrue\b', 'True', rev_src)
  rev_src = re.sub(r'\bfalse\b', 'False', rev_src)
  with open(rev_path, "w", encoding="utf-8") as f:
    f.write(rev_src)

import sys
sys.path.insert(0, SCRIPTS)

from gen_principles import PRINCIPLES
from gen_battles_1 import BATTLES_PART1
from gen_battles_2 import BATTLES_PART2
from gen_reversals import REVERSALS
from gen_traps import TRAPS
from gen_feynman import FEYNMAN_ITEMS

# Deterministically shuffle stage options in BATTLES so correct answer is distributed across 0..3
battles_out = []
ans_hist = {0: 0, 1: 0, 2: 0, 3: 0}
for b in BATTLES_PART1 + BATTLES_PART2:
  b_copy = json.loads(json.dumps(b))
  for st_key in ("stage1", "stage2", "stage3"):
    st = b_copy[st_key]
    rng = random.Random(f"{b_copy['id']}-{st_key}-civil-cortex")
    opts = list(enumerate(st["options"]))
    rng.shuffle(opts)
    new_opts = []
    new_ans = 0
    for new_idx, (old_idx, txt) in enumerate(opts):
      new_opts.append(txt)
      if old_idx == st["answer"]:
        new_ans = new_idx
    st["options"] = new_opts
    st["answer"] = new_ans
    ans_hist[new_ans] += 1
  battles_out.append(b_copy)

DATA_DIR = os.path.join(ROOT, "data")
with open(os.path.join(DATA_DIR, "principles.json"), "w", encoding="utf-8") as f:
  json.dump(PRINCIPLES, f, ensure_ascii=False, indent=2)
with open(os.path.join(DATA_DIR, "battles.json"), "w", encoding="utf-8") as f:
  json.dump(battles_out, f, ensure_ascii=False, indent=2)
with open(os.path.join(DATA_DIR, "reversals.json"), "w", encoding="utf-8") as f:
  json.dump(REVERSALS, f, ensure_ascii=False, indent=2)
with open(os.path.join(DATA_DIR, "traps.json"), "w", encoding="utf-8") as f:
  json.dump(TRAPS, f, ensure_ascii=False, indent=2)
with open(os.path.join(DATA_DIR, "feynman.json"), "w", encoding="utf-8") as f:
  json.dump(FEYNMAN_ITEMS, f, ensure_ascii=False, indent=2)

# Verify against articles.json & principles.json
articles = json.load(open(os.path.join(DATA_DIR, "articles.json"), encoding="utf-8"))
art_ids = {a["id"] for a in articles}
p_ids = {p["id"] for p in PRINCIPLES}

missing_arts = []
missing_ps = []

for ds_name, items in [
  ("principles", PRINCIPLES),
  ("battles", battles_out),
  ("reversals", REVERSALS),
  ("traps", TRAPS),
  ("feynman", FEYNMAN_ITEMS),
]:
  seen = set()
  for it in items:
    assert it["id"] not in seen, f"Duplicate ID {it['id']} in {ds_name}"
    seen.add(it["id"])
    for aid in it.get("articles", []):
      if aid not in art_ids:
        missing_arts.append((ds_name, it["id"], aid))
    for pid in it.get("principles", []) + it.get("links", []):
      if pid not in p_ids:
        missing_ps.append((ds_name, it["id"], pid))

print("Summary:")
print(f"  articles.json   : {len(articles)}")
print(f"  principles.json : {len(PRINCIPLES)}")
print(f"  battles.json    : {len(battles_out)} (stage answer distribution: {ans_hist})")
print(f"  reversals.json  : {len(REVERSALS)} ({sum(len(r['clues']) for r in REVERSALS)} clues)")
print(f"  traps.json      : {len(TRAPS)} (True={sum(1 for t in TRAPS if t['answer'])}, False={sum(1 for t in TRAPS if not t['answer'])})")
print(f"  feynman.json    : {len(FEYNMAN_ITEMS)}")
print("Missing article refs:", missing_arts)
print("Missing principle refs:", missing_ps)
assert not missing_arts, f"Missing article IDs: {missing_arts}"
assert not missing_ps, f"Missing principle IDs: {missing_ps}"
print("ALL DATASET INTEGRITY CHECKS PASSED!")
