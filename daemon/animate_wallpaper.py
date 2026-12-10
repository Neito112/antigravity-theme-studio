#!/usr/bin/env python3
"""
Local seamless 1080p living-wallpaper synthesizer (OpenCV cv2.remap + NumPy -> ffmpeg).
Creates a 1-cycle periodic MP4 loop with true single-pass pixel-displacement animation
(breathing subjects, swaying hair/foliage, billowing clouds/smoke, rotating orbital rings,
and pixel-sharp Kaiju motion) without double-exposure ghosting or blur.
"""

import argparse
import math
import os
import shutil
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

try:
    import cv2
except ImportError:
    cv2 = None


def parse_hex_rgb(hex_str, fallback):
    s = str(hex_str or "").strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) == 6:
        try:
            return np.array([int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16)], dtype=np.float32)
        except ValueError:
            pass
    return np.array(fallback, dtype=np.float32)


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / max(1e-6, (edge1 - edge0)), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_starflare_stamp(radius):
    yy, xx = np.mgrid[-radius:radius + 1, -radius:radius + 1].astype(np.float32)
    ax = np.abs(xx) / max(1.0, float(radius))
    ay = np.abs(yy) / max(1.0, float(radius))
    r = np.sqrt(ax * ax + ay * ay)
    h_ray = np.exp(- (np.abs(yy) ** 2) * 1.15) * np.clip(1.0 - ax, 0.0, 1.0) ** 1.6
    v_ray = np.exp(- (np.abs(xx) ** 2) * 1.15) * np.clip(1.0 - ay, 0.0, 1.0) ** 1.6
    core = np.exp(- (r ** 2) * 18.0)
    glow = np.clip(core + 0.85 * np.maximum(h_ray, v_ray), 0.0, 1.0) * np.clip(1.0 - r * 0.72, 0.0, 1.0)
    return glow[:, :, None].astype(np.float32)


def make_pinpoint_stamp(radius):
    yy, xx = np.mgrid[-radius:radius + 1, -radius:radius + 1].astype(np.float32)
    r = np.sqrt(xx * xx + yy * yy) / max(1.0, float(radius))
    glow = np.exp(- (r ** 2) * 7.0) * np.clip(1.0 - r, 0.0, 1.0)
    return glow[:, :, None].astype(np.float32)


def make_pixel_stamp(size):
    s = max(2, int(size))
    return np.ones((s, s, 1), dtype=np.float32)


def make_rain_stamp(length):
    h = max(8, int(length))
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    xx = np.array([0.45, 1.0, 0.45], dtype=np.float32)[None, :]
    streak = (yy ** 1.4) * np.clip(1.0 - (yy - 0.92) * 10.0, 0.25, 1.0)
    return (streak * xx)[:, :, None].astype(np.float32)


