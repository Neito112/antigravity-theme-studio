#!/usr/bin/env python3
"""
Local GPU AI Image-to-Video generator (Stable Video Diffusion XT on CUDA) +
RealESRGAN_x4plus_anime_6B 4x AI Super-Resolution + DIS Optical Flow 30/60fps
cosine-eased seamless loop -> 4K (3840x2160) H.264 MP4.
"""

import argparse
import gc
import json
import math
import os
import shutil
import subprocess
import sys
import urllib.request
import numpy as np
import torch
import cv2
from PIL import Image, ImageOps
from diffusers import StableVideoDiffusionPipeline


UPSCALE_URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth"


def _parse_hex_rgb(hex_str, fallback):
    s = str(hex_str or "").strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) == 6:
        try:
            return np.array([int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16)], dtype=np.float32) / 255.0
        except ValueError:
            pass
    return np.array(fallback, dtype=np.float32) / 255.0


def _load_fg_alpha(fg_mask_path, src_pil, w, h):
    if fg_mask_path and os.path.isfile(fg_mask_path):
        fg_bgra = cv2.imread(fg_mask_path, cv2.IMREAD_UNCHANGED)
        if fg_bgra is not None and fg_bgra.ndim == 3 and fg_bgra.shape[2] == 4:
            alpha = fg_bgra[:, :, 3].astype(np.float32) / 255.0
            if alpha.shape[1] != w or alpha.shape[0] != h:
                alpha = cv2.resize(alpha, (w, h), interpolation=cv2.INTER_LINEAR)
            return alpha
    try:
        import scene_decomposer
        fit_im = ImageOps.fit(src_pil, (640, 360), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        bgr_work = cv2.cvtColor(np.asarray(fit_im, dtype=np.uint8), cv2.COLOR_RGB2BGR)
        alpha_work, _ = scene_decomposer.segment_foreground(bgr_work)
        return cv2.resize(alpha_work, (w, h), interpolation=cv2.INTER_LINEAR)
    except Exception:
        return np.zeros((h, w), dtype=np.float32)


def build_subject_hotspot_mask(w, h, fg_alpha, hotspots):
    mask = np.clip(fg_alpha.astype(np.float32) * 0.95, 0.0, 1.0)
    if hotspots:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        nx = xx / max(1, w - 1)
        ny = yy / max(1, h - 1)
        for hs in hotspots:
            hx = float(hs.get("x", hs.get("x_norm", 0.5)))
            hy = float(hs.get("y", hs.get("y_norm", 0.5)))
            hr = max(0.05, float(hs.get("r", hs.get("radius_norm", 0.14))))
            sigma = hr * 1.15
            blob = np.exp(-(((nx - hx) ** 2 + (ny - hy) ** 2) / (2.0 * sigma * sigma)))
            mask = np.maximum(mask, blob)
    if float(np.max(mask)) < 0.05:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        nx = (xx / max(1, w - 1)) - 0.5
        ny = (yy / max(1, h - 1)) - 0.5
        mask = np.exp(-((nx / 0.30) ** 2 + (ny / 0.34) ** 2))
    k = max(11, int(round(min(w, h) * 0.045)) | 1)
    mask = cv2.GaussianBlur(np.clip(mask, 0.0, 1.0), (k, k), 0)
    return mask[:, :, None].astype(np.float32)


def _make_pinpoint_stamp(radius):
    yy, xx = np.mgrid[-radius:radius + 1, -radius:radius + 1].astype(np.float32)
    r = np.sqrt(xx * xx + yy * yy) / max(1.0, float(radius))
    glow = np.exp(-(r ** 2) * 6.5) * np.clip(1.0 - r, 0.0, 1.0)
    return glow[:, :, None].astype(np.float32)


def _make_starflare_stamp(radius):
    yy, xx = np.mgrid[-radius:radius + 1, -radius:radius + 1].astype(np.float32)
    ax = np.abs(xx) / max(1.0, float(radius))
    ay = np.abs(yy) / max(1.0, float(radius))
    r = np.sqrt(ax * ax + ay * ay)
    h_ray = np.exp(-(np.abs(yy) ** 2) * 1.1) * np.clip(1.0 - ax, 0.0, 1.0) ** 1.6
    v_ray = np.exp(-(np.abs(xx) ** 2) * 1.1) * np.clip(1.0 - ay, 0.0, 1.0) ** 1.6
    core = np.exp(-(r ** 2) * 16.0)
    glow = np.clip(core + 0.85 * np.maximum(h_ray, v_ray), 0.0, 1.0) * np.clip(1.0 - r * 0.72, 0.0, 1.0)
    return glow[:, :, None].astype(np.float32)


def _add_stamps(buf, stamps, items):
    bh, bw = buf.shape[:2]
    for cxp, cyp, key, color, weight in items:
        if weight < 0.02:
            continue
        st = stamps[key]
        sh, sw = st.shape[0], st.shape[1]
        x0 = cxp - (sw // 2)
        y0 = cyp - (sh // 2)
        x1 = x0 + sw
        y1 = y0 + sh
        if x1 <= 0 or y1 <= 0 or x0 >= bw or y0 >= bh:
            continue
        sx0 = max(0, -x0)
        sy0 = max(0, -y0)
        dx0 = max(0, x0)
        dy0 = max(0, y0)
        dx1 = min(bw, x1)
        dy1 = min(bh, y1)
        patch = st[sy0:sy0 + (dy1 - dy0), sx0:sx0 + (dx1 - dx0)]
        buf[dy0:dy1, dx0:dx1] += patch * color * weight


class AmbientDynamicsRenderer:
    """
    Renders seamless periodic (t in [0, 1)) ambient motion driven by storyboard.mood,
    hotspots, palette, and ambientDynamics, composited cleanly onto 4K frames.
    """

    def __init__(self, target_w, target_h, storyboard=None, pixel_art=False, seed=42):
        self.target_w = target_w
        self.target_h = target_h
        sb = storyboard or {}
        self.mood = str(sb.get("mood") or ("pixel_retro" if pixel_art else "cinematic_ambient")).strip().lower()
        self.pixel_art = bool(pixel_art or sb.get("isPixelArt", False) or self.mood == "pixel_retro")
        self.hotspots = sb.get("hotspots") or []
        palette = sb.get("palette") or {}
        self.ambient_text = " ".join(str(x) for x in (sb.get("ambientDynamics") or [])).lower()
        cs = sb.get("continuationScript") if isinstance(sb.get("continuationScript"), dict) else {}
        self.motion_mode = str(cs.get("motionMode") or sb.get("motionMode") or "ambient").strip().lower()
        self.beats = cs.get("beats") if isinstance(cs.get("beats"), list) else []

        # Mood-appropriate default palettes if storyboard omits palette
        mood_defaults = {
            "crimson_action": ("#ff4d2e", "#ffaa33"),
            "pixel_retro": ("#ff3b1f", "#ffcc44"),
            "neon_electric": ("#c084fc", "#22d3ee"),
            "bioluminescent": ("#34d399", "#38bdf8"),
            "solar_eclipse": ("#fbbf24", "#f97316"),
            "cosmic_ethereal": ("#60a5fa", "#e879f9"),
            "cinematic_ambient": ("#93c5fd", "#fde68a"),
        }
        d_pri, d_sec = mood_defaults.get(self.mood, ("#93c5fd", "#fde68a"))
        self.pri = _parse_hex_rgb(palette.get("primary"), [int(d_pri[i:i+2], 16) for i in (1, 3, 5)])
        self.sec = _parse_hex_rgb(palette.get("secondary"), [int(d_sec[i:i+2], 16) for i in (1, 3, 5)])
        self.wht = np.array([1.0, 1.0, 1.0], dtype=np.float32)

        # Render buffer resolution (480x270 crisp nearest for pixel_art, 1280x720 smooth for others)
        if self.pixel_art:
            self.bw, self.bh = 480, max(120, int(round(480 * (target_h / float(target_w)))))
        else:
            self.bw, self.bh = 1280, max(360, int(round(1280 * (target_h / float(target_w)))))

        self.rng = np.random.default_rng(int(seed) + sum(ord(c) for c in self.mood))
        yy, xx = np.mgrid[0:self.bh, 0:self.bw].astype(np.float32)
        self.nx = xx / max(1, self.bw - 1)
        self.ny = yy / max(1, self.bh - 1)

        # Build hotspot radial glow maps
        self.hs_blobs = []
        for idx, hs in enumerate(self.hotspots[:4]):
            hx = float(hs.get("x", hs.get("x_norm", 0.5)))
            hy = float(hs.get("y", hs.get("y_norm", 0.5)))
            hr = max(0.05, float(hs.get("r", hs.get("radius_norm", 0.14))))
            blob = np.exp(-(((self.nx - hx) ** 2 + (self.ny - hy) ** 2) / (2.0 * (hr * 0.95) ** 2)))
            self.hs_blobs.append((blob[:, :, None].astype(np.float32), idx * 1.4, (hx, hy, hr)))

        self.stamps = {}
        self.parts = []
        self.bolts = []
        self._init_mood_assets()

    def _init_mood_assets(self):
        rng = self.rng
        if self.pixel_art or self.mood == "pixel_retro":
            for s in (1, 2):
                self.stamps[("px", s)] = np.ones((s, s, 1), dtype=np.float32)
            for i in range(60):
                s = int(rng.choice([1, 1, 2]))
                col = self.wht if i % 7 == 0 else (self.pri * 0.9 + self.wht * 0.1 if i % 2 == 0 else self.sec * 0.9 + self.wht * 0.1)
                self.parts.append({
                    "key": ("px", s), "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                    "sx": 1.0 if i % 3 == 0 else 0.0, "sy": -float(rng.choice([1, 2])),
                    "ax": float(rng.uniform(0.006, 0.018)), "ay": 0.0,
                    "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "w": 0.52,
                })
        elif self.mood == "crimson_action":
            for r in (2, 3, 4, 5):
                self.stamps[("dot", r)] = _make_pinpoint_stamp(r)
            for i in range(62):
                r = int(rng.choice([2, 3, 4, 5]))
                col = self.wht * 0.6 + self.sec * 0.4 if i % 5 == 0 else (self.pri * 0.85 + self.wht * 0.15 if i % 2 == 0 else self.sec * 0.85 + self.wht * 0.15)
                self.parts.append({
                    "key": ("dot", r), "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                    "sx": 1.0 if i % 4 == 0 else 0.0, "sy": -float(rng.choice([1, 2])),
                    "ax": float(rng.uniform(0.008, 0.020)), "ay": 0.0,
                    "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "w": 0.48,
                })
        elif self.mood == "neon_electric":
            for r in (2, 3, 4):
                self.stamps[("dot", r)] = _make_pinpoint_stamp(r)
            for i in range(48):
                r = int(rng.integers(2, 5))
                col = self.wht if i % 4 == 0 else (self.pri * 0.8 + self.wht * 0.2 if i % 2 == 0 else self.sec * 0.8 + self.wht * 0.2)
                self.parts.append({
                    "key": ("dot", r), "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                    "sx": float(rng.choice([-2, -1, 1, 2])), "sy": float(rng.choice([-2, -1, 1, 2])),
                    "ax": float(rng.uniform(0.008, 0.022)), "ay": float(rng.uniform(0.008, 0.022)),
                    "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "w": 0.52,
                })
            # Procedural jagged lightning arcs
            for i in range(14):
                side = i % 4
                if side == 0:
                    x0, y0 = rng.uniform(0.05 * self.bw, 0.32 * self.bw), rng.uniform(0.08 * self.bh, 0.85 * self.bh)
                elif side == 1:
                    x0, y0 = rng.uniform(0.68 * self.bw, 0.95 * self.bw), rng.uniform(0.08 * self.bh, 0.85 * self.bh)
                elif side == 2:
                    x0, y0 = rng.uniform(0.14 * self.bw, 0.86 * self.bw), rng.uniform(0.04 * self.bh, 0.26 * self.bh)
                else:
                    x0, y0 = rng.uniform(0.14 * self.bw, 0.86 * self.bw), rng.uniform(0.72 * self.bh, 0.94 * self.bh)
                ang = rng.uniform(0.0, 2.0 * math.pi)
                length = rng.uniform(90.0, 220.0)
                segs = int(rng.integers(7, 11))
                pts = [(float(x0), float(y0))]
                ux, uy = math.cos(ang), math.sin(ang)
                nx, ny = -uy, ux
                for s in range(1, segs + 1):
                    step = length / segs
                    jit = rng.uniform(-16.0, 16.0) if s < segs else 0.0
                    pts.append((float(x0 + ux * step * s + nx * jit), float(y0 + uy * step * s + ny * jit)))
                t_peak = (i + rng.uniform(0.15, 0.75)) / 14.0
                self.bolts.append({"pts": pts, "t_peak": t_peak % 1.0, "width": rng.uniform(0.030, 0.055), "use_sec": (i % 2 == 1)})
        elif self.mood == "bioluminescent":
            for r in (3, 4, 5):
                self.stamps[("dot", r)] = _make_pinpoint_stamp(r)
            for i in range(52):
                r = int(rng.integers(3, 6))
                col = self.pri * 0.8 + self.wht * 0.2 if i % 2 == 0 else self.sec * 0.8 + self.wht * 0.2
                self.parts.append({
                    "key": ("dot", r), "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                    "sx": float(rng.choice([-1, 0, 1])) if i % 4 == 0 else 0.0, "sy": -1.0,
                    "ax": float(rng.uniform(0.012, 0.026)), "ay": float(rng.uniform(0.004, 0.010)),
                    "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "w": 0.45,
                })
            # Precompute volumetric sunbeam shafts from top-center
            beam_x = self.nx - 0.5 + (self.ny * 0.35)
            self.sunbeam_base = np.exp(-(self.ny ** 2) * 1.4) * (0.5 + 0.5 * np.sin(beam_x * 22.0)) * np.exp(-((beam_x / 0.55) ** 2))
            self.sunbeam_phase_x = beam_x * 10.0
        elif self.mood == "solar_eclipse":
            for r in (2, 3, 4):
                self.stamps[("dot", r)] = _make_pinpoint_stamp(r)
            for r in (6, 8):
                self.stamps[("star", r)] = _make_starflare_stamp(r)
            # Eclipse center from primary hotspot or upper-center
            if self.hotspots:
                cx = float(self.hotspots[0].get("x", self.hotspots[0].get("x_norm", 0.5)))
                cy = float(self.hotspots[0].get("y", self.hotspots[0].get("y_norm", 0.38)))
            else:
                cx, cy = 0.5, 0.38
            self.ec_cx, self.ec_cy = cx, cy
            dx = (self.nx - cx) * (self.bw / float(self.bh))
            dy = self.ny - cy
            er = np.sqrt(dx * dx + dy * dy)
            self.ec_theta = np.arctan2(dy, dx)
            # Corona ring leaves inner dark sun disc untouched (er > 0.11) and fades smoothly outward
            self.ec_ring = np.clip((er - 0.10) / 0.08, 0.0, 1.0) * np.exp(-((np.maximum(0.0, er - 0.16) / 0.24) ** 2))
            for i in range(50):
                is_star = (i % 6 == 0)
                key = ("star", int(rng.choice([6, 8]))) if is_star else ("dot", int(rng.integers(2, 5)))
                col = self.wht if i % 4 == 0 else (self.pri * 0.75 + self.wht * 0.25 if i % 2 == 0 else self.sec * 0.75 + self.wht * 0.25)
                self.parts.append({
                    "key": key, "rad_x": float(rng.uniform(0.14, 0.45)), "rad_y": float(rng.uniform(0.12, 0.40)),
                    "tilt": float(rng.uniform(-0.35, 0.35)), "dir": 1.0 if i % 2 == 0 else -1.0,
                    "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "w": 0.48 if is_star else 0.42,
                })
        else:  # cosmic_ethereal / cinematic_ambient
            for r in (2, 3, 4):
                self.stamps[("dot", r)] = _make_pinpoint_stamp(r)
            for r in (6, 9):
                self.stamps[("star", r)] = _make_starflare_stamp(r)
            for i in range(42):
                is_star = (self.mood == "cosmic_ethereal" and i % 4 == 0)
                key = ("star", int(rng.choice([6, 9]))) if is_star else ("dot", int(rng.integers(2, 5)))
                col = self.wht if i % 4 == 0 else (self.pri * 0.7 + self.wht * 0.3 if i % 2 == 0 else self.sec * 0.7 + self.wht * 0.3)
                self.parts.append({
                    "key": key, "x0": float(rng.uniform(0.0, 1.0)), "y0": float(rng.uniform(0.0, 1.0)),
                    "sx": 1.0 if i % 5 == 0 else 0.0, "sy": -1.0 if i % 3 == 0 else 0.0,
                    "ax": float(rng.uniform(0.006, 0.016)), "ay": float(rng.uniform(0.005, 0.012)),
                    "ph": float(rng.uniform(0.0, 2.0 * math.pi)), "col": col, "w": 0.42,
                })

    def _eval_beat_envelope(self, t):
        if not self.beats:
            return 0.5 + 0.5 * math.sin(2.0 * math.pi * t), 0.5 * (1.0 - math.cos(2.0 * math.pi * t)), set()
        active_cues = set()
        charge_val = 0.25
        climax_val = 0.0
        n = len(self.beats)
        for idx, b in enumerate(self.beats):
            if not isinstance(b, dict):
                continue
            ts = float(b.get("tStart", idx / float(max(1, n))))
            te = float(b.get("tEnd", (idx + 1) / float(max(1, n))))
            if ts <= t <= te or (idx == n - 1 and t >= ts):
                span = max(1e-4, te - ts)
                u = max(0.0, min(1.0, (t - ts) / span))
                env = math.sin(u * math.pi)
                cues_text = " ".join(
                    [str(x) for x in (b.get("vfxCues") or [])]
                    + [str(b.get("subjectAction") or ""), str(b.get("environmentReaction") or "")]
                ).lower()
                for kw in ("ember", "fire", "spark", "lightning", "electric", "bloom", "shockwave", "climax", "surge", "charge", "star", "corona"):
                    if kw in cues_text:
                        active_cues.add(kw)
                if idx == 0:
                    charge_val = 0.35 + 0.65 * env
                    climax_val = 0.20 * u
                elif idx == n - 1 and n >= 3:
                    charge_val = 0.30 * (1.0 - u)
                    climax_val = 0.45 * (1.0 - u)
                else:
                    charge_val = 0.70 + 0.30 * env
                    climax_val = 0.45 + 0.55 * env
                break
        return charge_val, climax_val, active_cues

    def apply(self, frame_u8, f_idx, total_frames):
        t = f_idx / float(max(1, total_frames))
        angle = 2.0 * math.pi * t
        beat_charge, beat_climax, beat_cues = self._eval_beat_envelope(t)
        buf = np.zeros((self.bh, self.bw, 3), dtype=np.float32)

        # 1. Hotspot energy pulse driven by continuationScript beats
        base_gain = 0.16 if self.mood in ("crimson_action", "pixel_retro", "neon_electric") else 0.10
        pulse_gain = base_gain * (0.65 + 0.55 * beat_charge + 0.45 * beat_climax)
        for blob, ph, _ in self.hs_blobs:
            w_pulse = pulse_gain * (0.45 + 0.55 * math.sin(angle + ph))
            buf += blob * (self.pri * 0.6 + self.sec * 0.4) * w_pulse

        # 2. Mood-specific field effects
        if self.mood == "bioluminescent" and hasattr(self, "sunbeam_base"):
            ray_mod = 0.5 + 0.5 * np.sin(angle + self.sunbeam_phase_x)
            rays = (self.sunbeam_base * (0.08 + 0.16 * ray_mod * (0.8 + 0.5 * beat_climax)))[:, :, None]
            buf += rays * (self.sec * 0.65 + self.wht * 0.35)
        elif self.mood == "solar_eclipse" and hasattr(self, "ec_ring"):
            corona_rays = 0.5 + 0.5 * np.cos(self.ec_theta * 8.0 - angle)
            corona_rays2 = 0.5 + 0.5 * np.cos(self.ec_theta * 5.0 + angle)
            corona = (self.ec_ring * (0.12 + (0.20 + 0.10 * beat_climax) * corona_rays + 0.12 * corona_rays2))[:, :, None]
            buf += corona * (self.pri * 0.7 + self.sec * 0.3)

        # 3. Lightning bolts for neon_electric (boosted during climax/lightning beats)
        if self.bolts:
            bolt_layer = np.zeros((self.bh, self.bw, 3), dtype=np.uint8)
            bolt_boost = 0.85 + 0.55 * beat_climax + (0.25 if "lightning" in beat_cues or "electric" in beat_cues else 0.0)
            for b in self.bolts:
                dt = abs((t - b["t_peak"] + 0.5) % 1.0 - 0.5)
                if dt < b["width"]:
                    intensity = min(1.0, ((1.0 - dt / b["width"]) ** 1.8) * bolt_boost)
                    col = self.sec if b["use_sec"] else self.pri
                    c_u8 = tuple(int(np.clip(v * 255.0 * intensity, 0, 255)) for v in (col * 0.65 + self.wht * 0.35))
                    pts = np.array(b["pts"], dtype=np.int32).reshape((-1, 1, 2))
                    cv2.polylines(bolt_layer, [pts], False, c_u8, thickness=2, lineType=cv2.LINE_AA)
            glow = cv2.GaussianBlur(bolt_layer.astype(np.float32) / 255.0, (9, 9), 0)
            buf += (bolt_layer.astype(np.float32) / 255.0) * 0.85 + glow * 0.75

        # 4. Periodic drifting particles / embers / spores / starflares
        items = []
        for p in self.parts:
            if "rad_x" in p:
                a = p["ph"] + p["dir"] * angle
                px = self.ec_cx + p["rad_x"] * math.cos(a)
                py = self.ec_cy + p["rad_y"] * math.sin(a) + p["tilt"] * p["rad_x"] * math.cos(a)
                tw = 0.55 + 0.45 * math.sin(angle + p["ph"] * 2.0)
            else:
                px = (p["x0"] + p["sx"] * t + p["ax"] * math.sin(angle + p["ph"])) % 1.0
                py = (p["y0"] + p["sy"] * t + p["ay"] * math.cos(angle + p["ph"])) % 1.0
                tw = 0.55 + 0.45 * math.sin(angle + p["ph"])
            cxp = int(round(px * (self.bw - 1)))
            cyp = int(round(py * (self.bh - 1)))
            items.append((cxp, cyp, p["key"], p["col"], p["w"] * tw))
        if items:
            _add_stamps(buf, self.stamps, items)

        interp = cv2.INTER_NEAREST if self.pixel_art else cv2.INTER_LINEAR
        if self.bw != self.target_w or self.bh != self.target_h:
            buf_full = cv2.resize(buf, (self.target_w, self.target_h), interpolation=interp)
        else:
            buf_full = buf
        add_u8 = buf_full * 255.0
        return np.clip(frame_u8.astype(np.float32) + add_u8, 0.0, 255.0).round().astype(np.uint8)


def find_ffmpeg(explicit_path=""):
    candidates = [explicit_path, r"C:\ffmpeg\bin\ffmpeg.exe", shutil.which("ffmpeg")]
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    raise FileNotFoundError("ffmpeg executable not found")


def get_upscaler_path():
    cache_dir = os.path.join(os.path.expanduser("~"), ".cache", "agy_upscale")
    os.makedirs(cache_dir, exist_ok=True)
    pth = os.path.join(cache_dir, "RealESRGAN_x4plus_anime_6B.pth")
    if not os.path.isfile(pth) or os.path.getsize(pth) < 1_000_000:
        print(f"[svd_i2v] Downloading RealESRGAN_x4plus_anime_6B.pth...", flush=True)
        urllib.request.urlretrieve(UPSCALE_URL, pth)
    return pth


def _run_esrgan_single(model, img_u8):
    t = torch.from_numpy(img_u8).permute(2, 0, 1).unsqueeze(0).to(device="cuda", dtype=torch.float16) / 255.0
    y = model(t).clamp_(0.0, 1.0)
    return (y.squeeze(0).permute(1, 2, 0).float().cpu().numpy() * 255.0).round().astype(np.uint8)


def _tile_feather_weight(tile_h, tile_w, overlap, at_top, at_bottom, at_left, at_right):
    wy = np.ones(tile_h, dtype=np.float32)
    wx = np.ones(tile_w, dtype=np.float32)
    if overlap > 0:
        if not at_top:
            n = min(overlap, tile_h)
            wy[:n] = np.linspace(0.0, 1.0, n, endpoint=False, dtype=np.float32)
        if not at_bottom:
            n = min(overlap, tile_h)
            wy[-n:] = np.linspace(1.0, 0.0, n, endpoint=False, dtype=np.float32)
        if not at_left:
            n = min(overlap, tile_w)
            wx[:n] = np.linspace(0.0, 1.0, n, endpoint=False, dtype=np.float32)
        if not at_right:
            n = min(overlap, tile_w)
            wx[-n:] = np.linspace(1.0, 0.0, n, endpoint=False, dtype=np.float32)
    return (wy[:, None] * wx[None, :])[:, :, None]


def _run_esrgan_tiled(model, img_u8, scale=4, tile=512, overlap=32):
    h, w, c = img_u8.shape
    if h * w <= 800 * 500:
        return _run_esrgan_single(model, img_u8)
    out = np.zeros((h * scale, w * scale, c), dtype=np.float32)
    weight = np.zeros((h * scale, w * scale, 1), dtype=np.float32)
    step = tile - overlap
    ys = list(range(0, max(1, h - overlap), step))
    xs = list(range(0, max(1, w - overlap), step))
    if ys[-1] + tile < h:
        ys.append(max(0, h - tile))
    if xs[-1] + tile < w:
        xs.append(max(0, w - tile))
    for y0 in ys:
        y1 = min(h, y0 + tile)
        y0 = max(0, y1 - tile)
        for x0 in xs:
            x1 = min(w, x0 + tile)
            x0 = max(0, x1 - tile)
            patch = img_u8[y0:y1, x0:x1]
            up = _run_esrgan_single(model, patch).astype(np.float32)
            w_mask = _tile_feather_weight(
                up.shape[0], up.shape[1], overlap * scale,
                at_top=(y0 == 0), at_bottom=(y1 == h),
                at_left=(x0 == 0), at_right=(x1 == w),
            )
            out[y0 * scale:y1 * scale, x0 * scale:x1 * scale] += up * w_mask
            weight[y0 * scale:y1 * scale, x0 * scale:x1 * scale] += w_mask
    return np.clip(out / np.maximum(weight, 1e-6), 0, 255).round().astype(np.uint8)


def upscale_keyframes(raw_u8, src_pil, target_w, target_h, pixel_art=False):
    """
    Upscale 14 SVD keyframes (768x432) -> target_w x target_h (default 3840x2160 4K).
    Uses RealESRGAN_x4plus_anime_6B (4x -> 3072x1728 -> INTER_LANCZOS4 3840x2160)
    on CUDA for crisp illustration/anime detail, or INTER_NEAREST (exact 5x) for pixel art.
    Frame 0 is anchored directly to the source image (upscaled with RealESRGAN if < 4K).
    """
    if pixel_art:
        src_fit = ImageOps.fit(src_pil, (target_w, target_h), method=Image.Resampling.NEAREST, centering=(0.5, 0.5))
        out = [np.asarray(src_fit, dtype=np.uint8)]
        for f in raw_u8[1:]:
            out.append(cv2.resize(f, (target_w, target_h), interpolation=cv2.INTER_NEAREST))
        return out

    import spandrel

    pth = get_upscaler_path()
    model = spandrel.ModelLoader().load_from_file(pth).eval().half().cuda()

    with torch.inference_mode():
        if src_pil.width >= target_w and src_pil.height >= target_h:
            src_fit = ImageOps.fit(src_pil, (target_w, target_h), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
            frame0 = np.asarray(src_fit, dtype=np.uint8)
        else:
            # Fit to target aspect ratio at native scale, then AI 4x upscale + downsample to exact target
            target_ar = target_w / float(target_h)
            src_ar = src_pil.width / float(src_pil.height)
            if src_ar > target_ar:
                crop_h = src_pil.height
                crop_w = max(1, int(round(crop_h * target_ar)))
            else:
                crop_w = src_pil.width
                crop_h = max(1, int(round(crop_w / target_ar)))
            src_crop = ImageOps.fit(src_pil, (crop_w, crop_h), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
            up0 = _run_esrgan_tiled(model, np.asarray(src_crop, dtype=np.uint8))
            interp0 = cv2.INTER_AREA if (up0.shape[1] >= target_w and up0.shape[0] >= target_h) else cv2.INTER_LANCZOS4
            frame0 = cv2.resize(up0, (target_w, target_h), interpolation=interp0)

        out = [frame0]
        for f in raw_u8[1:]:
            up = _run_esrgan_single(model, f)
            interp = cv2.INTER_AREA if (up.shape[1] >= target_w and up.shape[0] >= target_h) else cv2.INTER_LANCZOS4
            out.append(cv2.resize(up, (target_w, target_h), interpolation=interp))

    del model
    gc.collect()
    torch.cuda.empty_cache()
    return out


def render_cosine_dis(frames_target, total_frames=240, pixel_art=False, progressive=False):
    """
    Synthesize `total_frames` using DIS Optical Flow computed at <=1080p and scaled cleanly.
    - progressive=False (ambient): continuous cosine-eased ping-pong curve (0 -> 1 -> 0).
    - progressive=True: forward scene progression (0 -> 1 over 90% of clip, then smooth
      cross-dissolve back to frame 0 in the final 10% so action progresses forward).
    """
    n = len(frames_target)
    h, w = frames_target[0].shape[:2]
    grid_y, grid_x = np.mgrid[0:h, 0:w].astype(np.float32)
    warp_interp = cv2.INTER_NEAREST if pixel_art else cv2.INTER_CUBIC

    flow_w = min(w, 1920)
    flow_h = max(1, int(round(h * (flow_w / float(w)))))
    scale_x = w / float(flow_w)
    scale_y = h / float(flow_h)

    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    flows_ab = []
    flows_ba = []
    grays = []
    for f in frames_target:
        g = cv2.cvtColor(f, cv2.COLOR_RGB2GRAY)
        if flow_w != w or flow_h != h:
            g = cv2.resize(g, (flow_w, flow_h), interpolation=cv2.INTER_AREA)
        grays.append(g)

    for i in range(n - 1):
        fab = dis.calc(grays[i], grays[i + 1], None)
        fba = dis.calc(grays[i + 1], grays[i], None)
        if flow_w != w or flow_h != h:
            fab = cv2.resize(fab, (w, h), interpolation=cv2.INTER_LINEAR)
            fab[:, :, 0] *= scale_x
            fab[:, :, 1] *= scale_y
            fba = cv2.resize(fba, (w, h), interpolation=cv2.INTER_LINEAR)
            fba[:, :, 0] *= scale_x
            fba[:, :, 1] *= scale_y
        flows_ab.append(fab)
        flows_ba.append(fba)

    for f_idx in range(total_frames):
        u = f_idx / float(max(1, total_frames))
        if progressive:
            # Forward progression over 0..0.90, then smooth dissolve back to frame 0 over 0.90..1.0
            fwd_end = 0.90
            if u <= fwd_end:
                t_norm = 0.5 * (1.0 - math.cos(math.pi * (u / fwd_end)))
                pos = t_norm * float(n - 1)
                idx_a = int(math.floor(pos))
                if idx_a >= n - 1:
                    yield frames_target[-1]
                    continue
                alpha = pos - idx_a
                if alpha <= 0.002:
                    yield frames_target[idx_a]
                    continue
                if alpha >= 0.998:
                    yield frames_target[idx_a + 1]
                    continue
                fab = flows_ab[idx_a]
                fba = flows_ba[idx_a]
                mx_a = grid_x - alpha * fab[:, :, 0]
                my_a = grid_y - alpha * fab[:, :, 1]
                mx_b = grid_x - (1.0 - alpha) * fba[:, :, 0]
                my_b = grid_y - (1.0 - alpha) * fba[:, :, 1]
                wa = cv2.remap(frames_target[idx_a], mx_a, my_a, interpolation=warp_interp, borderMode=cv2.BORDER_REFLECT_101)
                wb = cv2.remap(frames_target[idx_a + 1], mx_b, my_b, interpolation=warp_interp, borderMode=cv2.BORDER_REFLECT_101)
                yield cv2.addWeighted(wa, 1.0 - alpha, wb, alpha, 0.0)
            else:
                blend = 0.5 * (1.0 - math.cos(math.pi * ((u - fwd_end) / (1.0 - fwd_end))))
                yield cv2.addWeighted(frames_target[-1], 1.0 - blend, frames_target[0], blend, 0.0)
            continue

        # Smooth cosine ease-in-out ping-pong: 0 -> 1 -> 0
        t_norm = 0.5 * (1.0 - math.cos(2.0 * math.pi * u))
        pos = t_norm * float(n - 1)
        idx_a = int(math.floor(pos))
        if idx_a >= n - 1:
            yield frames_target[-1]
            continue
        alpha = pos - idx_a
        if alpha <= 0.002:
            yield frames_target[idx_a]
            continue
        if alpha >= 0.998:
            yield frames_target[idx_a + 1]
            continue

        fab = flows_ab[idx_a]
        fba = flows_ba[idx_a]
        mx_a = grid_x - alpha * fab[:, :, 0]
        my_a = grid_y - alpha * fab[:, :, 1]
        mx_b = grid_x - (1.0 - alpha) * fba[:, :, 0]
        my_b = grid_y - (1.0 - alpha) * fba[:, :, 1]
        wa = cv2.remap(frames_target[idx_a], mx_a, my_a, interpolation=warp_interp, borderMode=cv2.BORDER_REFLECT_101)
        wb = cv2.remap(frames_target[idx_a + 1], mx_b, my_b, interpolation=warp_interp, borderMode=cv2.BORDER_REFLECT_101)
        yield cv2.addWeighted(wa, 1.0 - alpha, wb, alpha, 0.0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input_image")
    ap.add_argument("output_mp4")
    ap.add_argument("--model", default="stabilityai/stable-video-diffusion-img2vid-xt")
    ap.add_argument("--width", type=int, default=3840)
    ap.add_argument("--height", type=int, default=2160)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--duration", type=float, default=4.0)
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--preset", default="fast")
    ap.add_argument("--motion-bucket", type=int, default=30)
    ap.add_argument("--noise-aug", type=float, default=0.008)
    ap.add_argument("--steps", type=int, default=24)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--pixel", action="store_true")
    ap.add_argument("--progressive", action="store_true", help="Allow full-scene forward motion instead of background freeze + ping-pong")
    ap.add_argument("--storyboard", default="")
    ap.add_argument("--fg-mask", default="")
    ap.add_argument("--ffmpeg", default="")
    args = ap.parse_args()

    if not torch.cuda.is_available():
        sys.stderr.write("CUDA GPU not available for SVD-XT.\n")
        sys.exit(1)

    storyboard = {}
    if args.storyboard and os.path.isfile(args.storyboard):
        with open(args.storyboard, "r", encoding="utf-8") as f:
            storyboard = json.load(f)

    ffmpeg_bin = find_ffmpeg(args.ffmpeg)
    im = ImageOps.exif_transpose(Image.open(args.input_image)).convert("RGB")
    W = max(2, int(args.width) - (int(args.width) % 2))
    H = max(2, int(args.height) - (int(args.height) % 2))
    FPS = max(1, int(args.fps))
    total_frames = max(2, int(round(float(args.duration) * FPS)))
    gen_w, gen_h = 768, 432

    # Fallback CPU scene analysis if storyboard omits mood/hotspots/palette
    if not storyboard or not storyboard.get("hotspots") or not storyboard.get("mood"):
        try:
            import scene_decomposer
            fit_s = ImageOps.fit(im, (640, 360), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
            rgb_w = np.asarray(fit_s, dtype=np.uint8)
            hsv_w = cv2.cvtColor(rgb_w, cv2.COLOR_RGB2HSV)
            if not storyboard.get("hotspots"):
                storyboard["hotspots"] = scene_decomposer.extract_hotspots(rgb_w, hsv_w)
            pal, cpu_mood = scene_decomposer.extract_palette_and_mood(rgb_w, hsv_w)
            if not storyboard.get("mood"):
                storyboard["mood"] = cpu_mood
            if not storyboard.get("palette"):
                storyboard["palette"] = pal
        except Exception:
            pass

    pixel_art = bool(args.pixel or storyboard.get("isPixelArt", False) or storyboard.get("mood") == "pixel_retro")
    mood = str(storyboard.get("mood") or "cinematic_ambient")
    budget = str(storyboard.get("motionBudget") or "moderate").lower()
    cs = storyboard.get("continuationScript") if isinstance(storyboard.get("continuationScript"), dict) else {}
    motion_mode = "progressive" if args.progressive else str(cs.get("motionMode") or storyboard.get("motionMode") or "ambient").strip().lower()
    is_progressive = (motion_mode == "progressive")

    motion_bucket = int(args.motion_bucket)
    if is_progressive:
        min_bucket = 68 if budget == "dynamic" else 56
        if motion_bucket < min_bucket:
            motion_bucket = min_bucket
    elif budget == "moderate" and motion_bucket < 48:
        motion_bucket = 48
    elif mood == "solar_eclipse" and motion_bucket < 45:
        motion_bucket = 45

    src_gen = ImageOps.fit(
        im,
        (gen_w, gen_h),
        method=Image.Resampling.NEAREST if pixel_art else Image.Resampling.LANCZOS,
        centering=(0.5, 0.5),
    )

    use_mask = bool(args.fg_mask and os.path.isfile(args.fg_mask)) or (not is_progressive)
    if use_mask:
        fg_alpha_gen = _load_fg_alpha(args.fg_mask, im, gen_w, gen_h)
        mask_gen = build_subject_hotspot_mask(gen_w, gen_h, fg_alpha_gen, storyboard.get("hotspots") or [])
    else:
        mask_gen = np.ones((gen_h, gen_w, 1), dtype=np.float32)
    print(f"[svd_i2v] Storyboard mood={mood}, mode={motion_mode}, pixel={pixel_art}, budget={budget}, hotspots={len(storyboard.get('hotspots') or [])}, mask_mean={float(np.mean(mask_gen)):.3f}", flush=True)

    print(f"[svd_i2v] Loading {args.model} (fp16, cpu_offload, {gen_w}x{gen_h})...", flush=True)
    pipe = StableVideoDiffusionPipeline.from_pretrained(
        args.model,
        torch_dtype=torch.float16,
        variant="fp16",
    )
    pipe.enable_model_cpu_offload()
    if hasattr(pipe, "enable_attention_slicing"):
        try:
            pipe.enable_attention_slicing(1)
        except Exception:
            pass

    gen = torch.Generator(device="cpu").manual_seed(int(args.seed))
    print(f"[svd_i2v] Generating 14 AI frames (steps={args.steps}, motion_bucket={motion_bucket})...", flush=True)
    result = pipe(
        src_gen,
        width=gen_w,
        height=gen_h,
        num_frames=14,
        num_inference_steps=int(args.steps),
        fps=7,
        motion_bucket_id=motion_bucket,
        noise_aug_strength=float(args.noise_aug),
        decode_chunk_size=1,
        generator=gen,
    )
    src_gen_f = np.asarray(src_gen, dtype=np.float32)
    raw_u8 = [np.asarray(src_gen, dtype=np.uint8)]
    for f in result.frames[0][1:]:
        f_arr = np.asarray(f.convert("RGB"), dtype=np.float32)
        if is_progressive and not (args.fg_mask and os.path.isfile(args.fg_mask)):
            raw_u8.append(np.clip(f_arr, 0.0, 255.0).round().astype(np.uint8))
        else:
            # Allow natural background motion in progressive mode even if mask is provided
            eff_mask = (0.75 + 0.25 * mask_gen) if is_progressive else mask_gen
            blended = eff_mask * f_arr + (1.0 - eff_mask) * src_gen_f
            raw_u8.append(np.clip(blended, 0.0, 255.0).round().astype(np.uint8))

    del result, pipe
    gc.collect()
    torch.cuda.empty_cache()

    print(f"[svd_i2v] Upscaling keyframes -> {W}x{H} ({'nearest' if pixel_art else 'RealESRGAN_x4plus_anime_6B'})...", flush=True)
    frames_target = upscale_keyframes(
        raw_u8,
        im,
        W,
        H,
        pixel_art=pixel_art,
    )
    if not is_progressive:
        # Lock static background (1 - M_4k) to crisp native 4K frame0 only in ambient mode
        mask_4k = cv2.resize(mask_gen[:, :, 0], (W, H), interpolation=cv2.INTER_LINEAR)[:, :, None]
        f0_4k = frames_target[0].astype(np.float32)
        for idx in range(1, len(frames_target)):
            ft_f = frames_target[idx].astype(np.float32)
            frames_target[idx] = np.clip(mask_4k * ft_f + (1.0 - mask_4k) * f0_4k, 0.0, 255.0).round().astype(np.uint8)

    ambient_fx = AmbientDynamicsRenderer(W, H, storyboard=storyboard, pixel_art=pixel_art, seed=args.seed)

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
        "-preset", str(args.preset),
        "-crf", str(int(args.crf)),
        "-g", str(FPS),
        "-keyint_min", str(max(1, FPS // 2)),
        "-bf", "2",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
        tmp_out,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        print(f"[svd_i2v] Interpolating {total_frames} {'progressive' if is_progressive else 'cosine-eased'} {W}x{H}@{FPS}fps frames + ambient ({mood})...", flush=True)
        for f_idx, frame_out in enumerate(render_cosine_dis(frames_target, total_frames=total_frames, pixel_art=pixel_art, progressive=is_progressive)):
            frame_fx = ambient_fx.apply(frame_out, f_idx, total_frames)
            proc.stdin.write(frame_fx.tobytes())
        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore")
        rc = proc.wait()
        if rc != 0 or not os.path.isfile(tmp_out) or os.path.getsize(tmp_out) < 8192:
            raise RuntimeError(f"ffmpeg exited {rc}: {stderr_out[:400]}")
        os.replace(tmp_out, args.output_mp4)
        kb = round(os.path.getsize(args.output_mp4) / 1024)
        print(f"[svd_i2v] Done: {args.output_mp4} ({kb} KB, {FPS}fps, {W}x{H})", flush=True)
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
        sys.stderr.write(f"svd_i2v error: {exc}\n")
        sys.exit(1)


if __name__ == "__main__":
    main()
