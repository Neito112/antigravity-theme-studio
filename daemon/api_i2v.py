#!/usr/bin/env python3
"""
Stage 6 Prompt-Driven AI Image-to-Video generator (First+Last Frame seamless loop -> 60fps).
Cloud Providers (in priority order):
  1. Gemini Omni 1.2 Flash (`gemini-omni-1.2-flash` Interactions API, when paid/quota key available)
  2. Hugging Face ZeroGPU Space `Saravutw/WAN2.2_I2V_LIGHTNING_4-8step_custom` (retry/backoff on transient queue errors)
  3. Hugging Face ZeroGPU Space `linoyts/LTX-2-3-First-Last-Frame` (retry/backoff on transient queue errors)
Optional Local CUDA Provider (`--allow-local-wan` or `--provider local-wan21`):
  4. Local Wan 2.1 Fun V1.1 1.3B InP (`daemon/wan_local_i2v.py`) on RTX 3050 8GB CUDA

Stage 6 outputs a clean real prompt-driven 60fps looping MP4.
Pass `--skip-upscale` (or `--stage6-only`) to stop right after Stage 6 so the
orchestrator can run Stage 7a (`daemon/video_qa.py`) BEFORE Stage 7b (`daemon/video_upscale_4k.py`).
Never overwrites `output_mp4` if Stage 6 or Stage 7a fails.
"""

import argparse
import base64
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import cv2
import numpy as np
from PIL import Image, ImageOps


DEFAULT_PROMPT = (
    "Subtle cinematic motion, gentle breathing, flowing hair and fabric in soft breeze, "
    "atmospheric lighting and particles drifting smoothly, seamless loop returning to opening pose"
)
DEFAULT_NEG = (
    "blurry, low quality, chaotic, deformed, watermark, bad anatomy, shaky camera, "
    "camera drift, distorted face, morphing, extra limbs, text, temporal flicker, "
    "shimmering, ringing, haloing, jitter, ghosting, sudden cut, compression artifacts"
)

WLOP_WAN22_PRESET = {
    "space": "Saravutw/WAN2.2_I2V_LIGHTNING_4-8step_custom",
    "steps": 8,
    "duration": 5.0,
    "guidance_scale": 1.5,
    "guidance_scale_2": 1.5,
    "seed": 42,
    "quality": 5,
    "scheduler": "UniPCMultistep",
    "flow_shift": 5.0,
    "frame_multiplier": 32,
    "input_width": 1280,
    "input_height": 720,
}


def find_ffmpeg(explicit_path=""):
    candidates = [explicit_path, r"C:\ffmpeg\bin\ffmpeg.exe", shutil.which("ffmpeg")]
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    raise FileNotFoundError("ffmpeg executable not found")


def _read_dotenv(repo_root):
    vals = {}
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
                if k and v:
                    vals[k] = v
    return vals


