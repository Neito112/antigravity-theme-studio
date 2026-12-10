#!/usr/bin/env python3
"""
Stage 7a Automated Video Quality Gate.
Runs AFTER Stage 6 (real prompt-driven AI video -> 60fps) and BEFORE Stage 7b
(keyframe extraction & 4K 60fps upscaling).

Checks:
  1. Video stream integrity (valid dimensions, duration >= 2.0s, fps >= min_fps, frames >= 24)
  2. Real motion vs static/frozen/slideshow frames (DIS optical flow magnitude, pixel MAD,
     max deviation from frame 0, frozen-step fraction)
  3. Temporal stability & jump-cut / artifact detection (abrupt frame-to-frame spikes,
     alternating luminance flicker)
  4. Source artwork fidelity (frame 0 vs original source image MAD + structural correlation)
  5. Loop seam continuity (frame 0 vs last frame MAD + structural correlation)
  6. Storyboard alignment via Gemini Vision QC (contact sheet of source + video beats scored
     against Stages 1-5 storyboard when Gemini API key is configured)

Exit codes:
  0 = PASS (approved for Stage 7b keyframe extraction & 4K 60fps upscaling)
  2 = FAIL (quality gate rejected; caller MUST NOT overwrite existing production video)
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


def _sample_video_frames(video_path, num_samples=25, eval_w=320, eval_h=180):
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)

    # Sequential read into evenly-spaced sample slots (seeking on H.264 can be inaccurate)
    all_small = []
    key_full_indices = set()
    if total_frames > 0:
        sample_idxs = sorted(set(int(x) for x in np.linspace(0, max(0, total_frames - 1), min(num_samples, max(1, total_frames)))))
        sample_set = set(sample_idxs)
        qc_idxs = sorted(set(int(x) for x in np.linspace(0, max(0, total_frames - 1), 4)))
        key_full_indices = set(qc_idxs)
    else:
        sample_set = None

    sampled_rgb = []
    qc_frames_rgb = []
    idx = 0
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        if sample_set is None:
            all_small.append(cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (eval_w, eval_h), interpolation=cv2.INTER_AREA))
        else:
            if idx in sample_set:
                sampled_rgb.append((idx, cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (eval_w, eval_h), interpolation=cv2.INTER_AREA)))
            if idx in key_full_indices:
                qc_frames_rgb.append((idx, cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (640, 360), interpolation=cv2.INTER_AREA)))
        idx += 1
    cap.release()

    actual_frames = idx
    if sample_set is None and all_small:
        idxs = sorted(set(int(x) for x in np.linspace(0, len(all_small) - 1, min(num_samples, len(all_small)))))
        sampled_rgb = [(i, all_small[i]) for i in idxs]
        qc_i = sorted(set(int(x) for x in np.linspace(0, len(all_small) - 1, min(4, len(all_small)))))
        qc_frames_rgb = [(i, cv2.resize(all_small[i], (640, 360), interpolation=cv2.INTER_LINEAR)) for i in qc_i]

    return {
        "fps": fps,
        "frameCount": actual_frames,
        "width": width,
        "height": height,
        "durationSec": round(actual_frames / fps, 3) if fps > 0 else 0.0,
        "samples": sampled_rgb,
        "qcFrames": qc_frames_rgb,
    }


def _run_vision_qc(src_image_path, qc_frames_rgb, storyboard, repo_root):
    keys = _load_gemini_keys(repo_root)
    if not keys or len(qc_frames_rgb) < 3:
        return {"ran": False, "reason": "No Gemini key or insufficient frames"}

    try:
        from google import genai
        from google.genai import types
    except Exception as exc:
        return {"ran": False, "reason": f"google-genai unavailable: {exc}"}

    # Build 2x2 contact sheet: TL=Source/Frame0, TR=t~33%, BL=t~66%, BR=t~100%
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

    sb_summary = ""
    if isinstance(storyboard, dict):
        stages = storyboard.get("stages") if isinstance(storyboard.get("stages"), dict) else {}
        s1 = stages.get("stage1_subjectAnalysis") or {}
        s4 = stages.get("stage4_actionPrediction") or {}
        s5 = stages.get("stage5_loopScriptInference") or {}
        sb_summary = (
            f"Subject: {s1.get('primarySubjectSummary') or ''}\n"
            f"Predicted Action: {s4.get('predictedTrajectory') or ''}\n"
            f"Loop Script: {s5.get('narrativeSummary') or storyboard.get('videoMotionPrompt', '')[:260]}"
        )

    prompt = (
        "You are a strict automated video quality inspector.\n"
        "The image is a 2x2 contact sheet from an AI-generated looping wallpaper video:\n"
        "- Top-Left: Original Reference Artwork (Frame 0 target)\n"
        "- Top-Right: Video around 33% progress\n"
        "- Bottom-Left: Video around 66% progress\n"
        "- Bottom-Right: Final frame (~100%, should return toward Top-Left for seamless loop)\n\n"
        f"Intended Storyboard:\n{sb_summary or 'Seamless animated continuation of the reference artwork.'}\n\n"
        "Score each criterion from 0 to 10 (10=excellent, <5=unacceptable):\n"
        "1. subjectPreservation: Does the subject keep identity, face, anatomy, and art style without melting/morphing?\n"
        "2. motionRealism: Is there genuine visible scene/character motion across frames (not frozen/identical)?\n"
        "3. storyboardAlignment: Does the progression reasonably match the intended action/scene?\n"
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


def evaluate_video_quality(
    video_path,
    src_image_path="",
    storyboard=None,
    min_fps=20.0,
    min_duration=2.0,
    min_motion_mad=0.65,
    min_flow_px=0.18,
    max_frozen_ratio=0.45,
    max_jump_mad=58.0,
    max_seam_mad=26.0,
    max_src_drift_mad=44.0,
    allow_open_seam=False,
    use_vision_qc=True,
    repo_root=None,
):
    if repo_root is None:
        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    info = _sample_video_frames(video_path)
    samples = info["samples"]
    failures = []
    warnings = []

    if info["width"] < 320 or info["height"] < 180:
        failures.append(f"Invalid video dimensions: {info['width']}x{info['height']}")
    if info["frameCount"] < 24:
        failures.append(f"Too few frames: {info['frameCount']} (< 24)")
    if info["fps"] < min_fps:
        failures.append(f"FPS too low: {info['fps']:.2f} (< {min_fps:.1f})")
    if info["durationSec"] < min_duration:
        failures.append(f"Duration too short: {info['durationSec']:.2f}s (< {min_duration:.1f}s)")

    if len(samples) < 4:
        return {
            "passed": False,
            "score": 0.0,
            "video": video_path,
            "stream": {k: info[k] for k in ("width", "height", "fps", "frameCount", "durationSec")},
            "failures": failures + ["Could not decode enough sample frames"],
            "warnings": warnings,
            "metrics": {},
            "visionQc": {"ran": False},
        }

    frames_f = [arr.astype(np.float32) for _, arr in samples]
    grays = [cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY) for _, arr in samples]

    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    step_mads = []
    flow_mags = []
    flow_stds = []
    luma_means = [float(np.mean(g)) for g in grays]

    for i in range(1, len(frames_f)):
        step_mads.append(float(np.mean(np.abs(frames_f[i] - frames_f[i - 1]))))
        fl = dis.calc(grays[i - 1], grays[i], None)
        mag = np.sqrt(fl[:, :, 0] ** 2 + fl[:, :, 1] ** 2)
        flow_mags.append(float(np.mean(mag)))
        flow_stds.append(float(np.std(mag)))

    dev_from_f0 = [float(np.mean(np.abs(f - frames_f[0]))) for f in frames_f[1:]]
    mean_step_mad = float(np.mean(step_mads))
    median_step_mad = float(np.median(step_mads))
    max_step_mad = float(np.max(step_mads))
    max_dev_f0 = float(np.max(dev_from_f0)) if dev_from_f0 else 0.0
    mean_flow = float(np.mean(flow_mags))
    mean_flow_std = float(np.mean(flow_stds))
    frozen_steps = sum(1 for m in step_mads if m < 0.25)
    frozen_ratio = frozen_steps / float(max(1, len(step_mads)))

    # Flicker metric: alternating sign changes in mean frame luminance
    luma_deltas = [luma_means[i] - luma_means[i - 1] for i in range(1, len(luma_means))]
    flicker_flips = 0
    for i in range(1, len(luma_deltas)):
        if (luma_deltas[i] * luma_deltas[i - 1] < 0) and (abs(luma_deltas[i]) > 2.5) and (abs(luma_deltas[i - 1]) > 2.5):
            flicker_flips += 1
    flicker_ratio = flicker_flips / float(max(1, len(luma_deltas) - 1))

    # Loop seam check (frame 0 vs last frame)
    seam_mad = float(np.mean(np.abs(frames_f[0] - frames_f[-1])))
    seam_corr = _norm_corr(frames_f[0], frames_f[-1])

    # Source artwork identity check (frame 0 vs src image)
    src_mad = None
    src_corr = None
    if src_image_path and os.path.isfile(src_image_path):
        src_im = ImageOps.fit(
            ImageOps.exif_transpose(Image.open(src_image_path)).convert("RGB"),
            (frames_f[0].shape[1], frames_f[0].shape[0]),
            method=Image.Resampling.LANCZOS,
        )
        src_arr = np.asarray(src_im, dtype=np.float32)
        src_mad = float(np.mean(np.abs(frames_f[0] - src_arr)))
        src_corr = _norm_corr(frames_f[0], src_arr)

    # --- Gate Rules ---
    # 1. Motion existence (reject static/frozen videos)
    if max_dev_f0 < min_motion_mad * 2.0 and mean_flow < min_flow_px:
        failures.append(
            f"Video appears static/frozen (max_dev_f0={max_dev_f0:.2f}, mean_flow={mean_flow:.3f}px)"
        )
    elif mean_step_mad < min_motion_mad and mean_flow < min_flow_px:
        failures.append(
            f"Insufficient real motion (mean_step_mad={mean_step_mad:.2f}, mean_flow={mean_flow:.3f}px)"
        )

    if frozen_ratio > max_frozen_ratio:
        failures.append(
            f"Too many frozen/duplicate intervals ({frozen_ratio * 100:.1f}% > {max_frozen_ratio * 100:.0f}%)"
        )

    # 2. Jump-cuts & temporal artifacts
    if max_step_mad > max_jump_mad:
        failures.append(f"Abrupt jump-cut or glitch detected (max_step_mad={max_step_mad:.2f} > {max_jump_mad})")
    elif median_step_mad > 1.5 and max_step_mad > median_step_mad * 5.0 and max_step_mad > 35.0:
        failures.append(
            f"Sudden temporal discontinuity spike (max={max_step_mad:.2f} vs median={median_step_mad:.2f})"
        )

    if flicker_ratio > 0.45:
        failures.append(f"Severe luminance flicker detected (flicker_ratio={flicker_ratio:.2f})")
    elif flicker_ratio > 0.25:
        warnings.append(f"Mild luminance flicker (flicker_ratio={flicker_ratio:.2f})")

    # 3. Source artwork identity preservation at frame 0
    if src_mad is not None and src_corr is not None:
        if src_mad > max_src_drift_mad or src_corr < 0.60:
            failures.append(
                f"Frame 0 drifted too far from source artwork (src_mad={src_mad:.2f}, src_corr={src_corr:.3f})"
            )
        elif src_mad > 24.0:
            warnings.append(f"Noticeable frame-0 tone/crop shift vs source (src_mad={src_mad:.2f})")

    # 4. Loop seam continuity
    if not allow_open_seam:
        if seam_mad > max_seam_mad or seam_corr < 0.72:
            failures.append(
                f"Loop seam discontinuity too large (seam_mad={seam_mad:.2f}, seam_corr={seam_corr:.3f})"
            )
        elif seam_mad > 14.0:
            warnings.append(f"Loop seam will rely on optical-flow closure (seam_mad={seam_mad:.2f})")

    # 5. Vision QC for storyboard alignment & artifact inspection
    vision_qc = {"ran": False}
    if use_vision_qc:
        vision_qc = _run_vision_qc(src_image_path, info["qcFrames"], storyboard, repo_root)
        if vision_qc.get("ran"):
            sc = vision_qc.get("scores", {})
            avg = float(vision_qc.get("averageScore", 0.0))
            if sc.get("subjectPreservation", 10) < 5.0:
                failures.append(f"Vision QC rejected subject preservation ({sc['subjectPreservation']}/10): {vision_qc.get('notes', '')}")
            if sc.get("artifactFree", 10) < 5.0:
                failures.append(f"Vision QC detected visual artifacts ({sc['artifactFree']}/10): {vision_qc.get('notes', '')}")
            if sc.get("motionRealism", 10) < 4.5:
                failures.append(f"Vision QC flagged insufficient motion realism ({sc['motionRealism']}/10): {vision_qc.get('notes', '')}")
            if avg < 5.5:
                failures.append(f"Vision QC overall score too low ({avg}/10): {vision_qc.get('notes', '')}")
        else:
            warnings.append(f"Vision QC skipped: {vision_qc.get('reason', 'unavailable')}")

    # Compute overall 0-100 quality score
    cv_score = 100.0
    cv_score -= len(failures) * 25.0
    cv_score -= len(warnings) * 5.0
    if vision_qc.get("ran"):
        cv_score = 0.55 * max(0.0, min(100.0, cv_score)) + 0.45 * (vision_qc["averageScore"] * 10.0)
    final_score = round(max(0.0, min(100.0, cv_score)), 1)

    return {
        "passed": len(failures) == 0,
        "score": final_score,
        "video": video_path,
        "stream": {k: info[k] for k in ("width", "height", "fps", "frameCount", "durationSec")},
        "metrics": {
            "meanStepMad": round(mean_step_mad, 3),
            "medianStepMad": round(median_step_mad, 3),
            "maxStepMad": round(max_step_mad, 3),
            "maxDeviationFromFrame0": round(max_dev_f0, 3),
            "meanOpticalFlowPx": round(mean_flow, 3),
            "flowSpatialStdPx": round(mean_flow_std, 3),
            "frozenIntervalRatio": round(frozen_ratio, 3),
            "flickerRatio": round(flicker_ratio, 3),
            "loopSeamMad": round(seam_mad, 3),
            "loopSeamCorr": round(seam_corr, 4),
            "sourceFrame0Mad": round(src_mad, 3) if src_mad is not None else None,
            "sourceFrame0Corr": round(src_corr, 4) if src_corr is not None else None,
        },
        "visionQc": vision_qc,
        "failures": failures,
        "warnings": warnings,
    }


def main():
    ap = argparse.ArgumentParser(description="Stage 7a Automated Video Quality Gate")
    ap.add_argument("video_mp4")
    ap.add_argument("--src-image", default="")
    ap.add_argument("--storyboard", default="")
    ap.add_argument("--min-fps", type=float, default=20.0)
    ap.add_argument("--min-duration", type=float, default=2.0)
    ap.add_argument("--max-seam-mad", type=float, default=26.0)
    ap.add_argument("--allow-open-seam", action="store_true")
    ap.add_argument("--no-vision-qc", action="store_true")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    storyboard = None
    if args.storyboard and os.path.isfile(args.storyboard):
        with open(args.storyboard, "r", encoding="utf-8") as f:
            storyboard = json.load(f)

    report = evaluate_video_quality(
        args.video_mp4,
        src_image_path=args.src_image,
        storyboard=storyboard,
        min_fps=args.min_fps,
        min_duration=args.min_duration,
        max_seam_mad=args.max_seam_mad,
        allow_open_seam=args.allow_open_seam,
        use_vision_qc=not args.no_vision_qc,
    )
    if args.out:
        out_dir = os.path.dirname(os.path.abspath(args.out))
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)

    print(json.dumps(report, ensure_ascii=False))
    if not report["passed"]:
        sys.exit(2)


if __name__ == "__main__":
    main()
