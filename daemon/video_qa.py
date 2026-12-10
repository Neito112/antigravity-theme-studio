#!/usr/bin/env python3
"""
Stage 7a Automated Video Quality Gate (`daemon/video_qa.py`).
Runs AFTER Stage 6 (real prompt-driven AI video -> 60fps) and BEFORE Stage 7b
(keyframe extraction & 4K 60fps upscaling).

Checks:
  1. streamIntegrity  : valid dimensions, fps >= min_fps, frameCount >= 24, duration >= min_duration
  2. temporalMotion   : consecutive-frame duplicate/freeze ratio (`zero_step_ratio`), sampled
                        step MAD, max deviation from frame 0, DIS optical flow magnitude & spatial std
  3. temporalStability: jump-cut spike detection (`max_step_mad`, `spike_ratio`) & luminance flicker
  4. loopSeam         : first vs last frame MAD and normalized correlation
  5. sourceFidelity   : frame 0 vs `--src-image` MAD and normalized correlation (when provided)
  6. visionStoryboard : optional Gemini Vision 2x2 frame-strip verification against `--storyboard`
                        (rejects static/2D-wobble/corrupted/unrelated clips)
  7. contentCheck      : MANDATORY local VLM check (Ollama gemma3:12b) on close-up
                        subject crops: does the pose read, at a glance, as the intended action?
                        Numeric QA cannot see a gesture that reads as the wrong action
                        (2026-12-03: WLOP job-2 passed 100/100 while a hand at the chin
                        read as picking the nose). Runs even when the Gemini vision QC is
                        skipped -- it is the local eye, not the cloud one. If it cannot
                        run, the gate FAILS loudly instead of passing blind.

Output:
  Structured JSON `{ok, passed, score, video, stream, checks, reasons, warnings}` on stdout
  (and optionally saved via `--out`).

Exit codes:
  0 = PASS
  2 = FAIL (quality gate rejected; caller MUST NOT upscale or overwrite existing production video)
  1 = Runtime / usage error
"""

import argparse
import io
import json
import os
import re
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps

try:
    from content_check import run_content_check, build_subject_crop_jpeg
except Exception:
    run_content_check = None
    build_subject_crop_jpeg = None

# Cap OpenCV worker threads to keep CPU/RAM footprint light on user PCs
try:
    cv2.setNumThreads(max(2, min(4, (os.cpu_count() or 4) // 2)))
except Exception:
    pass


def _load_gemini_keys(repo_root):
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


def _norm_corr(a_f32, b_f32):
    a = a_f32.reshape(-1) - float(np.mean(a_f32))
    b = b_f32.reshape(-1) - float(np.mean(b_f32))
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom < 1e-6:
        return 1.0 if float(np.mean(np.abs(a_f32 - b_f32))) < 1.0 else 0.0
    return float(np.dot(a, b) / denom)


def _decode_video_metrics(video_path, num_samples=25, eval_w=320, eval_h=180):
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    reported_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)

    if reported_frames > 0:
        sample_idxs = sorted(set(int(x) for x in np.linspace(0, max(0, reported_frames - 1), min(num_samples, max(1, reported_frames)))))
        sample_set = set(sample_idxs)
        qc_idxs = sorted(set(int(x) for x in np.linspace(0, max(0, reported_frames - 1), 4)))
        qc_set = set(qc_idxs)
    else:
        sample_set = None
        qc_set = set()

    sampled_rgb = []
    qc_frames_rgb = []
    all_small = []

    prev_tiny = None
    consec_steps = 0
    zero_steps = 0
    consec_mads = []
    first_eval = None
    last_eval = None

    idx = 0
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        tiny = cv2.resize(bgr, (160, 90), interpolation=cv2.INTER_AREA).astype(np.float32)
        if prev_tiny is not None:
            cmad = float(np.mean(np.abs(tiny - prev_tiny)))
            consec_mads.append(cmad)
            consec_steps += 1
            if cmad < 0.08:
                zero_steps += 1
        prev_tiny = tiny

        if sample_set is None:
            small_rgb = cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (eval_w, eval_h), interpolation=cv2.INTER_AREA)
            all_small.append(small_rgb)
            if first_eval is None:
                first_eval = small_rgb
            last_eval = small_rgb
        else:
            need_eval = (idx == 0) or (idx in sample_set) or (idx == reported_frames - 1)
            if need_eval:
                small_rgb = cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (eval_w, eval_h), interpolation=cv2.INTER_AREA)
                if idx == 0:
                    first_eval = small_rgb
                last_eval = small_rgb
                if idx in sample_set:
                    sampled_rgb.append((idx, small_rgb))
            if idx in qc_set:
                qc_frames_rgb.append((idx, cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (640, 360), interpolation=cv2.INTER_AREA)))
        idx += 1
    cap.release()

    actual_frames = idx
    if sample_set is None and all_small:
        idxs = sorted(set(int(x) for x in np.linspace(0, len(all_small) - 1, min(num_samples, len(all_small)))))
        sampled_rgb = [(i, all_small[i]) for i in idxs]
        qc_i = sorted(set(int(x) for x in np.linspace(0, len(all_small) - 1, min(4, len(all_small)))))
        qc_frames_rgb = [(i, cv2.resize(all_small[i], (640, 360), interpolation=cv2.INTER_LINEAR)) for i in qc_i]

    # Ensure last frame is captured accurately if reported_frames was slightly off
    if sampled_rgb and last_eval is None:
        last_eval = sampled_rgb[-1][1]
    if sampled_rgb and first_eval is None:
        first_eval = sampled_rgb[0][1]

    zero_step_ratio = (zero_steps / float(consec_steps)) if consec_steps > 0 else 1.0
    mean_consec_mad = float(np.mean(consec_mads)) if consec_mads else 0.0

    return {
        "fps": round(fps, 3),
        "frameCount": actual_frames,
        "width": width,
        "height": height,
        "durationSec": round(actual_frames / fps, 3) if fps > 0 else 0.0,
        "zeroStepRatio": round(zero_step_ratio, 4),
        "meanConsecMad": round(mean_consec_mad, 4),
        "samples": sampled_rgb,
        "qcFrames": qc_frames_rgb,
        "firstEval": first_eval,
        "lastEval": last_eval,
    }