def load_gemini_keys(repo_root):
    keys = []
    dot = _read_dotenv(repo_root)
    for k in ("GEMINI_API_KEYS", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        val = dot.get(k, "")
        for part in val.split(","):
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


def resolve_valid_hf_tokens(repo_root=None):
    dot = _read_dotenv(repo_root) if repo_root else {}
    raw_candidates = []
    token_keys = ("HF_TOKEN", "HF_TOKEN_1", "HF_TOKEN_2", "HF_TOKEN_3", "HF_TOKEN_4", "HF_TOKEN_5", "HUGGINGFACE_HUB_TOKEN", "HF_TOKENS")
    for src in (dot, os.environ):
        for k in token_keys:
            val = src.get(k, "")
            if not val:
                continue
            for part in str(val).split(","):
                p = part.strip()
                if p and p not in raw_candidates:
                    raw_candidates.append(p)

    if not raw_candidates:
        return []

    valid = []
    try:
        from huggingface_hub import HfApi
    except Exception:
        return raw_candidates

    for tok in raw_candidates:
        try:
            HfApi(token=tok).whoami()
            valid.append(tok)
        except Exception:
            pass

    if not valid:
        print("[api_i2v] Warning: HF_TOKEN in environment/.env is invalid; falling back to anonymous Space call.", file=sys.stderr, flush=True)
        os.environ.pop("HF_TOKEN", None)
        os.environ.pop("HUGGINGFACE_HUB_TOKEN", None)
    return valid


def resolve_valid_hf_token(repo_root=None):
    tokens = resolve_valid_hf_tokens(repo_root)
    return tokens[0] if tokens else None


def _is_hard_quota_error(msg):
    low = str(msg or "").lower()
    markers = (
        "zerogpu",
        "gpu quota",
        "exceeded your",
        "daily limit",
        "quota exceeded",
        "resource_exhausted",
        "402",
        "403",
        "404",
        "unauthorized",
        "invalid user token",
        "sign in",
    )
    return any(m in low for m in markers)


def _call_with_retry(label, fn, retries=2, base_delay=4.0):
    last_exc = None
    attempts = max(1, int(retries))
    for attempt in range(1, attempts + 1):
        try:
            return fn()
        except Exception as exc:
            last_exc = exc
            if _is_hard_quota_error(exc) or attempt >= attempts:
                raise
            wait_s = base_delay * (2 ** (attempt - 1))
            print(
                f"[api_i2v] {label} transient error (attempt {attempt}/{attempts}): {str(exc)[:140]} -> retrying in {wait_s:.0f}s...",
                file=sys.stderr,
                flush=True,
            )
            time.sleep(wait_s)
    raise last_exc


def prepare_16_9_png(src_path, tmp_dir, width=1280, height=720, pixel=False):
    im = ImageOps.exif_transpose(Image.open(src_path)).convert("RGB")
    resample = Image.Resampling.NEAREST if pixel else Image.Resampling.LANCZOS
    fitted = ImageOps.fit(im, (width, height), method=resample, centering=(0.5, 0.5))
    out_png = os.path.join(tmp_dir, "input_16_9.png")
    fitted.save(out_png, format="PNG")
    return out_png


def run_gemini_omni(img_png, prompt, duration, tmp_dir, repo_root, job_timeout=180.0):
    keys = load_gemini_keys(repo_root)
    if not keys:
        raise RuntimeError("No GEMINI_API_KEY configured")

    im = Image.open(img_png).convert("RGB")
    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=90)
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

    dur_sec = max(3, min(10, int(round(float(duration)))))
    payload = {
        "model": "gemini-omni-1.2-flash",
        "background": True,
        "input": [
            {"type": "image", "data": b64, "mime_type": "image/jpeg"},
            {"type": "image", "data": b64, "mime_type": "image/jpeg"},
            {"type": "text", "text": prompt},
        ],
        "response_format": {
            "type": "video",
            "aspect_ratio": "16:9",
            "resolution": "1080p",
            "duration": f"{dur_sec}s",
        },
    }
    body = json.dumps(payload).encode("utf-8")
    last_err = "unknown"

    for idx, key in enumerate(keys, 1):
        try:
            print(f"[api_i2v] Calling gemini-omni-1.2-flash (key #{idx}/{len(keys)}, {dur_sec}s first+last loop)...", flush=True)
            url = f"https://generativelanguage.googleapis.com/v1beta/interactions?key={key}"
            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=30) as resp:
                created = json.loads(resp.read().decode("utf-8"))
            iid = created.get("id")
            if not iid:
                raise RuntimeError(f"No interaction id returned: {str(created)[:160]}")

            t0 = time.time()
            while time.time() - t0 < job_timeout:
                time.sleep(5)
                get_url = f"https://generativelanguage.googleapis.com/v1beta/interactions/{iid}?key={key}"
                with urllib.request.urlopen(get_url, timeout=30) as gr:
                    gd = json.loads(gr.read().decode("utf-8"))
                st = gd.get("status")
                if st == "completed":
                    for step in gd.get("steps", []):
                        for item in step.get("content", []):
                            if item.get("type") == "video" and item.get("data"):
                                out_vid = os.path.join(tmp_dir, "omni_raw.mp4")
                                with open(out_vid, "wb") as f:
                                    f.write(base64.b64decode(item["data"]))
                                if os.path.getsize(out_vid) > 16384:
                                    return out_vid, "gemini-omni-1.2-flash"
                    raise RuntimeError("Gemini Omni completed without video data")
                if st in ("failed", "cancelled"):
                    errs = gd.get("errors") or []
                    raise RuntimeError(f"Gemini Omni {st}: {str(errs)[:160]}")
            raise TimeoutError(f"Gemini Omni timed out after {job_timeout}s")
        except urllib.error.HTTPError as e:
            err_txt = e.read().decode("utf-8", errors="ignore")[:180]
            last_err = f"HTTP {e.code}: {err_txt}"
            continue
        except Exception as exc:
            last_err = str(exc)[:180]
            continue

    raise RuntimeError(f"Gemini Omni failed on all {len(keys)} key(s): {last_err}")


