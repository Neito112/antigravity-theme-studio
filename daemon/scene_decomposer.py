#!/usr/bin/env python3
"""
Automated CPU Image Decomposer for HyperFrames Live Wallpapers.
Takes any input image (webp/png/jpg), fits/crops cleanly to 4K (3840x2160) bg.webp,
segments a feathered hero foreground layer (fg.png RGBA) using center-weighted
saliency + GrabCut, and extracts hotspots, mood, and palette into scene_meta.json.
Runs in <2s on pure CPU (PIL + cv2 + numpy).
"""

import argparse
import json
import os
import sys
import time
import cv2
import numpy as np
from PIL import Image, ImageOps


def rgb_to_hex(r, g, b):
    return "#{:02x}{:02x}{:02x}".format(
        int(max(0, min(255, r))),
        int(max(0, min(255, g))),
        int(max(0, min(255, b))),
    )


def fit_crop_4k(input_path, width, height):
    with Image.open(input_path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        fitted = ImageOps.fit(
            im,
            (width, height),
            method=Image.Resampling.LANCZOS,
            centering=(0.5, 0.5),
        )
        return fitted


def segment_foreground(bgr_work):
    h, w = bgr_work.shape[:2]
    lab = cv2.cvtColor(bgr_work, cv2.COLOR_BGR2LAB).astype(np.float32)
    gray = cv2.cvtColor(bgr_work, cv2.COLOR_BGR2GRAY).astype(np.float32)

    # Border background model (top sky + left/right margins)
    top_strip = lab[: max(4, int(h * 0.08)), :, :].reshape(-1, 3)
    side_strip = np.vstack([
        lab[:, : max(4, int(w * 0.06)), :].reshape(-1, 3),
        lab[:, w - max(4, int(w * 0.06)) :, :].reshape(-1, 3),
    ])
    med_top = np.median(top_strip, axis=0)
    med_side = np.median(side_strip, axis=0)

    d_top = np.linalg.norm(lab - med_top, axis=2)
    d_side = np.linalg.norm(lab - med_side, axis=2)
    d_lab = np.minimum(d_top, d_side)
    d_lab = d_lab / (np.percentile(d_lab, 98) + 1e-5)
    d_lab = np.clip(d_lab, 0.0, 1.0)

    # Multi-scale Lab contrast saliency
    lab_blur = cv2.GaussianBlur(lab, (41, 41), 0)
    sal = np.linalg.norm(lab - lab_blur, axis=2)
    sal = sal / (np.percentile(sal, 98) + 1e-5)
    sal = np.clip(sal, 0.0, 1.0)

    # Edge density
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad = np.hypot(gx, gy)
    grad = cv2.GaussianBlur(grad, (11, 11), 0)
    grad = grad / (np.percentile(grad, 98) + 1e-5)
    grad = np.clip(grad, 0.0, 1.0)

    # Center-weighted spatial prior (stronger in hero zone, weaker at top sky/corners)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx / max(1, w - 1)) - 0.50
    ny = (yy / max(1, h - 1)) - 0.54
    center_prior = np.exp(-((nx / 0.30) ** 2 + (ny / 0.36) ** 2))
    sky_atten = np.clip((yy / max(1, h) - 0.03) / 0.10, 0.15, 1.0)
    spatial = center_prior * sky_atten

    score = (0.44 * d_lab + 0.32 * sal + 0.24 * grad) * (0.35 + 0.65 * spatial)
    score = np.clip(score, 0.0, 1.0)

    # Build GrabCut trimap
    gc_mask = np.full((h, w), cv2.GC_PR_BGD, dtype=np.uint8)
    p58 = np.percentile(score, 58)
    p85 = np.percentile(score, 85)
    gc_mask[score >= p58] = cv2.GC_PR_FGD
    gc_mask[(score >= p85) & (spatial > 0.38)] = cv2.GC_FGD
    gc_mask[(score < 0.20) | ((yy < h * 0.05) & (score < 0.38))] = cv2.GC_BGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)

    fg_bin = None
    try:
        if np.any(gc_mask == cv2.GC_FGD) and np.any(gc_mask == cv2.GC_BGD):
            cv2.grabCut(
                bgr_work,
                gc_mask,
                None,
                bgd_model,
                fgd_model,
                3,
                cv2.GC_INIT_WITH_MASK,
            )
            fg_bin = np.where(
                (gc_mask == cv2.GC_FGD) | (gc_mask == cv2.GC_PR_FGD), 1.0, 0.0
            ).astype(np.float32)
    except Exception:
        fg_bin = None

    if fg_bin is None:
        fg_bin = (score >= p58).astype(np.float32)

    # Morphological cleanup
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_u8 = (fg_bin * 255).astype(np.uint8)
    fg_u8 = cv2.morphologyEx(fg_u8, cv2.MORPH_CLOSE, k_close)
    fg_u8 = cv2.morphologyEx(fg_u8, cv2.MORPH_OPEN, k_open)

    # Keep significant connected components (>= 1.2% of frame)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(fg_u8, connectivity=8)
    min_area = int(h * w * 0.012)
    cleaned = np.zeros_like(fg_u8)
    for lbl in range(1, num_labels):
        if stats[lbl, cv2.CC_STAT_AREA] >= min_area:
            cleaned[labels == lbl] = 255

    fg_ratio = float(np.mean(cleaned > 127))
    if fg_ratio < 0.04 or fg_ratio > 0.88:
        # Fallback to soft center-weighted saliency matte
        soft = np.clip((score - 0.34) / 0.30, 0.0, 1.0) * np.clip(spatial * 1.35, 0.0, 1.0)
        alpha_work = soft.astype(np.float32)
        fg_ratio = float(np.mean(alpha_work > 0.35))
    else:
        alpha_work = cv2.GaussianBlur(cleaned.astype(np.float32) / 255.0, (11, 11), 0)

    return alpha_work, fg_ratio