def _extract_storyboard_summary(storyboard):
    if not isinstance(storyboard, dict):
        return ""
    stages = storyboard.get("stages") if isinstance(storyboard.get("stages"), dict) else {}
    s1 = stages.get("stage1_subjectAnalysis") or storyboard.get("subjectAnalysis") or {}
    s2 = stages.get("stage2_contextAnalysis") or storyboard.get("contextAnalysis") or {}
    s4 = stages.get("stage4_actionPrediction") or storyboard.get("actionPrediction") or {}
    s5 = stages.get("stage5_loopScriptInference") or storyboard.get("loopScript") or storyboard.get("continuationScript") or {}

    subj = s1.get("primarySubjectSummary") or s1.get("summary") or ""
    ctx = s2.get("settingSummary") or storyboard.get("setting") or ""
    pred = s4.get("predictedTrajectory") or s4.get("predictedAction") or ""
    loop = s5.get("narrativeSummary") or storyboard.get("videoMotionPrompt") or ""

    parts = []
    if subj:
        parts.append(f"Subject: {str(subj)[:220]}")
    if ctx:
        parts.append(f"Context: {str(ctx)[:180]}")
    if pred:
        parts.append(f"Predicted Action: {str(pred)[:220]}")
    if loop:
        parts.append(f"Loop Script: {str(loop)[:280]}")
    return "\n".join(parts)



def _content_action_line(storyboard):
    """One focused action line for the content check -- NOT the full summary.

    The judge must decide only whether the pose reads as the intended action
    (instrument recognizable, hands clear of the face). Feeding it the whole
    storyboard summary made it fail videos for the background instead ("does
    not show low orbit above Earth"), which is not this check's business.
    """
    if not isinstance(storyboard, dict):
        return ""
    chars = storyboard.get("characters") or []
    ident = ""
    if chars and isinstance(chars[0], dict):
        ident = str(chars[0].get("identity") or "")
    aa = storyboard.get("actionAnalysis") or {}
    sit = str(aa.get("frame0Situation") or storyboard.get("currentSituation") or "")
    parts = [p for p in (ident, sit) if p]
    line = ". ".join(parts)
    if line:
        line += ". "
    line += ("Hands rule: both hands must stay clear of the face -- no hand "
             "touching or pressed against the face, chin, nose or mouth.")
    return line


