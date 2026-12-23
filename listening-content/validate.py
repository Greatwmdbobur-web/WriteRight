"""Checks Listening Academy lesson source files (listening-content/lessons/*.json).

Usage: python3 -I listening-content/validate.py [file ...]   (default: all lessons)
Prints one line per problem; exit code 1 if any ERROR.
"""
import json, os, re, sys, glob

LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
CONTENT = ["conversation", "interview", "story", "podcast", "news", "documentary", "lecture", "debate", "monologue", "dictation", "exam"]
ACCENTS = ["british", "american", "mixed"]
CATS = ["everyday-english", "conversations", "short-stories", "interesting-facts", "science-technology", "psychology", "education",
        "history", "geography", "nature-environment", "culture-traditions", "travel", "health-lifestyle", "business-english", "news",
        "interviews", "podcasts", "documentaries", "academic-lectures", "debates", "ielts", "cambridge", "american-english",
        "british-english", "international-accents"]
VOICES = {"af_heart", "af_alloy", "af_aoede", "af_bella", "af_jessica", "af_kore", "af_nicole", "af_nova", "af_river", "af_sarah", "af_sky",
          "am_adam", "am_echo", "am_eric", "am_fenrir", "am_liam", "am_michael", "am_onyx", "am_puck",
          "bf_alice", "bf_emma", "bf_isabella", "bf_lily", "bm_daniel", "bm_fable", "bm_george", "bm_lewis"}
TYPES = ["multiple_choice", "true_false_not_given", "gap_fill", "sentence_completion", "note_completion", "summary_completion",
         "matching_speakers", "matching_information", "matching_headings", "short_answer", "dictation", "ordering",
         "speaker_attitude", "number_recognition", "multiple_matching"]
GAP = {"gap_fill", "sentence_completion", "note_completion", "summary_completion"}
MATCH = {"matching_speakers", "matching_information", "matching_headings", "speaker_attitude", "multiple_matching"}
# words spoken per lesson (rough guide from the speaking rate used for each level)
WORDS = {"A1": (90, 230), "A2": (140, 340), "B1": (230, 560), "B2": (380, 820), "C1": (520, 1150), "C2": (650, 1450)}

errors = 0


def err(f, msg):
    global errors
    errors += 1
    print(f"ERROR {os.path.basename(f)}: {msg}")


def warn(f, msg):
    print(f"warn  {os.path.basename(f)}: {msg}")


def norm(s):
    return re.sub(r"[^a-z0-9£$%.:' -]", " ", s.lower())


