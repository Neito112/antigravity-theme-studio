#!/usr/bin/env python3
"""
5-Stage Semantic Video Reasoning & Looping Script Analyzer using Gemini Vision.
Explicitly implements Stages 1-5 of the 7-stage AI video wallpaper pipeline:
  Stage 1: Subject Analysis (phân tích chủ thể)
  Stage 2: Context Analysis (phân tích ngữ cảnh)
  Stage 3: Current Action Analysis (phân tích hành động đang diễn ra ở frame 0)
  Stage 4: Action Prediction (dự đoán hành động tiếp theo hợp lý từ Stages 1-3)
  Stage 5: Looping Video Script Inference (suy luận kịch bản video vòng lặp từ Stages 1-4)

Output JSON contains both the explicit `stages` object (for full inspection/verification)
and backward-compatible top-level keys (`characters`, `setting`, `currentSituation`,
`continuationScript`, `videoMotionPrompt`, `mood`, `hotspots`, `isPixelArt`, etc.).

Reliability:
- Reads all keys from .env (UTF-8 BOM safe) / GEMINI_API_KEYS / GEMINI_API_KEY / GOOGLE_API_KEY
- Tries all available keys with timeout=40s
- Model fallback: gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> gemini-2.5-flash -> gemini-4-hydrogen -> `agy -p`
"""

import argparse
import base64
import io
import json
import os
import re
import shutil
import subprocess
import sys
from PIL import Image, ImageOps


VALID_MOODS = (
    "crimson_action",
    "cosmic_ethereal",
    "neon_electric",
    "bioluminescent",
    "solar_eclipse",
    "pixel_retro",
    "cinematic_ambient",
)

VISION_GENERATE_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash",
)