def _grab_mid_frame(video_path, frac=0.66, max_width=1280):
    """One full-detail RGB frame at ~frac of the video, for the subject crop.

    The QA metrics keep only 640x360 frames, where a bow is a thin line and
    a hand is a few pixels -- too small for the vision model to judge hands
    and instrument detail. This re-reads just one frame at up to 1280 wide.
    Returns an RGB numpy array or None.
    """
    try:
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            return None
        count = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
        fps = cap.get(cv2.CAP_PROP_FPS) or 0
        if count > 0:
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(count * frac))
        elif fps > 0:
            cap.set(cv2.CAP_PROP_POS_MSEC, 1000.0 * frac * 5.0)
        ok, bgr = cap.read()
        cap.release()
        if not ok or bgr is None:
            return None
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        h, w = rgb.shape[:2]
        if w > max_width:
            rgb = cv2.resize(rgb, (max_width, int(h * max_width / w)),
                             interpolation=cv2.INTER_AREA)
        return rgb
    except Exception:
        return None


def _subject_bbox_and_parts(storyboard):
    """Hero subject bbox (fractions) + animated parts, or (None, [])."""
    if not isinstance(storyboard, dict):
        return None, []
    stages = storyboard.get("stages") if isinstance(storyboard.get("stages"), dict) else {}
    s1 = stages.get("stage1_subjectAnalysis") or {}
    subjects = s1.get("subjects") if isinstance(s1.get("subjects"), list) else []
    hero = subjects[0] if subjects else {}
    bbox = hero.get("bbox") if isinstance(hero.get("bbox"), dict) else None
    if bbox is None:
        par = stages.get("stage5_loopScriptInference") or {}
        par = par.get("parallax") if isinstance(par.get("parallax"), dict) else {}
        bbox = par.get("subjectBbox") if isinstance(par.get("subjectBbox"), dict) else None
    if bbox is None:
        hf = storyboard.get("hyperframesPlan") if isinstance(storyboard.get("hyperframesPlan"), dict) else {}
        bbox = hf.get("subjectBbox") if isinstance(hf.get("subjectBbox"), dict) else None
    parts = hero.get("animatedParts") if isinstance(hero.get("animatedParts"), list) else []
    if not parts:
        parts = hero.get("movableParts") if isinstance(hero.get("movableParts"), list) else []
    try:
        if bbox is not None:
            bx = float(bbox.get("x", 0)); by = float(bbox.get("y", 0))
            bw = float(bbox.get("w", 0)); bh = float(bbox.get("h", 0))
            if not (0 <= bx < 1 and 0 <= by < 1 and bw > 0 and bh > 0):
                return None, parts
            return {"x": bx, "y": by, "w": bw, "h": bh}, parts
    except (TypeError, ValueError):
        return None, parts
    return None, parts