def check(f, slugs):
    try:
        L = json.load(open(f, encoding="utf-8"))
    except Exception as e:
        return err(f, f"not valid JSON: {e}")
    for k in ["slug", "title", "summary", "level", "content_type", "accent", "difficulty", "categories", "speakers", "settings",
              "pre_listening", "lines", "questions", "vocab", "post_listening"]:
        if k not in L:
            err(f, f"missing key {k}")
    if errors and any(k not in L for k in ["slug", "level", "lines", "questions", "speakers"]):
        return
    if L["slug"] + ".json" != os.path.basename(f):
        err(f, "file name must be <slug>.json")
    if not re.fullmatch(r"[a-c][12]-[a-z0-9-]{3,60}", L["slug"]):
        err(f, "slug must look like b1-some-topic")
    if L["slug"] in slugs:
        err(f, f"duplicate slug {L['slug']}")
    slugs.add(L["slug"])
    if L["level"] not in LEVELS or not L["slug"].startswith(L["level"].lower() + "-"):
        err(f, "level must match slug prefix")
    if L["content_type"] not in CONTENT:
        err(f, f"bad content_type {L['content_type']}")
    if L["accent"] not in ACCENTS:
        err(f, "accent must be british, american or mixed (only those voices exist)")
    if not isinstance(L["difficulty"], int) or not 1 <= L["difficulty"] <= 5:
        err(f, "difficulty must be 1-5")
    for c in L["categories"]:
        if c not in CATS:
            err(f, f"unknown category {c}")
    if not 1 <= len(L["categories"]) <= 4:
        err(f, "1-4 categories")
    ids = set()
    accents = set()
    for s in L["speakers"]:
        if s.get("voice") not in VOICES:
            err(f, f"unknown voice {s.get('voice')}")
        else:
            accents.add("british" if s["voice"].startswith("b") else "american")
        if s.get("accent") != ("british" if str(s.get("voice", "")).startswith("b") else "american"):
            err(f, f"speaker {s.get('name')} accent must match voice ({s.get('voice')})")
        for k in ("id", "name", "role"):
            if not s.get(k):
                err(f, f"speaker missing {k}")
        ids.add(s.get("id"))
    want = accents.pop() if len(accents) == 1 else "mixed"
    if L["accent"] != want:
        err(f, f"lesson accent should be {want}")
    voices = [s.get("voice") for s in L["speakers"]]
    if len(set(voices)) != len(voices):
        err(f, "two speakers share a voice")
    spoken = []
    for i, ln in enumerate(L["lines"]):
        if "section" in ln or "pause" in ln:
            continue
        if ln.get("s") not in ids or not ln.get("t", "").strip():
            err(f, f"line {i} bad speaker or empty text")
            continue
        if re.search(r"[\[\]<>*_#]|\.\.\.", ln["t"]):
            warn(f, f"line {i} has symbols TTS may read oddly: {ln['t'][:60]}")
        spoken.append(ln["t"])
    script = " ".join(spoken)
    nw = len(script.split())
    lo, hi = WORDS.get(L["level"], (0, 99999))
    if L["content_type"] == "dictation":
        lo = int(lo * 0.6)
    if not lo <= nw <= hi:
        err(f, f"{nw} spoken words; {L['level']} lessons need {lo}-{hi}")
    lowscript = norm(script)
    qs = L["questions"]
    if not 3 <= len(qs) <= 9:
        err(f, "3-9 question sets")
    items = 0
    types = set()
    for qi, q in enumerate(qs):
        t = q.get("type")
        types.add(t)
        tag = f"question {qi + 1} ({t})"
        if t not in TYPES:
            err(f, f"{tag}: unknown type"); continue
        if not q.get("prompt"):
            err(f, f"{tag}: no prompt")
        if not q.get("explanation"):
            err(f, f"{tag}: no explanation")
        if t == "dictation":
            li = q.get("line")
            lines = [ln for ln in L["lines"] if "section" not in ln and "pause" not in ln]
            if not isinstance(li, int) or not 0 <= li < len(lines):
                err(f, f"{tag}: line must index the spoken lines (0-based, sections/pauses not counted)")
            elif len(lines[li]["t"].split()) > 22:
                err(f, f"{tag}: dictation line too long (max 22 words)")
            items += 1
            continue
        d = q.get("data") or {}
        a = (q.get("answer") or {})
        if t == "ordering":
            ev = [e["id"] for e in d.get("events", [])]
            if sorted(ev) != sorted(a.get("order", [])) or len(ev) < 3:
                err(f, f"{tag}: answer.order must list every event id")
            items += len(ev)
            continue
        ai = a.get("items") or {}
        if t == "multiple_choice":
            opts = {o["id"] for o in d.get("options", [])}
            if len(opts) < 3 or not ai.get("q") or not set(ai["q"]) <= opts:
                err(f, f"{tag}: needs 3+ options and answer.items.q inside them")
            if len(ai.get("q", [])) > 1 and not d.get("multi"):
                err(f, f"{tag}: several answers need data.multi and data.pick")
            items += 1
            continue
        if t == "true_false_not_given":
            st = [s["id"] for s in d.get("statements", [])]
            allowed = {"T", "F"} if d.get("mode") == "tf" else {"T", "F", "NG"}
            if set(st) != set(ai) or any(len(v) != 1 or v[0] not in allowed for v in ai.values()):
                err(f, f"{tag}: one answer per statement, from {sorted(allowed)}")
            items += len(st)
            continue
        if t in GAP:
            gaps = re.findall(r"\[\[([^\]]+)\]\]", d.get("text", ""))
            if not gaps or set(gaps) != set(ai) or len(gaps) != len(set(gaps)):
                err(f, f"{tag}: every [[id]] gap needs exactly one answer entry")
            bank = d.get("word_bank")
            mw = d.get("max_words")
            for g, vals in ai.items():
                if not vals:
                    err(f, f"{tag}: gap {g} has no accepted answers")
                    continue
                if bank and vals[0] not in bank:
                    err(f, f"{tag}: gap {g} answer not in word_bank")
                if mw and len(vals[0].split()) > mw:
                    err(f, f"{tag}: gap {g} first answer longer than max_words")
                if not bank and not any(norm(v).strip() and norm(v).strip() in lowscript for v in vals):
                    warn(f, f"{tag}: gap {g} answer {vals[0]!r} not heard word-for-word in the script")
            items += len(gaps)
            continue
        if t in ("short_answer", "number_recognition"):
            its = [x["id"] for x in d.get("items", [])]
            if not its or set(its) != set(ai) or any(not v for v in ai.values()):
                err(f, f"{tag}: one answer list per item")
            items += len(its)
            continue
        if t in MATCH:
            its = [x["id"] for x in d.get("items", [])]
            opts = {o["id"] for o in d.get("options", [])}
            if not its or set(its) != set(ai):
                err(f, f"{tag}: one answer per item")
            for k, v in ai.items():
                if not v or not set(v) <= opts:
                    err(f, f"{tag}: item {k} answer must be option ids")
                if len(v) > 1 and not d.get("multi"):
                    err(f, f"{tag}: several answers need data.multi")
            if t != "multiple_matching":
                for o in d.get("options", []):
                    if re.fullmatch(r"[A-Z]", o["id"]) and re.match(rf"^{o['id']}\s", o["text"]):
                        err(f, f"{tag}: option text must not repeat its letter")
            items += len(its)
            continue
    if items < 5:
        err(f, f"only {items} scored items; need at least 5")
    for v in L["vocab"]:
        for k in ("word", "pos", "definition", "uzbek", "example", "cefr"):
            if not v.get(k):
                err(f, f"vocab {v.get('word')} missing {k}")
        if v.get("approved") is not True:
            warn(f, f"vocab {v.get('word')} not approved:true")
    if not 4 <= len(L["vocab"]) <= 10:
        err(f, "4-10 vocabulary words")
    pre, post = L["pre_listening"], L["post_listening"]
    if not pre.get("intro") or not pre.get("warmup"):
        err(f, "pre_listening needs intro and warmup")
    if not post.get("discussion"):
        err(f, "post_listening needs discussion")
    return items, nw, types


def main():
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lessons", "*.json")))
    slugs = set()
    for f in files:
        r = check(f, slugs)
        if r:
            print(f"ok    {os.path.basename(f)}: {r[1]} words, {r[0]} items, types {sorted(r[2])}")
    print(f"{len(files)} files, {errors} errors")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
