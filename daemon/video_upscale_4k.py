#!/usr/bin/env python3
"""
Extract keyframes from a rendered video -> upscale each keyframe to 4K (3840x2160)
-> reassemble into a smooth 60fps (or 30fps) 4K H.264 looping MP4.
Uses RealESRGAN_x4plus_anime_6B on CUDA when available, or CPU 4K Detail Transfer
with Motion-Consistency Masking (zero GPU dependency).
"""

import argparse
import ctypes
import gc
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
import cv2
import numpy as np
from PIL import Image, ImageOps


UPSCALE_URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth"


def default_thread_cap(low_resource=False):
    cpus = os.cpu_count() or 4
    cap = min(4, max(2, cpus // 2))
    return min(2, cap) if low_resource else cap


def apply_low_resource_process_limits(threads, low_resource=False):
    """Keep host PC responsive: lower Windows process priority & cap OpenCV/BLAS threads."""
    if sys.platform == "win32":
        try:
            BELOW_NORMAL_PRIORITY_CLASS = 0x00004000
            handle = ctypes.windll.kernel32.GetCurrentProcess()
            ctypes.windll.kernel32.SetPriorityClass(handle, BELOW_NORMAL_PRIORITY_CLASS)
        except Exception:
            pass
    t_str = str(max(1, int(threads)))
    for env_k in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
        os.environ.setdefault(env_k, t_str)
    try:
        cv2.setNumThreads(max(1, int(threads)))
    except Exception:
        pass


def select_esrgan_tile_size(torch_mod, low_resource=False):
    """Pick adaptive RealESRGAN tile size based on GPU VRAM to prevent OOM & UI lag."""
    vram_gb = 8.0
    try:
        props = torch_mod.cuda.get_device_properties(0)
        vram_gb = float(props.total_memory) / (1024.0 ** 3)
    except Exception:
        pass
    if low_resource:
        if vram_gb <= 8.5:
            return 256, 24, vram_gb
        return 384, 28, vram_gb
    if vram_gb <= 6.5:
        return 256, 24, vram_gb
    if vram_gb <= 10.5:
        return 384, 28, vram_gb
    return 512, 32, vram_gb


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
        print("[video_upscale_4k] Downloading RealESRGAN_x4plus_anime_6B.pth...", flush=True)
        urllib.request.urlretrieve(UPSCALE_URL, pth)
    return pth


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


def _load_esrgan_cuda(threads=4):
    try:
        import torch
        import spandrel
        try:
            torch.set_num_threads(max(1, int(threads)))
        except Exception:
            pass
        if not torch.cuda.is_available():
            return None, None
        pth = get_upscaler_path()
        model = spandrel.ModelLoader().load_from_file(pth).eval().half().cuda()
        return torch, model
    except Exception as exc:
        print(f"[video_upscale_4k] RealESRGAN CUDA unavailable ({exc}), falling back to CPU.", flush=True)
        return None, None


def _run_esrgan_single(torch_mod, model, img_u8):
    t = torch_mod.from_numpy(img_u8).permute(2, 0, 1).unsqueeze(0).to(device="cuda", dtype=torch_mod.float16) / 255.0
    y = model(t).clamp_(0.0, 1.0)
    return (y.squeeze(0).permute(1, 2, 0).float().cpu().numpy() * 255.0).round().astype(np.uint8)


def _run_esrgan_tiled(torch_mod, model, img_u8, scale=4, tile=512, overlap=32):
    h, w, c = img_u8.shape
    if h * w <= 800 * 500:
        return _run_esrgan_single(torch_mod, model, img_u8)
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
            up = _run_esrgan_single(torch_mod, model, patch).astype(np.float32)
            w_mask = _tile_feather_weight(
                up.shape[0], up.shape[1], overlap * scale,
                at_top=(y0 == 0), at_bottom=(y1 == h),
                at_left=(x0 == 0), at_right=(x1 == w),
            )
            out[y0 * scale:y1 * scale, x0 * scale:x1 * scale] += up * w_mask
            weight[y0 * scale:y1 * scale, x0 * scale:x1 * scale] += w_mask
    return np.clip(out / np.maximum(weight, 1e-6), 0, 255).round().astype(np.uint8)


def probe_fps(input_mp4):
    cap = cv2.VideoCapture(input_mp4)
    fps = cap.get(cv2.CAP_PROP_FPS)
    cap.release()
    return float(fps) if fps and fps > 1.0 else 30.0


def extract_keyframes(ffmpeg_bin, input_mp4, kf_dir, threads=4):
    os.makedirs(kf_dir, exist_ok=True)
    pattern = os.path.join(kf_dir, "kf_%05d.png")
    cmd = [
        ffmpeg_bin,
        "-hide_banner", "-loglevel", "error", "-y",
        "-threads", str(max(1, int(threads))),
        "-i", input_mp4,
        "-vsync", "0",
        pattern,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Keyframe extraction failed: {res.stderr[:300]}")
    files = sorted(
        os.path.join(kf_dir, f)
        for f in os.listdir(kf_dir)
        if f.startswith("kf_") and f.endswith(".png")
    )
    if not files:
        raise RuntimeError("No keyframes extracted from input video")
    return files


def _interp_pair_bidir(frame_a, frame_b, flow_ab_s, flow_ba_s, t, gx_h, gy_h, width, height, flow_w, flow_h, pixel=False):
    if t <= 1e-4:
        return frame_a
    if t >= 1.0 - 1e-4:
        return frame_b
    interp_flag = cv2.INTER_NEAREST if pixel else cv2.INTER_LINEAR
    sx = width / float(flow_w)
    sy = height / float(flow_h)

    flow_ba_h = cv2.resize(flow_ba_s, (width, height), interpolation=cv2.INTER_LINEAR)
    flow_ab_h = cv2.resize(flow_ab_s, (width, height), interpolation=cv2.INTER_LINEAR)

    map_ax = gx_h + (t * sx) * flow_ba_h[:, :, 0]
    map_ay = gy_h + (t * sy) * flow_ba_h[:, :, 1]
    map_bx = gx_h + ((1.0 - t) * sx) * flow_ab_h[:, :, 0]
    map_by = gy_h + ((1.0 - t) * sy) * flow_ab_h[:, :, 1]

    warp_a = cv2.remap(frame_a, map_ax, map_ay, interpolation=interp_flag, borderMode=cv2.BORDER_REFLECT_101)
    warp_b = cv2.remap(frame_b, map_bx, map_by, interpolation=interp_flag, borderMode=cv2.BORDER_REFLECT_101)
    return (1.0 - t) * warp_a + t * warp_b


def _temporal_smooth_3(prev_f, curr_f, next_f):
    """Denoise flicker on LOW frequencies only; keep current frame's high-frequency
    detail untouched so ESRGAN sharpness is not averaged away (was causing blur)."""
    diff_p = np.mean(np.abs(curr_f - prev_f), axis=2, keepdims=True)
    diff_n = np.mean(np.abs(curr_f - next_f), axis=2, keepdims=True)
    wp = 0.25 * np.clip(1.0 - (diff_p - 4.0) / 14.0, 0.0, 1.0)
    wn = 0.25 * np.clip(1.0 - (diff_n - 4.0) / 14.0, 0.0, 1.0)
    low_c = cv2.GaussianBlur(curr_f, (0, 0), sigmaX=3.0)
    high_c = curr_f - low_c
    low_p = cv2.GaussianBlur(prev_f, (0, 0), sigmaX=3.0)
    low_n = cv2.GaussianBlur(next_f, (0, 0), sigmaX=3.0)
    return (1.0 - wp - wn) * low_c + wp * low_p + wn * low_n + high_c


def dedup_keyframes(kf_files, threshold=0.08):
    if threshold <= 0.0 or len(kf_files) < 16:
        return kf_files, 0
    kept = [kf_files[0]]
    prev = cv2.resize(cv2.imread(kf_files[0]), (320, 180), interpolation=cv2.INTER_AREA).astype(np.float32)
    dropped = 0
    for f in kf_files[1:]:
        cur = cv2.resize(cv2.imread(f), (320, 180), interpolation=cv2.INTER_AREA).astype(np.float32)
        if float(np.mean(np.abs(cur - prev))) >= threshold:
            kept.append(f)
            prev = cur
        else:
            dropped += 1
    return kept, dropped


def build_motion_mask(width, height, fg_mask_path="", storyboard=None):
    has_fg = bool(fg_mask_path and os.path.isfile(fg_mask_path))
    hotspots = (storyboard or {}).get("hotspots") or []
    if not has_fg and not hotspots:
        return None
    mask = np.zeros((height, width), dtype=np.float32)
    if has_fg:
        fg_bgra = cv2.imread(fg_mask_path, cv2.IMREAD_UNCHANGED)
        if fg_bgra is not None and fg_bgra.ndim == 3 and fg_bgra.shape[2] == 4:
            alpha = fg_bgra[:, :, 3].astype(np.float32) / 255.0
            if alpha.shape[1] != width or alpha.shape[0] != height:
                alpha = cv2.resize(alpha, (width, height), interpolation=cv2.INTER_LINEAR)
            mask = np.maximum(mask, alpha * 0.95)
    if hotspots:
        yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
        nx = xx / max(1, width - 1)
        ny = yy / max(1, height - 1)
        for hs in hotspots:
            hx = float(hs.get("x", hs.get("x_norm", 0.5)))
            hy = float(hs.get("y", hs.get("y_norm", 0.5)))
            hr = max(0.05, float(hs.get("r", hs.get("radius_norm", 0.14))))
            sigma = hr * 1.15
            blob = np.exp(-(((nx - hx) ** 2 + (ny - hy) ** 2) / (2.0 * sigma * sigma)))
            mask = np.maximum(mask, blob)
    k = max(15, int(round(min(width, height) * 0.045)) | 1)
    mask = cv2.GaussianBlur(np.clip(mask, 0.0, 1.0), (k, k), 0)
    return mask[:, :, None].astype(np.float32)


def select_keyframes(kf_files, max_keyframes=80):
    """Select evenly-spaced keyframes from a high-fps video while always keeping frame 0 and last frame."""
    if max_keyframes <= 0 or len(kf_files) <= max_keyframes:
        return kf_files
    idxs = sorted(set(int(round(x)) for x in np.linspace(0, len(kf_files) - 1, max_keyframes)))
    return [kf_files[i] for i in idxs]


def upscale_and_reassemble(ffmpeg_bin, kf_files, src_image, out_mp4, width, height, fps, src_fps=None, pixel=False, dedup_threshold=0.08, storyboard=None, fg_mask_path="", max_keyframes=80, threads=4, low_resource=False):
    if storyboard and (
        storyboard.get("isPixelArt")
        or (storyboard.get("stages") or {}).get("stage2_contextAnalysis", {}).get("artStyle", {}).get("isPixelArt")
        or (storyboard.get("contextAnalysis") or {}).get("artStyle", {}).get("isPixelArt")
    ):
        pixel = True
    motion_mask_4k = build_motion_mask(width, height, fg_mask_path=fg_mask_path, storyboard=storyboard) if fg_mask_path else None
    out_dir = os.path.dirname(os.path.abspath(out_mp4))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    tmp_out = out_mp4 + ".tmp.mp4"

    n_kf_orig = len(kf_files)
    kf_files, dropped_dups = dedup_keyframes(kf_files, threshold=dedup_threshold)
    if dropped_dups > 0:
        print(f"[video_upscale_4k] Collapsed {dropped_dups} duplicate keyframes ({n_kf_orig} -> {len(kf_files)} unique)", flush=True)
    if max_keyframes and len(kf_files) > max_keyframes:
        before_n = len(kf_files)
        kf_files = select_keyframes(kf_files, max_keyframes=max_keyframes)
        print(f"[video_upscale_4k] Selected {len(kf_files)} evenly-spaced keyframes from {before_n} unique frames (preserving exact duration)", flush=True)

    first_rgb = cv2.cvtColor(cv2.imread(kf_files[0]), cv2.COLOR_BGR2RGB)
    needs_upscale = (first_rgb.shape[1] < width) or (first_rgb.shape[0] < height)

    if pixel or not needs_upscale:
        torch_mod, esrgan_model = None, None
    else:
        torch_mod, esrgan_model = _load_esrgan_cuda(threads=threads)
    use_esrgan = esrgan_model is not None
    tile_sz, tile_overlap, vram_gb = (
        select_esrgan_tile_size(torch_mod, low_resource=low_resource)
        if use_esrgan
        else (384, 28, 0.0)
    )
    engine_label = (
        "Pixel Art INTER_NEAREST"
        if pixel
        else (
            f"RealESRGAN_x4plus_anime_6B (CUDA, tile={tile_sz}, VRAM={vram_gb:.1f}GB, threads={threads}) + 3-frame temporal smoothing"
            if use_esrgan
            else ("4K Polish + 3-frame temporal smoothing" if not needs_upscale else f"CPU Lanczos4 (threads={threads}) + Backward-Flow Detail Transfer")
        )
    )
    print(f"[video_upscale_4k] Engine: {engine_label}", flush=True)

    # Source-artwork detail transfer: the original image is far sharper than the
    # 720p AI video, so re-inject its high-frequency detail (flow-warped, masked by
    # consistency) in BOTH Lanczos and RealESRGAN modes. Disabled only for pixel art
    # or when the source is already 4K.
    detail_hi = None
    detail_gain = 0.55 if use_esrgan else 0.90
    if needs_upscale and (not pixel) and src_image and os.path.isfile(src_image):
        im = ImageOps.exif_transpose(Image.open(src_image)).convert("RGB")
        src_hi = np.asarray(
            ImageOps.fit(im, (width, height), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5)),
            dtype=np.float32,
        )
        detail_hi = src_hi - cv2.GaussianBlur(src_hi, (0, 0), sigmaX=5.0)

    flow_w = min(960, first_rgb.shape[1])
    flow_h = min(540, first_rgb.shape[0])
    f0_gray = cv2.resize(cv2.cvtColor(first_rgb, cv2.COLOR_RGB2GRAY), (flow_w, flow_h), interpolation=cv2.INTER_AREA)
    f0_f = f0_gray.astype(np.float32)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    gy_s, gx_s = np.mgrid[0:flow_h, 0:flow_w].astype(np.float32)
    gy_h, gx_h = np.mgrid[0:height, 0:width].astype(np.float32)

    n_kf = len(kf_files)
    if src_fps and src_fps > 1.0:
        dur_s = n_kf_orig / float(src_fps)
        total_out = max(2, int(round(dur_s * fps)))
    else:
        total_out = n_kf_orig

    # Small LRU cache of upscaled raw keyframes (float32) and their small grayscale images
    raw_kf_cache = {}
    raw_kf_order = []
    gray_cache = {}

    def get_gray(idx):
        if idx not in gray_cache:
            rgb = cv2.cvtColor(cv2.imread(kf_files[idx]), cv2.COLOR_BGR2RGB)
            gray_cache[idx] = cv2.resize(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY), (flow_w, flow_h), interpolation=cv2.INTER_AREA)
        return gray_cache[idx]

    def get_upscaled_raw(idx):
        if idx in raw_kf_cache:
            return raw_kf_cache[idx]
        frame_rgb = cv2.cvtColor(cv2.imread(kf_files[idx]), cv2.COLOR_BGR2RGB)
        if idx not in gray_cache:
            gray_cache[idx] = cv2.resize(cv2.cvtColor(frame_rgb, cv2.COLOR_RGB2GRAY), (flow_w, flow_h), interpolation=cv2.INTER_AREA)

        if pixel:
            if frame_rgb.shape[1] != width or frame_rgb.shape[0] != height:
                base_h = cv2.resize(frame_rgb, (width, height), interpolation=cv2.INTER_NEAREST).astype(np.float32)
            else:
                base_h = frame_rgb.astype(np.float32)
        elif use_esrgan and (frame_rgb.shape[1] < width or frame_rgb.shape[0] < height):
            with torch_mod.inference_mode():
                up_u8 = _run_esrgan_tiled(torch_mod, esrgan_model, frame_rgb, scale=4, tile=tile_sz, overlap=tile_overlap)
            if up_u8.shape[1] != width or up_u8.shape[0] != height:
                base_h = cv2.resize(up_u8, (width, height), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
            else:
                base_h = up_u8.astype(np.float32)
        elif frame_rgb.shape[1] != width or frame_rgb.shape[0] != height:
            base_h = cv2.resize(frame_rgb, (width, height), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
        else:
            base_h = frame_rgb.astype(np.float32)

        if detail_hi is not None:
            ft_gray = gray_cache[idx]
            # Backward optical flow t -> 0 for cv2.remap inverse mapping
            flow_t_to_0 = dis.calc(ft_gray, f0_gray, None)
            warped_f0 = cv2.remap(
                f0_f,
                gx_s + flow_t_to_0[:, :, 0],
                gy_s + flow_t_to_0[:, :, 1],
                interpolation=cv2.INTER_LINEAR,
                borderMode=cv2.BORDER_REFLECT_101,
            )
            diff_s = np.abs(ft_gray.astype(np.float32) - warped_f0)
            mask_s = cv2.GaussianBlur(np.clip(1.0 - (diff_s - 7.0) / 16.0, 0.0, 1.0), (0, 0), sigmaX=2.5)
            flow_h_full = cv2.resize(flow_t_to_0, (width, height), interpolation=cv2.INTER_CUBIC)
            flow_h_full[:, :, 0] *= (width / float(flow_w))
            flow_h_full[:, :, 1] *= (height / float(flow_h))
            mask_h = cv2.resize(mask_s, (width, height), interpolation=cv2.INTER_LINEAR)[:, :, None]
            warped_detail = cv2.remap(
                detail_hi,
                gx_h + flow_h_full[:, :, 0],
                gy_h + flow_h_full[:, :, 1],
                interpolation=cv2.INTER_LINEAR,
                borderMode=cv2.BORDER_REFLECT_101,
            )
            base_h = np.clip(base_h + detail_gain * mask_h * warped_detail, 0.0, 255.0)

        raw_kf_cache[idx] = base_h
        raw_kf_order.append(idx)
        max_raw_cache = 3 if low_resource else 4
        while len(raw_kf_order) > max_raw_cache:
            evict = raw_kf_order.pop(0)
            raw_kf_cache.pop(evict, None)
        return base_h

    smooth_kf_cache = {}
    smooth_kf_order = []

    def get_keyframe_4k(idx):
        if pixel or n_kf < 3 or (needs_upscale and not use_esrgan):
            return get_upscaled_raw(idx)
        if idx in smooth_kf_cache:
            return smooth_kf_cache[idx]
        curr = get_upscaled_raw(idx)
        prev_idx = max(0, idx - 1)
        next_idx = min(n_kf - 1, idx + 1)
        if prev_idx != idx or next_idx != idx:
            res = _temporal_smooth_3(get_upscaled_raw(prev_idx), curr, get_upscaled_raw(next_idx))
        else:
            res = curr
        smooth_kf_cache[idx] = res
        smooth_kf_order.append(idx)
        max_smooth_cache = 2 if low_resource else 3
        while len(smooth_kf_order) > max_smooth_cache:
            smooth_kf_cache.pop(smooth_kf_order.pop(0), None)
        return res

    # Pre-cache frame 0 for loop-seam closure and static-anchor blending
    frame0_4k = get_keyframe_4k(0).copy()
    if motion_mask_4k is not None:
        print("[video_upscale_4k] Anchoring static background to frame0 via foreground+hotspot mask.", flush=True)
    seam_frames = min(max(8, int(round(fps * 0.30))), total_out // 6) if (total_out >= 16 and n_kf > 1) else 0

    cmd = [
        ffmpeg_bin,
        "-hide_banner", "-loglevel", "error", "-y",
        "-threads", str(max(1, int(threads))),
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{width}x{height}",
        "-r", str(fps),
        "-i", "pipe:0",
        "-c:v", "libx264",
        "-profile:v", "high",
        "-preset", "fast" if low_resource else "medium",
        "-crf", "18",
        "-g", str(fps),
        "-keyint_min", str(max(15, fps // 2)),
        "-bf", "2",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
        tmp_out,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    cached_pair = (-1, -1)
    cached_flow_ab = None
    cached_flow_ba = None
    try:
        for i in range(total_out):
            if total_out == n_kf or n_kf == 1:
                out_f = get_keyframe_4k(min(i, n_kf - 1))
            else:
                pos = (i / float(total_out)) * (n_kf - 1)
                idx_a = min(n_kf - 1, int(np.floor(pos)))
                idx_b = min(n_kf - 1, idx_a + 1)
                frac = pos - idx_a
                if idx_a == idx_b or frac <= 1e-4:
                    out_f = get_keyframe_4k(idx_a)
                elif frac >= 1.0 - 1e-4:
                    out_f = get_keyframe_4k(idx_b)
                else:
                    if cached_pair != (idx_a, idx_b):
                        ga = get_gray(idx_a)
                        gb = get_gray(idx_b)
                        cached_flow_ab = dis.calc(ga, gb, None)
                        cached_flow_ba = dis.calc(gb, ga, None)
                        cached_pair = (idx_a, idx_b)
                    out_f = _interp_pair_bidir(
                        get_keyframe_4k(idx_a),
                        get_keyframe_4k(idx_b),
                        cached_flow_ab,
                        cached_flow_ba,
                        frac,
                        gx_h,
                        gy_h,
                        width,
                        height,
                        flow_w,
                        flow_h,
                        pixel=pixel,
                    )

            # Loop-seam closure: optical-flow blend tail frames into frame 0
            if seam_frames > 0 and i >= total_out - seam_frames:
                k = i - (total_out - seam_frames)
                u = (k + 1) / float(seam_frames + 1)
                alpha = u * u * (3.0 - 2.0 * u)
                seam_gray = cv2.resize(
                    cv2.cvtColor(np.clip(out_f, 0.0, 255.0).astype(np.uint8), cv2.COLOR_RGB2GRAY),
                    (flow_w, flow_h),
                    interpolation=cv2.INTER_AREA,
                )
                flow_c0 = dis.calc(seam_gray, f0_gray, None)
                flow_0c = dis.calc(f0_gray, seam_gray, None)
                out_f = _interp_pair_bidir(
                    out_f,
                    frame0_4k,
                    flow_c0,
                    flow_0c,
                    alpha,
                    gx_h,
                    gy_h,
                    width,
                    height,
                    flow_w,
                    flow_h,
                    pixel=pixel,
                )

            if motion_mask_4k is not None and i > 0:
                out_f = motion_mask_4k * out_f + (1.0 - motion_mask_4k) * frame0_4k

            out_u8 = np.clip(out_f, 0.0, 255.0).round().astype(np.uint8)
            proc.stdin.write(out_u8.tobytes())
            if (i + 1) % 30 == 0 or (i + 1) == total_out:
                print(f"[video_upscale_4k] Progress: {i + 1}/{total_out} frames", flush=True)

        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore")
        rc = proc.wait()
        if rc != 0 or not os.path.isfile(tmp_out) or os.path.getsize(tmp_out) < 512:
            raise RuntimeError(f"ffmpeg reassembly failed ({rc}): {stderr_out[:400]}")
    except Exception:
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
        raise
    finally:
        if use_esrgan:
            del esrgan_model
            gc.collect()
            torch_mod.cuda.empty_cache()

    for attempt in range(5):
        try:
            os.replace(tmp_out, out_mp4)
            return
        except PermissionError:
            if attempt == 4:
                shutil.copyfile(tmp_out, out_mp4)
                try:
                    os.remove(tmp_out)
                except OSError:
                    pass
                return
            time.sleep(0.6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input_mp4")
    ap.add_argument("output_mp4")
    ap.add_argument("--src-image", default="")
    ap.add_argument("--width", type=int, default=3840)
    ap.add_argument("--height", type=int, default=2160)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--pixel", action="store_true")
    ap.add_argument("--dedup-threshold", type=float, default=0.08)
    ap.add_argument("--max-keyframes", type=int, default=80)
    ap.add_argument("--storyboard", default="")
    ap.add_argument("--fg-mask", default="")
    ap.add_argument("--ffmpeg", default="")
    ap.add_argument("--threads", type=int, default=0, help="Cap CPU/FFmpeg/OpenCV threads (0 = auto <= min(4, cpu_count//2))")
    ap.add_argument("--low-resource", action="store_true", help="Minimize RAM/VRAM/CPU usage for lower-end PCs")
    args = ap.parse_args()

    threads = args.threads if args.threads > 0 else default_thread_cap(low_resource=args.low_resource)
    apply_low_resource_process_limits(threads=threads, low_resource=args.low_resource)

    storyboard = None
    if args.storyboard and os.path.isfile(args.storyboard):
        with open(args.storyboard, "r", encoding="utf-8") as f:
            storyboard = json.load(f)

    ffmpeg_bin = find_ffmpeg(args.ffmpeg)
    src_fps = probe_fps(args.input_mp4)
    effective_max_kf = min(args.max_keyframes, 48) if (args.low_resource and args.max_keyframes > 0) else args.max_keyframes
    with tempfile.TemporaryDirectory(prefix="agy_kf4k_") as tmp_dir:
        print(f"[video_upscale_4k] Extracting keyframes from {args.input_mp4} (src_fps={src_fps:.2f}, threads={threads}, low_resource={args.low_resource})...", flush=True)
        kf_files = extract_keyframes(ffmpeg_bin, args.input_mp4, tmp_dir, threads=threads)
        print(f"[video_upscale_4k] Upscaling {min(len(kf_files), effective_max_kf) if effective_max_kf > 0 else len(kf_files)} keyframes (from {len(kf_files)} frames) -> {args.width}x{args.height} @ {args.fps}fps (pixel={args.pixel})...", flush=True)
        upscale_and_reassemble(ffmpeg_bin, kf_files, args.src_image, args.output_mp4, args.width, args.height, args.fps, src_fps=src_fps, pixel=args.pixel, dedup_threshold=args.dedup_threshold, storyboard=storyboard, fg_mask_path=args.fg_mask, max_keyframes=effective_max_kf, threads=threads, low_resource=args.low_resource)
        kb = round(os.path.getsize(args.output_mp4) / 1024)
        print(f"[video_upscale_4k] Done: {args.output_mp4} ({kb} KB, {len(kf_files)} source frames)", flush=True)


if __name__ == "__main__":
    main()