def add_stamps_to_buf(buf, stamps, coords_and_meta):
    H, W = buf.shape[0], buf.shape[1]
    for cxp, cyp, key, color, weight in coords_and_meta:
        if weight < 0.025:
            continue
        st = stamps[key]
        sh, sw = st.shape[0], st.shape[1]
        x0 = cxp - (sw // 2)
        y0 = cyp - (sh // 2)
        x1 = x0 + sw
        y1 = y0 + sh
        if x1 <= 0 or y1 <= 0 or x0 >= W or y0 >= H:
            continue
        sx0 = max(0, -x0)
        sy0 = max(0, -y0)
        dx0 = max(0, x0)
        dy0 = max(0, y0)
        dx1 = min(W, x1)
        dy1 = min(H, y1)
        patch = st[sy0:sy0 + (dy1 - dy0), sx0:sx0 + (dx1 - dx0)]
        buf[dy0:dy1, dx0:dx1] += patch * color * weight


def build_lightning_bolts(rng, W, H, n_bolts=16):
    bolts = []
    for i in range(n_bolts):
        side = i % 4
        if side == 0:
            x0, y0 = rng.uniform(0.04 * W, 0.34 * W), rng.uniform(0.08 * H, 0.85 * H)
        elif side == 1:
            x0, y0 = rng.uniform(0.66 * W, 0.96 * W), rng.uniform(0.08 * H, 0.85 * H)
        elif side == 2:
            x0, y0 = rng.uniform(0.14 * W, 0.86 * W), rng.uniform(0.04 * H, 0.28 * H)
        else:
            x0, y0 = rng.uniform(0.14 * W, 0.86 * W), rng.uniform(0.72 * H, 0.96 * H)

        ang = rng.uniform(0.0, 2.0 * math.pi)
        length = rng.uniform(140.0, 320.0)
        segs = int(rng.integers(7, 12))
        pts = [(float(x0), float(y0))]
        ux, uy = math.cos(ang), math.sin(ang)
        nx, ny = -uy, ux
        for s in range(1, segs + 1):
            step = length / segs
            jitter = rng.uniform(-24.0, 24.0) if s < segs else 0.0
            px = x0 + ux * step * s + nx * jitter
            py = y0 + uy * step * s + ny * jitter
            pts.append((float(px), float(py)))

        fork_pts = []
        if segs >= 6:
            mx, my = pts[segs // 2]
            fang = ang + float(rng.choice([-0.55, 0.55]))
            flen = length * 0.42
            fpts = [(mx, my)]
            for s in range(1, 5):
                fjit = rng.uniform(-12.0, 12.0)
                fpts.append((
                    float(mx + math.cos(fang) * (flen / 4) * s - math.sin(fang) * fjit),
                    float(my + math.sin(fang) * (flen / 4) * s + math.cos(fang) * fjit),
                ))
            fork_pts = fpts

        t_peak = (i + rng.uniform(0.15, 0.75)) / float(n_bolts)
        bolts.append({
            "pts": pts,
            "fork": fork_pts,
            "t_peak": t_peak % 1.0,
            "width": rng.uniform(0.032, 0.055),
            "use_sec": (i % 3 == 1),
        })
    return bolts


def find_ffmpeg(explicit_path=""):
    candidates = [explicit_path, r"C:\ffmpeg\bin\ffmpeg.exe", shutil.which("ffmpeg")]
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    raise FileNotFoundError("ffmpeg executable not found")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input_image")
    ap.add_argument("output_mp4")
    ap.add_argument("--primary", default="#38bdf8")
    ap.add_argument("--secondary", default="#e2e8f0")
    ap.add_argument("--motion", default="float")
    ap.add_argument("--scene", default="ambient")
    ap.add_argument("--duration", type=float, default=6.0)
    ap.add_argument("--fps", type=int, default=24)
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--ffmpeg", default="")
    args = ap.parse_args()

    W, H = int(args.width), int(args.height)
    FPS = max(12, min(60, int(args.fps)))
    N_FRAMES = max(24, int(round(float(args.duration) * FPS)))
    ffmpeg_bin = find_ffmpeg(args.ffmpeg)
    scene = str(args.scene or "ambient").strip().lower()
    if scene not in ("cosmic", "eclipse", "grotto", "kaiju", "electric", "water", "ambient"):
        scene = "ambient"

    pri = parse_hex_rgb(args.primary, [56, 189, 248]) / 255.0
    sec = parse_hex_rgb(args.secondary, [226, 232, 240]) / 255.0
    wht = np.array([1.0, 1.0, 1.0], dtype=np.float32)

    im = ImageOps.exif_transpose(Image.open(args.input_image)).convert("RGB")
    resample_mode = Image.Resampling.NEAREST if scene == "kaiju" else Image.Resampling.LANCZOS
    im = ImageOps.fit(im, (W, H), method=resample_mode, centering=(0.5, 0.5))
    base_u8 = np.asarray(im, dtype=np.uint8)
    base_arr = base_u8.astype(np.float32) / 255.0

    # Normalized grid (-1..1) and pixel coordinate grids for cv2.remap
    yn = np.linspace(-1.0, 1.0, H, dtype=np.float32)[:, None]
    xn = np.linspace(-1.0, 1.0, W, dtype=np.float32)[None, :]
    base_y_px, base_x_px = np.mgrid[0:H, 0:W].astype(np.float32)
    rad = np.sqrt(xn * xn + yn * yn)
    theta = np.arctan2(yn, xn)
    edge_mask = smoothstep(0.28, 0.72, rad)[:, :, None]

    # Luminance-keyed highlights for shimmer/glow
    lum = 0.2126 * base_arr[:, :, 0] + 0.7152 * base_arr[:, :, 1] + 0.0722 * base_arr[:, :, 2]
    lum_thresh = 0.62 if scene in ("cosmic", "eclipse") else 0.56
    bright_mask = np.clip((lum - lum_thresh) / (1.0 - lum_thresh), 0.0, 1.0)[:, :, None]
    bloom_src = np.clip(base_arr * bright_mask, 0.0, 1.0)
    bloom_radius = 4 if scene == "kaiju" else (8 if scene in ("cosmic", "eclipse", "electric") else 14)
    bloom_img = Image.fromarray((bloom_src * 255.0).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=bloom_radius))
    bloom_arr = np.asarray(bloom_img, dtype=np.float32) / 255.0

    phase_a = (0.5 + 0.5 * np.sin(xn * 5.2 + yn * 3.7))[:, :, None]
    phase_b = 1.0 - phase_a

    # Precompute periodic basis fields for fast per-frame single-pass cv2.remap deformation
    frame_pin = smoothstep(0.0, 0.06, 1.0 - np.abs(xn)) * smoothstep(0.0, 0.06, 1.0 - np.abs(yn))

    if scene == "cosmic":
        # Gentle torso/violinist breathing + travelling cosmic-wind hair/dress & background ribbons
        face_guard = 1.0 - 0.75 * np.exp(- (((xn - 0.0) / 0.14) ** 2 + ((yn + 0.30) / 0.16) ** 2))
        torso_mask = np.exp(- (((xn - 0.0) / 0.34) ** 2 + ((yn - 0.15) / 0.52) ** 2)) * face_guard * frame_pin
        hair_wind_mask = (0.45 + 0.55 * smoothstep(0.18, 0.55, rad)) * face_guard * frame_pin
        outer_arc_mask = smoothstep(0.36, 0.88, rad) * frame_pin
        cos_y_wave_c = np.cos(yn * 6.0 - xn * 1.4)
        cos_y_wave_s = np.sin(yn * 6.0 - xn * 1.4)
        swirl_ux = (-yn / np.maximum(0.2, rad)) * outer_arc_mask * 9.0
        swirl_uy = (xn / np.maximum(0.2, rad)) * outer_arc_mask * 9.0
    elif scene == "eclipse":
        # Polar orbital ring & nebula rotation + rhythmic radial corona pulse
        ring_mask = smoothstep(0.15, 0.32, rad) * (1.0 - 0.25 * smoothstep(0.82, 1.0, rad)) * frame_pin
        ang_u = np.cos(theta * 2.0) * 0.4 + 0.6
        orb_ux = (-yn / np.maximum(0.16, rad)) * ring_mask * ang_u * 18.0
        orb_uy = (xn / np.maximum(0.16, rad)) * ring_mask * ang_u * 18.0
        pulse_ux = (xn / np.maximum(0.12, rad)) * ring_mask * 7.0
        pulse_uy = (yn / np.maximum(0.12, rad)) * ring_mask * 7.0
        corona_band = np.exp(- ((rad - 0.33) / 0.24) ** 2)
    elif scene == "grotto":
        # Foliage, vines & mist sway + bottom water/floor ripple
        canopy_mask = (1.0 - smoothstep(0.15, 0.75, yn)) * smoothstep(0.18, 0.62, rad) * frame_pin
        water_mask = smoothstep(0.28, 0.75, yn) * frame_pin
        fol_wx_c = np.cos(xn * 5.0 + yn * 3.8)
        fol_wx_s = np.sin(xn * 5.0 + yn * 3.8)
        wat_wy_c = np.cos(yn * 16.0 - xn * 3.0)
        wat_wy_s = np.sin(yn * 16.0 - xn * 3.0)
    elif scene == "kaiju":
        # Kaiju center body heave + fiery sunset clouds/heat billow in sky (lower city streets stay anchored)
        kaiju_mask = np.exp(- (((xn - 0.02) / 0.30) ** 2 + ((yn + 0.08) / 0.42) ** 2)) * frame_pin
        sky_height = 1.0 - smoothstep(-0.18, 0.28, yn)
        warm_lum = smoothstep(0.32, 0.68, lum)
        sky_mask = sky_height * (0.35 + 0.65 * warm_lum) * (1.0 - 0.7 * kaiju_mask) * frame_pin
        cloud_w_c = np.cos(yn * 7.5 + xn * 2.5)
        cloud_w_s = np.sin(yn * 7.5 + xn * 2.5)
    elif scene == "electric":
        # Gengar central energy surge/breathing + swirling lower/outer billowing smoke
        center_mask = np.exp(- (((xn - 0.0) / 0.36) ** 2 + ((yn - 0.02) / 0.38) ** 2)) * frame_pin
        rad_ux = (xn / np.maximum(0.14, rad)) * center_mask * 9.5
        rad_uy = (yn / np.maximum(0.14, rad)) * center_mask * 9.5
        smoke_mask = np.maximum(smoothstep(0.08, 0.55, yn), smoothstep(0.42, 0.85, rad)) * frame_pin
        smk_c = np.cos(xn * 4.8 - yn * 3.4)
        smk_s = np.sin(xn * 4.8 - yn * 3.4)
    elif scene == "water":
        lower_water = smoothstep(0.05, 0.65, yn) * frame_pin
        upper_breeze = (1.0 - lower_water) * smoothstep(0.16, 0.60, rad) * frame_pin
        wat_c = np.cos(yn * 15.0 + xn * 4.0)
        wat_s = np.sin(yn * 15.0 + xn * 4.0)
    else:  # ambient
        depth_mask = smoothstep(0.18, 0.72, rad) * frame_pin
        amb_c = np.cos(yn * 4.0 + xn * 2.0)
        amb_s = np.sin(yn * 4.0 + xn * 2.0)

    rng = np.random.default_rng(abs(hash(os.path.basename(args.input_image) + ":" + scene)) % (2**31))
    motion = str(args.motion or "float").lower()

    stamps = {}
    parts = []
    bolts = []

    if scene == "cosmic":
        for r in range(6, 17):
            stamps[("star", r)] = make_starflare_stamp(r)
        for r in (2, 3, 4):
            stamps[("dot", r)] = make_pinpoint_stamp(r)
        for i in range(42):
            is_flare = (i % 3 == 0)
            key = ("star", int(rng.integers(7, 16))) if is_flare else ("dot", int(rng.integers(2, 5)))
            col = wht if i % 4 == 0 else (pri * 0.65 + wht * 0.35 if i % 2 == 0 else sec * 0.7 + wht * 0.3)
            parts.append({
                "key": key, "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                "sx": 1.0 if i % 5 == 0 else 0.0, "sy": -1.0 if i % 7 == 0 else 0.0,
                "ax": float(rng.uniform(0.004, 0.012)), "ay": float(rng.uniform(0.004, 0.010)),
                "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col,
                "base_w": 0.56 if is_flare else 0.42,
            })
    elif scene == "eclipse":
        for r in (2, 3, 4):
            stamps[("dot", r)] = make_pinpoint_stamp(r)
        for r in (7, 9, 11):
            stamps[("star", r)] = make_starflare_stamp(r)
        for i in range(44):
            is_flare = (i % 6 == 0)
            key = ("star", int(rng.choice([7, 9, 11]))) if is_flare else ("dot", int(rng.integers(2, 5)))
            col = wht if i % 4 == 0 else (pri * 0.72 + wht * 0.28 if i % 2 == 0 else sec * 0.75 + wht * 0.25)
            parts.append({
                "key": key,
                "rad_x": float(rng.uniform(0.16, 0.46)),
                "rad_y": float(rng.uniform(0.14, 0.42)),
                "tilt": float(rng.uniform(-0.35, 0.35)),
                "dir": 1.0 if i % 2 == 0 else -1.0,
                "ph": float(rng.uniform(0.0, 2.0 * math.pi)),
                "col": col,
                "base_w": 0.52 if is_flare else 0.44,
            })
    elif scene == "grotto":
        for r in (3, 4, 5, 6):
            stamps[("spore", r)] = make_pinpoint_stamp(r)
        for i in range(48):
            key = ("spore", int(rng.integers(3, 7)))
            col = pri * 0.8 + wht * 0.2 if i % 2 == 0 else sec * 0.78 + wht * 0.22
            parts.append({
                "key": key, "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                "sx": float(rng.choice([-1, 0, 1])) if i % 4 == 0 else 0.0, "sy": -1.0,
                "ax": float(rng.uniform(0.012, 0.028)), "ay": float(rng.uniform(0.004, 0.010)),
                "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "base_w": 0.54,
            })
    elif scene == "kaiju":
        for s in (3, 4, 5, 6):
            stamps[("px", s)] = make_pixel_stamp(s)
        for i in range(60):
            s = int(rng.choice([3, 4, 4, 5, 6]))
            col = wht if i % 6 == 0 else (pri * 0.88 + wht * 0.12 if i % 2 == 0 else sec * 0.9 + wht * 0.1)
            parts.append({
                "key": ("px", s), "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                "sx": 1.0 if i % 3 == 0 else 0.0, "sy": -float(rng.choice([1, 2])),
                "ax": float(rng.uniform(0.006, 0.018)), "ay": 0.0,
                "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "base_w": 0.72,
            })
    elif scene == "electric":
        bolts = build_lightning_bolts(rng, W, H, n_bolts=16)
        for r in (2, 3, 4):
            stamps[("spark", r)] = make_pinpoint_stamp(r)
        for s in (3, 4):
            stamps[("px", s)] = make_pixel_stamp(s)
        for i in range(44):
            is_px = (i % 3 == 0)
            key = ("px", int(rng.choice([3, 4]))) if is_px else ("spark", int(rng.integers(2, 5)))
            col = wht if i % 4 == 0 else (pri * 0.8 + wht * 0.2 if i % 2 == 0 else sec * 0.8 + wht * 0.2)
            parts.append({
                "key": key, "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                "sx": float(rng.choice([-2, -1, 1, 2])), "sy": float(rng.choice([-2, -1, 1, 2])),
                "ax": float(rng.uniform(0.008, 0.022)), "ay": float(rng.uniform(0.008, 0.022)),
                "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "base_w": 0.65,
            })
    elif scene == "water":
        for ln in (14, 18, 24):
            stamps[("rain", ln)] = make_rain_stamp(ln)
        for i in range(52):
            ln = int(rng.choice([14, 18, 24]))
            col = wht * 0.75 + sec * 0.25 if i % 3 == 0 else pri * 0.75 + wht * 0.25
            parts.append({
                "key": ("rain", ln), "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                "sx": 0.0, "sy": float(rng.choice([2, 3])),
                "ax": 0.002, "ay": 0.0,
                "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "base_w": 0.42,
            })
    else:
        for r in (2, 3, 4):
            stamps[("mote", r)] = make_pinpoint_stamp(r)
        for i in range(28):
            key = ("mote", int(rng.integers(2, 5)))
            col = wht if i % 4 == 0 else (pri * 0.65 + wht * 0.35 if i % 2 == 0 else sec * 0.7 + wht * 0.3)
            parts.append({
                "key": key, "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                "sx": 0.0, "sy": -1.0 if motion in ("rise", "float") else (1.0 if motion == "fall" else 0.0),
                "ax": float(rng.uniform(0.006, 0.015)), "ay": float(rng.uniform(0.005, 0.012)),
                "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "base_w": 0.36,
            })

    out_dir = os.path.dirname(os.path.abspath(args.output_mp4))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    tmp_out = args.output_mp4 + ".tmp.mp4"

    cmd = [
        ffmpeg_bin,
        "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}",
        "-r", str(FPS),
        "-i", "pipe:0",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "20",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
        tmp_out,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    canopy_falloff = np.clip(0.95 - (yn + 1.0) * 0.52, 0.0, 1.0) ** 1.5
    upper_sky_mask = np.clip(0.88 - (yn + 1.0) * 0.36, 0.25, 1.0)[:, :, None]

    try:
        for f_idx in range(N_FRAMES):
            t = f_idx / float(N_FRAMES)
            angle = 2.0 * math.pi * t
            s1, c1 = math.sin(angle), math.cos(angle)
            s2, c2 = math.sin(2.0 * angle), math.cos(2.0 * angle)

            # 1. True single-pass cv2.remap spatial displacement (ZERO double-exposure blur/ghosting!)
            if cv2 is not None:
                dx = None
                dy = None
                interp = cv2.INTER_NEAREST if scene == "kaiju" else cv2.INTER_CUBIC
                if scene == "cosmic":
                    # Travelling wave = cos_y_wave_c * s1 + cos_y_wave_s * c1
                    trav = cos_y_wave_c * s1 + cos_y_wave_s * c1
                    dx = hair_wind_mask * trav * 9.5 + swirl_ux * s1
                    dy = torso_mask * s1 * 7.0 + hair_wind_mask * trav * 2.5 + swirl_uy * c1
                elif scene == "eclipse":
                    dx = orb_ux * s1 + pulse_ux * c1
                    dy = orb_uy * c1 + pulse_uy * s1
                elif scene == "grotto":
                    f_trav = fol_wx_c * s1 + fol_wx_s * c1
                    w_trav = wat_wy_c * s1 + wat_wy_s * c1
                    dx = canopy_mask * f_trav * 10.5 + water_mask * w_trav * 5.0
                    dy = canopy_mask * f_trav * 5.5 + water_mask * (wat_wy_s * s1 - wat_wy_c * c1) * 4.5
                elif scene == "kaiju":
                    c_trav = cloud_w_c * s1 + cloud_w_s * c1
                    # Pixel-sharp Kaiju breathing heave + sky cloud billow
                    dx = sky_mask * (c_trav * 13.0 + s1 * 6.0) + kaiju_mask * s1 * 4.5
                    dy = kaiju_mask * (-s1 * 9.5) + sky_mask * (s2 * 4.0)
                elif scene == "electric":
                    sm_trav = smk_c * s1 + smk_s * c1
                    dx = rad_ux * s2 + smoke_mask * sm_trav * 13.0
                    dy = rad_uy * s2 + smoke_mask * (-sm_trav * 8.5 + c1 * 4.0)
                elif scene == "water":
                    w_trav = wat_c * s1 + wat_s * c1
                    dx = lower_water * w_trav * 9.0 + upper_breeze * c1 * 6.5
                    dy = lower_water * w_trav * 4.5 + upper_breeze * s1 * 3.0
                else:
                    a_trav = amb_c * s1 + amb_s * c1
                    dx = depth_mask * a_trav * 5.0
                    dy = depth_mask * s1 * 4.0

                map_x = (base_x_px + dx).astype(np.float32)
                map_y = (base_y_px + dy).astype(np.float32)
                warped_u8 = cv2.remap(base_u8, map_x, map_y, interpolation=interp, borderMode=cv2.BORDER_REFLECT_101)
                frame = warped_u8.astype(np.float32) / 255.0
            else:
                frame = base_arr.copy()

            # 2. Scene-authentic artwork highlight shimmer
            if scene == "kaiju":
                w_a = 0.14 + 0.12 * s1
                w_b = 0.14 + 0.12 * c1
                heat = bloom_arr * upper_sky_mask * (phase_a * w_a + phase_b * w_b)
                frame = 1.0 - (1.0 - frame) * (1.0 - np.clip(heat, 0.0, 0.34))
            elif scene == "eclipse":
                w_a = 0.22 + 0.18 * s1
                w_b = 0.22 + 0.18 * math.sin(angle + 2.2)
                az_wave = (0.55 + 0.45 * np.cos(3.0 * theta - angle))[:, :, None]
                corona = bloom_arr * (phase_a * w_a + phase_b * w_b) + (corona_band[:, :, None] * az_wave * (pri * 0.5 + sec * 0.5)[None, None, :] * 0.11 * bright_mask)
                frame = 1.0 - (1.0 - frame) * (1.0 - np.clip(corona, 0.0, 0.48))
            elif scene == "grotto":
                ray_pat = (0.5 + 0.5 * np.sin(xn * 6.8 + 0.65 * s1)) ** 3.2
                ray2 = (0.5 + 0.5 * np.cos(xn * 4.4 - 0.55 * c1)) ** 2.6
                rays = ((ray_pat * 0.6 + ray2 * 0.4) * canopy_falloff * (0.09 + 0.04 * s1))[:, :, None]
                ray_col = (pri * 0.55 + sec * 0.25 + wht * 0.20)[None, None, :]
                w_a = 0.18 + 0.14 * s1
                w_b = 0.18 + 0.14 * math.sin(angle + 2.1)
                bio = bloom_arr * (phase_a * w_a + phase_b * w_b) + rays * ray_col
                frame = 1.0 - (1.0 - frame) * (1.0 - np.clip(bio, 0.0, 0.42))
            else:
                amp = 0.22 if scene == "cosmic" else (0.20 if scene == "electric" else 0.16)
                w_a = amp + (amp * 0.85) * s1
                w_b = amp + (amp * 0.85) * math.sin(angle + 2.2)
                twinkle = bloom_arr * (phase_a * w_a + phase_b * w_b)
                frame = 1.0 - (1.0 - frame) * (1.0 - np.clip(twinkle, 0.0, 0.46))

            # 3. Procedural crackling lightning arcs for electric scene
            if scene == "electric" and bolts:
                bolt_img = Image.new("RGB", (W, H), (0, 0, 0))
                draw = ImageDraw.Draw(bolt_img)
                pri_255 = tuple(int(c) for c in np.clip(pri * 255.0, 0, 255))
                sec_255 = tuple(int(c) for c in np.clip(sec * 255.0, 0, 255))
                active_any = False
                for b in bolts:
                    dt = abs(((t - b["t_peak"] + 0.5) % 1.0) - 0.5)
                    intensity = math.exp(- (dt / b["width"]) ** 2)
                    if intensity < 0.12:
                        continue
                    active_any = True
                    glow_col = sec_255 if b["use_sec"] else pri_255
                    g_rgb = tuple(int(max(0, min(255, c * intensity * 0.75))) for c in glow_col)
                    w_rgb = tuple(int(max(0, min(255, 255 * intensity * 0.92))) for _ in range(3))
                    draw.line(b["pts"], fill=g_rgb, width=6, joint="curve")
                    draw.line(b["pts"], fill=w_rgb, width=2, joint="curve")
                    if b["fork"]:
                        draw.line(b["fork"], fill=g_rgb, width=4, joint="curve")
                        draw.line(b["fork"], fill=w_rgb, width=1, joint="curve")
                if active_any:
                    glow_buf = np.asarray(bolt_img.filter(ImageFilter.GaussianBlur(radius=4)), dtype=np.float32) / 255.0
                    core_buf = np.asarray(bolt_img, dtype=np.float32) / 255.0
                    bolt_layer = np.clip((glow_buf * 0.85 + core_buf * 0.90) * edge_mask, 0.0, 0.85)
                    frame = 1.0 - (1.0 - frame) * (1.0 - bolt_layer)

            # 4. Scene-matched periodic particles
            part_buf = np.zeros((H, W, 3), dtype=np.float32)
            coords = []
            if scene == "eclipse":
                for p in parts:
                    ang_o = p["dir"] * angle + p["ph"]
                    ox = p["rad_x"] * math.cos(ang_o)
                    oy = p["rad_y"] * math.sin(ang_o)
                    ct, st_t = math.cos(p["tilt"]), math.sin(p["tilt"])
                    fx = 0.5 + (ox * ct - oy * st_t) * 0.5
                    fy = 0.5 + (ox * st_t + oy * ct) * 0.5
                    if not (0.02 <= fx <= 0.98 and 0.02 <= fy <= 0.98):
                        continue
                    tw = (0.35 + 0.65 * (0.5 + 0.5 * math.sin(angle * 2.0 + p["ph"]))) * p["base_w"]
                    coords.append((int(round(fx * (W - 1))), int(round(fy * (H - 1))), p["key"], p["col"], tw))
            else:
                for p in parts:
                    fx = (p["x0"] + p["sx"] * t + p["ax"] * math.sin(angle + p["ph"])) % 1.0
                    fy = (p["y0"] + p["sy"] * t + p["ay"] * math.cos(angle + p["ph"])) % 1.0
                    ex = min(fx, 1.0 - fx)
                    ey = min(fy, 1.0 - fy)
                    edge_fade = min(1.0, min(ex, ey) / 0.05)
                    if scene == "kaiju":
                        pulse = 0.5 + 0.5 * math.sin(angle * 2.0 + p["ph"])
                        tw = (0.45 + 0.55 * (1.0 if pulse > 0.35 else 0.35)) * edge_fade * p["base_w"]
                    else:
                        tw = (0.35 + 0.65 * (0.5 + 0.5 * math.sin(angle + p["ph"]))) * edge_fade * p["base_w"]
                    coords.append((int(round(fx * (W - 1))), int(round(fy * (H - 1))), p["key"], p["col"], tw))

            add_stamps_to_buf(part_buf, stamps, coords)
            frame = 1.0 - (1.0 - frame) * (1.0 - np.clip(part_buf, 0.0, 0.85))
            raw_bytes = (np.clip(frame, 0.0, 1.0) * 255.0).astype(np.uint8).tobytes()
            proc.stdin.write(raw_bytes)

        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore")
        rc = proc.wait()
        if rc != 0 or not os.path.isfile(tmp_out) or os.path.getsize(tmp_out) < 4096:
            raise RuntimeError(f"ffmpeg exited with {rc}: {stderr_out[:400]}")
        os.replace(tmp_out, args.output_mp4)
        print(args.output_mp4)
    except Exception as exc:
        try:
            if proc.poll() is None:
                proc.kill()
        except Exception:
            pass
        if os.path.isfile(tmp_out):
            try:
                os.remove(tmp_out)
            except Exception:
                pass
        sys.stderr.write(f"animate_wallpaper error: {exc}\n")
        sys.exit(1)


if __name__ == "__main__":
    main()
