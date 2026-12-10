#!/usr/bin/env python3
"""Local content check for AI video wallpapers (daemon/content_check.py).

The Video Agent's own eye. Numeric QA (flow, seam, sharpness) cannot see
a pose that reads as the WRONG action: on 2026-12-03 the WLOP job-2 video
passed numeric QA 100/100 while the violinist's hand at her chin read as
picking her nose -- the violin was an unrecognizable abstract blob, so the
gesture had no violin context. A human caught it; the agent did not.

Design (describe + deterministic rules, learned the hard way):
1. DESCRIBE (vision, Ollama gemma3:12b): look at close-up crops of the subject
   (33% and 66% frames) and describe them literally -- what the person is doing,
   what the object looks like, where exactly each hand is. The prompt contains NO
   storyboard info: a model told what it should see just agrees with it. Tested
   2026-12-03: qwen2.5vl:7b hallucinated a "classical wooden violin" that was not
   in the image and passed the video; gemma3:12b on a high-res crop honestly
   reported a "futuristic or abstract musical instrument, dark metallic" and a
   hand "touching her chin, ~6 inches from her nose".
2. JUDGE with deterministic code (_apply_rules), NOT a second model: a text judge
   hallucinated agreement twice ("clearly shows a violin and bow" when the
   description said "long, dark-colored object"), even with an evidence-quote
   requirement. The rules: the description must NAME the instrument from the
   action line, and must not describe a hand touching the face/chin/nose/mouth.
   A judge that invents evidence is worse than no judge.
The check is MANDATORY: if the describe call cannot run, the QA gate FAILS
loudly instead of passing blind.

Usage as a module:
    from content_check import run_content_check, build_contact_sheet_jpeg
    sheet = build_contact_sheet_jpeg(src_image_path, qc_frames_rgb)
    result = run_content_check(sheet, storyboard_summary)

Usage standalone (to test the eye against a known-bad video):
    python3 content_check.py --crop crop33.jpg --crop crop66.jpg --storyboard-summary "..."
"""
import argparse
import base64
import io
import json
import os
import re
import sys
import urllib.request
import urllib.error

DEFAULT_VISION_MODEL = "gemma3:12b"
DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434"

DESCRIBE_PROMPT = (
    "These are close-up crops of the subject from two video frames (around 33% "
    "and 66% of the video). Describe each crop literally, without interpretation.\n"
    "For EACH crop, describe concretely:\n"
    "- What is the person doing?\n"
    "- What object are they holding? Describe its shape, color and parts, "
    "literally what you see -- do not name it by what you think it should be.\n"
    "- Where exactly is each hand? What is each hand touching or holding, and "
    "how close is it to the face, nose, mouth or chin? Say plainly whether a hand "
    "TOUCHES the face/chin/nose/mouth, or is only near it, or is far from it.\n"
    "Be concrete and literal. Do not guess what the scene is supposed to be, "
    "do not interpret the mood or the story, do not say what is 'correct'."
)

def build_contact_sheet_jpeg(src_image_path, qc_frames_rgb):
    """Same 2x2 layout as the Gemini vision QC: source + 3 video frames.

    Each video panel is fit to exactly 640x360 first: callers may pass
    full-resolution frames, and a raw paste of a 3840x2160 frame into a
    1280x720 sheet would show only its top-left corner (sky, no subject)
    -- which is how the first eye test silently tested nothing.
    """
    from PIL import Image, ImageOps

    def _panel(arr):
        return ImageOps.fit(Image.fromarray(arr).convert("RGB"), (640, 360),
                            method=Image.Resampling.LANCZOS)

    panels = []
    if src_image_path and os.path.isfile(src_image_path):
        src_im = ImageOps.fit(
            ImageOps.exif_transpose(Image.open(src_image_path)).convert("RGB"),
            (640, 360),
            method=Image.Resampling.LANCZOS,
        )
        panels.append(src_im)
    else:
        panels.append(_panel(qc_frames_rgb[0][1]))

    for _, arr in qc_frames_rgb[1:4]:
        panels.append(_panel(arr))
    while len(panels) < 4:
        panels.append(_panel(qc_frames_rgb[-1][1]))

    sheet = Image.new("RGB", (1280, 720))
    sheet.paste(panels[0], (0, 0))
    sheet.paste(panels[1], (640, 0))
    sheet.paste(panels[2], (0, 360))
    sheet.paste(panels[3], (640, 360))
    buf = io.BytesIO()
    sheet.save(buf, format="JPEG", quality=88)
    return buf.getvalue()


