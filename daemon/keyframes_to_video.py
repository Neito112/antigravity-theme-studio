#!/usr/bin/env python3
"""
Assembles an ordered sequence of action keyframes (frame_0 -> frame_1 -> ... -> frame_0)
into a seamless 1080p 24fps looping H.264 MP4 video using bidirectional Farneback optical
flow interpolation (or crisp nearest-neighbor pixel stepping in --pixel mode).
"""

import argparse
import math
import os
import shutil
import subprocess
import sys
import numpy as np
from PIL import Image, ImageOps

try:
    import cv2
except ImportError:
    cv2 = None


def find_ffmpeg(explicit_path=""):
    candidates = [explicit_path, r"C:\ffmpeg\bin\ffmpeg.exe", shutil.which("ffmpeg")]
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    raise FileNotFoundError("ffmpeg executable not found")


def load_frame(path, width, height, pixel_mode=False):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    method = Image.Resampling.NEAREST if pixel_mode else Image.Resampling.LANCZOS
    im = ImageOps.fit(im, (width, height), method=method, centering=(0.5, 0.5))
    return np.asarray(im, dtype=np.uint8)


def warp_flow(img_u8, flow_x, flow_y, scale, interp):
    H, W = img_u8.shape[0], img_u8.shape[1]
    grid_y, grid_x = np.mgrid[0:H, 0:W].astype(np.float32)
    map_x = (grid_x + flow_x * scale).astype(np.float32)
    map_y = (grid_y + flow_y * scale).astype(np.float32)
    return cv2.remap(img_u8, map_x, map_y, interpolation=interp, borderMode=cv2.BORDER_REFLECT_101)


