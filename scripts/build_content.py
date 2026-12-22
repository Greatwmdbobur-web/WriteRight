"""Build the curriculum seed SQL (and a normalised JSON copy) from the YAML content.

Usage: python3 -I build_content.py <content_dir> <out_sql> [<out_json>] [<out_rows_json>]

- Uzbek text fields are normalised: o' -> o‘, g' -> g‘, any other ' -> ʼ,
  except inside «...» (English quoted inside Uzbek text stays as written).
- IDs are deterministic (uuid5), so the seed can be re-run: rows are upserted.
- Everything is loaded with status 'in_review'; a teacher publishes it in the CMS.
"""
import sys, os, re, glob, json, uuid, yaml

NS = uuid.UUID("6f1c2a8e-3b7d-4c55-9a1e-2d8f0b7c4e91")
def uid(*parts): return str(uuid.uuid5(NS, "/".join(str(p) for p in parts)))

APOS = "'"
UZ_HINT = re.compile(r"(?i)(?<![a-z])(?:[a-z]*[og]'(?!clock)[a-z]+|fe'l|va|bilan|uchun|kerak|emas|yoki|qiling|yozing|ayting|qanday|nima|siz|men)(?![a-z])")
def _apos(seg):
    out = []
    for i, ch in enumerate(seg):
        if ch == APOS:
            prev = seg[i - 1] if i else ""
            out.append("\u2018" if prev in "oOgG" else "\u02bc")
        else:
            out.append(ch)
    return "".join(out)
def norm_uz(text):
    """Uzbek text: normalise apostrophes. Inside «...» only when the quoted part is Uzbek
    (English quoted in Uzbek text keeps its ordinary apostrophes)."""
    parts = re.split(r"(«[^«»]*»)", text)
    return "".join(_apos(p) if not p.startswith("«") or UZ_HINT.search(p) else p for p in parts)

def is_uz_key(k): return k == "uz" or k.endswith("_uz")
def normalise(node, uz=False):
    if isinstance(node, dict):
        return {k: normalise(v, uz or is_uz_key(k)) for k, v in node.items()}
    if isinstance(node, list):
        return [normalise(v, uz) for v in node]
    if isinstance(node, str) and uz:
        return norm_uz(node)
    return node

def q(v):
    if v is None: return "null"
    if isinstance(v, bool): return "true" if v else "false"
    if isinstance(v, (int, float)): return str(v)
    return "'" + str(v).replace("'", "''") + "'"
def qj(v): return q(json.dumps(v, ensure_ascii=False)) + "::jsonb"
def qarr(v, typ): return q("{" + ",".join('"' + x.replace('"', '\\"') + '"' for x in (v or [])) + "}") + f"::{typ}[]"

def alt_text(v):
    head = f"{v['title']}. Fictional data."
    if v.get("stages"):
        return head + " Stages: " + "; ".join(f"{st['n']}. {st['label']}" for st in v["stages"]) + "."
    if v.get("maps"):
        return head + " " + " ".join(f"{m['year']}: " + "; ".join(m["features"]) + "." for m in v["maps"])
    if v.get("parts"):
        return head + " " + " ".join(alt_text(dict(p, title=p["title"])) for p in v["parts"])
    series = "; ".join(f"{s['name']}: {', '.join(str(x) for x in s['values'])}" for s in v.get("series", []))
    axis = ", ".join(str(x) for x in v.get("x", v.get("categories", [])))
    return f"{head} Categories or years: {axis}. {series}."

SCALE = {"ielts_t1": "ielts_band_0_9", "ielts_t2": "ielts_band_0_9", "ml_1_1": "ml_task_0_5", "ml_1_2": "ml_task_0_5", "ml_2": "ml_task_0_6"}