def extract_hotspots(rgb_work, hsv_work):
    h, w = rgb_work.shape[:2]
    sat = hsv_work[:, :, 1].astype(np.float32) / 255.0
    val = hsv_work[:, :, 2].astype(np.float32) / 255.0

    # Energy favors bright + saturated focal points (eyes, fire, crystals, sunbeams)
    energy = (0.55 * val + 0.45 * sat) * (0.25 + 0.75 * val)
    energy = cv2.GaussianBlur(energy, (15, 15), 0)

    hotspots = []
    work_energy = energy.copy()
    min_dist_sq = 0.18 ** 2

    for _ in range(3):
        idx = int(np.argmax(work_energy))
        py, px = divmod(idx, w)
        peak_val = float(work_energy[py, px])
        x_norm = px / max(1, w - 1)
        y_norm = py / max(1, h - 1)

        # Sample local color around peak
        y0, y1 = max(0, py - 5), min(h, py + 6)
        x0, x1 = max(0, px - 5), min(w, px + 6)
        patch = rgb_work[y0:y1, x0:x1]
        r, g, b = np.mean(patch.reshape(-1, 3), axis=0)

        # Estimate radius from local >72% peak energy region
        local_mask = energy[
            max(0, py - 45) : min(h, py + 46), max(0, px - 45) : min(w, px + 46)
        ] > (peak_val * 0.72)
        area_norm = float(np.sum(local_mask)) / float(w * h)
        rad_norm = float(np.clip(np.sqrt(area_norm / np.pi) * 2.2, 0.06, 0.22))

        hotspots.append({
            "x_norm": round(x_norm, 4),
            "y_norm": round(y_norm, 4),
            "radius_norm": round(rad_norm, 4),
            "r": int(round(r)),
            "g": int(round(g)),
            "b": int(round(b)),
        })

        # Non-maximum suppression in normalized coordinates
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        dist_sq = ((xx / max(1, w - 1)) - x_norm) ** 2 + ((yy / max(1, h - 1)) - y_norm) ** 2
        work_energy[dist_sq < min_dist_sq] = -1.0

    return hotspots


