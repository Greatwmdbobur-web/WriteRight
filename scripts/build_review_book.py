"""Build a Word review book of the written curriculum for teacher review.
Usage: python3 -I build_review_book.py <content_dir> <curriculum.json> <out.docx>"""
import sys, os, re, json, yaml
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH

root, cj, out = sys.argv[1:4]
data = json.load(open(cj, encoding="utf-8"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_content import normalise
cmap = normalise(yaml.safe_load(open(os.path.join(root, "curriculum-map.yaml"), encoding="utf-8")))
lessons = {l["unit_code"]: l for l in data["lessons"]}
qs = data["questions"]

doc = Document()
st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(10.5)
for s in doc.sections:
    s.left_margin = s.right_margin = Cm(2); s.top_margin = s.bottom_margin = Cm(1.8)
GREY = RGBColor(0x55, 0x55, 0x55); BLUE = RGBColor(0x1F, 0x4E, 0x79); RED = RGBColor(0xA0, 0x20, 0x20); GREEN = RGBColor(0x2E, 0x6B, 0x2E)

def runs(p, text, italic=False, color=None, size=None):
    """Very small Markdown: **bold**, *italic*, ~~strike~~."""
    for part in re.split(r"(\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*)", text):
        if not part: continue
        r = None
        if part.startswith("**"): r = p.add_run(part[2:-2]); r.bold = True
        elif part.startswith("~~"): r = p.add_run(part[2:-2]); r.font.strike = True
        elif part.startswith("*"): r = p.add_run(part[1:-1]); r.italic = True
        else: r = p.add_run(part)
        if italic: r.italic = True
        if color: r.font.color.rgb = color
        if size: r.font.size = Pt(size)
    return p

def para(text, **kw):
    for block in str(text).strip().split("\n\n"):
        lines = block.split("\n")
        if all(l.strip().startswith(("- ", "1.", "2.", "3.", "4.", "5.")) for l in lines if l.strip()):
            for l in lines:
                if not l.strip(): continue
                bullet = l.strip().startswith("- ")
                p = doc.add_paragraph(style="List Bullet" if bullet else "List Number")
                runs(p, re.sub(r"^(- |\d+\.\s*)", "", l.strip()), **kw)
        else:
            runs(doc.add_paragraph(), " ".join(x.strip() for x in lines), **kw)

def label(text, color=BLUE):
    p = doc.add_paragraph(); r = p.add_run(text); r.bold = True; r.font.color.rgb = color; r.font.size = Pt(10)
    p.paragraph_format.space_after = Pt(2)

def boxed(text):
    t = doc.add_table(rows=1, cols=1); t.style = "Table Grid"
    c = t.cell(0, 0); c.text = ""
    for i, line in enumerate(str(text).strip().split("\n")):
        p = c.paragraphs[0] if i == 0 else c.add_paragraph()
        r = p.add_run(line); r.font.size = Pt(10)
    doc.add_paragraph()

def table(header, rows):
    t = doc.add_table(rows=1, cols=len(header)); t.style = "Light Grid Accent 1"
    for i, h in enumerate(header): t.rows[0].cells[i].text = str(h)
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row): cells[i].text = str(v).replace("«", "").replace("»", "") if False else str(v)
    doc.add_paragraph()

def render_block(b):
    t = b["type"]
    if t == "explanation":
        doc.add_heading(f"{b.get('heading_en','')} / {b.get('heading_uz','')}", level=3)
        label("English"); para(b["en"])
        label("O‘zbekcha"); para(b["uz"])
    elif t == "example":
        doc.add_heading(f"{b.get('label_en','Example')} — {b.get('level','')}", level=3)
        boxed(b["text"]); wc = len(re.findall(r"[A-Za-z0-9][A-Za-z0-9'’\-]*", b["text"]))
        runs(doc.add_paragraph(), f"Word count: {wc}", italic=True, color=GREY, size=9)
        if b.get("note_en"): label("Why (EN)"); para(b["note_en"])
        if b.get("note_uz"): label("Izoh (UZ)"); para(b["note_uz"])
    elif t == "table":
        doc.add_heading(f"{b.get('heading_en','')} / {b.get('heading_uz','')}", level=3)
        table(b["columns_en"], [r["en"] for r in b["rows"]])
        label("O‘zbekcha"); table(b["columns_uz"], [r["uz"] for r in b["rows"]])
    elif t == "phrase_bank":
        doc.add_heading("Phrase bank / Iboralar banki", level=3)
        for g in b["groups"]:
            label(f"{g['name_en']} / {g['name_uz']}")
            table(["English", "O‘zbekcha", "Izoh"], [[r["en"], r["uz"], r.get("note_uz", "")] for r in g["rows"]])
    elif t == "common_mistake":
        label("Common mistake / Ko‘p uchraydigan xato", RED)
        p = doc.add_paragraph(); r = p.add_run("✗ " + b["wrong"]); r.font.color.rgb = RED
        p = doc.add_paragraph(); r = p.add_run("✓ " + b["right"]); r.font.color.rgb = GREEN
        para(b["why_en"]); para(b["why_uz"], italic=True)
    elif t == "examiner_note":
        label("Examiner note / Imtihon oluvchi nazari", GREEN); para(b["en"]); para(b["uz"], italic=True)
    elif t == "checklist":
        label("Checklist / Tekshiruv ro‘yxati")
        for it in b["items"]: doc.add_paragraph("☐ " + (f"{it.get('en','')} / {it.get('uz','')}" if isinstance(it, dict) else str(it)))
    elif t == "tip":
        label("Tip / Maslahat"); para(b.get("en", "")); para(b.get("uz", ""), italic=True)
    else:
        para(json.dumps(b, ensure_ascii=False))

def show_prompt(pr):
    if not isinstance(pr, dict): para(str(pr)); return
    if pr.get("question_set"): runs(doc.add_paragraph(), f"Question: {pr['question_set']}", italic=True, color=GREY, size=9)
    if pr.get("stem"): para(pr["stem"])
    if pr.get("text"): boxed(pr["text"])
    for i, o in enumerate(pr.get("options", []) or []): doc.add_paragraph(f"{chr(65+i)}) {o}")
    if pr.get("pairs_left"): doc.add_paragraph("Match: " + " | ".join(pr["pairs_left"]))
    if pr.get("buckets"): doc.add_paragraph("Groups: " + " | ".join(pr["buckets"]))
    for i, c in enumerate(pr.get("cards", []) or []): doc.add_paragraph(f"[{i+1}] {c}")
    for i, c in enumerate(pr.get("parts", []) or []): doc.add_paragraph(f"[{i+1}] {c}")
    for i, c in enumerate(pr.get("tokens", []) or []): doc.add_paragraph(f"[{i+1}] {c}")
    other = {k: v for k, v in pr.items() if k not in ("question_set", "stem", "text", "options", "pairs_left", "buckets", "cards", "parts", "tokens", "task", "multi")}
    for k, v in other.items(): para(f"{k}: {v}")

def show_answer(it):
    a = it["answer"]; pr = it.get("prompt") or {}
    if isinstance(a, dict):
        if "accept" in a:
            acc = a["accept"]
            if pr.get("options") and all(isinstance(x, int) for x in acc): s = ", ".join(chr(65 + x) for x in acc)
            else: s = " / ".join(str(x) for x in acc)
            runs(doc.add_paragraph(), f"**Answer:** {s}")
        if "pairs" in a:
            left = pr.get("pairs_left", []); opts = pr.get("options", [])
            runs(doc.add_paragraph(), "**Pairs:** " + "; ".join(f"{left[i] if i < len(left) else i} – {opts[j] if j < len(opts) else j}" for i, j in a["pairs"]))
        if "order" in a: runs(doc.add_paragraph(), "**Order:** " + " → ".join(str(x + 1) for x in a["order"]))
        if "buckets" in a:
            names = pr.get("buckets", [])
            for i, idx in enumerate(a["buckets"]):
                runs(doc.add_paragraph(), f"**{names[i] if i < len(names) else i}:** " + ", ".join(str(x + 1) for x in idx))
        if "model" in a: label("Model answer / Namunaviy javob"); boxed(a["model"])
        for k in ("rubric", "key_features"):
            if k in a: runs(doc.add_paragraph(), f"**{k}:** " + "; ".join(a[k]))
    else:
        runs(doc.add_paragraph(), f"**Answer:** {a}")
    para(it["explanation_en"]); para(it["explanation_uz"], italic=True)

# ---------- cover ----------
h = doc.add_heading("Writing Academy — O‘quv dasturi (2-bosqich)", 0)
para("IELTS Academic Writing (Task 1, Task 2) va O‘zbekiston CEFR Multilevel Writing (1.1, 1.2, 2) bo‘yicha darslar. Ko‘rib chiqish uchun nusxa.")
para(f"Holat: **in_review** — hech bir dars hali o‘quvchilarga ochilmagan. Siz ko‘rib chiqib, CMS’da «published» qilgandan keyingina ko‘rinadi. Yozilgan darslar: {len(lessons)} ta.")
doc.add_heading("Ko‘rib chiqishda nimaga e’tibor berish kerak", 2)
for x in ["O‘zbekcha izohlar tabiiy va aniqmi; atamalar talabalaringizga tushunarlimi.",
          "Namunaviy javoblardagi taxminiy ballar (estimated) sizning tajribangizga mos keladimi. Ular rasmiy ball emas.",
          "Multilevel: so‘z soni, uslub va topshiriq talablari rasmiy UZBMB tavsifiga (2025-yil oktyabr) mos.",
          "IELTS 1-topshiriq grafik ma’lumotlari o‘ylab topilgan (fictional) — buni o‘quvchilarga ham aytiladi.",
          "Mashqlarning javob kalitlari to‘g‘rimi va boshqa to‘g‘ri javob variantlari qo‘shilishi kerakmi."]:
    doc.add_paragraph(x, style="List Bullet")
doc.add_heading("Rasmiy manbalar", 2)
for x in ["UZBMB (gov.uz, 49531-sahifa): Multilevel yozish qismi tavsifi va baholash mezonlari, 2025-yil 13-oktyabr PDF’lari.",
          "IELTS Writing Band Descriptors, public version, updated May 2023 (ielts.org).",
          "IELTS Academic Writing format (ielts.org); How IELTS is assessed (British Council)."]:
    doc.add_paragraph(x, style="List Bullet")

# ---------- map ----------
doc.add_page_break(); doc.add_heading(f"Dars xaritasi (barcha {sum(len(m['lessons']) for m in cmap['modules'])} dars)", 1)
for m in cmap["modules"]:
    doc.add_heading(m["title_uz"], 3)
    table(["Kod", "Dars", "Holat"], [[l["code"], l["title_uz"], "yozilgan" if l["status"] == "written" else "rejada"] for l in m["lessons"]])

# ---------- lessons ----------
order = ["ml_1_1", "ml_1_2", "ml_2", "ielts_t1", "ielts_t2"]
names = {"ml_1_1": "Multilevel 1.1 — norasmiy xat", "ml_1_2": "Multilevel 1.2 — rasmiy xat", "ml_2": "Multilevel 2 — onlayn nashr uchun matn",
         "ielts_t1": "IELTS Academic Task 1", "ielts_t2": "IELTS Academic Task 2"}
for task in order:
    doc.add_page_break(); doc.add_heading(names[task], 1)
    for code, l in sorted(((c, l) for c, l in lessons.items() if l["task"] == task), key=lambda x: x[1]["sort_order"]):
        doc.add_heading(f"{code}. {l['title_en']}", 2)
        runs(doc.add_paragraph(), l["title_uz"], italic=True)
        runs(doc.add_paragraph(), f"Daraja: {l['tier']} · CEFR maqsad: {str(l.get('cefr_target','')).upper()} · ~{l.get('estimated_minutes','')} daqiqa · tekshirilgan: {l.get('last_verified_at','')}", color=GREY, size=9)
        label("Maqsadlar / Objectives")
        for o in l["objectives"]: doc.add_paragraph(f"{o['en']} — {o['uz']}", style="List Bullet")
        for b in l["body"]: render_block(b)
        doc.add_heading("Mashqlar / Exercises", 3)
        for ei, ex in enumerate(l["exercises"], 1):
            label(f"Mashq {ei}. {ex['title_en']} / {ex['title_uz']}  ({ex['type']}, {ex['tier']})")
            para(ex["instructions_en"]); para(ex["instructions_uz"], italic=True)
            for ii, it in enumerate(ex["items"], 1):
                runs(doc.add_paragraph(), f"**{ii}.**"); show_prompt(it["prompt"])
        doc.add_heading("Javob kalitlari / Answer key", 3)
        for ei, ex in enumerate(l["exercises"], 1):
            for ii, it in enumerate(ex["items"], 1):
                label(f"Mashq {ei}, {ii}-band", GREY); show_answer(it)

# ---------- questions ----------
doc.add_page_break(); doc.add_heading("Ilova: original savollar", 1)
for qq in qs:
    doc.add_heading(f"{qq['set_code']} ({qq['task']}, {qq['question_type']})", 3)
    if qq.get("input_text"): boxed(qq["input_text"])
    para(qq["instruction_en"]); para(qq["instruction_uz"], italic=True)
    v = qq.get("visual")
    if v:
        runs(doc.add_paragraph(), f"**{v['title']}** (o‘ylab topilgan ma’lumot)")
        def data_table(vv):
            cols = vv.get("x") or vv.get("categories")
            if cols and vv.get("series"):
                if vv.get("chart_type") in ("table", "pie") and len(vv["series"]) > 1:
                    table([""] + [s["name"] for s in vv["series"]], [[c] + [str(s["values"][i]) for s in vv["series"]] for i, c in enumerate(cols)])
                else:
                    table([""] + [str(c) for c in cols], [[s["name"]] + [str(x) for x in s["values"]] for s in vv["series"]])
        if v.get("parts"):
            for p in v["parts"]:
                runs(doc.add_paragraph(), p["title"], italic=True); data_table(p)
        elif v.get("stages"):
            for st in v["stages"]: doc.add_paragraph(f"{st['n']}. {st['label']}")
            for br in v.get("side_branches", []): doc.add_paragraph(f"Branch from stage {br['from']}: {br['label']}", style="List Bullet")
        elif v.get("maps"):
            for m in v["maps"]:
                label(str(m["year"]))
                for ft in m["features"]: doc.add_paragraph(ft, style="List Bullet")
        else:
            data_table(v)
        for k in v.get("key_features", []): doc.add_paragraph(k, style="List Bullet")
    if qq.get("required_points"):
        label("Talablar / Required points")
        for rp in qq["required_points"]: doc.add_paragraph(f"{rp['en']} — {rp['uz']}", style="List Bullet")
doc.save(out)
print("saved", out)