def main(root, out_sql, out_json=None, out_rows=None):
    lessons = []
    for f in sorted(glob.glob(os.path.join(root, "lessons", "*.yaml"))):
        lessons.append(normalise(yaml.safe_load(open(f, encoding="utf-8"))))
    iq = normalise(yaml.safe_load(open(os.path.join(root, "questions", "ielts-questions.yaml"), encoding="utf-8")))
    mq = normalise(yaml.safe_load(open(os.path.join(root, "questions", "multilevel-sets.yaml"), encoding="utf-8")))

    questions = []   # dicts with all columns
    def addq(set_code, exam, task, spec, qtype, topic, cefr, ins_en, ins_uz, input_text=None, req=None, visual=None, alt=None, minutes=None):
        questions.append(dict(id=uid("question", set_code, task), set_code=set_code, exam=exam, task=task, spec_version=spec,
            question_type=qtype, topic=topic, cefr_target=cefr, tier="intermediate", instruction_en=ins_en, instruction_uz=ins_uz,
            input_text=input_text, required_points=req or [], visual=visual, visual_alt_text_en=alt, time_limit_minutes=minutes))
    for t in iq["task1"]:
        v = dict(t["visual"]); v["key_features"] = t.get("key_features", [])
        alt = alt_text(v)
        addq(t["set_code"], "ielts_academic", "ielts_t1", "ielts-wbd-2023-05", t["question_type"], t["topic"], "b2",
             t["instruction_en"], t["instruction_uz"], visual=v, alt=alt, minutes=20)
    for t in iq["task2"]:
        addq(t["set_code"], "ielts_academic", "ielts_t2", "ielts-wbd-2023-05", t["question_type"], t["topic"], "b2",
             t["instruction_en"], t["instruction_uz"], req=t.get("required_points"), minutes=40)
    for s in mq["part1_sets"]:
        inp = s["context_en"] + "\n\n" + s["input_text"].strip()
        for key, task, qtype, cefr in (("task_1_1", "ml_1_1", "informal_email", "b1"), ("task_1_2", "ml_1_2", "formal_email", "b2")):
            t = s[key]
            addq(s["set_code"], "multilevel", task, "uzbmb-2025-10", qtype, s["topic"], cefr,
                 t["instruction_en"], t["instruction_uz"], input_text=inp, req=t.get("required_points"))
    for t in mq["part2_prompts"]:
        addq(t["set_code"], "multilevel", "ml_2", "uzbmb-2025-10", t["question_type"], t["topic"], "c1",
             t["instruction_en"], t["instruction_uz"], req=t.get("required_points"), minutes=35)
    qindex = {(x["set_code"], x["task"]): x["id"] for x in questions}
    qby_set = {}
    for x in questions: qby_set.setdefault(x["set_code"], []).append(x)

    rows = {"questions": [], "lessons": [], "exercises": [], "exercise_items": [], "exercise_item_keys": [], "model_answers": []}
    L = ["-- Generated by scripts/build_content.py. Do not edit by hand; edit the YAML and rebuild.",
         "-- Loads the Phase 2 curriculum with status 'in_review'. Safe to re-run (upserts).",
         "begin;", ""]
    for x in questions:
        cols = ["id","exam","task","spec_version","question_type","topic","cefr_target","tier","set_code","instruction_en","instruction_uz",
                "input_text","required_points","visual","visual_alt_text_en","time_limit_minutes","originality_note","status"]
        vals = [q(x["id"]), q(x["exam"]), q(x["task"]), q(x["spec_version"]), q(x["question_type"]), q(x["topic"]), q(x["cefr_target"]),
                q(x["tier"]), q(x["set_code"]), q(x["instruction_en"]), q(x["instruction_uz"]), q(x["input_text"]), qj(x["required_points"]),
                qj(x["visual"]) if x["visual"] is not None else "null", q(x["visual_alt_text_en"]), q(x["time_limit_minutes"]),
                q("original; Task 1 data fictional" if x["task"] == "ielts_t1" else "original"), q("in_review")]
        rows["questions"].append({c: x[c] for c in cols if c in x} | {"originality_note": "original; Task 1 data fictional" if x["task"] == "ielts_t1" else "original", "status": "in_review"})
        upd = ", ".join(f"{c} = excluded.{c}" for c in cols[1:])
        L.append(f"insert into public.questions ({', '.join(cols)}) values ({', '.join(vals)})\n  on conflict (id) do update set {upd}, updated_at = now();")
    L.append("")
    stats = dict(lessons=0, exercises=0, items=0, model_answers=0, questions=len(questions))
    model_rows = []
    for d in lessons:
        lid = uid("lesson", d["slug"])
        cols = ["id","slug","exam","task","unit_code","sort_order","title_en","title_uz","question_type","tier","cefr_target","objectives",
                "body","estimated_minutes","spec_version","sources","last_verified_at","status"]
        vals = [q(lid), q(d["slug"]), q(d["exam"]), q(d["task"]), q(d["unit_code"]), q(d["sort_order"]), q(d["title_en"]), q(d["title_uz"]),
                q(d.get("question_type")), q(d["tier"]), q(d.get("cefr_target")), qj(d["objectives"]), qj(d["body"]),
                q(d.get("estimated_minutes", 10)), q(d.get("spec_version")), qj(d["sources"]), q(str(d["last_verified_at"])), q("in_review")]
        rows["lessons"].append({"id": lid, "slug": d["slug"], "exam": d["exam"], "task": d["task"], "unit_code": d["unit_code"], "sort_order": d["sort_order"],
            "title_en": d["title_en"], "title_uz": d["title_uz"], "question_type": d.get("question_type"), "tier": d["tier"], "cefr_target": d.get("cefr_target"),
            "objectives": d["objectives"], "body": d["body"], "estimated_minutes": d.get("estimated_minutes", 10), "spec_version": d.get("spec_version"),
            "sources": d["sources"], "last_verified_at": str(d["last_verified_at"]), "status": "in_review"})
        upd = ", ".join(f"{c} = excluded.{c}" for c in cols[2:])
        L.append(f"insert into public.lessons ({', '.join(cols)}) values ({', '.join(vals)})\n  on conflict (slug) do update set {upd}, version = public.lessons.version + 1, updated_at = now();")
        stats["lessons"] += 1
        for ei, ex in enumerate(d["exercises"]):
            eid = uid("exercise", d["slug"], ei)
            cols = ["id","lesson_id","exam","task","type","tier","cefr_target","skill_tags","error_categories","title_en","title_uz",
                    "instructions_en","instructions_uz","learning_objective_en","learning_objective_uz","time_limit_seconds","status"]
            vals = [q(eid), q(lid), q(d["exam"]), q(d["task"]), q(ex["type"]), q(ex["tier"]), q(ex.get("cefr_target")),
                    qarr(ex.get("skill_tags"), "text"), qarr(ex.get("error_categories"), "public.error_category"),
                    q(ex["title_en"]), q(ex["title_uz"]), q(ex["instructions_en"]), q(ex["instructions_uz"]),
                    q(ex["learning_objective_en"]), q(ex["learning_objective_uz"]), q(ex.get("time_limit_seconds")), q("in_review")]
            rows["exercises"].append({"id": eid, "lesson_id": lid, "exam": d["exam"], "task": d["task"], "type": ex["type"], "tier": ex["tier"],
                "cefr_target": ex.get("cefr_target"), "skill_tags": ex.get("skill_tags") or [], "error_categories": ex.get("error_categories") or [],
                "title_en": ex["title_en"], "title_uz": ex["title_uz"], "instructions_en": ex["instructions_en"], "instructions_uz": ex["instructions_uz"],
                "learning_objective_en": ex["learning_objective_en"], "learning_objective_uz": ex["learning_objective_uz"],
                "time_limit_seconds": ex.get("time_limit_seconds"), "status": "in_review"})
            upd = ", ".join(f"{c} = excluded.{c}" for c in cols[1:])
            L.append(f"insert into public.exercises ({', '.join(cols)}) values ({', '.join(vals)})\n  on conflict (id) do update set {upd}, updated_at = now();")
            L.append(f"delete from public.exercise_items where exercise_id = {q(eid)} and position >= {len(ex['items'])};")
            stats["exercises"] += 1
            for ii, it in enumerate(ex["items"]):
                iid = uid("item", d["slug"], ei, ii)
                pts = 1 if it["grading"] != "ai_rubric" else 5
                rows["exercise_items"].append({"id": iid, "exercise_id": eid, "position": ii, "prompt": it["prompt"], "max_points": pts})
                rows["exercise_item_keys"].append({"item_id": iid, "answer": it["answer"], "explanation_en": it["explanation_en"], "explanation_uz": it["explanation_uz"], "grading": it["grading"]})
                L.append(f"insert into public.exercise_items (id, exercise_id, position, prompt, max_points) values ({q(iid)}, {q(eid)}, {ii}, {qj(it['prompt'])}, {pts})\n"
                         f"  on conflict (id) do update set prompt = excluded.prompt, max_points = excluded.max_points;")
                L.append(f"insert into public.exercise_item_keys (item_id, answer, explanation_en, explanation_uz, grading) values ({q(iid)}, {qj(it['answer'])}, {q(it['explanation_en'])}, {q(it['explanation_uz'])}, {q(it['grading'])})\n"
                         f"  on conflict (item_id) do update set answer = excluded.answer, explanation_en = excluded.explanation_en, explanation_uz = excluded.explanation_uz, grading = excluded.grading;")
                stats["items"] += 1
                # writing tasks with a question and a full model answer become model_answers rows
                pr, an = it.get("prompt") or {}, it.get("answer") or {}
                if ex["type"] in ("timed_writing", "short_writing") and pr.get("question_set") and isinstance(an.get("model"), str):
                    task = pr.get("task") or d["task"]
                    qid = qindex.get((pr["question_set"], task))
                    if qid and len(an["model"].split()) >= 40:
                        model_rows.append((uid("model", d["slug"], ei, ii), qid, task, an["model"], ex["title_en"], ex["title_uz"], it["explanation_en"], it["explanation_uz"]))
        L.append("")
    for mid, qid, task, text, ten, tuz, xen, xuz in model_rows:
        rows["model_answers"].append({"id": mid, "question_id": qid, "label": "Teaching model: " + ten, "estimated_score": None, "score_scale": SCALE[task],
            "text": text, "explanation_en": xen, "explanation_uz": xuz, "disclaimer_shown": True, "status": "in_review"})
        L.append("insert into public.model_answers (id, question_id, label, estimated_score, score_scale, text, explanation_en, explanation_uz, disclaimer_shown, status) values "
                 f"({q(mid)}, {q(qid)}, {q('Teaching model: ' + ten)}, null, {q(SCALE[task])}, {q(text)}, {q(xen)}, {q(xuz)}, true, 'in_review')\n"
                 f"  on conflict (id) do update set text = excluded.text, label = excluded.label, explanation_en = excluded.explanation_en, explanation_uz = excluded.explanation_uz;")
        stats["model_answers"] += 1
    L += ["", "commit;", ""]
    open(out_sql, "w", encoding="utf-8").write("\n".join(L))
    if out_json:
        json.dump({"lessons": lessons, "questions": questions}, open(out_json, "w", encoding="utf-8"), ensure_ascii=False, indent=1, default=str)
    if out_rows:
        json.dump(rows, open(out_rows, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), default=str)
    print(json.dumps(stats))

if __name__ == "__main__":
    main(*sys.argv[1:])