def _call_wan22_mirror(space, img_png, last_img_path, prompt, full_neg, eff_dur, eff_steps, eff_seed, token, progressive=False, preset="wlop", connect_timeout=15.0, job_timeout=150.0):
    import httpx
    from gradio_client import Client, handle_file

    mode_label = "Cyclic progressive loop (first+last frame locked)" if progressive else "First+Last Frame seamless loop"
    tok_label = "auth" if token else "anon"
    print(f"[api_i2v] Calling {space} ({tok_label}, preset={preset}, {mode_label}, steps={eff_steps})...", flush=True)
    httpx_to = httpx.Timeout(connect=connect_timeout, read=max(60.0, float(job_timeout)), write=30.0, pool=connect_timeout)
    client = Client(space, token=token, httpx_kwargs={"timeout": httpx_to})

    if space == "multimodalart/wan-2-2-first-last-frame":
        submit_kwargs = dict(
            start_image_pil=handle_file(img_png),
            end_image_pil=handle_file(last_img_path),
            prompt=prompt,
            negative_prompt=full_neg,
            duration_seconds=max(0.5, min(5.1, float(eff_dur))),
            steps=eff_steps,
            guidance_scale=WLOP_WAN22_PRESET["guidance_scale"],
            guidance_scale_2=WLOP_WAN22_PRESET["guidance_scale_2"],
            seed=eff_seed,
            randomize_seed=False,
            api_name="/generate_video",
        )
    else:
        submit_kwargs = dict(
            input_image=handle_file(img_png),
            last_image=handle_file(last_img_path),
            prompt=prompt,
            steps=eff_steps,
            negative_prompt=full_neg,
            duration_seconds=eff_dur,
            guidance_scale=WLOP_WAN22_PRESET["guidance_scale"],
            guidance_scale_2=WLOP_WAN22_PRESET["guidance_scale_2"],
            seed=eff_seed,
            randomize_seed=False,
            quality=WLOP_WAN22_PRESET["quality"],
            scheduler=WLOP_WAN22_PRESET["scheduler"],
            flow_shift=WLOP_WAN22_PRESET["flow_shift"],
            frame_multiplier=WLOP_WAN22_PRESET["frame_multiplier"],
            safe_mode=False,
            video_component=True,
            api_name="/generate_video",
        )

    job = client.submit(**submit_kwargs)
    res = job.result(timeout=job_timeout)
    vid = res[0]["video"] if isinstance(res[0], dict) else res[0]
    if not vid or not os.path.isfile(vid):
        raise RuntimeError(f"{space} returned invalid video: {res}")
    return vid, "hf-wan22-api"


def run_wan22(img_png, prompt, duration, seed, token, neg_prompt="", progressive=False, steps=6, preset="wlop", last_png=None, connect_timeout=15.0, job_timeout=150.0, tokens=None):
    eff_steps = int(steps) if steps is not None else WLOP_WAN22_PRESET["steps"]
    eff_dur = max(2.0, min(5.0, float(duration)))
    eff_seed = int(seed) if seed is not None else WLOP_WAN22_PRESET["seed"]
    last_img_path = last_png if (last_png and os.path.isfile(last_png)) else img_png
    full_neg = f"{DEFAULT_NEG}, {neg_prompt}" if neg_prompt else DEFAULT_NEG

    mirrors = [
        WLOP_WAN22_PRESET["space"],
        "multimodalart/wan-2-2-first-last-frame",
    ]
    tok_pool = list(tokens) if tokens else ([token] if token else [None])
    if not tok_pool:
        tok_pool = [None]

    errors = []
    for space in mirrors:
        for tok in tok_pool:
            try:
                return _call_wan22_mirror(
                    space, img_png, last_img_path, prompt, full_neg, eff_dur, eff_steps, eff_seed,
                    tok, progressive=progressive, preset=preset, connect_timeout=connect_timeout, job_timeout=job_timeout,
                )
            except Exception as exc:
                err_str = str(exc).strip() or repr(exc)
                errors.append(f"{space}: {err_str[:160]}")
                print(f"[api_i2v] Wan2.2 mirror failed ({space}) -> {err_str[:160]}", file=sys.stderr, flush=True)
    raise RuntimeError(" | ".join(errors))