def load_keys(repo_root):
    keys = []
    env_file = os.path.join(repo_root, ".env")
    if os.path.isfile(env_file):
        with open(env_file, "r", encoding="utf-8-sig", errors="ignore") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip().lstrip("\ufeff")
                v = v.strip().strip('"').strip("'")
                if k in ("GEMINI_API_KEYS", "GEMINI_API_KEY", "GOOGLE_API_KEY") and v:
                    for part in v.split(","):
                        part = part.strip()
                        if part and part not in keys:
                            keys.append(part)
    for env_k in ("GEMINI_API_KEYS", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        val = os.environ.get(env_k, "")
        for part in val.split(","):
            part = part.strip()
            if part and part not in keys:
                keys.append(part)
    return keys


def _as_bool(val):
    if isinstance(val, bool):
        return val
    if isinstance(val, (int, float)):
        return val != 0
    if isinstance(val, str):
        return val.strip().lower() in ("true", "1", "yes", "y")
    return False


def _as_list(val, drop_none_tokens=False):
    if isinstance(val, list):
        items = [str(x).strip() for x in val if str(x).strip()]
    elif isinstance(val, str) and val.strip():
        items = [val.strip()]
    else:
        items = []
    if drop_none_tokens:
        items = [x for x in items if x.lower() not in ("none", "n/a", "null", "nil", "-")]
    return items


def _clamp(val, lo, hi, default):
    try:
        return max(lo, min(hi, float(val)))
    except (TypeError, ValueError):
        return default


def _clamp01(val, default=0.5):
    return _clamp(val, 0.0, 1.0, default)


def _normalize_subjects(raw):
    if not isinstance(raw, list):
        return []
    out = []
    for item in raw[:6]:
        if not isinstance(item, dict):
            continue
        bbox = item.get("bbox") if isinstance(item.get("bbox"), dict) else {}
        bx = round(_clamp01(bbox.get("x", 0.25), 0.25), 3)
        by = round(_clamp01(bbox.get("y", 0.2), 0.2), 3)
        bw = round(_clamp01(bbox.get("w", 0.5), 0.5), 3)
        bh = round(_clamp01(bbox.get("h", 0.6), 0.6), 3)
        anchor = item.get("anchor") if isinstance(item.get("anchor"), dict) else {}
        ax = round(_clamp01(anchor.get("x", bx + bw * 0.5), bx + bw * 0.5), 3)
        ay = round(_clamp01(anchor.get("y", by + bh * 0.5), by + bh * 0.5), 3)
        appearance = str(item.get("anatomyAndAttire") or item.get("appearance") or "").strip()
        out.append({
            "identity": str(item.get("identity") or item.get("name") or "Subject").strip(),
            "role": str(item.get("role") or "protagonist").strip(),
            "appearance": appearance,
            "anatomyAndAttire": appearance,
            "pose": str(item.get("pose") or "").strip(),
            "expression": str(item.get("expression") or "").strip(),
            "movableParts": _as_list(item.get("movableParts"), drop_none_tokens=True)[:6],
            "props": _as_list(item.get("props"), drop_none_tokens=True)[:5],
            "bbox": {"x": bx, "y": by, "w": bw, "h": bh},
            "anchor": {"x": ax, "y": ay},
        })
    return out


def _normalize_art_style(raw, is_pixel_hint=False):
    a = raw if isinstance(raw, dict) else {}
    pal = a.get("palette") if isinstance(a.get("palette"), dict) else {}
    pri = str(pal.get("primary") or "#38bdf8").strip()
    sec = str(pal.get("secondary") or "#e2e8f0").strip()
    if not re.match(r"^#[0-9a-fA-F]{6}$", pri):
        pri = "#38bdf8"
    if not re.match(r"^#[0-9a-fA-F]{6}$", sec):
        sec = "#e2e8f0"
    is_pixel = _as_bool(a.get("isPixelArt", is_pixel_hint))
    return {
        "medium": str(a.get("medium") or ("pixel art" if is_pixel else "digital illustration")).strip(),
        "renderingTechnique": str(a.get("renderingTechnique") or ("crisp pixel grid" if is_pixel else "painterly shading")).strip(),
        "isPixelArt": is_pixel,
        "palette": {"primary": pri, "secondary": sec},
    }


def _normalize_setting(raw):
    s = raw if isinstance(raw, dict) else {}
    return {
        "location": str(s.get("location") or "Atmospheric environment").strip(),
        "timeOfDay": str(s.get("timeOfDay") or "night").strip(),
        "weather": str(s.get("weather") or "clear").strip(),
        "lighting": str(s.get("lighting") or "dramatic rim lighting").strip(),
        "atmosphere": str(s.get("atmosphere") or "").strip(),
        "depthLayers": _as_list(s.get("depthLayers"))[:4],
    }


GENERIC_BEAT_MARKERS = (
    "subject builds momentum smoothly from the exact frame-0 pose",
    "subject carries through its signature predicted motion at peak energy",
    "subject eases smoothly back into the exact frame-0 opening pose",
)


VALID_GSAP_EASES = (
    "sine.inOut",
    "sine.out",
    "power1.inOut",
    "power2.out",
    "power2.inOut",
    "expo.out",
)


def _infer_beat_choreography(phase, idx, total_beats, text_blob):
    t = text_blob.lower()
    is_last = idx == total_beats - 1 or phase in ("recovery", "settle")
    is_climax = phase == "climax" or (idx == 1 and not is_last)
    if is_last:
        return {
            "ease": "power2.inOut",
            "camera": {"zoom": 1.0, "panX": 0.0, "panY": 0.0, "shake": 0.0},
            "fgMotion": {"scale": 1.0, "shiftX": 0.0, "shiftY": 0.0, "swayDeg": 0.0},
            "vfx": {"charge": 0.1, "climax": 0.05, "bloom": 0.15, "beamLen": 0.0, "ringExpand": 0.0},
        }
    pan_x = 0.008 if re.search(r"\b(pan left|track left|left)\b", t) else (-0.008 if re.search(r"\b(pan right|track right|right)\b", t) else (0.003 if idx % 2 == 0 else -0.003))
    pan_y = 0.006 if re.search(r"\b(tilt up|rise|ascend|upward)\b", t) else (-0.006 if re.search(r"\b(tilt down|descend|drop)\b", t) else 0.0)
    has_shake = bool(re.search(r"\b(shake|tremor|quake|impact|roar|blast|lightning|strike)\b", t))
    if is_climax:
        return {
            "ease": "power2.out",
            "camera": {
                "zoom": 1.045 if re.search(r"\b(push|zoom in|dolly in|close|approach)\b", t) else 1.032,
                "panX": round(pan_x, 4),
                "panY": round(pan_y, 4),
                "shake": 0.85 if has_shake else 0.12,
            },
            "fgMotion": {"scale": 1.028, "shiftX": round(pan_x * 1.3, 4), "shiftY": -0.006, "swayDeg": 1.2 if not has_shake else -1.5},
            "vfx": {"charge": 0.85, "climax": 1.0, "bloom": 0.88, "beamLen": 0.9 if has_shake else 0.35, "ringExpand": 0.9 if has_shake else 0.3},
        }
    return {
        "ease": "sine.inOut",
        "camera": {"zoom": 1.018, "panX": round(pan_x * 0.6, 4), "panY": round(pan_y * 0.6, 4), "shake": 0.25 if has_shake else 0.0},
        "fgMotion": {"scale": 1.012, "shiftX": round(pan_x * 0.8, 4), "shiftY": -0.003, "swayDeg": 0.6},
        "vfx": {"charge": 0.92, "climax": 0.25, "bloom": 0.42, "beamLen": 0.2, "ringExpand": 0.2},
    }


def _normalize_beats(raw_beats):
    default_phases = ("anticipation", "climax", "recovery", "settle")
    if not isinstance(raw_beats, list) or not raw_beats:
        return []
    beats = []
    n = min(4, len(raw_beats))
    for i, b in enumerate(raw_beats[:4]):
        if not isinstance(b, dict):
            continue
        t_start = _clamp01(b.get("tStart", i / float(n)), i / float(n))
        t_end = _clamp01(b.get("tEnd", (i + 1) / float(n)), (i + 1) / float(n))
        if t_end <= t_start:
            t_end = min(1.0, t_start + 0.25)
        phase = str(b.get("phase") or default_phases[min(i, len(default_phases) - 1)]).strip().lower()
        sa = str(b.get("subjectAction") or "").strip()
        er = str(b.get("environmentReaction") or "").strip()
        cam_move = str(b.get("cameraMove") or "Subtle cinematic drift").strip()
        vfx_cues = _as_list(b.get("vfxCues"), drop_none_tokens=True)[:5]

        inferred = _infer_beat_choreography(phase, i, n, " ".join([sa, er, cam_move, *vfx_cues]))
        raw_cam = b.get("camera") if isinstance(b.get("camera"), dict) else {}
        raw_fg = b.get("fgMotion") if isinstance(b.get("fgMotion"), dict) else {}
        raw_vfx = b.get("vfx") if isinstance(b.get("vfx"), dict) else {}
        ease = str(b.get("ease") or inferred["ease"]).strip()
        if ease not in VALID_GSAP_EASES:
            ease = inferred["ease"]

        cam_zoom = round(_clamp(raw_cam.get("zoom", inferred["camera"]["zoom"]), 0.98, 1.08, inferred["camera"]["zoom"]), 4)
        vfx_climax = round(_clamp01(raw_vfx.get("climax", inferred["vfx"]["climax"]), inferred["vfx"]["climax"]), 3)
        vfx_charge = round(_clamp01(raw_vfx.get("charge", inferred["vfx"]["charge"]), inferred["vfx"]["charge"]), 3)
        energy = round(_clamp01(b.get("energy", max(vfx_climax, vfx_charge * 0.75)), max(vfx_climax, vfx_charge * 0.75)), 3)
        zoom_delta = round(_clamp(b.get("zoomDelta", cam_zoom - 1.0), -0.02, 0.08, cam_zoom - 1.0), 4)

        beats.append({
            "beatIndex": len(beats) + 1,
            "phase": phase,
            "tStart": round(t_start, 3),
            "tEnd": round(t_end, 3),
            "ease": ease,
            "energy": energy,
            "zoomDelta": zoom_delta,
            "subjectAction": sa,
            "environmentReaction": er,
            "cameraMove": cam_move,
            "vfxCues": vfx_cues,
            "camera": {
                "zoom": cam_zoom,
                "panX": round(_clamp(raw_cam.get("panX", inferred["camera"]["panX"]), -0.03, 0.03, inferred["camera"]["panX"]), 4),
                "panY": round(_clamp(raw_cam.get("panY", inferred["camera"]["panY"]), -0.03, 0.03, inferred["camera"]["panY"]), 4),
                "shake": round(_clamp01(raw_cam.get("shake", inferred["camera"]["shake"]), inferred["camera"]["shake"]), 3),
            },
            "fgMotion": {
                "scale": round(_clamp(raw_fg.get("scale", inferred["fgMotion"]["scale"]), 0.98, 1.06, inferred["fgMotion"]["scale"]), 4),
                "shiftX": round(_clamp(raw_fg.get("shiftX", inferred["fgMotion"]["shiftX"]), -0.03, 0.03, inferred["fgMotion"]["shiftX"]), 4),
                "shiftY": round(_clamp(raw_fg.get("shiftY", inferred["fgMotion"]["shiftY"]), -0.03, 0.03, inferred["fgMotion"]["shiftY"]), 4),
                "swayDeg": round(_clamp(raw_fg.get("swayDeg", inferred["fgMotion"]["swayDeg"]), -3.5, 3.5, inferred["fgMotion"]["swayDeg"]), 3),
            },
            "vfx": {
                "charge": vfx_charge,
                "climax": vfx_climax,
                "bloom": round(_clamp01(raw_vfx.get("bloom", inferred["vfx"]["bloom"]), inferred["vfx"]["bloom"]), 3),
                "beamLen": round(_clamp01(raw_vfx.get("beamLen", inferred["vfx"]["beamLen"]), inferred["vfx"]["beamLen"]), 3),
                "ringExpand": round(_clamp01(raw_vfx.get("ringExpand", inferred["vfx"]["ringExpand"]), inferred["vfx"]["ringExpand"]), 3),
            },
        })
    return beats


def _normalize_stage5(raw_stage5, fallback_continuation=None):
    c = raw_stage5 if isinstance(raw_stage5, dict) else {}
    if not c and isinstance(fallback_continuation, dict):
        c = fallback_continuation
    mode = str(c.get("motionMode") or "progressive").strip().lower()
    if mode not in ("progressive", "ambient"):
        mode = "progressive"
    try:
        dur = float(c.get("durationSeconds", 5.0))
        dur = round(max(4.0, min(6.0, dur)), 1)
    except (TypeError, ValueError):
        dur = 5.0
    beats = _normalize_beats(c.get("beats"))
    if beats:
        beats[0]["tStart"] = 0.0
        for i in range(1, len(beats)):
            beats[i]["tStart"] = beats[i - 1]["tEnd"]
            if beats[i]["tEnd"] <= beats[i]["tStart"]:
                beats[i]["tEnd"] = round(min(1.0, beats[i]["tStart"] + 0.2), 3)
        beats[-1]["tEnd"] = 1.0
        last = beats[-1]
        if "opening" not in last["subjectAction"].lower() and "frame 0" not in last["subjectAction"].lower() and "frame-0" not in last["subjectAction"].lower():
            sa = last["subjectAction"].rstrip(".")
            last["subjectAction"] = (sa + ", then " if sa else "") + "settles smoothly back into the exact frame-0 opening pose"
        if "return" not in last["vfxCues"]:
            last["vfxCues"] = (last["vfxCues"] + ["return"])[:5]
        # Guarantee final beat resets HyperFrames camera & foreground transform to frame 0
        last["camera"] = {"zoom": 1.0, "panX": 0.0, "panY": 0.0, "shake": 0.0}
        last["fgMotion"] = {"scale": 1.0, "shiftX": 0.0, "shiftY": 0.0, "swayDeg": 0.0}
        last["zoomDelta"] = 0.0
        last["energy"] = 0.1
    loop_strategy = str(c.get("loopStrategy") or "cyclic_return").strip().lower()
    if loop_strategy not in ("cyclic_return", "ambient_cycle"):
        loop_strategy = "cyclic_return"
    summary = str(c.get("narrativeSummary") or "").strip()
    if not summary and beats:
        summary = "; ".join(b["subjectAction"] for b in beats if b["subjectAction"])[:280]
    loop_plan = str(c.get("loopClosurePlan") or "").strip()
    if not loop_plan:
        loop_plan = "Final recovery beat returns subject posture, lighting, and camera framing seamlessly to frame 0."
    return {
        "narrativeSummary": summary,
        "durationSeconds": dur,
        "motionMode": mode,
        "loopStrategy": loop_strategy,
        "loopClosurePlan": loop_plan,
        "beats": beats,
    }


def _normalize_hotspots(raw):
    if not isinstance(raw, list):
        return []
    out = []
    for hs in raw[:4]:
        if not isinstance(hs, dict):
            continue
        out.append({
            "x": round(_clamp01(hs.get("x", 0.5), 0.5), 3),
            "y": round(_clamp01(hs.get("y", 0.5), 0.5), 3),
            "r": round(max(0.05, min(0.35, float(hs.get("r", 0.14) or 0.14))), 3),
            "role": str(hs.get("role") or "core").strip(),
        })
    return out


def assemble_video_motion_prompt(data):
    """
    Compiles Stages 1-5 (Subject, Context, Current Action, Predicted Action, Loop Script)
    into a concrete, progressive, prompt-driven I2V prompt tailored for AI video models.
    """
    stages = data.get("stages") if isinstance(data.get("stages"), dict) else {}
    s1 = stages.get("stage1_subjectAnalysis") if isinstance(stages.get("stage1_subjectAnalysis"), dict) else {}
    s2 = stages.get("stage2_contextAnalysis") if isinstance(stages.get("stage2_contextAnalysis"), dict) else {}
    s3 = stages.get("stage3_currentActionAnalysis") if isinstance(stages.get("stage3_currentActionAnalysis"), dict) else {}
    s4 = stages.get("stage4_actionPrediction") if isinstance(stages.get("stage4_actionPrediction"), dict) else {}
    s5 = stages.get("stage5_loopScriptInference") if isinstance(stages.get("stage5_loopScriptInference"), dict) else {}

    beats = s5.get("beats") if isinstance(s5.get("beats"), list) else []
    situation = str(s3.get("frame0Situation") or data.get("currentSituation") or "").strip()
    subj_summary = str(s1.get("primarySubjectSummary") or "").strip()
    predicted = str(s4.get("predictedTrajectory") or "").strip()
    loop_plan = str(s5.get("loopClosurePlan") or "").strip()

    parts = []
    if subj_summary and situation:
        parts.append(f"Animate this exact artwork seamlessly starting from frame 0 ({subj_summary.rstrip('.')}; {situation.rstrip('.')}).")
    elif situation:
        parts.append(f"Animate this exact artwork seamlessly starting from frame 0 ({situation.rstrip('.')}).")
    elif subj_summary:
        parts.append(f"Animate this exact artwork featuring {subj_summary.rstrip('.')}.")

    if predicted:
        parts.append(f"Predicted physical motion: {predicted.rstrip('.')}.")

    if beats:
        beat_clauses = []
        for idx, b in enumerate(beats[:4], 1):
            phase = str(b.get("phase") or f"beat {idx}").strip()
            sa = str(b.get("subjectAction") or "").strip().rstrip(".")
            er = str(b.get("environmentReaction") or "").strip().rstrip(".")
            cam = str(b.get("cameraMove") or "").strip().rstrip(".")
            segs = [s for s in (sa, er, cam) if s]
            if segs:
                beat_clauses.append(f"Beat {idx} ({phase}): {', '.join(segs)}.")
        if beat_clauses:
            parts.append(" ".join(beat_clauses))

    secondary = _as_list(s4.get("secondaryMotion"))
    if secondary:
        parts.append(f"Secondary physics: {', '.join(secondary[:4])}.")

    if loop_plan:
        parts.append(f"Seamless loop closure: {loop_plan.rstrip('.')}.")
    else:
        parts.append(
            "Seamless loop closure: the final moment returns smoothly to the exact opening pose, "
            "framing, and lighting of frame 0 with zero jump cut."
        )

    art = s2.get("artStyle") if isinstance(s2.get("artStyle"), dict) else (data.get("artStyle") if isinstance(data.get("artStyle"), dict) else {})
    is_pixel = _as_bool(data.get("isPixelArt", art.get("isPixelArt", False)))
    medium = str(art.get("medium") or "").strip()
    tech = str(art.get("renderingTechnique") or "").strip()
    if is_pixel:
        parts.append(
            "Strict fidelity: preserve razor-sharp pixel art grid, exact sprite proportions, "
            "character identity, and color palette without blurring, smoothing, or morphing."
        )
    else:
        style_desc = f"{medium} ({tech})" if (medium and tech) else (medium or tech or "artwork")
        parts.append(
            f"Strict fidelity: preserve exact character face, identity, {style_desc} aesthetic, "
            "and color palette without morphing, melting, haloing, or temporal flickering."
        )

    return " ".join(parts).strip()


def _build_hyperframes_spec(raw_hf, stage1, stage2, stage4, stage5_core, mood, hotspots, is_pixel):
    hf = raw_hf if isinstance(raw_hf, dict) else {}
    raw_vfx = hf.get("vfxEffects") if isinstance(hf.get("vfxEffects"), dict) else {}

    beats = stage5_core.get("beats") or []
    blob = " ".join([
        stage2.get("weather", ""),
        stage2.get("atmosphere", ""),
        " ".join(stage2.get("environmentalElements") or []),
        " ".join(stage4.get("secondaryMotion") or []),
        " ".join(
            f"{b.get('subjectAction', '')} {b.get('environmentReaction', '')} {' '.join(b.get('vfxCues') or [])}"
            for b in beats
        ),
        mood,
    ]).lower()

    vfx_effects = {
        "snow": _as_bool(raw_vfx.get("snow", bool(re.search(r"snow|crystal|flake", blob)))),
        "stars": _as_bool(raw_vfx.get("stars", bool(re.search(r"star|twinkle|constellation|city light|cosmic", blob)) or mood == "cosmic_ethereal")),
        "embers": _as_bool(raw_vfx.get("embers", bool(re.search(r"ember|ash|fire|spark|flame|molten|explosion", blob)) or mood == "crimson_action")),
        "water": _as_bool(raw_vfx.get("water", bool(re.search(r"water|ripple|stream|ocean|sea|wave|rain", blob)))),
        "sunbeams": _as_bool(raw_vfx.get("sunbeams", bool(re.search(r"sunbeam|sunlit|shaft|ray|beam|grotto", blob)) or mood == "bioluminescent")),
        "lightning": _as_bool(raw_vfx.get("lightning", bool(re.search(r"lightning|electric|bolt|crackl|surge|voltage", blob)) or mood == "neon_electric")),
        "smoke": _as_bool(raw_vfx.get("smoke", bool(re.search(r"smoke|mist|fog|cloud|billow|dust", blob)))),
        "wind": _as_bool(raw_vfx.get("wind", bool(re.search(r"wind|breeze|sway|hair|ribbon|gown|fabric|drift", blob)))),
        "bokeh": _as_bool(raw_vfx.get("bokeh", bool(re.search(r"bokeh|glow|orb|dust|particle|shimmer", blob)))),
    }

    primary_subj = (stage1.get("subjects") or [{}])[0]
    movable_parts = primary_subj.get("movableParts") or []
    subj_bbox = primary_subj.get("bbox") or {"x": 0.25, "y": 0.2, "w": 0.5, "h": 0.6}
    subj_anchor = primary_subj.get("anchor") or {"x": 0.5, "y": 0.5}

    default_layers = [
        {"id": "background", "role": "world_backdrop", "parallaxDepth": 0.45, "source": "bg"},
        {"id": "midground_atmosphere", "role": "depth_atmosphere", "parallaxDepth": 0.75, "elements": stage2.get("environmentalElements") or []},
        {"id": "foreground_subject", "role": "hero_subject", "parallaxDepth": 1.15, "bbox": subj_bbox, "anchor": subj_anchor, "animatedParts": movable_parts},
        {"id": "foreground_vfx", "role": "particles_and_energy", "parallaxDepth": 1.35, "hotspots": hotspots, "activeEffects": [k for k, v in vfx_effects.items() if v]},
        {"id": "lighting_grade", "role": "color_and_bloom", "parallaxDepth": 1.0, "palette": stage2.get("artStyle", {}).get("palette", {})},
    ]
    layers = hf.get("layers") if isinstance(hf.get("layers"), list) and hf.get("layers") else default_layers

    max_zoom = max([1.0] + [float(b.get("camera", {}).get("zoom", 1.0)) for b in beats])
    max_fg = max([1.0] + [float(b.get("fgMotion", {}).get("scale", 1.0)) for b in beats])
    max_shake = max([0.0] + [float(b.get("camera", {}).get("shake", 0.0)) for b in beats])
    max_pan_x = max([abs(float(b.get("camera", {}).get("panX", 0.0))) for b in beats] or [0.008])
    max_pan_y = max([abs(float(b.get("camera", {}).get("panY", 0.0))) for b in beats] or [0.005])
    max_sway = max([abs(float(b.get("fgMotion", {}).get("swayDeg", 0.0))) for b in beats] or [1.0])

    # Build @hyperframes-dev's structured hyperframesPlan
    plan_depth_layers = [
        {"id": "sky_backdrop", "bbox": {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0}, "zDepth": -0.8, "motionType": "drift"},
        {"id": "midground", "bbox": {"x": 0.0, "y": 0.25, "w": 1.0, "h": 0.75}, "zDepth": -0.25, "motionType": "pulse" if vfx_effects["stars"] or vfx_effects["embers"] else "drift"},
        {"id": "hero_subject", "bbox": subj_bbox, "zDepth": 0.4, "motionType": "sway" if vfx_effects["wind"] else "breathe"},
        {"id": "foreground_frame", "bbox": {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0}, "zDepth": 0.85, "motionType": "orbit" if mood == "cosmic_ethereal" else "drift"},
    ]

    focal_zones = []
    for idx_m, part in enumerate(movable_parts[:4]):
        p_low = part.lower()
        if any(k in p_low for k in ("bow", "violin", "arm", "weapon", "sword")):
            m_type, deg = "bow_sweep", 18
        elif any(k in p_low for k in ("hair", "mane", "strand")):
            m_type, deg = "hair_flow", -15
        elif any(k in p_low for k in ("gown", "dress", "cape", "robe", "fabric", "ribbon")):
            m_type, deg = "robe_flutter", 12
        elif any(k in p_low for k in ("spark", "flame", "fire", "ember", "explosion")):
            m_type, deg = "spark_emit", -90
        elif any(k in p_low for k in ("beam", "jaw", "mouth", "charge")):
            m_type, deg = "beam_charge", 0
        elif any(k in p_low for k in ("water", "ripple", "wave")):
            m_type, deg = "water_ripple", 0
        else:
            m_type, deg = "glow_pulse", 0
        hs = hotspots[idx_m] if idx_m < len(hotspots) else None
        z_bbox = (
            {
                "x": round(_clamp01(hs["x"] - hs["r"], 0.35), 3),
                "y": round(_clamp01(hs["y"] - hs["r"], 0.35), 3),
                "w": round(_clamp01(hs["r"] * 2.0, 0.2), 3),
                "h": round(_clamp01(hs["r"] * 2.0, 0.2), 3),
            }
            if hs
            else subj_bbox
        )
        focal_zones.append({
            "id": f"zone_{idx_m + 1}",
            "label": part,
            "bbox": z_bbox,
            "motion": m_type,
            "intensity": round(0.85 if idx_m == 0 else 0.65, 2),
            "directionDeg": deg,
        })
    if not focal_zones:
        focal_zones.append({
            "id": "zone_1",
            "label": primary_subj.get("identity") or "Hero Subject",
            "bbox": subj_bbox,
            "motion": "glow_pulse",
            "intensity": 0.7,
            "directionDeg": 0,
        })

    cam_type = (
        "micro_handheld" if max_shake >= 0.45
        else ("slow_push_orbit" if mood in ("cosmic_ethereal", "solar_eclipse")
              else ("pendulum_drift" if vfx_effects["wind"] else "gentle_dolly_pan"))
    )

    pri_hex = stage2.get("artStyle", {}).get("palette", {}).get("primary", "#38bdf8")
    sec_hex = stage2.get("artStyle", {}).get("palette", {}).get("secondary", "#e2e8f0")
    key_origin = {"x": hotspots[0]["x"], "y": hotspots[0]["y"]} if hotspots else subj_anchor
    sweep_type = (
        "flicker" if vfx_effects["lightning"] or vfx_effects["embers"]
        else ("corona_pulse" if mood in ("solar_eclipse", "cosmic_ethereal")
              else ("radial_bloom" if vfx_effects["bokeh"] else "light_sweep"))
    )

    registry_presets = []
    if vfx_effects["stars"]:
        registry_presets.append("starfield")
    if vfx_effects["snow"]:
        registry_presets.append("snow")
    if mood in ("cosmic_ethereal", "bioluminescent"):
        registry_presets.append("aurora-drift")
    registry_presets.append("light-sweep-pass")
    if vfx_effects["bokeh"] or vfx_effects["sunbeams"]:
        registry_presets.append("organic-light-leak-overlay")
    if mood in ("crimson_action", "solar_eclipse", "cosmic_ethereal"):
        registry_presets.append("lens-flare")
    if max_shake >= 0.35:
        registry_presets.append("camera-shake")
    if not is_pixel:
        registry_presets.append("grain-overlay")

    hyperframes_plan = {
        "depthLayers": plan_depth_layers,
        "focalMotionZones": focal_zones,
        "cameraTrajectory": {
            "type": cam_type,
            "zoomRange": [1.0, round(min(1.06, max_zoom), 4)],
            "panX": round(min(0.03, max_pan_x), 4),
            "panY": round(min(0.02, max_pan_y), 4),
            "tiltDeg": round(min(1.5, max_sway * 0.5), 3),
        },
        "lightingCues": {
            "keyLightOrigin": key_origin,
            "rimColor": sec_hex or pri_hex,
            "sweepType": sweep_type,
            "intensity": round(0.85 if mood in ("crimson_action", "neon_electric") else 0.65, 2),
        },
        "registryPresets": registry_presets,
    }

    return {
        "composition": "16:9",
        "durationSeconds": stage5_core["durationSeconds"],
        "fps": 60,
        "isPixelArt": is_pixel,
        "vfxEffects": vfx_effects,
        "layers": layers[:6],
        "parallax": {
            "bgScaleMax": round(max_zoom, 4),
            "fgScaleMax": round(max_fg, 4),
            "subjectBbox": subj_bbox,
            "subjectAnchor": subj_anchor,
        },
        "loopBoundary": {
            "strategy": stage5_core["loopStrategy"],
            "resetWindowNorm": 0.10,
            "seamless": True,
        },
        "hyperframesPlan": hyperframes_plan,
    }


def validate_5_stages(sb):
    """Verify all 5 reasoning stages are explicitly present, populated, and non-generic."""
    errors = []
    stages = sb.get("stages") if isinstance(sb, dict) else None
    if not isinstance(stages, dict):
        return False, ["Missing top-level 'stages' object"]

    s1 = stages.get("stage1_subjectAnalysis")
    if not isinstance(s1, dict) or not s1.get("subjects") or not s1.get("primarySubjectSummary"):
        errors.append("stage1_subjectAnalysis missing subjects or primarySubjectSummary")
    else:
        first_subj = s1["subjects"][0] if isinstance(s1["subjects"], list) and s1["subjects"] else {}
        if str(first_subj.get("identity") or "").strip().lower() in ("", "subject", "primary focal subject"):
            errors.append("stage1_subjectAnalysis contains generic placeholder subject")
        if not str(first_subj.get("pose") or "").strip():
            errors.append("stage1_subjectAnalysis missing subject pose")

    s2 = stages.get("stage2_contextAnalysis")
    if not isinstance(s2, dict) or not s2.get("location") or not s2.get("lighting") or not s2.get("atmosphere"):
        errors.append("stage2_contextAnalysis missing location, lighting, or atmosphere")
    elif str(s2.get("location") or "").strip().lower() == "atmospheric environment":
        errors.append("stage2_contextAnalysis contains generic placeholder location")

    s3 = stages.get("stage3_currentActionAnalysis")
    if not isinstance(s3, dict) or not s3.get("frame0Situation") or not s3.get("momentum") or not s3.get("tension"):
        errors.append("stage3_currentActionAnalysis missing frame0Situation, momentum, or tension")

    s4 = stages.get("stage4_actionPrediction")
    if not isinstance(s4, dict) or not s4.get("logicalNextActions") or not s4.get("predictedTrajectory"):
        errors.append("stage4_actionPrediction missing logicalNextActions or predictedTrajectory")

    s5 = stages.get("stage5_loopScriptInference")
    beats = s5.get("beats") if isinstance(s5, dict) and isinstance(s5.get("beats"), list) else []
    if not isinstance(s5, dict) or len(beats) < 3 or not s5.get("videoMotionPrompt"):
        errors.append("stage5_loopScriptInference missing >=3 beats or videoMotionPrompt")
    else:
        for b in beats:
            sa = str(b.get("subjectAction") or "").strip().lower()
            if not sa or any(marker in sa for marker in GENERIC_BEAT_MARKERS):
                errors.append("stage5_loopScriptInference contains empty or generic fallback beat")
                break
            if not isinstance(b.get("camera"), dict) or not isinstance(b.get("fgMotion"), dict) or not isinstance(b.get("vfx"), dict):
                errors.append("stage5_loopScriptInference beat missing HyperFrames camera/fgMotion/vfx choreography")
                break
        hf = s5.get("hyperframes")
        if not isinstance(hf, dict) or not hf.get("layers") or not isinstance(hf.get("vfxEffects"), dict):
            errors.append("stage5_loopScriptInference missing HyperFrames spec (layers/vfxEffects)")

    return len(errors) == 0, errors


def _finalize_storyboard(raw_data, model_name):
    data = dict(raw_data) if isinstance(raw_data, dict) else {}
    raw_stages = data.get("stages") if isinstance(data.get("stages"), dict) else {}

    # Stage 1: Subject Analysis
    r1 = (
        raw_stages.get("stage1_subjectAnalysis")
        if isinstance(raw_stages.get("stage1_subjectAnalysis"), dict)
        else (data.get("subjectAnalysis") if isinstance(data.get("subjectAnalysis"), dict) else {})
    )
    subjects = _normalize_subjects(r1.get("subjects") or data.get("characters"))
    primary_subject_summary = str(r1.get("primarySubjectSummary") or "").strip()
    if not primary_subject_summary and subjects:
        primary_subject_summary = ", ".join(
            f"{s['identity']} ({s['pose'] or s['role']})" for s in subjects[:2]
        )

    stage1 = {
        "subjects": subjects,
        "primarySubjectSummary": primary_subject_summary,
    }

    # Stage 2: Context Analysis
    r2 = (
        raw_stages.get("stage2_contextAnalysis")
        if isinstance(raw_stages.get("stage2_contextAnalysis"), dict)
        else (data.get("contextAnalysis") if isinstance(data.get("contextAnalysis"), dict) else {})
    )
    art_style = _normalize_art_style(
        r2.get("artStyle") or data.get("artStyle"),
        _as_bool(data.get("isPixelArt", False)),
    )
    is_pixel = _as_bool(data.get("isPixelArt", art_style["isPixelArt"]))
    art_style["isPixelArt"] = is_pixel
    setting = _normalize_setting(r2 if r2.get("location") else data.get("setting"))
    genre = str(r2.get("genre") or data.get("genre") or "cinematic illustration").strip()
    env_elements = _as_list(r2.get("environmentalElements"), drop_none_tokens=True)[:8]
    stage2 = {
        "location": setting["location"],
        "timeOfDay": setting["timeOfDay"],
        "weather": setting["weather"],
        "lighting": setting["lighting"],
        "atmosphere": setting["atmosphere"] or f"{setting['weather']} {setting['timeOfDay']} with {setting['lighting']}",
        "depthLayers": setting["depthLayers"] or ["foreground", "midground", "background"],
        "genre": genre,
        "artStyle": art_style,
        "environmentalElements": env_elements,
    }

    # Stage 3: Current Action Analysis (Frame 0)
    r3 = (
        raw_stages.get("stage3_currentActionAnalysis")
        if isinstance(raw_stages.get("stage3_currentActionAnalysis"), dict)
        else (data.get("actionAnalysis") if isinstance(data.get("actionAnalysis"), dict) else {})
    )
    frame0_situation = str(r3.get("frame0Situation") or data.get("currentSituation") or "").strip()
    active_forces = _as_list(r3.get("activeForces"), drop_none_tokens=True)[:6]
    frozen_cues = _as_list(r3.get("frozenMotionCues"), drop_none_tokens=True)[:6]
    energy_state = str(r3.get("energyState") or "building").strip().lower()
    if energy_state not in ("calm", "building", "peak", "pulsing", "dynamic"):
        energy_state = "building"
    momentum = str(r3.get("momentum") or (", ".join(active_forces[:2]) if active_forces else "")).strip()
    tension = str(r3.get("tension") or (f"{energy_state} energy poise" if frame0_situation else "")).strip()
    stage3 = {
        "frame0Situation": frame0_situation,
        "momentum": momentum,
        "tension": tension,
        "activeForces": active_forces,
        "frozenMotionCues": frozen_cues,
        "energyState": energy_state,
        "cameraFraming": str(r3.get("cameraFraming") or "Cinematic wide 16:9 composition").strip(),
    }

    # Stage 4: Action Prediction (from Stages 1-3)
    r4 = (
        raw_stages.get("stage4_actionPrediction")
        if isinstance(raw_stages.get("stage4_actionPrediction"), dict)
        else (data.get("actionPrediction") if isinstance(data.get("actionPrediction"), dict) else {})
    )
    logical_next = _as_list(r4.get("logicalNextActions"), drop_none_tokens=True)[:6]
    cause_effect = _as_list(r4.get("physicalCauseAndEffect"), drop_none_tokens=True)[:6]
    predicted_traj = str(r4.get("predictedTrajectory") or "").strip()
    if not predicted_traj and logical_next:
        predicted_traj = "; ".join(logical_next[:3])
    if not logical_next and predicted_traj:
        logical_next = [predicted_traj]
    stage4 = {
        "logicalNextActions": logical_next,
        "physicalCauseAndEffect": cause_effect,
        "predictedTrajectory": predicted_traj,
        "secondaryMotion": _as_list(r4.get("secondaryMotion"), drop_none_tokens=True)[:6],
        "avoidedIrreversibleEvents": _as_list(r4.get("avoidedIrreversibleEvents"), drop_none_tokens=True)[:5],
    }

    # Stage 5: Looping Video Script Inference (from Stages 1-4)
    r5 = (
        raw_stages.get("stage5_loopScriptInference")
        if isinstance(raw_stages.get("stage5_loopScriptInference"), dict)
        else (data.get("loopScript") if isinstance(data.get("loopScript"), dict) else {})
    )
    stage5_core = _normalize_stage5(r5, data.get("continuationScript"))

    mood = str(data.get("mood") or ("pixel_retro" if is_pixel else "cinematic_ambient")).strip().lower()
    if mood not in VALID_MOODS:
        mood = "pixel_retro" if is_pixel else "cinematic_ambient"

    budget = str(data.get("motionBudget") or "moderate").strip().lower()
    if budget not in ("subtle", "moderate", "dynamic"):
        budget = "moderate"

    neg_prompt = str(
        r5.get("negativePrompt")
        or data.get("negativePrompt")
        or "blurry, deformed, morphing, melting face, flickering, jump cut, watermark, text, static slideshow"
    ).strip()

    hotspots = _normalize_hotspots(data.get("hotspots"))
    hyperframes_spec = _build_hyperframes_spec(
        r5.get("hyperframes") or data.get("hyperframes"),
        stage1, stage2, stage4, stage5_core, mood, hotspots, is_pixel,
    )

    stage5_full = {
        **stage5_core,
        "hyperframes": hyperframes_spec,
        "hyperframesPlan": hyperframes_spec["hyperframesPlan"],
        "negativePrompt": neg_prompt,
    }

    normalized = {
        "ok": True,
        "pipelineVersion": "7-stage-v1",
        "model": model_name,
        "mood": mood,
        "hotspots": hotspots,
        "isPixelArt": is_pixel,
        "motionBudget": budget,
        "negativePrompt": neg_prompt,
        "palette": art_style["palette"],
        "hyperframes": hyperframes_spec,
        "hyperframesPlan": hyperframes_spec["hyperframesPlan"],
        "stages": {
            "stage1_subjectAnalysis": stage1,
            "stage2_contextAnalysis": stage2,
            "stage3_currentActionAnalysis": stage3,
            "stage4_actionPrediction": stage4,
            "stage5_loopScriptInference": stage5_full,
        },
        # Direct 5-stage top-level aliases
        "subjectAnalysis": stage1,
        "contextAnalysis": stage2,
        "actionAnalysis": stage3,
        "actionPrediction": stage4,
        "loopScript": stage5_full,
        # Backward-compatible top-level aliases
        "characters": subjects,
        "setting": setting,
        "genre": genre,
        "artStyle": art_style,
        "currentSituation": frame0_situation,
        "continuationScript": stage5_core,
        "motionMode": stage5_core["motionMode"],
    }

    compiled_prompt = assemble_video_motion_prompt(normalized)
    normalized["stages"]["stage5_loopScriptInference"]["videoMotionPrompt"] = compiled_prompt
    normalized["videoMotionPrompt"] = compiled_prompt

    valid, val_errors = validate_5_stages(normalized)
    normalized["stagesValid"] = valid
    if val_errors:
        normalized["validationWarnings"] = val_errors
    return normalized


def _build_vision_prompt(theme_name):
    return (
        f'Perform a rigorous 5-STAGE cinematic video reasoning analysis on this artwork (theme: "{theme_name or "Custom"}").\n'
        "You MUST reason strictly step-by-step in order:\n"
        "  STAGE 1 (Subject Analysis): Identify EVERY subject/character/focal object — including both the primary hero/creature AND any secondary scale-anchor figures (e.g. lone pedestrian, vehicles, companions) — with appearance/anatomy/attire, exact frame-0 pose, expression, movable parts (hair, limbs, cape, weapons, jaw, chest, dorsal spines, tail, flames, tentacles), props, and bounding boxes.\n"
        "  STAGE 2 (Context Analysis): Analyze the world/setting, time of day, weather, lighting setup, atmosphere, foreground/midground/background depth layers, genre, exact art style (medium, brushwork/pixel grid, palette), and dynamic environmental elements (clouds, smoke plumes, power lines, neon signs, wet street reflections).\n"
        "  STAGE 3 (Current Action Analysis): Analyze what is physically happening RIGHT NOW in frame 0 — exact momentum (direction & motion energy), physical/dramatic tension poised to release, active forces (wind, gravity, energy charge), frozen motion cues visible in the static image, current energy state, and camera framing.\n"
        "  STAGE 4 (Action Prediction): Deduct logically from Stages 1-3 what happens NEXT over the next 4-6 seconds — primary subject actions, physical cause-and-effect on the world, secondary motion across ALL depth layers (clouds/smoke/wires/reflections/cloth/hair/particles), and what irreversible events must be avoided so the loop remains natural.\n"
        "  STAGE 5 (Looping Video Script Inference): Synthesize Stages 1-4 into a complete seamless 3-beat cyclic 4-6 second HyperFrames-ready video script (Beat 1: anticipation/build, Beat 2: sustained climax/peak follow-through, Beat 3: smooth recovery returning to the EXACT frame-0 pose, lighting, and camera framing so the last frame connects invisibly back to frame 0). Note: tStart and tEnd are normalized loop progress from 0.0 to 1.0 (NOT seconds). Include explicit numeric HyperFrames beat choreography (`ease`, `camera` {zoom, panX, panY, shake}, `fgMotion` {scale, shiftX, shiftY, swayDeg}, `vfx` {charge, climax, bloom, beamLen, ringExpand}) and `hyperframes.vfxEffects`.\n\n"
        "CRITICAL QUALITY RULES:\n"
        "- Do NOT produce generic sticker breathing, static wobble, or an abrupt 1-beat 'tiny laser flash while the rest of the scene stays frozen' cliché.\n"
        "- Stay strictly faithful to the artwork's ACTUAL color palette (e.g. do NOT invent off-palette blue/green lasers in a crimson-orange scene unless those colors exist in the image).\n"
        "- Describe continuous, synchronized, physically grounded motion across foreground, midground, and background throughout all 3 beats.\n"
        "Return ONLY valid JSON matching this EXACT schema:\n"
        "{\n"
        '  "stages": {\n'
        '    "stage1_subjectAnalysis": {\n'
        '      "primarySubjectSummary": "1 crisp sentence naming the main subject(s) and key visual traits",\n'
        '      "subjects": [\n'
        '        {\n'
        '          "identity": "who/what they are",\n'
        '          "role": "protagonist|antagonist|creature|focal_object",\n'
        '          "appearance": "distinctive physical features, clothing, surface materials",\n'
        '          "pose": "exact pose at frame 0",\n'
        '          "expression": "facial expression / demeanor",\n'
        '          "movableParts": ["specific parts that should animate naturally"],\n'
        '          "props": ["visible instruments/weapons/objects (empty array if none)"],\n'
        '          "bbox": {"x": 0.0, "y": 0.0, "w": 0.5, "h": 0.6}\n'
        '        }\n'
        '      ]\n'
        '    },\n'
        '    "stage2_contextAnalysis": {\n'
        '      "location": "specific setting/world",\n'
        '      "timeOfDay": "night|dusk|day|dawn|timeless",\n'
        '      "weather": "clear|storm|snow|smoke|mist|embers|cosmic_wind",\n'
        '      "lighting": "key/rim/ambient light sources and color temperatures",\n'
        '      "atmosphere": "mood and air density/particles",\n'
        '      "depthLayers": ["foreground", "midground", "background"],\n'
        '      "genre": "e.g. cosmic fantasy, kaiju sci-fi pixel action, pop-art occult, bioluminescent nature",\n'
        '      "environmentalElements": ["clouds", "sparks", "water ripples", "city lights", "..."],\n'
        '      "artStyle": {\n'
        '        "medium": "e.g. pixel art, painterly digital anime, comic pop-art, 3D render",\n'
        '        "renderingTechnique": "specific brushwork/linework/pixel technique",\n'
        '        "isPixelArt": false,\n'
        '        "palette": {"primary": "#RRGGBB", "secondary": "#RRGGBB"}\n'
        '      }\n'
        '    },\n'
        '    "stage3_currentActionAnalysis": {\n'
        '      "frame0Situation": "what is physically happening at the instant of frame 0",\n'
        '      "momentum": "exact direction and speed of active subject/environmental motion at frame 0",\n'
        '      "tension": "physical or narrative tension poised to unfold next",\n'
        '      "activeForces": ["wind direction", "gravity", "energy charge", "tension"],\n'
        '      "frozenMotionCues": ["specific visual cues proving motion is underway in frame 0"],\n'
        '      "energyState": "calm|building|peak|pulsing|dynamic",\n'
        '      "cameraFraming": "shot type, angle, lens depth"\n'
        '    },\n'
        '    "stage4_actionPrediction": {\n'
        '      "logicalNextActions": ["step 1 natural action", "step 2 follow-through", "step 3 cyclic return"],\n'
        '      "physicalCauseAndEffect": ["action -> environmental reaction"],\n'
        '      "predictedTrajectory": "1-2 sentence coherent physical arc over 4-6 seconds",\n'
        '      "secondaryMotion": ["hair/fabric/particles/reflections responding to primary action"],\n'
        '      "avoidedIrreversibleEvents": ["what must NOT happen so the scene loops cleanly"]\n'
        '    },\n'
        '    "stage5_loopScriptInference": {\n'
        '      "narrativeSummary": "1-2 sentence summary of the complete looping video story",\n'
        '      "durationSeconds": 5.0,\n'
        '      "motionMode": "progressive" or "ambient",\n'
        '      "loopStrategy": "cyclic_return" or "ambient_cycle",\n'
        '      "loopClosurePlan": "exact description of how Beat 3 returns seamlessly to frame 0 pose, lighting, and framing",\n'
        '      "beats": [\n'
        '        {"beatIndex": 1, "phase": "anticipation", "tStart": 0.0, "tEnd": 0.35, "ease": "sine.inOut", "subjectAction": "...", "environmentReaction": "...", "cameraMove": "...", "vfxCues": ["..."], "camera": {"zoom": 1.018, "panX": 0.004, "panY": -0.002, "shake": 0.0}, "fgMotion": {"scale": 1.012, "shiftX": 0.005, "shiftY": -0.003, "swayDeg": 0.6}, "vfx": {"charge": 0.9, "climax": 0.25, "bloom": 0.4, "beamLen": 0.2, "ringExpand": 0.2}},\n'
        '        {"beatIndex": 2, "phase": "climax", "tStart": 0.35, "tEnd": 0.72, "ease": "power2.out", "subjectAction": "...", "environmentReaction": "...", "cameraMove": "...", "vfxCues": ["..."], "camera": {"zoom": 1.04, "panX": -0.005, "panY": 0.003, "shake": 0.15}, "fgMotion": {"scale": 1.028, "shiftX": -0.006, "shiftY": -0.006, "swayDeg": 1.2}, "vfx": {"charge": 0.85, "climax": 1.0, "bloom": 0.88, "beamLen": 0.6, "ringExpand": 0.5}},\n'
        '        {"beatIndex": 3, "phase": "recovery", "tStart": 0.72, "tEnd": 1.0, "ease": "power2.inOut", "subjectAction": "... returning to exact frame-0 opening pose", "environmentReaction": "... settling to opening state", "cameraMove": "returns smoothly to opening framing", "vfxCues": ["..."], "camera": {"zoom": 1.0, "panX": 0.0, "panY": 0.0, "shake": 0.0}, "fgMotion": {"scale": 1.0, "shiftX": 0.0, "shiftY": 0.0, "swayDeg": 0.0}, "vfx": {"charge": 0.1, "climax": 0.05, "bloom": 0.15, "beamLen": 0.0, "ringExpand": 0.0}}\n'
        '      ],\n'
        '      "hyperframes": {\n'
        '        "vfxEffects": {"snow": false, "stars": false, "embers": false, "water": false, "sunbeams": false, "lightning": false, "smoke": false, "wind": false, "bokeh": false}\n'
        '      },\n'
        '      "negativePrompt": "comma-separated style-specific artifacts to avoid"\n'
        '    }\n'
        '  },\n'
        '  "mood": "one of [crimson_action, cosmic_ethereal, neon_electric, bioluminescent, solar_eclipse, pixel_retro, cinematic_ambient]",\n'
        '  "hotspots": [{"x": 0.5, "y": 0.5, "r": 0.14, "role": "jaw|spine|eyes|weapon|horizon|core|sky"}],\n'
        '  "motionBudget": "subtle|moderate|dynamic",\n'
        '  "isPixelArt": false\n'
        "}"
    )


def _extract_json_block(txt):
    m = re.search(r"\{[\s\S]*\}", txt or "")
    if not m:
        raise ValueError(f"Non-JSON response: {(txt or '')[:120]}")
    return json.loads(m.group(0))


def _run_agy_cli_fallback(image_path, prompt):
    agy_bin = shutil.which("agy") or shutil.which("agy.cmd")
    if not agy_bin:
        return None, "agy CLI not found"
    abs_img = os.path.abspath(image_path)
    cli_prompt = (
        f"Inspect the image file at {abs_img} and answer the following request.\n\n{prompt}"
    )
    try:
        res = subprocess.run(
            [agy_bin, "-p", cli_prompt],
            capture_output=True,
            text=True,
            timeout=60,
            encoding="utf-8",
            errors="ignore",
        )
        if res.returncode == 0 and res.stdout:
            data = _extract_json_block(res.stdout.strip())
            sb = _finalize_storyboard(data, "agy-cli-vision")
            if sb.get("stagesValid"):
                return sb, ""
            return None, f"agy invalid stages: {sb.get('validationWarnings')}"
        return None, (res.stderr or res.stdout or f"agy exit {res.returncode}")[:180]
    except Exception as exc:
        return None, str(exc)[:180]


def generate_storyboard(image_path, theme_name="", repo_root=None):
    if repo_root is None:
        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    keys = load_keys(repo_root)
    prompt = _build_vision_prompt(theme_name)

    im = ImageOps.exif_transpose(Image.open(image_path)).convert("RGB")
    im.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=88)
    img_bytes = buf.getvalue()
    b64 = base64.b64encode(img_bytes).decode("utf-8")

    last_err = "No GEMINI_API_KEY found" if not keys else ""
    if keys:
        try:
            from google import genai
            from google.genai import types
        except Exception as exc:
            genai = None
            types = None
            last_err = f"google-genai import error: {exc}"

        if genai is not None:
            http_opts = {"timeout": 40000, "retry_options": {"attempts": 1}}
            gen_cfg = types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.35,
            )
            for model_name in VISION_GENERATE_MODELS:
                for key in keys:
                    try:
                        client = genai.Client(api_key=key, http_options=http_opts)
                        resp = client.models.generate_content(
                            model=model_name,
                            contents=[
                                types.Part.from_bytes(data=img_bytes, mime_type="image/jpeg"),
                                prompt,
                            ],
                            config=gen_cfg,
                        )
                        txt = (getattr(resp, "text", None) or "").strip()
                        data = _extract_json_block(txt)
                        sb = _finalize_storyboard(data, model_name)
                        if not sb.get("stagesValid"):
                            last_err = f"{model_name}: invalid stages {sb.get('validationWarnings')}"
                            continue
                        return sb
                    except Exception as exc:
                        last_err = f"{model_name}: {str(exc)[:160]}"
                        continue

            # Interactions API fallback: gemini-4-hydrogen
            for key in keys:
                try:
                    client = genai.Client(api_key=key, http_options=http_opts)
                    inter = client.interactions.create(
                        model="gemini-4-hydrogen",
                        input=[
                            {"type": "image", "data": b64, "mime_type": "image/jpeg"},
                            {"type": "text", "text": prompt},
                        ],
                        store=False,
                    )
                    txt = (inter.output_text or "").strip()
                    data = _extract_json_block(txt)
                    sb = _finalize_storyboard(data, "gemini-4-hydrogen")
                    if not sb.get("stagesValid"):
                        last_err = f"gemini-4-hydrogen: invalid stages {sb.get('validationWarnings')}"
                        continue
                    return sb
                except Exception as exc:
                    last_err = f"gemini-4-hydrogen: {str(exc)[:160]}"
                    continue

    cli_res, cli_err = _run_agy_cli_fallback(image_path, prompt)
    if cli_res is not None:
        return cli_res
    if cli_err:
        last_err = f"{last_err} | agy: {cli_err}" if last_err else cli_err

    return {"ok": False, "error": last_err}


def main():
    ap = argparse.ArgumentParser(description="5-Stage Semantic Video Reasoning & Looping Script Analyzer")
    ap.add_argument("image_path")
    ap.add_argument("--name", default="")
    ap.add_argument("--out", default="")
    ap.add_argument("--pretty", action="store_true", help="Pretty-print JSON output to stdout")
    args = ap.parse_args()
    res = generate_storyboard(args.image_path, theme_name=args.name)
    if args.out and res.get("ok"):
        out_dir = os.path.dirname(os.path.abspath(args.out))
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(res, f, ensure_ascii=False, indent=2)
    print(json.dumps(res, ensure_ascii=False, indent=2 if args.pretty else None))
    if not res.get("ok"):
        sys.exit(1)


if __name__ == "__main__":
    main()
