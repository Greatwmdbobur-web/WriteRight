"""Validate lesson YAML files and print word counts of example/model texts.
Usage: python3 -I validate_content.py <content_dir>"""
import sys, re, glob, os, yaml
root = sys.argv[1]
REQ = ["slug","exam","task","unit_code","sort_order","title_en","title_uz","tier","cefr_target","objectives","body","exercises","sources","last_verified_at"]
EX_REQ = ["type","tier","title_en","title_uz","instructions_en","instructions_uz","learning_objective_en","learning_objective_uz","items"]
ERRCAT = {"grammar","article","tense","subject_verb_agreement","word_choice","collocation","preposition","punctuation","spelling","fragment","run_on","awkward_expression","register","word_order","word_form","cohesion","other"}
TIERS = {"foundation","intermediate","upper_intermediate","advanced"}
CEFR = {"below_a1","a1","a2","b1","b2","c1","c2"}
TASKS = {"ielts_t1","ielts_t2","ml_1_1","ml_1_2","ml_2"}
TYPES = {"multiple_choice","drag_drop","sentence_correction","gap_fill","word_formation","paraphrasing","sentence_transformation","paragraph_ordering","error_identification","vocabulary_matching","short_writing","timed_writing"}
def wc(t): return len(re.findall(r"[A-Za-z0-9][A-Za-z0-9'’\-]*", t))
errs = 0
for f in sorted(glob.glob(os.path.join(root, "lessons", "*.yaml"))):
    d = yaml.safe_load(open(f, encoding="utf-8"))
    name = os.path.basename(f)
    if d.get("task") not in TASKS or d.get("tier") not in TIERS: print(f"ERR {name}: bad task/tier"); errs += 1
    for k in REQ:
        if k not in d: print(f"ERR {name}: missing {k}"); errs += 1
    for i, ex in enumerate(d.get("exercises", [])):
        for k in EX_REQ:
            if k not in ex: print(f"ERR {name} ex{i}: missing {k}"); errs += 1
        for c in ex.get("error_categories", []) or []:
            if c not in ERRCAT: print(f"ERR {name} ex{i}: bad error_category {c}"); errs += 1
        if ex.get("tier") not in TIERS: print(f"ERR {name} ex{i}: bad tier"); errs += 1
        if ex.get("cefr_target") and ex["cefr_target"] not in CEFR: print(f"ERR {name} ex{i}: bad cefr"); errs += 1
        if ex.get("type") not in TYPES: print(f"ERR {name} ex{i}: bad type {ex.get('type')}"); errs += 1
        for j, it in enumerate(ex.get("items", [])):
            for k in ("prompt","answer","grading","explanation_en","explanation_uz"):
                if k not in it: print(f"ERR {name} ex{i} item{j}: missing {k}"); errs += 1
            opts = (it.get("prompt") or {}).get("options")
            acc = (it.get("answer") or {}).get("accept")
            if opts and acc and all(isinstance(a, int) for a in acc):
                if any(a >= len(opts) for a in acc): print(f"ERR {name} ex{i} item{j}: answer index out of range"); errs += 1
            order = (it.get("answer") or {}).get("order")
            parts = (it.get("prompt") or {}).get("parts")
            if order is not None and parts is not None and sorted(order) != list(range(len(parts))):
                print(f"ERR {name} ex{i} item{j}: order is not a permutation"); errs += 1
    counts = []
    for b in d.get("body", []):
        if b.get("type") == "example" and b.get("text"):
            counts.append((b.get("level"), wc(b["text"])))
    for ex in d.get("exercises", []):
        for it in ex.get("items", []):
            m = (it.get("answer") or {}).get("model")
            if isinstance(m, str) and len(m) > 120: counts.append(("exercise model", wc(m)))
    for m in d.get("model_answers", []) or []:
        counts.append((m.get("label"), wc(m["text"])))
    print(f"OK  {name}: {len(d.get('body',[]))} blocks, {len(d.get('exercises',[]))} exercises, " + "; ".join(f"{l}={c}w" for l, c in counts))
print("errors:", errs)
sys.exit(1 if errs else 0)