def run_ltx23(img_png, prompt, duration, seed, token, progressive=False, last_png=None, connect_timeout=15.0, job_timeout=150.0, tokens=None):
    import httpx
    from gradio_client import Client, handle_file

    last_img_path = last_png if (last_png and os.path.isfile(last_png)) else img_png
    tok_pool = list(tokens) if tokens else ([token] if token else [None])
    mirrors = ["alexnasa/ltx-2-TURBO", "linoyts/LTX-2-3-First-Last-Frame"]
    errors = []

    for space in mirrors:
        for tok in tok_pool:
            try:
                print(f"[api_i2v] Calling fallback {space} (progressive={progressive})...", flush=True)
                httpx_to = httpx.Timeout(connect=connect_timeout, read=max(60.0, float(job_timeout)), write=30.0, pool=connect_timeout)
                client = Client(space, token=tok, httpx_kwargs={"timeout": httpx_to})
                if space == "alexnasa/ltx-2-TURBO":
                    submit_kwargs = dict(
                        first_frame=handle_file(img_png),
                        end_frame=handle_file(last_img_path),
                        prompt=prompt,
                        input_video=None,
                        generation_mode="Image-to-Video",
                        motion_control_type="Pose",
                        enhance_prompt=False,
                        seed=int(seed),
                        randomize_seed=False,
                        height=512,
                        width=768,
                        camera_lora="No LoRA",
                        audio_path=None,
                        api_name="/generate_video",
                    )
                else:
                    submit_kwargs = dict(
                        first_image=handle_file(img_png),
                        last_image=handle_file(last_img_path),
                        input_audio=None,
                        prompt=prompt,
                        duration=max(2.0, min(5.0, float(duration))),
                        enhance_prompt=False,
                        seed=int(seed),
                        randomize_seed=False,
                        height=768,
                        width=1344,
                        api_name="/generate_video",
                    )
                job = client.submit(**submit_kwargs)
                res = job.result(timeout=job_timeout)
                vid = res[0]["video"] if isinstance(res[0], dict) else res[0]
                if not vid or not os.path.isfile(vid):
                    raise RuntimeError(f"{space} returned invalid video: {res}")
                return vid, "hf-ltx23-api"
            except Exception as exc:
                err_str = str(exc).strip() or repr(exc)
                errors.append(f"{space}: {err_str[:160]}")
                print(f"[api_i2v] LTX mirror failed ({space}) -> {err_str[:160]}", file=sys.stderr, flush=True)
    raise RuntimeError(" | ".join(errors))