def _ollama_generate(ollama_url, model, prompt, image_bytes=None, timeout=120):
    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": 0, "num_predict": 600},
    }
    if image_bytes is not None:
        if isinstance(image_bytes, (list, tuple)):
            payload["images"] = [base64.b64encode(b).decode("ascii") for b in image_bytes]
        else:
            payload["images"] = [base64.b64encode(image_bytes).decode("ascii")]
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        ollama_url.rstrip("/") + "/api/generate",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _parse_json_object(txt):
    m = re.search(r"\{[\s\S]*\}", txt or "")
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except Exception:
        return None


def build_subject_crop_jpeg(rgb_array, bbox, margin=0.25, max_side=1024):
    """Close-up crop of the hero subject from a full-frame RGB array.

    bbox is fractions {"x","y","w","h"} from the storyboard's subject bbox
    (see video_qa._subject_bbox_and_parts). The crop is what lets the vision
    model see the hands and the instrument in detail: at 640x360 panel size
    a bow is a thin line and a hand is a few pixels.
    Returns JPEG bytes, or None when there is no usable bbox.
    """
    from PIL import Image
    if not bbox:
        return None
    try:
        im = Image.fromarray(rgb_array).convert("RGB")
        w, h = im.size
        x0 = max(0, int((bbox["x"] - margin * bbox["w"]) * w))
        y0 = max(0, int((bbox["y"] - margin * bbox["h"]) * h))
        x1 = min(w, int((bbox["x"] + (1 + margin) * bbox["w"]) * w))
        y1 = min(h, int((bbox["y"] + (1 + margin) * bbox["h"]) * h))
        if x1 - x0 < 40 or y1 - y0 < 40:
            return None
        crop = im.crop((x0, y0, x1, y1))
        crop.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        crop.save(buf, format="JPEG", quality=90)
        return buf.getvalue()
    except Exception:
        return None


def _apply_rules(description, action_line):
    """Deterministic judgment over the vision model's description text.

    No second model: a text judge hallucinated agreement twice, so the rules
    are code. They encode the one failure that matters (2026-12-03 WLOP
    job-2, user: "video này tập ngoáy mũi à"):
    - the instrument must be NAMEABLE from the frames ("violin" in the
      description). A render whose instrument only reads as "a dark object"
      fails, however good its numeric QA.
    - no hand may be described as TOUCHING the face/chin/nose/mouth.
    - a wrong reading stated plainly ("picking the nose") fails.
    The bow is a warning only, not a fail: the vision model often omits a
    thin bow even when it is visible.
    Returns (verdict, reads, instr, hand, wrong, notes, warnings).
    """
    text = (description or "").lower()
    line = (action_line or "").lower()
    keyword = next((k for k in ("violin", "viola", "cello", "guitar", "piano", "flute", "harp", "drum") if k in line), "")
    has_violin = (keyword in text) if keyword else ("play" in text)
    has_play = ("play" in text) or ("bow" in text)
    # A hand TOUCHING the face -- but negations do not count: the model often
    # writes "Neither hand touches the face", which the naive regex reads as a
    # touch. A match preceded by neither/not/never/no/far-from is ignored.
    _neg = re.compile(r"\b(neither|not|n't|never|no|doesn|far from)\b")
    def _touching(m):
        before = text[max(0, m.start() - 35):m.start()]
        return not _neg.search(before)
    hand_touch = any(
        _touching(m)
        for pat in (r"\btouch\w*\b.{0,40}\b(face|chin|nose|mouth|lips?)\b",
                    r"\b(face|chin|nose|mouth|lips?)\b.{0,40}\btouch\w*\b",
                    r"\bpressed against\b.{0,40}\b(face|chin|nose|mouth)\b")
        for m in re.finditer(pat, text)
    )
    wrong = ""
    if "nose-picking" in text or re.search(r"picking\b.{0,20}\bnose\b", text):
        wrong = "picking the nose"
    elif re.search(r"scratch\w*\b.{0,20}\bface\b", text):
        wrong = "scratching the face"
    reads = bool(has_violin and has_play)
    instr = bool(has_violin)
    hand = bool(hand_touch)
    notes = []
    if not instr:
        notes.append("instrument not nameable as a violin from the frames")
    if not reads:
        notes.append("pose does not read as playing the violin")
    if hand:
        notes.append("a hand is described as touching the face/chin/nose/mouth")
    if wrong:
        notes.append(f"gesture reads as {wrong}")
    verdict = "fail" if ((not reads) or (not instr) or hand or wrong) else "pass"
    warnings = []
    if "bow" not in text:
        warnings.append("no bow mentioned in the description")
    return verdict, reads, instr, hand, wrong, "; ".join(notes) or "reads as intended", warnings