def compute_bidir_flow(img_a_u8, img_b_u8, W, H, proxy_w=640, proxy_h=360):
    a_small = cv2.resize(img_a_u8, (proxy_w, proxy_h), interpolation=cv2.INTER_AREA)
    b_small = cv2.resize(img_b_u8, (proxy_w, proxy_h), interpolation=cv2.INTER_AREA)
    ga = cv2.cvtColor(a_small, cv2.COLOR_RGB2GRAY)
    gb = cv2.cvtColor(b_small, cv2.COLOR_RGB2GRAY)

    flow_ab_s = cv2.calcOpticalFlowFarneback(ga, gb, None, 0.5, 3, 21, 3, 5, 1.2, 0)
    flow_ba_s = cv2.calcOpticalFlowFarneback(gb, ga, None, 0.5, 3, 21, 3, 5, 1.2, 0)

    sx = float(W) / float(proxy_w)
    sy = float(H) / float(proxy_h)
    flow_ab = cv2.resize(flow_ab_s, (W, H), interpolation=cv2.INTER_LINEAR)
    flow_ba = cv2.resize(flow_ba_s, (W, H), interpolation=cv2.INTER_LINEAR)
    flow_ab[:, :, 0] *= sx
    flow_ab[:, :, 1] *= sy
    flow_ba[:, :, 0] *= sx
    flow_ba[:, :, 1] *= sy
    return flow_ab, flow_ba


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("output_mp4")
    ap.add_argument("frames", nargs="+", help="Ordered list of keyframe image paths")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--steps", type=int, default=45, help="Frames per keyframe transition")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--pixel", action="store_true", help="Preserve crisp pixel art using INTER_NEAREST")
    ap.add_argument("--ffmpeg", default="")
    args = ap.parse_args()

    if len(args.frames) < 2:
        sys.stderr.write("At least 2 keyframe images are required.\n")
        sys.exit(2)

    W, H = int(args.width), int(args.height)
    FPS = max(12, min(60, int(args.fps)))
    STEPS = max(4, int(args.steps))
    ffmpeg_bin = find_ffmpeg(args.ffmpeg)

    loaded = [load_frame(p, W, H, pixel_mode=args.pixel) for p in args.frames]
    n_kf = len(loaded)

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
        "-crf", "19",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
        tmp_out,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    grid_y, grid_x = np.mgrid[0:H, 0:W].astype(np.float32)

    try:
        for i in range(n_kf):
            img_a = loaded[i]
            img_b = loaded[(i + 1) % n_kf]

            if cv2 is not None and not args.pixel:
                flow_ab, flow_ba = compute_bidir_flow(img_a, img_b, W, H)
                fx_ab, fy_ab = flow_ab[:, :, 0], flow_ab[:, :, 1]
                fx_ba, fy_ba = flow_ba[:, :, 0], flow_ba[:, :, 1]
                a_f = img_a.astype(np.float32)
                b_f = img_b.astype(np.float32)

                for s in range(STEPS):
                    alpha = 0.5 * (1.0 - math.cos(math.pi * (s / float(STEPS))))
                    if alpha <= 0.002:
                        out_u8 = img_a
                    elif alpha >= 0.998:
                        out_u8 = img_b
                    else:
                        # Warp A toward B (backward flow from t to A = -alpha * flow_ab) and B toward A
                        mx_a = (grid_x - alpha * fx_ab).astype(np.float32)
                        my_a = (grid_y - alpha * fy_ab).astype(np.float32)
                        mx_b = (grid_x - (1.0 - alpha) * fx_ba).astype(np.float32)
                        my_b = (grid_y - (1.0 - alpha) * fy_ba).astype(np.float32)
                        wa = cv2.remap(a_f, mx_a, my_a, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
                        wb = cv2.remap(b_f, mx_b, my_b, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
                        out_u8 = np.clip((1.0 - alpha) * wa + alpha * wb, 0, 255).astype(np.uint8)
                    proc.stdin.write(out_u8.tobytes())
            elif args.pixel:
                # Crisp pixel-art animation: hold pure keyframe + short snap/optical step without mushy blur
                hold_frames = max(2, int(round(STEPS * 0.72)))
                trans_frames = max(2, STEPS - hold_frames)
                if cv2 is not None:
                    flow_ab, flow_ba = compute_bidir_flow(img_a, img_b, W, H)
                    fx_ab, fy_ab = flow_ab[:, :, 0], flow_ab[:, :, 1]
                    fx_ba, fy_ba = flow_ba[:, :, 0], flow_ba[:, :, 1]
                for s in range(STEPS):
                    if s < hold_frames:
                        out_u8 = img_a
                    else:
                        u = (s - hold_frames + 1) / float(trans_frames)
                        alpha = 0.5 * (1.0 - math.cos(math.pi * u))
                        if cv2 is not None:
                            mx_a = (grid_x - alpha * fx_ab).astype(np.float32)
                            my_a = (grid_y - alpha * fy_ab).astype(np.float32)
                            mx_b = (grid_x - (1.0 - alpha) * fx_ba).astype(np.float32)
                            my_b = (grid_y - (1.0 - alpha) * fy_ba).astype(np.float32)
                            wa = cv2.remap(img_a, mx_a, my_a, interpolation=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REFLECT_101)
                            wb = cv2.remap(img_b, mx_b, my_b, interpolation=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REFLECT_101)
                            out_u8 = wa if alpha < 0.5 else wb
                        else:
                            out_u8 = img_a if alpha < 0.5 else img_b
                    proc.stdin.write(out_u8.tobytes())
            else:
                a_f = img_a.astype(np.float32)
                b_f = img_b.astype(np.float32)
                for s in range(STEPS):
                    alpha = 0.5 * (1.0 - math.cos(math.pi * (s / float(STEPS))))
                    out_u8 = np.clip((1.0 - alpha) * a_f + alpha * b_f, 0, 255).astype(np.uint8)
                    proc.stdin.write(out_u8.tobytes())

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
        sys.stderr.write(f"keyframes_to_video error: {exc}\n")
        sys.exit(1)


if __name__ == "__main__":
    main()