def interpolate_raw_to_60fps(ffmpeg_bin, raw_mp4, out_mp4, target_fps=60, pixel=False):
    cap = cv2.VideoCapture(raw_mp4)
    src_fps = float(cap.get(cv2.CAP_PROP_FPS) or 24.0)
    if src_fps < 1.0:
        src_fps = 24.0
    frames = []
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    cap.release()
    if len(frames) < 4:
        raise RuntimeError(f"Too few frames decoded from {raw_mp4}: {len(frames)}")

    h, w = frames[0].shape[:2]
    dur_s = len(frames) / src_fps
    total_out = max(len(frames), int(round(dur_s * target_fps)))
    out_dir = os.path.dirname(os.path.abspath(out_mp4))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    tmp_out = out_mp4 + ".tmp.mp4"

    # If already >= target_fps - 1, re-encode cleanly without redundant optical flow
    if src_fps >= target_fps - 1.0:
        cmd = [
            ffmpeg_bin, "-hide_banner", "-loglevel", "error", "-y",
            "-i", raw_mp4,
            "-r", str(int(target_fps)),
            "-c:v", "libx264", "-preset", "medium", "-crf", "16",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
            tmp_out,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not os.path.isfile(tmp_out) or os.path.getsize(tmp_out) < 4096:
            raise RuntimeError(f"ffmpeg 60fps copy failed: {res.stderr[:300]}")
        os.replace(tmp_out, out_mp4)
        return

    flow_w = min(640, w)
    flow_h = min(360, h)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    gy_h, gx_h = np.mgrid[0:h, 0:w].astype(np.float32)
    sx = w / float(flow_w)
    sy = h / float(flow_h)
    interp_flag = cv2.INTER_NEAREST if pixel else cv2.INTER_LINEAR

    grays = [cv2.resize(cv2.cvtColor(f, cv2.COLOR_RGB2GRAY), (flow_w, flow_h), interpolation=cv2.INTER_AREA) for f in frames]
    frames_f = [f.astype(np.float32) for f in frames]
    n_src = len(frames)

    cmd = [
        ffmpeg_bin, "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(int(target_fps)), "-i", "pipe:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "16",
        "-g", str(int(target_fps)), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
        tmp_out,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    cached_pair = (-1, -1)
    flow_ab = None
    flow_ba = None
    try:
        for i in range(total_out):
            pos = (i / float(max(1, total_out - 1))) * (n_src - 1) if total_out > 1 else 0.0
            ia = min(n_src - 1, int(np.floor(pos)))
            ib = min(n_src - 1, ia + 1)
            t = pos - ia
            if ia == ib or t <= 1e-4:
                out_f = frames_f[ia]
            elif t >= 1.0 - 1e-4:
                out_f = frames_f[ib]
            else:
                if cached_pair != (ia, ib):
                    flow_ab = dis.calc(grays[ia], grays[ib], None)
                    flow_ba = dis.calc(grays[ib], grays[ia], None)
                    cached_pair = (ia, ib)
                fba_h = cv2.resize(flow_ba, (w, h), interpolation=cv2.INTER_LINEAR)
                fab_h = cv2.resize(flow_ab, (w, h), interpolation=cv2.INTER_LINEAR)
                wa = cv2.remap(frames_f[ia], gx_h + (t * sx) * fba_h[:, :, 0], gy_h + (t * sy) * fba_h[:, :, 1], interpolation=interp_flag, borderMode=cv2.BORDER_REFLECT_101)
                wb = cv2.remap(frames_f[ib], gx_h + ((1.0 - t) * sx) * fab_h[:, :, 0], gy_h + ((1.0 - t) * sy) * fab_h[:, :, 1], interpolation=interp_flag, borderMode=cv2.BORDER_REFLECT_101)
                out_f = (1.0 - t) * wa + t * wb
            proc.stdin.write(np.clip(out_f, 0.0, 255.0).round().astype(np.uint8).tobytes())
        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore")
        rc = proc.wait()
        if rc != 0 or not os.path.isfile(tmp_out) or os.path.getsize(tmp_out) < 4096:
            raise RuntimeError(f"ffmpeg 60fps interp failed ({rc}): {stderr_out[:300]}")
    except Exception:
        try:
            if proc.poll() is None:
                proc.kill()
        except Exception:
            pass
        if os.path.isfile(tmp_out):
            try:
                os.remove(tmp_out)
            except OSError:
                pass
        raise
    os.replace(tmp_out, out_mp4)


def run_local_wan21(input_image, prompt, duration, seed, tmp_dir, neg_prompt="", fps=60, pixel=False, storyboard="", ffmpeg_bin=""):
    wan_script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "wan_local_i2v.py")
    if not os.path.isfile(wan_script):
        raise RuntimeError("daemon/wan_local_i2v.py not found")
    out_vid = os.path.join(tmp_dir, "local_wan21_60fps.mp4")
    cmd = [
        sys.executable, wan_script,
        input_image, out_vid,
        "--prompt", prompt,
        "--duration", str(float(duration)),
        "--fps", str(int(fps)),
        "--seed", str(int(seed)),
    ]
    if neg_prompt:
        cmd.extend(["--negative-prompt", neg_prompt])
    if pixel:
        cmd.append("--pixel")
    if storyboard and os.path.isfile(storyboard):
        cmd.extend(["--storyboard", storyboard])
    if ffmpeg_bin:
        cmd.extend(["--ffmpeg", ffmpeg_bin])
    print("[api_i2v] Calling local CUDA Wan 2.1 Fun 1.3B InP (daemon/wan_local_i2v.py)...", flush=True)
    res = subprocess.run(cmd)
    if res.returncode != 0 or not os.path.isfile(out_vid) or os.path.getsize(out_vid) < 8192:
        raise RuntimeError(f"wan_local_i2v.py failed with exit code {res.returncode}")
    return out_vid, "local-wan21-1.3b-inp-cuda"


def probe_backends(repo_root):
    keys = load_gemini_keys(repo_root)
    hf_toks = resolve_valid_hf_tokens(repo_root)
    spaces_info = {}
    for sp in ("Saravutw/WAN2.2_I2V_LIGHTNING_4-8step_custom", "multimodalart/wan-2-2-first-last-frame", "alexnasa/ltx-2-TURBO"):
        try:
            with urllib.request.urlopen(f"https://huggingface.co/api/spaces/{sp}", timeout=8) as r:
                d = json.loads(r.read().decode("utf-8"))
            rt = d.get("runtime") or {}
            spaces_info[sp] = {
                "stage": rt.get("stage"),
                "hardware": (rt.get("hardware") or {}).get("current"),
            }
        except Exception as exc:
            spaces_info[sp] = {"error": str(exc)[:120]}

    cuda_info = {"available": False}
    try:
        import torch
        if torch.cuda.is_available():
            props = torch.cuda.get_device_properties(0)
            cuda_info = {
                "available": True,
                "device": torch.cuda.get_device_name(0),
                "vramGb": round(props.total_memory / 1e9, 2),
            }
    except Exception as exc:
        cuda_info["error"] = str(exc)[:120]

    wan_script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "wan_local_i2v.py")
    cache_dir = os.environ.get("AGY_MODEL_CACHE") or (r"D:\agy_models\hf_cache" if os.path.exists("D:\\") else "")
    wan_cached = bool(cache_dir and os.path.isdir(os.path.join(cache_dir, "models--engineerA314--Wan2.1-Fun-V1.1-1.3B-InP-Diffusers")))

    return {
        "ok": True,
        "geminiKeysConfigured": len(keys),
        "hfTokenValid": bool(hf_toks),
        "hfValidTokenCount": len(hf_toks),
        "hfSpaces": spaces_info,
        "localCuda": cuda_info,
        "localWanScript": os.path.isfile(wan_script),
        "localWanWeightsCached": wan_cached,
    }