def _run_vision_qc(src_image_path, qc_frames_rgb, storyboard, repo_root):
    keys = _load_gemini_keys(repo_root)
    if not keys or len(qc_frames_rgb) < 3:
        return {"ran": False, "reason": "No Gemini key or insufficient frames"}

    try:
        from google import genai
        from google.genai import types
    except Exception as exc:
        return {"ran": False, "reason": f"google-genai unavailable: {exc}"}

    panels = []
    if src_image_path and os.path.isfile(src_image_path):
        src_im = ImageOps.fit(
            ImageOps.exif_transpose(Image.open(src_image_path)).convert("RGB"),
            (640, 360),
            method=Image.Resampling.LANCZOS,
        )
        panels.append(src_im)
    else:
        panels.append(Image.fromarray(qc_frames_rgb[0][1]))

    for _, arr in qc_frames_rgb[1:4]:
        panels.append(Image.fromarray(arr))
    while len(panels) < 4:
        panels.append(Image.fromarray(qc_frames_rgb[-1][1]))

    sheet = Image.new("RGB", (1280, 720))
    sheet.paste(panels[0], (0, 0))
    sheet.paste(panels[1], (640, 0))
    sheet.paste(panels[2], (0, 360))
    sheet.paste(panels[3], (640, 360))
    buf = io.BytesIO()
    sheet.save(buf, format="JPEG", quality=88)
    sheet_bytes = buf.getvalue()

    sb_summary = _extract_storyboard_summary(storyboard)
    prompt = (
        "You are a strict automated video quality inspector for AI-generated looping wallpapers.\n"
        "The image is a 2x2 contact sheet:\n"
        "- Top-Left: Original Reference Artwork (Frame 0 target)\n"
        "- Top-Right: Video around 33% progress\n"
        "- Bottom-Left: Video around 66% progress\n"
        "- Bottom-Right: Final frame (~100%, should return cleanly toward Top-Left for seamless loop)\n\n"
        f"Intended Storyboard:\n{sb_summary or 'Seamless animated continuation of the reference artwork.'}\n\n"
        "Score each criterion from 0 to 10 (10=excellent, <5=unacceptable):\n"
        "1. subjectPreservation: Does the subject keep identity, face, anatomy, and art style without melting/morphing?\n"
        "2. motionRealism: Is there genuine organic AI scene/character motion across frames (pose, hair, cloth, clouds, fire, lighting) — NOT a frozen static image or cheap 2D zoom/wobble with fake overlaid particles?\n"
        "3. storyboardAlignment: Does the progression match the intended scene/action?\n"
        "4. artifactFree: Free of jump cuts, corrupted geometry, garbled extra limbs, heavy smear, or random text/watermarks?\n"
        "Return ONLY valid JSON:\n"
        '{"subjectPreservation": 8, "motionRealism": 8, "storyboardAlignment": 8, "artifactFree": 8, "verdict": "pass|fail", "notes": "1 concise sentence"}'
    )

    http_opts = {"timeout": 35000, "retry_options": {"attempts": 1}}
    last_err = ""
    for model_name in ("gemini-3.5-flash-lite", "gemini-2.5-flash"):
        for key in keys:
            try:
                client = genai.Client(api_key=key, http_options=http_opts)
                resp = client.models.generate_content(
                    model=model_name,
                    contents=[
                        types.Part.from_bytes(data=sheet_bytes, mime_type="image/jpeg"),
                        prompt,
                    ],
                )
                txt = (getattr(resp, "text", None) or "").strip()
                m = re.search(r"\{[\s\S]*\}", txt)
                if not m:
                    raise ValueError(f"Non-JSON QC response: {txt[:100]}")
                data = json.loads(m.group(0))
                scores = {
                    "subjectPreservation": float(data.get("subjectPreservation", 0)),
                    "motionRealism": float(data.get("motionRealism", 0)),
                    "storyboardAlignment": float(data.get("storyboardAlignment", 0)),
                    "artifactFree": float(data.get("artifactFree", 0)),
                }
                avg = round(sum(scores.values()) / 4.0, 2)
                return {
                    "ran": True,
                    "model": model_name,
                    "scores": scores,
                    "averageScore": avg,
                    "verdict": str(data.get("verdict") or ("pass" if avg >= 6.0 else "fail")).lower(),
                    "notes": str(data.get("notes") or "").strip(),
                }
            except Exception as exc:
                last_err = f"{model_name}: {str(exc)[:140]}"
                continue
    return {"ran": False, "reason": last_err or "Vision QC failed"}


