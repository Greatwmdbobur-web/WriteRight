"""Builds Englideas Listening Academy lessons from listening-content/lessons/*.json.

For every lesson it synthesises each line with Kokoro TTS (Apache-2.0), joins the lines
with short pauses, writes public/listening/audio/<slug>.mp3 and a build file with exact
sentence timings, the transcript and the questions, ready for listening_save_lesson().

Usage: python3 -I listening-content/build.py <models_dir> [slug ...]
"""
import json, os, subprocess, sys, tempfile

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "listening-content", "lessons")
OUT = os.path.join(ROOT, "listening-content", "build")
AUDIO = os.path.join(ROOT, "public", "listening", "audio")
SPEED = {"A1": 0.66, "A2": 0.72, "B1": 0.8, "B2": 0.88, "C1": 0.88, "C2": 1.0}
GAP = {"A1": 1.0, "A2": 0.8, "B1": 0.5, "B2": 0.4, "C1": 0.34, "C2": 0.3}
BANDS = [("short", 0, 210), ("medium", 210, 450), ("long", 450, 930), ("extended", 930, 99999)]
CREDIT = "Original script by Listening Academy. Synthetic voices made with Kokoro TTS (Apache-2.0)."


def band_for(sec):
    for name, lo, hi in BANDS:
        if lo <= sec < hi:
            return name
    return "extended"


def build(kokoro, path):
    L = json.load(open(path, encoding="utf-8"))
    level = L["level"]
    speakers = {s["id"]: s for s in L["speakers"]}
    sr = 24000
    pieces, segments, sections = [], [], []
    t = 0.6
    pieces.append(np.zeros(int(sr * 0.6), dtype=np.float32))
    prev = None
    for line in L["lines"]:
        if "section" in line:
            if sections:
                sections[-1]["end"] = round(t, 2)
            sections.append({"title": line["section"], "start": round(t, 2), "end": None})
            continue
        if "pause" in line:
            pieces.append(np.zeros(int(sr * line["pause"]), dtype=np.float32))
            t += line["pause"]
            continue
        sp = speakers[line["s"]]
        lang = "en-gb" if sp["voice"].startswith("b") else "en-us"
        speed = SPEED[level] * sp.get("speed", 1.0)
        audio, rate = kokoro.create(line["t"], voice=sp["voice"], speed=speed, lang=lang)
        assert rate == sr
        if prev is not None:
            gap = GAP[level] + (0.25 if prev != line["s"] else 0)
            pieces.append(np.zeros(int(sr * gap), dtype=np.float32))
            t += gap
        start = t
        pieces.append(audio.astype(np.float32))
        t += len(audio) / sr
        segments.append({"start": round(start, 2), "end": round(t, 2), "speaker": line["s"], "text": line["t"]})
        prev = line["s"]
    pieces.append(np.zeros(int(sr * 0.8), dtype=np.float32))
    t += 0.8
    if sections:
        sections[-1]["end"] = round(t, 2)
    wav = np.concatenate(pieces)
    peak = float(np.max(np.abs(wav))) or 1.0
    wav = (wav / peak * 0.89).astype(np.float32)
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, "a.wav")
        sf.write(w, wav, sr)
        mp3 = os.path.join(AUDIO, L["slug"] + ".mp3")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-ac", "1", "-ar", "24000",
                        "-codec:a", "libmp3lame", "-b:a", "48k", mp3], check=True)
    duration = int(round(t))

    questions = []
    for q in L["questions"]:
        q = dict(q)
        if q["type"] == "dictation":
            seg = segments[q.pop("line")]
            q["data"] = {**q.get("data", {}), "start": max(0, seg["start"] - 0.15), "end": seg["end"] + 0.2}
            q["answer"] = {"text": seg["text"]}
        questions.append(q)

    band = L.get("duration_band") or band_for(duration)
    payload = {k: L[k] for k in ("slug", "title", "summary", "level", "content_type", "accent", "categories",
                                 "pre_listening", "post_listening", "settings", "difficulty") if k in L}
    payload.update({
        "duration_band": band, "duration_sec": duration, "featured": L.get("featured", False),
        "exam": L.get("exam"),
        "speakers": [{k: s[k] for k in ("id", "name", "role", "accent") if k in s} for s in L["speakers"]],
        "media": {"kind": "audio", "url": "/listening/audio/" + L["slug"] + ".mp3", "synthetic": True,
                  "credit": CREDIT, "license": "Original content", "voices": "Kokoro TTS (Apache-2.0)"},
        "cues": [{"start": s["start"], "end": s["end"], "speaker": s["speaker"]} for s in segments],
        "transcript": segments, "sections": sections, "questions": questions, "vocab": L.get("vocab", []),
    })
    json.dump(payload, open(os.path.join(OUT, L["slug"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    words = sum(len(s["text"].split()) for s in segments)
    print(f'{L["slug"]}: {duration}s ({band}), {words} words, {round(words / (duration / 60))} wpm, {len(questions)} questions', flush=True)


def main():
    models = sys.argv[1]
    only = set(sys.argv[2:])
    kokoro = Kokoro(os.path.join(models, "kokoro-v1.0.int8.onnx"), os.path.join(models, "voices-v1.0.bin"))
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(AUDIO, exist_ok=True)
    for name in sorted(os.listdir(SRC)):
        if name.endswith(".json") and (not only or name[:-5] in only):
            build(kokoro, os.path.join(SRC, name))


if __name__ == "__main__":
    main()