def main():
    ap = argparse.ArgumentParser(description="Stage 6 Prompt-Driven AI I2V -> 60fps (+ optional Stage 7a QA & Stage 7b 4K)")
    ap.add_argument("input_image", nargs="?", default="")
    ap.add_argument("output_mp4", nargs="?", default="")
    ap.add_argument("--prompt", default=DEFAULT_PROMPT)
    ap.add_argument("--negative-prompt", default="")
    ap.add_argument("--pixel", action="store_true")
    ap.add_argument("--width", type=int, default=3840)
    ap.add_argument("--height", type=int, default=2160)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--duration", type=float, default=5.0)
    ap.add_argument("--steps", type=int, default=8, help="Denoising steps for Wan 2.2 (default 8 for wlop preset)")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--preset", choices=["wlop", "standard"], default="wlop", help="Wan 2.2 generation preset (default: wlop)")
    ap.add_argument("--storyboard", default="")
    ap.add_argument("--fg-mask", default="")
    ap.add_argument("--qc-out", default="")
    ap.add_argument("--stage6-only", action="store_true", help="Output Stage 6 60fps MP4 directly without running Stage 7")
    ap.add_argument("--skip-upscale", action="store_true", help="Alias for --stage6-only: stop after Stage 6 so orchestrator runs QA Gate before 4K upscale")
    ap.add_argument("--skip-gemini-omni", action="store_true")
    ap.add_argument("--provider", choices=["auto", "gemini-omni", "hf-wan22", "hf-ltx23", "local-wan21"], default="auto")
    ap.add_argument("--allow-local-wan", action="store_true", help="Allow fallback to local CUDA Wan 2.1 Fun 1.3B (daemon/wan_local_i2v.py) if cloud providers fail")
    ap.add_argument("--retries", type=int, default=2, help="Retries with backoff for transient HF Space errors")
    ap.add_argument("--progressive", action="store_true")
    ap.add_argument("--connect-timeout", type=float, default=15.0)
    ap.add_argument("--job-timeout", type=float, default=150.0)
    ap.add_argument("--ffmpeg", default="")
    ap.add_argument("--probe", action="store_true", help="Probe available I2V backends and print JSON without rendering")
    args = ap.parse_args()

    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if args.probe:
        print(json.dumps(probe_backends(repo_root), ensure_ascii=False, indent=2))
        return

    if not args.input_image or not args.output_mp4:
        ap.error("input_image and output_mp4 are required unless --probe is passed")

    stop_before_upscale = bool(args.stage6_only or args.skip_upscale)
    prompt = str(args.prompt or "").strip()
    neg_prompt = str(args.negative_prompt or "").strip()
    progressive = bool(args.progressive)
    if args.storyboard and os.path.isfile(args.storyboard):
        try:
            with open(args.storyboard, "r", encoding="utf-8") as f:
                sb = json.load(f)
            if (not prompt or prompt == DEFAULT_PROMPT) and sb.get("videoMotionPrompt"):
                prompt = str(sb.get("videoMotionPrompt")).strip()
            if not neg_prompt and sb.get("negativePrompt"):
                neg_prompt = str(sb.get("negativePrompt")).strip()
            cs = sb.get("continuationScript") if isinstance(sb.get("continuationScript"), dict) else {}
            if not progressive and str(cs.get("motionMode") or sb.get("motionMode") or "").strip().lower() == "progressive":
                progressive = True
        except Exception:
            pass

    ffmpeg_bin = find_ffmpeg(args.ffmpeg)
    hf_tokens = resolve_valid_hf_tokens(repo_root)
    hf_token = hf_tokens[0] if hf_tokens else None

    with tempfile.TemporaryDirectory(prefix="agy_api_i2v_") as tmp_dir:
        in_w = WLOP_WAN22_PRESET["input_width"] if args.preset == "wlop" else 1280
        in_h = WLOP_WAN22_PRESET["input_height"] if args.preset == "wlop" else 720
        img_png = prepare_16_9_png(args.input_image, tmp_dir, width=in_w, height=in_h, pixel=args.pixel)
        last_png = os.path.join(tmp_dir, "input_last_16_9.png")
        shutil.copy2(img_png, last_png)
        raw_vid = None
        provider_engine = ""
        provider_errors = []

        providers = []
        if args.provider in ("auto", "gemini-omni") and not args.skip_gemini_omni:
            providers.append(("gemini-omni-1.2-flash", lambda: run_gemini_omni(img_png, prompt, args.duration, tmp_dir, repo_root, job_timeout=args.job_timeout)))
        if args.provider in ("auto", "hf-wan22"):
            providers.append((
                "hf-wan22-api",
                lambda: _call_with_retry(
                    "hf-wan22-api",
                    lambda: run_wan22(img_png, prompt, args.duration, args.seed, hf_token, neg_prompt=neg_prompt, progressive=progressive, steps=args.steps, preset=args.preset, last_png=last_png, connect_timeout=args.connect_timeout, job_timeout=args.job_timeout, tokens=hf_tokens),
                    retries=args.retries,
                ),
            ))
        if args.provider in ("auto", "hf-ltx23"):
            providers.append((
                "hf-ltx23-api",
                lambda: _call_with_retry(
                    "hf-ltx23-api",
                    lambda: run_ltx23(img_png, prompt, args.duration, args.seed, hf_token, progressive=progressive, last_png=last_png, connect_timeout=args.connect_timeout, job_timeout=args.job_timeout, tokens=hf_tokens),
                    retries=args.retries,
                ),
            ))
        if args.provider == "local-wan21" or (args.provider == "auto" and args.allow_local_wan):
            providers.append((
                "local-wan21-1.3b-inp-cuda",
                lambda: run_local_wan21(args.input_image, prompt, args.duration, args.seed, tmp_dir, neg_prompt=neg_prompt, fps=args.fps, pixel=args.pixel, storyboard=args.storyboard, ffmpeg_bin=ffmpeg_bin),
            ))

        for name, fn in providers:
            try:
                raw_vid, provider_engine = fn()
                if raw_vid:
                    break
            except Exception as exc:
                err_str = str(exc).strip() or repr(exc)
                msg = f"{name}: {err_str[:220]}"
                provider_errors.append(msg)
                print(f"[api_i2v] Provider failed -> {msg}", file=sys.stderr, flush=True)

        if not raw_vid:
            sys.stderr.write(f"api_i2v error: all prompt-driven I2V providers failed: {' | '.join(provider_errors)}\n")
            sys.exit(1)

        # Stage 6: Ensure smooth 60fps MP4
        stage6_mp4 = args.output_mp4 if stop_before_upscale else os.path.join(tmp_dir, "stage6_60fps.mp4")
        print(f"[api_i2v] Normalizing Stage 6 output ({provider_engine}) -> {args.fps}fps...", flush=True)
        interpolate_raw_to_60fps(ffmpeg_bin, raw_vid, stage6_mp4, target_fps=args.fps, pixel=args.pixel)

        if stop_before_upscale:
            kb = round(os.path.getsize(stage6_mp4) / 1024)
            print(json.dumps({"ok": True, "engine": provider_engine, "output": stage6_mp4, "fps": args.fps, "bytes": os.path.getsize(stage6_mp4)}))
            print(f"[api_i2v] Stage 6 done: {stage6_mp4} ({kb} KB @ {args.fps}fps)", flush=True)
            return

        # Stage 7a: Automated Quality Gate BEFORE upscaling or touching output_mp4
        daemon_dir = os.path.dirname(os.path.abspath(__file__))
        qc_script = os.path.join(daemon_dir, "video_qa.py")
        if not os.path.isfile(qc_script):
            qc_script = os.path.join(daemon_dir, "video_quality_gate.py")
        if os.path.isfile(qc_script):
            qc_cmd = [
                sys.executable, qc_script,
                stage6_mp4,
                "--src-image", args.input_image,
                "--min-fps", str(max(20.0, args.fps - 5.0)),
            ]
            if args.storyboard and os.path.isfile(args.storyboard):
                qc_cmd.extend(["--storyboard", args.storyboard])
            if args.qc_out:
                qc_cmd.extend(["--out", args.qc_out])
            print(f"[api_i2v] Stage 7a: Running Automated Video Quality Gate ({os.path.basename(qc_script)})...", flush=True)
            qc_res = subprocess.run(qc_cmd)
            if qc_res.returncode != 0:
                sys.stderr.write(f"[api_i2v] Stage 7a Quality Gate REJECTED video (exit {qc_res.returncode}); existing output preserved.\n")
                sys.exit(2)

        # Stage 7b: Extract keyframes -> upscale to 4K -> reassemble 4K 60fps
        upscale_script = os.path.join(daemon_dir, "video_upscale_4k.py")
        up_cmd = [
            sys.executable, upscale_script,
            stage6_mp4, args.output_mp4,
            "--src-image", args.input_image,
            "--width", str(args.width),
            "--height", str(args.height),
            "--fps", str(args.fps),
            "--ffmpeg", ffmpeg_bin,
        ]
        if args.pixel:
            up_cmd.append("--pixel")
        if args.storyboard and os.path.isfile(args.storyboard):
            up_cmd.extend(["--storyboard", args.storyboard])
        if args.fg_mask and os.path.isfile(args.fg_mask):
            up_cmd.extend(["--fg-mask", args.fg_mask])
        print(f"[api_i2v] Stage 7b: Extracting keyframes & upscaling -> {args.width}x{args.height} @ {args.fps}fps...", flush=True)
        res = subprocess.run(up_cmd)
        if res.returncode != 0:
            raise RuntimeError(f"video_upscale_4k failed with exit code {res.returncode}")

        kb = round(os.path.getsize(args.output_mp4) / 1024)
        print(f"[api_i2v] Done: {args.output_mp4} ({kb} KB, {args.width}x{args.height} @ {args.fps}fps, engine={provider_engine})", flush=True)


if __name__ == "__main__":
    main()