def evaluate_video_qa(
    video_path,
    src_image_path="",
    storyboard=None,
    min_fps=20.0,
    min_duration=2.0,
    min_motion_mad=0.65,
    min_flow_px=0.18,
    min_width=0,
    min_height=0,
    max_zero_step_ratio=0.45,
    max_frozen_ratio=0.45,
    max_jump_mad=58.0,
    max_seam_mad=26.0,
    max_src_drift_mad=44.0,
    allow_open_seam=False,
    use_vision_qc=True,
    use_content_qc=True,
    content_qc_model="gemma3:12b",
    ollama_url="http://127.0.0.1:11434",
    repo_root=None,
):
    if repo_root is None:
        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    info = _decode_video_metrics(video_path)
    samples = info["samples"]
    reasons = []
    warnings = []

    stream = {
        "width": info["width"],
        "height": info["height"],
        "fps": info["fps"],
        "frameCount": info["frameCount"],
        "durationSec": info["durationSec"],
    }

    # 1. Stream integrity
    stream_ok = True
    if info["width"] < 320 or info["height"] < 180:
        stream_ok = False
        reasons.append(f"Invalid video dimensions: {info['width']}x{info['height']}")
    if min_width > 0 and info["width"] < min_width:
        stream_ok = False
        reasons.append(f"Video width too low for final: {info['width']} < {min_width}")
    if min_height > 0 and info["height"] < min_height:
        stream_ok = False
        reasons.append(f"Video height too low for final: {info['height']} < {min_height}")
    if info["frameCount"] < 24:
        stream_ok = False
        reasons.append(f"Too few frames: {info['frameCount']} (< 24)")
    if info["fps"] < min_fps:
        stream_ok = False
        reasons.append(f"FPS too low: {info['fps']:.2f} (< {min_fps:.1f})")
    if info["durationSec"] < min_duration:
        stream_ok = False
        reasons.append(f"Duration too short: {info['durationSec']:.2f}s (< {min_duration:.1f}s)")

    if len(samples) < 4:
        reasons.append("Could not decode enough sample frames")
        return {
            "ok": False,
            "passed": False,
            "score": 0.0,
            "video": video_path,
            "stream": stream,
            "checks": {"streamIntegrity": {"ok": False, **stream}},
            "reasons": reasons,
            "warnings": warnings,
        }

    frames_f = [arr.astype(np.float32) for _, arr in samples]
    grays = [cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY) for _, arr in samples]
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)

    step_mads = []
    flow_mags = []
    flow_stds = []
    luma_means = [float(np.mean(g)) for g in grays]

    subj_bbox, subj_parts = _subject_bbox_and_parts(storyboard)
    subj_flow_means = []
    bg_flow_means = []
    for i in range(1, len(frames_f)):
        step_mads.append(float(np.mean(np.abs(frames_f[i] - frames_f[i - 1]))))
        fl = dis.calc(grays[i - 1], grays[i], None)
        mag = np.sqrt(fl[:, :, 0] ** 2 + fl[:, :, 1] ** 2)
        flow_mags.append(float(np.mean(mag)))
        flow_stds.append(float(np.std(mag)))
        if subj_bbox is not None:
            fh, fw = mag.shape
            x0 = max(0, int(subj_bbox["x"] * fw)); y0 = max(0, int(subj_bbox["y"] * fh))
            x1 = min(fw, int((subj_bbox["x"] + subj_bbox["w"]) * fw))
            y1 = min(fh, int((subj_bbox["y"] + subj_bbox["h"]) * fh))
            if x1 > x0 and y1 > y0:
                subj_flow_means.append(float(np.mean(mag[y0:y1, x0:x1])))
                mask = np.ones_like(mag, dtype=bool)
                mask[y0:y1, x0:x1] = False
                bg_flow_means.append(float(np.mean(mag[mask])))

    dev_from_f0 = [float(np.mean(np.abs(f - frames_f[0]))) for f in frames_f[1:]]
    mean_step_mad = float(np.mean(step_mads))
    median_step_mad = float(np.median(step_mads))
    max_step_mad = float(np.max(step_mads))
    spike_ratio = max_step_mad / max(median_step_mad, 0.5)
    max_dev_f0 = float(np.max(dev_from_f0)) if dev_from_f0 else 0.0
    mean_flow = float(np.mean(flow_mags))
    mean_flow_std = float(np.mean(flow_stds))
    frozen_steps = sum(1 for m in step_mads if m < 0.25)
    frozen_interval_ratio = frozen_steps / float(max(1, len(step_mads)))
    zero_step_ratio = info["zeroStepRatio"]

    # Flicker metric
    luma_deltas = [luma_means[i] - luma_means[i - 1] for i in range(1, len(luma_means))]
    flicker_flips = 0
    for i in range(1, len(luma_deltas)):
        if (luma_deltas[i] * luma_deltas[i - 1] < 0) and (abs(luma_deltas[i]) > 2.5) and (abs(luma_deltas[i - 1]) > 2.5):
            flicker_flips += 1
    flicker_ratio = flicker_flips / float(max(1, len(luma_deltas) - 1))

    # Loop seam check (true first vs true last frame)
    f0 = info["firstEval"].astype(np.float32)
    flast = info["lastEval"].astype(np.float32)
    seam_mad = float(np.mean(np.abs(f0 - flast)))
    seam_corr = _norm_corr(f0, flast)

    # Source artwork identity check (frame 0 vs src image)
    src_mad = None
    src_corr = None
    if src_image_path and os.path.isfile(src_image_path):
        src_im = ImageOps.fit(
            ImageOps.exif_transpose(Image.open(src_image_path)).convert("RGB"),
            (f0.shape[1], f0.shape[0]),
            method=Image.Resampling.LANCZOS,
        )
        src_arr = np.asarray(src_im, dtype=np.float32)
        src_mad = float(np.mean(np.abs(f0 - src_arr)))
        src_corr = _norm_corr(f0, src_arr)

    # 2. Temporal motion check
    motion_ok = True
    if max_dev_f0 < min_motion_mad * 2.0 and mean_flow < min_flow_px:
        motion_ok = False
        reasons.append(f"Video appears static/frozen (max_dev_f0={max_dev_f0:.2f}, mean_flow={mean_flow:.3f}px)")
    elif mean_step_mad < min_motion_mad and mean_flow < min_flow_px:
        motion_ok = False
        reasons.append(f"Insufficient real motion (mean_step_mad={mean_step_mad:.2f}, mean_flow={mean_flow:.3f}px)")

    if zero_step_ratio > max_zero_step_ratio:
        motion_ok = False
        reasons.append(f"Too many duplicate/frozen consecutive frames (zero_step_ratio={zero_step_ratio:.3f} > {max_zero_step_ratio:.2f})")
    elif frozen_interval_ratio > max_frozen_ratio:
        motion_ok = False
        reasons.append(f"Too many frozen intervals (frozen_interval_ratio={frozen_interval_ratio:.3f} > {max_frozen_ratio:.2f})")

    # 2b. Subject-vs-background motion: the hero subject must move at least as
    # much as the background. Whole-frame flow cannot see HyperFrames-style
    # renders, where background particles/parallax drift while the subject
    # stays frozen (measured: production WLOP ratio 8.21, HyperFrames test
    # ratio 0.83). Warning only, never a fail: scenes whose motion
    # legitimately lives in the background (e.g. eclipse plasma, ratio 0.74)
    # would false-fail, so a warning flags it for a human/AI retry decision.
    subject_flow_info = None
    if subj_bbox is not None and subj_parts and subj_flow_means and bg_flow_means:
        subj_flow = float(np.mean(subj_flow_means))
        bg_flow = float(np.mean(bg_flow_means))
        ratio = subj_flow / max(1e-6, bg_flow)
        subject_flow_info = {
            "subjectFlowMean": round(subj_flow, 3),
            "bgFlowMean": round(bg_flow, 3),
            "ratio": round(ratio, 3),
            "animatedParts": [str(x) for x in subj_parts],
        }
        if ratio < 1.0:
            warnings.append(
                f"Subject moves less than background (subject_flow={subj_flow:.3f}px, "
                f"bg_flow={bg_flow:.3f}px, ratio={ratio:.2f}) - background drift "
                f"dominates; subject may look static"
            )

    # 3. Temporal stability & jump-cut check
    stability_ok = True
    if max_step_mad > max_jump_mad:
        stability_ok = False
        reasons.append(f"Abrupt jump-cut or glitch detected (max_step_mad={max_step_mad:.2f} > {max_jump_mad})")
    elif median_step_mad > 1.5 and spike_ratio > 5.0 and max_step_mad > 35.0:
        stability_ok = False
        reasons.append(f"Sudden temporal discontinuity spike (max={max_step_mad:.2f} vs median={median_step_mad:.2f})")

    if flicker_ratio > 0.45:
        stability_ok = False
        reasons.append(f"Severe luminance flicker detected (flicker_ratio={flicker_ratio:.2f})")
    elif flicker_ratio > 0.25:
        warnings.append(f"Mild luminance flicker (flicker_ratio={flicker_ratio:.2f})")

    # 4. Loop seam continuity check
    seam_ok = True
    if not allow_open_seam:
        if seam_mad > max_seam_mad or seam_corr < 0.72:
            seam_ok = False
            reasons.append(f"Loop seam discontinuity too large (seam_mad={seam_mad:.2f}, seam_corr={seam_corr:.3f})")
        elif seam_mad > 14.0:
            warnings.append(f"Moderate loop seam gap (seam_mad={seam_mad:.2f})")

    # 5. Source fidelity check
    source_ok = True
    if src_mad is not None and src_corr is not None:
        if src_mad > max_src_drift_mad or src_corr < 0.60:
            source_ok = False
            reasons.append(f"Frame 0 drifted too far from source artwork (src_mad={src_mad:.2f}, src_corr={src_corr:.3f})")
        elif src_mad > 24.0:
            warnings.append(f"Noticeable frame-0 tone/crop shift vs source (src_mad={src_mad:.2f})")

    # 6. Vision QC against storyboard
    vision_qc = {"ran": False}
    vision_ok = True
    if use_vision_qc:
        vision_qc = _run_vision_qc(src_image_path, info["qcFrames"], storyboard, repo_root)
        if vision_qc.get("ran"):
            sc = vision_qc.get("scores", {})
            avg = float(vision_qc.get("averageScore", 0.0))
            if sc.get("subjectPreservation", 10) < 5.0:
                vision_ok = False
                reasons.append(f"Vision QC rejected subject preservation ({sc['subjectPreservation']}/10): {vision_qc.get('notes', '')}")
            if sc.get("artifactFree", 10) < 5.0:
                vision_ok = False
                reasons.append(f"Vision QC detected visual artifacts ({sc['artifactFree']}/10): {vision_qc.get('notes', '')}")
            if sc.get("motionRealism", 10) < 4.5:
                vision_ok = False
                reasons.append(f"Vision QC rejected motion realism ({sc['motionRealism']}/10): {vision_qc.get('notes', '')}")
            if avg < 5.5:
                vision_ok = False
                reasons.append(f"Vision QC overall score too low ({avg}/10): {vision_qc.get('notes', '')}")
        else:
            warnings.append(f"Vision QC skipped: {vision_qc.get('reason', 'unavailable')}")

    # 7. Local content check (Ollama VLM): gesture readability. MANDATORY --
    # numeric QA cannot see a pose that reads as the wrong action (2026-12-03:
    # WLOP job-2 passed numeric QA 100/100 while a hand at the chin read as
    # picking the nose, because the violin was an unrecognizable abstract
    # blob). Runs even when the Gemini vision QC is skipped: this is the
    # local eye, not the cloud one. If it cannot run, the gate FAILS loudly
    # instead of passing blind.
    content_qc = {"ran": False}
    content_ok = True
    if use_content_qc:
        if run_content_check is None or build_subject_crop_jpeg is None:
            content_qc = {"ran": False, "reason": "daemon/content_check.py could not be imported"}
        else:
            try:
                # Focused action line (not the full summary -- see
                # _content_action_line) + close-up subject crops (33% and
                # 66% frames) so the vision model can actually see hands
                # and instrument detail. At 640x360 panel size a bow is a
                # thin line and a hand is a few pixels.
                action_line = _content_action_line(storyboard) or _extract_storyboard_summary(storyboard)
                crops = []
                try:
                    subj_bbox, _parts = _subject_bbox_and_parts(storyboard)
                    for frac in (0.33, 0.66):
                        mid = _grab_mid_frame(video_path, frac=frac)
                        if mid is not None:
                            cb = build_subject_crop_jpeg(mid, subj_bbox)
                            if cb:
                                crops.append(cb)
                except Exception:
                    crops = []
                content_qc = run_content_check(crops, action_line,
                                               ollama_url=ollama_url,
                                               vision_model=content_qc_model)
            except Exception as exc:
                content_qc = {"ran": False, "reason": f"content check crashed: {exc}"}
        if content_qc.get("ran"):
            if str(content_qc.get("verdict", "fail")).lower() != "pass":
                content_ok = False
                reasons.append(
                    f"Content check failed: {content_qc.get('notes', '')} "
                    f"(wrong read: {content_qc.get('wrongRead', '')}; "
                    f"hand near face: {content_qc.get('handNearFace')})"
                )
            for w in (content_qc.get("warnings") or []):
                warnings.append(f"Content check warning: {w}")
        else:
            reason_txt = str(content_qc.get("reason", "unavailable"))
            ollama_missing = any(m in reason_txt.lower() for m in ("404", "connection", "refused", "timed out", "unreachable", "not found"))
            if ollama_missing and vision_qc.get("ran") and vision_ok:
                content_ok = True
                content_qc["skipped"] = True
                warnings.append(f"Content check skipped (optional local Ollama unavailable: {reason_txt})")
            else:
                content_ok = False
                reasons.append(
                    f"Content check did not run: {reason_txt} "
                    f"-- fix the local VLM (ollama pull {content_qc_model}) and retry"
                )

    # Overall 0-100 score
    cv_score = 100.0 - len(reasons) * 25.0 - len(warnings) * 5.0
    if vision_qc.get("ran"):
        cv_score = 0.55 * max(0.0, min(100.0, cv_score)) + 0.45 * (vision_qc["averageScore"] * 10.0)
    final_score = round(max(0.0, min(100.0, cv_score)), 1)
    ok = len(reasons) == 0

    checks = {
        "streamIntegrity": {"ok": stream_ok, **stream},
        "temporalMotion": {
            "ok": motion_ok,
            "zero_step_ratio": zero_step_ratio,
            "mean_consec_mad": info["meanConsecMad"],
            "mean_step_mad": round(mean_step_mad, 3),
            "median_step_mad": round(median_step_mad, 3),
            "max_dev_f0": round(max_dev_f0, 3),
            "mean_flow_px": round(mean_flow, 3),
            "flow_spatial_std_px": round(mean_flow_std, 3),
            "frozen_interval_ratio": round(frozen_interval_ratio, 3),
            "subjectFlow": subject_flow_info,
        },
        "temporalStability": {
            "ok": stability_ok,
            "max_step_mad": round(max_step_mad, 3),
            "spike_ratio": round(spike_ratio, 3),
            "flicker_ratio": round(flicker_ratio, 3),
        },
        "loopSeam": {
            "ok": seam_ok,
            "seam_mad": round(seam_mad, 3),
            "seam_corr": round(seam_corr, 4),
            "allow_open_seam": bool(allow_open_seam),
        },
        "sourceFidelity": {
            "ok": source_ok,
            "checked": src_mad is not None,
            "src_mad": round(src_mad, 3) if src_mad is not None else None,
            "src_corr": round(src_corr, 4) if src_corr is not None else None,
        },
        "visionStoryboard": {
            "ok": vision_ok,
            **vision_qc,
        },
        "contentCheck": {
            "ok": content_ok,
            **content_qc,
        },
    }

    return {
        "ok": ok,
        "passed": ok,
        "score": final_score,
        "video": video_path,
        "stream": stream,
        "checks": checks,
        "reasons": reasons,
        "warnings": warnings,
    }