def extract_palette_and_mood(rgb_work, hsv_work):
    h, w = rgb_work.shape[:2]
    hue = hsv_work[:, :, 0].astype(np.float32)  # 0..179 in OpenCV
    sat = hsv_work[:, :, 1].astype(np.float32)
    val = hsv_work[:, :, 2].astype(np.float32)

    # Palette extraction from vibrant pixels (prefer higher saturation & brightness)
    vib_mask = (sat > 80) & (val > 75) & (val < 245)
    if np.sum(vib_mask) < 250:
        vib_mask = (sat > 45) & (val > 50) & (val < 245)
    if np.sum(vib_mask) < 80:
        vib_mask = (val > 25) & (val < 250)
    if np.sum(vib_mask) < 50:
        vib_mask = np.ones((h, w), dtype=bool)

    vib_rgb = rgb_work[vib_mask]
    vib_hue = hue[vib_mask]
    vib_sat = sat[vib_mask]

    # 12 hue bins (15 deg OpenCV units each = 30 deg real hue)
    bins = np.clip((vib_hue // 15).astype(np.int32), 0, 11)
    weights = (vib_sat / 255.0) ** 1.4 + 0.1
    bin_scores = np.bincount(bins, weights=weights, minlength=12)

    p_bin = int(np.argmax(bin_scores))
    p_pixels = vib_rgb[bins == p_bin]
    if len(p_pixels) == 0:
        p_pixels = vib_rgb
    p_rgb = np.median(p_pixels, axis=0)
    primary_hex = rgb_to_hex(p_rgb[0], p_rgb[1], p_rgb[2])

    # Secondary: pick strongest bin at least 2 bins away (~60 deg)
    sec_scores = bin_scores.copy()
    for offset in (-1, 0, 1):
        sec_scores[(p_bin + offset) % 12] = -1.0
    s_bin = int(np.argmax(sec_scores))
    s_pixels = vib_rgb[bins == s_bin]
    if len(s_pixels) > 20:
        s_rgb = np.median(s_pixels, axis=0)
    else:
        # Fallback: bright highlight tint
        s_rgb = np.percentile(vib_rgb, 90, axis=0)
    secondary_hex = rgb_to_hex(s_rgb[0], s_rgb[1], s_rgb[2])

    # Mood detection
    gray = cv2.cvtColor(rgb_work, cv2.COLOR_RGB2GRAY).astype(np.int16)
    dx_zero = np.mean(np.abs(gray[:, 1:] - gray[:, :-1]) <= 1)
    dy_zero = np.mean(np.abs(gray[1:, :] - gray[:-1, :]) <= 1)
    plateau_ratio = 0.5 * (dx_zero + dy_zero)
    sharp_edge_ratio = np.mean(np.abs(gray[:, 1:] - gray[:, :-1]) > 36)

    dark_frac = float(np.mean(val < 48))
    high_sat_frac = float(np.mean(sat > 130))
    mean_sat = float(np.mean(sat))

    sat_mask = sat > 55
    if np.sum(sat_mask) > 100:
        sh = hue[sat_mask]
        red_orange = float(np.mean((sh <= 18) | (sh >= 170)))
        yellow = float(np.mean((sh > 18) & (sh <= 42)))
        teal_green = float(np.mean((sh >= 48) & (sh <= 105)))
        blue_violet = float(np.mean((sh > 105) & (sh <= 145)))
        magenta_pink = float(np.mean((sh > 145) & (sh < 170)))
    else:
        red_orange = yellow = teal_green = blue_violet = magenta_pink = 0.0

    # Check dark central-upper disc for solar_eclipse
    cy0, cy1 = int(h * 0.20), int(h * 0.56)
    cx0, cx1 = int(w * 0.34), int(w * 0.66)
    core_v = float(np.mean(val[cy0:cy1, cx0:cx1]))

    if plateau_ratio > 0.62 and sharp_edge_ratio > 0.055:
        mood = "pixel_retro"
    elif dark_frac > 0.34 and core_v < 52 and mean_sat < 85:
        mood = "solar_eclipse"
    elif (yellow + magenta_pink) > 0.26 and high_sat_frac > 0.22:
        mood = "neon_electric"
    elif red_orange > 0.32 and high_sat_frac > 0.14:
        mood = "crimson_action"
    elif teal_green > 0.22 and dark_frac > 0.14:
        mood = "bioluminescent"
    elif blue_violet > 0.24:
        mood = "cosmic_ethereal"
    else:
        mood = "cinematic_ambient"

    return {
        "primary": primary_hex,
        "secondary": secondary_hex,
    }, mood


def decompose(input_path, output_dir, width=3840, height=2160):
    t0 = time.perf_counter()
    os.makedirs(output_dir, exist_ok=True)

    fitted_pil = fit_crop_4k(input_path, width, height)
    bg_path = os.path.join(output_dir, "bg.webp")
    fitted_pil.save(bg_path, "WEBP", quality=90, method=3)

    rgb_4k = np.asarray(fitted_pil, dtype=np.uint8)
    work_w, work_h = 640, max(180, int(round(640 * (height / float(width)))))
    rgb_work = cv2.resize(rgb_4k, (work_w, work_h), interpolation=cv2.INTER_AREA)
    bgr_work = cv2.cvtColor(rgb_work, cv2.COLOR_RGB2BGR)
    hsv_work = cv2.cvtColor(rgb_work, cv2.COLOR_RGB2HSV)

    alpha_work, fg_ratio = segment_foreground(bgr_work)
    alpha_4k = cv2.resize(alpha_work, (width, height), interpolation=cv2.INTER_LINEAR)
    alpha_4k = cv2.GaussianBlur(alpha_4k, (13, 13), 0)
    alpha_u8 = np.clip(alpha_4k * 255.0, 0, 255).astype(np.uint8)

    bgr_4k = cv2.cvtColor(rgb_4k, cv2.COLOR_RGB2BGR)
    bgra_4k = np.dstack([bgr_4k, alpha_u8])
    fg_path = os.path.join(output_dir, "fg.png")
    cv2.imwrite(fg_path, bgra_4k, [cv2.IMWRITE_PNG_COMPRESSION, 1])

    hotspots = extract_hotspots(rgb_work, hsv_work)
    palette, mood = extract_palette_and_mood(rgb_work, hsv_work)

    meta = {
        "width": width,
        "height": height,
        "fgRatio": round(fg_ratio, 4),
        "mood": mood,
        "palette": palette,
        "hotspots": hotspots,
    }
    meta_path = os.path.join(output_dir, "scene_meta.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return {
        "ok": True,
        "bgPath": bg_path,
        "fgPath": fg_path,
        "metaPath": meta_path,
        "elapsedMs": elapsed_ms,
        **meta,
    }


def main():
    parser = argparse.ArgumentParser(description="Automated CPU image decomposer for HyperFrames")
    parser.add_argument("input_image", help="Path to source image (webp/png/jpg)")
    parser.add_argument("output_dir", help="Output directory for bg.webp, fg.png, scene_meta.json")
    parser.add_argument("--width", type=int, default=3840, help="Target width (default: 3840)")
    parser.add_argument("--height", type=int, default=2160, help="Target height (default: 2160)")
    args = parser.parse_args()

    if not os.path.exists(args.input_image):
        print(json.dumps({"ok": False, "error": f"Input not found: {args.input_image}"}))
        sys.exit(1)

    res = decompose(args.input_image, args.output_dir, args.width, args.height)
    print(json.dumps(res))


if __name__ == "__main__":
    main()