def run_content_check(images, storyboard_summary,
                      ollama_url=DEFAULT_OLLAMA_URL,
                      vision_model=DEFAULT_VISION_MODEL,
                      timeout=120):
    """Local content check: describe, then judge with deterministic rules.

    Call 1 (vision, Ollama gemma3:12b): describe the close-up subject crops
    literally -- no storyboard info in the prompt, so the model cannot just
    agree with what it should see. The crops (not the 2x2 sheet) are the
    input: at 640x360 panel size a bow is a thin line and a hand is a few
    pixels, and the model repeats one vague panel description four times.
    Call 2 was a text judge model -- REMOVED 2026-12-03 after it hallucinated
    agreement twice ("clearly shows a violin and bow" when the description
    said "long, dark-colored object"). The judgment is now deterministic code
    over the description text (see _apply_rules): a judge that invents
    evidence is worse than no judge.
    Returns {"ran": True, verdict, ...} or {"ran": False, "reason": ...}
    when the eye itself is unavailable.
    """
    summary = (storyboard_summary or "Seamless animated continuation of the reference artwork.").strip()

    # Call 1: describe, with no storyboard info to lead the vision model.
    # Crops ONLY: the 2x2 sheet made the model repeat one vague panel
    # description four times and miss the hand/instrument detail.
    image_list = list(images or [])
    if not image_list:
        return {"ran": False, "reason": "content check got no images"}
    try:
        desc_data = _ollama_generate(ollama_url, vision_model, DESCRIBE_PROMPT,
                                     image_bytes=image_list, timeout=timeout)
    except urllib.error.HTTPError as exc:
        return {"ran": False, "reason": f"Ollama HTTP {exc.code} for model {vision_model} (run: ollama pull {vision_model})"}
    except Exception as exc:
        return {"ran": False, "reason": f"Ollama unreachable at {ollama_url}: {exc} (is Ollama running? ollama pull {vision_model})"}
    description = (desc_data.get("response") or "").strip()
    if len(description) < 40:
        return {"ran": False, "reason": f"Vision model returned too little text: {description[:120]}"}

    # Judgment is deterministic code over the description (see _apply_rules),
    # not a second model: the text judge hallucinated agreement twice.
    verdict, reads, instr, hand, wrong, notes, warnings = _apply_rules(description, summary)
    return {
        "ran": True,
        "visionModel": vision_model,
        "verdict": verdict,
        "readsAsIntended": reads,
        "instrumentRecognizable": instr,
        "handNearFace": hand,
        "wrongRead": wrong,
        "notes": notes,
        "warnings": warnings,
        "description": description,
    }


def main():
    ap = argparse.ArgumentParser(description="Local VLM content check (gesture readability)")
    ap.add_argument("--crop", action="append", default=[],
                    help="close-up crop JPEG of the subject (repeatable: 33%% and 66%% frames)")
    ap.add_argument("--src-image", default="")
    ap.add_argument("--storyboard-summary", default="")
    ap.add_argument("--vision-model", default=DEFAULT_VISION_MODEL)
    ap.add_argument("--ollama-url", default=DEFAULT_OLLAMA_URL)
    ap.add_argument("--timeout", type=int, default=120)
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    crops = [open(p, "rb").read() for p in (args.crop or []) if os.path.isfile(p)]
    if not crops:
        sys.stderr.write("content_check: need --crop <subject close-up JPEG> (repeatable)\n")
        sys.exit(1)

    result = run_content_check(crops, args.storyboard_summary,
                               ollama_url=args.ollama_url,
                               vision_model=args.vision_model,
                               timeout=args.timeout)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
    print(json.dumps(result, ensure_ascii=False))
    sys.exit(0 if result.get("ran") and result.get("verdict") == "pass" else 2)


if __name__ == "__main__":
    main()