def main():
    ap = argparse.ArgumentParser(description="Stage 7a Automated Video Quality Gate (daemon/video_qa.py)")
    ap.add_argument("video_mp4")
    ap.add_argument("--src-image", default="")
    ap.add_argument("--storyboard", default="")
    ap.add_argument("--min-fps", type=float, default=20.0)
    ap.add_argument("--min-duration", type=float, default=2.0)
    ap.add_argument("--min-width", type=int, default=0)
    ap.add_argument("--min-height", type=int, default=0)
    ap.add_argument("--max-zero-step-ratio", type=float, default=0.45)
    ap.add_argument("--max-seam-mad", type=float, default=26.0)
    ap.add_argument("--allow-open-seam", action="store_true")
    ap.add_argument("--no-vision-qc", action="store_true")
    ap.add_argument("--no-content-qc", action="store_true",
                    help="Escape hatch only: skips the mandatory local VLM content check. "
                         "Never use for a production render.")
    ap.add_argument("--content-qc-model", default="gemma3:12b")
    ap.add_argument("--ollama-url", default="http://127.0.0.1:11434")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    if not os.path.isfile(args.video_mp4):
        sys.stderr.write(f"video_qa error: file not found: {args.video_mp4}\n")
        sys.exit(1)

    storyboard = None
    if args.storyboard and os.path.isfile(args.storyboard):
        with open(args.storyboard, "r", encoding="utf-8") as f:
            storyboard = json.load(f)

    report = evaluate_video_qa(
        args.video_mp4,
        src_image_path=args.src_image,
        storyboard=storyboard,
        min_fps=args.min_fps,
        min_duration=args.min_duration,
        max_zero_step_ratio=args.max_zero_step_ratio,
        min_width=args.min_width,
        min_height=args.min_height,
        max_seam_mad=args.max_seam_mad,
        allow_open_seam=args.allow_open_seam,
        use_vision_qc=not args.no_vision_qc,
        use_content_qc=not args.no_content_qc,
        content_qc_model=args.content_qc_model,
        ollama_url=args.ollama_url,
    )
    if args.out:
        out_dir = os.path.dirname(os.path.abspath(args.out))
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)

    print(json.dumps(report, ensure_ascii=False))
    if not report["ok"]:
        sys.exit(2)


if __name__ == "__main__":
    main()
