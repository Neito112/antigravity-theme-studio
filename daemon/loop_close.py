"""Turn a one-way (progressive/storyboard) clip into a seamless loop.

Technique: long optical-flow cross-dissolve. The last L frames are morphed
into the first L frames, then the tail is dropped. Output length = N - L.
Frame out[M-1] = src[N-L-1] and out[0] ~= src[N-L], so the wrap point is a
normal consecutive-frame step -> no snap, no rewind (unlike ping-pong).

Usage: python loop_close.py in.mp4 out.mp4 [--overlap 0.33] [--ffmpeg PATH]
"""
import argparse
import os
import shutil
import subprocess

import cv2
import numpy as np


def find_ffmpeg(p=""):
    for c in (p, shutil.which("ffmpeg") or "", r"C:\ffmpeg\bin\ffmpeg.exe"):
        if c and os.path.exists(c):
            return c
    raise SystemExit("ffmpeg not found")


def read_all(path):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 60
    frames = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        frames.append(f)
    cap.release()
    return frames, fps


def flow_morph(a, b, t, dis, scale=0.25):
    """Morph a->b at t in [0,1] using bidirectional DIS flow (computed at low res)."""
    h, w = a.shape[:2]
    sw, sh = int(w * scale), int(h * scale)
    ga = cv2.cvtColor(cv2.resize(a, (sw, sh), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    gb = cv2.cvtColor(cv2.resize(b, (sw, sh), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    f_ab = dis.calc(ga, gb, None)
    f_ba = dis.calc(gb, ga, None)
    f_ab = cv2.resize(f_ab, (w, h), interpolation=cv2.INTER_LINEAR) / scale
    f_ba = cv2.resize(f_ba, (w, h), interpolation=cv2.INTER_LINEAR) / scale
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    # backward-warp: sample a at x - t*f_ab... approximated with f_ba / f_ab
    wa = cv2.remap(a, gx + t * f_ba[..., 0], gy + t * f_ba[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    wb = cv2.remap(b, gx + (1 - t) * f_ab[..., 0], gy + (1 - t) * f_ab[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return cv2.addWeighted(wa, 1 - t, wb, t, 0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input_mp4")
    ap.add_argument("output_mp4")
    ap.add_argument("--overlap", type=float, default=0.33, help="fraction of clip used for the dissolve")
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--ffmpeg", default="")
    a = ap.parse_args()

    head = cv2.VideoCapture(a.input_mp4)
    tail = cv2.VideoCapture(a.input_mp4)
    fps = head.get(cv2.CAP_PROP_FPS) or 60
    n = int(head.get(cv2.CAP_PROP_FRAME_COUNT))
    w = int(head.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(head.get(cv2.CAP_PROP_FRAME_HEIGHT))
    if n < 24:
        raise SystemExit("clip too short")
    L = max(8, int(round(n * a.overlap)))
    m = n - L
    # sequential read is more reliable than seeking for H.264
    for _ in range(m):
        tail.read()
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)

    ff = find_ffmpeg(a.ffmpeg)
    tmp = a.output_mp4 + ".tmp.mp4"
    proc = subprocess.Popen([
        ff, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
        "-s", f"{w}x{h}", "-r", str(int(round(fps))), "-i", "-",
        "-c:v", "libx264", "-preset", "fast", "-crf", str(a.crf),
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp,
    ], stdin=subprocess.PIPE)
    written = 0
    for i in range(m):
        ok, f = head.read()
        if not ok:
            break
        if i < L:
            ok2, tf = tail.read()
            if ok2:
                u = (i + 1) / (L + 1)
                t = u * u * (3 - 2 * u)  # smoothstep
                f = flow_morph(tf, f, t, dis)
        proc.stdin.write(f.tobytes())
        written += 1
    head.release()
    tail.release()
    proc.stdin.close()
    if proc.wait() != 0:
        raise SystemExit("ffmpeg encode failed")
    os.replace(tmp, a.output_mp4)
    print(f"[loop_close] {n} -> {written} frames, overlap {L}, wrote {a.output_mp4}")


if __name__ == "__main__":
    main()
