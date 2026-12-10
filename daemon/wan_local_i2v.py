#!/usr/bin/env python3
"""
Stage 6 Local CUDA Prompt-Driven Image-to-Video Generator (Wan 2.1 Fun V1.1 1.3B InP).
Supports true First+Last Frame locking (image + last_image = frame 0) for seamless
cyclic loops driven by the 5-stage semantic storyboard prompt.

Engineered for 8GB VRAM GPUs (e.g. RTX 3050 8GB) + >=16GB system RAM with low-resource guards:
  0. Hardware guard checks CUDA VRAM & system RAM before loading any weights; refuses cleanly
     (exit code 3) on weak PCs instead of freezing or OOMing.
     Sets Windows BELOW_NORMAL_PRIORITY_CLASS and caps PyTorch/OpenCV/FFmpeg CPU threads.
  1. Encodes prompt & negative_prompt via CUDA layer-offloaded bf16 UMT5-XXL (~2.1GB peak VRAM,
     unpadded token lengths) and immediately frees UMT5 before loading the diffusion transformer.
  2. Loads Wan2.1-Fun-V1.1-1.3B-InP with sequential/model CPU offload + VAE tiling/slicing and
     a batch-1 `encode_image` wrapper fixing the diffusers 0.37.0 `[image, last_image]` crash.
  3. Generates native 16fps AI video frames (`4k+1`) with `image = last_image = frame_0`.
  4. Interpolates smoothly to 60fps via bidirectional DIS optical flow and encodes H.264 MP4
     for Stage 7a Quality Gate (`video_qa.py`) & Stage 7b 4K Keyframe Upscaling.
"""

import argparse
import ctypes
import gc
import html
import json
import os
import re
import shutil
import subprocess
import sys
import time


def _sanitize_hf_env():
    tok = os.environ.get("HF_TOKEN") or os.environ.get("HUGGINGFACE_HUB_TOKEN")
    if tok:
        try:
            from huggingface_hub import HfApi
            HfApi(token=tok).whoami()
        except Exception:
            os.environ.pop("HF_TOKEN", None)
            os.environ.pop("HUGGINGFACE_HUB_TOKEN", None)


import cv2
import ftfy
import numpy as np
from PIL import Image, ImageOps


WAN_INP_REPO = "engineerA314/Wan2.1-Fun-V1.1-1.3B-InP-Diffusers"
WAN_5B_REPO = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
WAN_TE_REPO = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"

DEFAULT_NEG = (
    "blurry, low quality, deformed, distorted face, morphing, melting, extra limbs, "
    "bad anatomy, watermark, text, logo, subtitle, temporal flicker, jump cut, "
    "static freeze, slideshow, compression artifacts, oversaturated"
)

WAN5B_LOCK_PREFIX = (
    "Static locked camera framing matching frame 0, zero zoom, zero pan, subject stays at the same scale and position in frame. "
)
WAN5B_LOCK_NEG = "camera zoom, zoom in, close-up, dolly in, camera pan, camera tilt, framing shift, jump cut"


def _apply_low_resource_limits(threads=0, low_resource=False):
    cpu_cnt = os.cpu_count() or 4
    if threads and int(threads) > 0:
        cap = int(threads)
    elif low_resource:
        cap = 2
    else:
        cap = max(2, min(4, cpu_cnt // 2))

    # Set BELOW_NORMAL_PRIORITY_CLASS on Windows so the user's PC stays responsive
    if sys.platform == "win32":
        try:
            BELOW_NORMAL_PRIORITY_CLASS = 0x00004000
            handle = ctypes.windll.kernel32.GetCurrentProcess()
            ctypes.windll.kernel32.SetPriorityClass(handle, BELOW_NORMAL_PRIORITY_CLASS)
        except Exception:
            pass

    try:
        cv2.setNumThreads(cap)
    except Exception:
        pass

    try:
        import torch
        torch.set_num_threads(cap)
    except Exception:
        pass

    return cap


def check_hardware_guard(low_resource=False):
    import torch

    min_vram_gb = 6.0 if low_resource else 7.5
    min_total_ram_gb = 15.0
    min_avail_ram_gb = 4.5 if low_resource else 5.5

    info = {
        "ok": True,
        "cudaAvailable": bool(torch.cuda.is_available()),
        "device": None,
        "vramGb": 0.0,
        "ramTotalGb": 0.0,
        "ramAvailGb": 0.0,
        "reason": "",
    }
    if not info["cudaAvailable"]:
        info["ok"] = False
        info["reason"] = "No CUDA GPU available for local Wan 2.1 I2V (use cloud providers or set HF_TOKEN)."
        return info

    props = torch.cuda.get_device_properties(0)
    info["device"] = torch.cuda.get_device_name(0)
    info["vramGb"] = round(props.total_memory / 1e9, 2)
    if info["vramGb"] < min_vram_gb:
        info["ok"] = False
        info["reason"] = (
            f"GPU VRAM too low for local Wan 2.1 I2V ({info['vramGb']}GB < {min_vram_gb}GB required on {info['device']}). "
            "Use cloud I2V with a valid HF_TOKEN or Gemini video quota instead."
        )
        return info

    try:
        import psutil
        vm = psutil.virtual_memory()
        info["ramTotalGb"] = round(vm.total / 1e9, 1)
        info["ramAvailGb"] = round(vm.available / 1e9, 1)
        if info["ramTotalGb"] < min_total_ram_gb:
            info["ok"] = False
            info["reason"] = (
                f"System RAM too low for local Wan 2.1 I2V ({info['ramTotalGb']}GB total < {min_total_ram_gb}GB required)."
            )
            return info
        if info["ramAvailGb"] < min_avail_ram_gb:
            info["ok"] = False
            info["reason"] = (
                f"Available RAM too low ({info['ramAvailGb']}GB free < {min_avail_ram_gb}GB required); close heavy apps or use cloud I2V."
            )
            return info
    except Exception:
        pass

    return info


def find_ffmpeg(explicit_path=""):
    candidates = [explicit_path, r"C:\ffmpeg\bin\ffmpeg.exe", shutil.which("ffmpeg")]
    for c in candidates:
        if c and os.path.isfile(c):
            return c
    raise FileNotFoundError("ffmpeg executable not found")


def resolve_cache_dir(explicit=""):
    if explicit:
        os.makedirs(explicit, exist_ok=True)
        return explicit
    env_dir = os.environ.get("AGY_MODEL_CACHE")
    if env_dir:
        os.makedirs(env_dir, exist_ok=True)
        return env_dir
    if os.path.exists("D:\\"):
        d_cache = r"D:\agy_models\hf_cache"
        os.makedirs(d_cache, exist_ok=True)
        return d_cache
    return None


def _prompt_clean(text):
    text = ftfy.fix_text(text or "")
    text = html.unescape(html.unescape(text))
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _resolve_local_snapshot(repo_id, cache_dir):
    if cache_dir:
        repo_dir = os.path.join(cache_dir, f"models--{repo_id.replace('/', '--')}")
        snaps_dir = os.path.join(repo_dir, "snapshots")
        if os.path.isdir(snaps_dir):
            snaps = [os.path.join(snaps_dir, s) for s in os.listdir(snaps_dir) if os.path.isdir(os.path.join(snaps_dir, s))]
            if snaps:
                snaps.sort(key=lambda p: os.path.getmtime(p), reverse=True)
                return snaps[0]
    return None


def _encode_prompts_offloaded(prompt, negative_prompt, cache_dir, max_sequence_length=512):
    import torch
    from accelerate import cpu_offload
    from transformers import AutoTokenizer, UMT5EncoderModel

    t0 = time.time()
    print(f"[wan_local_i2v] Step 1/4: Encoding prompt via CUDA-offloaded bf16 UMT5-XXL ({WAN_TE_REPO})...", flush=True)
    tokenizer = None
    text_encoder = None
    try:
        te_source = _resolve_local_snapshot(WAN_TE_REPO, cache_dir) or WAN_TE_REPO
        local_only = bool(_resolve_local_snapshot(WAN_TE_REPO, cache_dir))
        tokenizer = AutoTokenizer.from_pretrained(te_source, subfolder="tokenizer", cache_dir=cache_dir, local_files_only=local_only)
        text_encoder = UMT5EncoderModel.from_pretrained(
            te_source,
            subfolder="text_encoder",
            dtype=torch.bfloat16,
            low_cpu_mem_usage=True,
            cache_dir=cache_dir,
            local_files_only=local_only,
        )
        text_encoder.eval()
        cpu_offload(text_encoder, execution_device=torch.device("cuda"))

        def encode_one(text):
            cleaned = [_prompt_clean(text)]
            inputs = tokenizer(
                cleaned,
                padding=False,
                max_length=max_sequence_length,
                truncation=True,
                add_special_tokens=True,
                return_attention_mask=True,
                return_tensors="pt",
            )
            input_ids = inputs.input_ids.to("cuda")
            mask = inputs.attention_mask.to("cuda")
            seq_len = int(mask.gt(0).sum().item())
            with torch.inference_mode():
                embeds = text_encoder(input_ids, mask).last_hidden_state.to(device="cpu", dtype=torch.bfloat16)
            u = embeds[0][:seq_len]
            padded = torch.cat([u, u.new_zeros(max_sequence_length - u.size(0), u.size(1))], dim=0)
            return padded.unsqueeze(0).contiguous(), seq_len

        pos_embeds, pos_tok = encode_one(prompt)
        neg_embeds, neg_tok = encode_one(negative_prompt)
        print(
            f"[wan_local_i2v] Step 1/4 done in {time.time() - t0:.1f}s (pos={pos_tok} tok, neg={neg_tok} tok; freeing UMT5).",
            flush=True,
        )
        return pos_embeds, neg_embeds
    finally:
        del text_encoder, tokenizer
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


def _align_dim(val, mult=16, minimum=256):
    return max(minimum, int(round(val / float(mult))) * mult)


def _align_wan_frames(num_frames):
    # Wan VAE temporal compression = 4 => num_frames must satisfy 4*k + 1
    k = max(4, int(round((int(num_frames) - 1) / 4.0)))
    return 4 * k + 1


def _deflicker_frames_rgb(frames_rgb, radius=3):
    if len(frames_rgb) < 5:
        return frames_rgb
    means = np.array([float(np.mean(f)) for f in frames_rgb], dtype=np.float32)
    kernel = np.ones(2 * radius + 1, dtype=np.float32) / float(2 * radius + 1)
    padded = np.pad(means, radius, mode="edge")
    smoothed = np.convolve(padded, kernel, mode="valid")
    out = []
    for idx, f in enumerate(frames_rgb):
        m = max(1.0, float(means[idx]))
        # Anchor frame 0 closer to original exposure, smooth interior oscillations
        target = float(smoothed[idx])
        gain = float(np.clip(target / m, 0.80, 1.25))
        if abs(gain - 1.0) > 0.005:
            adj = np.clip(f.astype(np.float32) * gain, 0.0, 255.0).round().astype(np.uint8)
            out.append(adj)
        else:
            out.append(f)
    return out


def _interp_to_60fps_mp4(ffmpeg_bin, frames_rgb, out_mp4, src_fps=16.0, target_fps=60, pixel=False, ffmpeg_threads=2):
    if not frames_rgb:
        raise RuntimeError("No frames generated by Wan 2.1")
    h, w = frames_rgb[0].shape[:2]
    n_src = len(frames_rgb)
    dur_s = n_src / float(src_fps)
    total_out = max(n_src, int(round(dur_s * target_fps)))

    flow_w = min(640, w)
    flow_h = min(360, h)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    gy_h, gx_h = np.mgrid[0:h, 0:w].astype(np.float32)
    sx = w / float(flow_w)
    sy = h / float(flow_h)
    interp_flag = cv2.INTER_NEAREST if pixel else cv2.INTER_LINEAR

    grays = [
        cv2.resize(cv2.cvtColor(f, cv2.COLOR_RGB2GRAY), (flow_w, flow_h), interpolation=cv2.INTER_AREA)
        for f in frames_rgb
    ]
    frames_f32 = [f.astype(np.float32) for f in frames_rgb]

    out_dir = os.path.dirname(os.path.abspath(out_mp4))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    tmp_out = out_mp4 + ".tmp.mp4"

    cmd = [
        ffmpeg_bin,
        "-hide_banner", "-loglevel", "error", "-y",
        "-threads", str(max(1, int(ffmpeg_threads))),
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{w}x{h}",
        "-r", str(int(target_fps)),
        "-i", "pipe:0",
        "-c:v", "libx264",
        "-profile:v", "high",
        "-preset", "medium",
        "-crf", "16",
        "-g", str(int(target_fps)),
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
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
                out_f = frames_f32[ia]
            elif t >= 1.0 - 1e-4:
                out_f = frames_f32[ib]
            else:
                if cached_pair != (ia, ib):
                    flow_ab = dis.calc(grays[ia], grays[ib], None)
                    flow_ba = dis.calc(grays[ib], grays[ia], None)
                    cached_pair = (ia, ib)
                fba_h = cv2.resize(flow_ba, (w, h), interpolation=cv2.INTER_LINEAR)
                fab_h = cv2.resize(flow_ab, (w, h), interpolation=cv2.INTER_LINEAR)
                wa = cv2.remap(
                    frames_f32[ia],
                    gx_h + (t * sx) * fba_h[:, :, 0],
                    gy_h + (t * sy) * fba_h[:, :, 1],
                    interpolation=interp_flag,
                    borderMode=cv2.BORDER_REFLECT_101,
                )
                wb = cv2.remap(
                    frames_f32[ib],
                    gx_h + ((1.0 - t) * sx) * fab_h[:, :, 0],
                    gy_h + ((1.0 - t) * sy) * fab_h[:, :, 1],
                    interpolation=interp_flag,
                    borderMode=cv2.BORDER_REFLECT_101,
                )
                out_f = (1.0 - t) * wa + t * wb
            proc.stdin.write(np.clip(out_f, 0.0, 255.0).round().astype(np.uint8).tobytes())

        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore")
        rc = proc.wait()
        if rc != 0 or not os.path.isfile(tmp_out) or os.path.getsize(tmp_out) < 4096:
            raise RuntimeError(f"ffmpeg 60fps encode failed ({rc}): {stderr_out[:400]}")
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
    return total_out


def generate_wan_local_60fps(
    input_image,
    output_mp4,
    prompt,
    negative_prompt="",
    model_variant="wan21-1.3b",
    width=0,
    height=0,
    duration=0.0,
    fps=60,
    steps=20,
    guidance_scale=5.0,
    seed=42,
    pixel=False,
    open_loop=False,
    low_resource=False,
    threads=0,
    cache_dir="",
    ffmpeg_path="",
):
    _sanitize_hf_env()
    thread_cap = _apply_low_resource_limits(threads=threads, low_resource=low_resource)

    import torch
    from diffusers import WanImageToVideoPipeline
    from huggingface_hub import snapshot_download

    hw = check_hardware_guard(low_resource=low_resource)
    if not hw["ok"]:
        raise PermissionError(hw["reason"])

    ffmpeg_bin = find_ffmpeg(ffmpeg_path)
    resolved_cache = resolve_cache_dir(cache_dir)

    is_5b = str(model_variant or "").strip().lower() in ("wan22-5b", "5b", "ti2v-5b")
    if is_5b:
        eff_w = width if width and int(width) > 0 else 704
        eff_h = height if height and int(height) > 0 else 384
        gen_w = _align_dim(eff_w, 32, 512)
        gen_h = _align_dim(eff_h, 32, 288)
        src_fps = 24.0
        # 49 forward frames (~2.04s @ 24fps) -> boomerang cyclic loop (~4.0s @ 60fps)
        eff_dur = float(duration) if duration and float(duration) > 0 else 2.04
        num_frames = _align_wan_frames(round(max(1.5, min(3.0, eff_dur)) * src_fps))
        eff_prompt = f"{WAN5B_LOCK_PREFIX}{prompt}"
        full_neg = f"{DEFAULT_NEG}, {WAN5B_LOCK_NEG}, {negative_prompt}" if negative_prompt else f"{DEFAULT_NEG}, {WAN5B_LOCK_NEG}"
    else:
        eff_w = width if width and int(width) > 0 else 832
        eff_h = height if height and int(height) > 0 else 480
        gen_w = _align_dim(eff_w, 16, 480)
        gen_h = _align_dim(eff_h, 16, 272)
        src_fps = 16.0
        eff_dur = float(duration) if duration and float(duration) > 0 else 3.5
        num_frames = _align_wan_frames(round(max(2.0, min(5.0, eff_dur)) * src_fps))
        eff_prompt = prompt
        full_neg = f"{DEFAULT_NEG}, {negative_prompt}" if negative_prompt else DEFAULT_NEG

    im = ImageOps.exif_transpose(Image.open(input_image)).convert("RGB")
    resample = Image.Resampling.NEAREST if pixel else Image.Resampling.LANCZOS
    first_img = ImageOps.fit(im, (gen_w, gen_h), method=resample, centering=(0.5, 0.5))
    last_img = None if (open_loop or is_5b) else first_img

    pos_embeds = None
    neg_embeds = None
    pipe = None
    result = None

    try:
        pos_embeds, neg_embeds = _encode_prompts_offloaded(eff_prompt, full_neg, resolved_cache)

        t1 = time.time()
        use_seq_offload = bool(is_5b or low_resource or hw["vramGb"] < 7.8)
        offload_label = "sequential_cpu_offload" if use_seq_offload else "model_cpu_offload"
        repo_target = WAN_5B_REPO if is_5b else WAN_INP_REPO
        print(
            f"[wan_local_i2v] Step 2/4: Loading {repo_target} ({offload_label}, {gen_w}x{gen_h}, {num_frames}f @ {int(src_fps)}fps, threads={thread_cap})...",
            flush=True,
        )
        local_snap = _resolve_local_snapshot(repo_target, resolved_cache)
        if local_snap and os.path.isdir(os.path.join(local_snap, "transformer")):
            local_wan_dir = local_snap
        else:
            local_wan_dir = snapshot_download(
                repo_target,
                ignore_patterns=["text_encoder/*"],
                cache_dir=resolved_cache,
            )
        pipe = WanImageToVideoPipeline.from_pretrained(
            local_wan_dir,
            text_encoder=None,
            tokenizer=None,
            torch_dtype=torch.bfloat16,
            local_files_only=True,
        )
        if hasattr(pipe.vae, "enable_tiling"):
            pipe.vae.enable_tiling()
        if hasattr(pipe.vae, "enable_slicing"):
            pipe.vae.enable_slicing()

        if not is_5b:
            # Workaround for diffusers 0.37.0 bug where encode_image([image, last_image])
            # returns batch=2 tensor (2, 257, 1280) and crashes concat with batch=1 prompt_embeds.
            _orig_encode_image = pipe.encode_image

            def _safe_encode_image(img_arg, device=None):
                emb = _orig_encode_image(img_arg, device)
                if isinstance(img_arg, (list, tuple)) and emb.ndim == 3 and emb.shape[0] > 1:
                    if len(img_arg) == 2 and img_arg[0] is img_arg[1]:
                        emb = emb[:1]
                    else:
                        emb = emb.reshape(1, -1, emb.shape[-1])
                return emb

            pipe.encode_image = _safe_encode_image

        if use_seq_offload:
            pipe.enable_sequential_cpu_offload()
        else:
            pipe.enable_model_cpu_offload()
        print(f"[wan_local_i2v] Step 2/4 done in {time.time() - t1:.1f}s.", flush=True)

        t2 = time.time()
        mode_desc = "Wan2.2-5B locked-camera + cyclic boomerang" if is_5b else ("open-loop" if open_loop else "First+Last Frame locked cyclic loop")
        print(
            f"[wan_local_i2v] Step 3/4: Denoising {repo_target} ({steps} steps, cfg={guidance_scale}, {mode_desc})...",
            flush=True,
        )
        generator = torch.Generator(device="cpu").manual_seed(int(seed))
        pipe_kwargs = dict(
            image=first_img,
            # FIX 2026-12-04 (i2v test): prompt embeds MUST be on cuda. They come back
            # from _encode_prompts_offloaded on CPU; WanTimeTextImageEmbedding does
            # temb.type_as(encoder_hidden_states), which drags temb onto CPU and the
            # next Linear (time_proj, CUDA weights under model_cpu_offload) crashes with
            # 'mat1 is on cpu, different from other tensors on cuda:0'.
            prompt_embeds=pos_embeds.to(device="cuda", dtype=torch.bfloat16),
            negative_prompt_embeds=neg_embeds.to(device="cuda", dtype=torch.bfloat16),
            height=gen_h,
            width=gen_w,
            num_frames=num_frames,
            num_inference_steps=int(steps),
            guidance_scale=float(guidance_scale),
            generator=generator,
            output_type="np",
        )
        if last_img is not None:
            pipe_kwargs["last_image"] = last_img
        with torch.inference_mode():
            result = pipe(**pipe_kwargs)
        frames_np = result.frames[0]  # (T, H, W, 3) float32 in [0, 1]
        frames_rgb = [np.clip(f * 255.0, 0.0, 255.0).round().astype(np.uint8) for f in frames_np]
        if is_5b:
            frames_rgb = _deflicker_frames_rgb(frames_rgb, radius=3)
        if is_5b and not open_loop and len(frames_rgb) >= 4:
            # Smooth seamless cyclic boomerang ending back on frames_rgb[0] so seam_mad=0
            frames_rgb = frames_rgb + frames_rgb[-2::-1]
        peak_vram = round(torch.cuda.max_memory_allocated() / 1e9, 2) if torch.cuda.is_available() else 0.0
        print(
            f"[wan_local_i2v] Step 3/4 done in {time.time() - t2:.1f}s ({len(frames_rgb)} cyclic AI frames, peak VRAM={peak_vram}GB).",
            flush=True,
        )
    finally:
        del result, pipe, pos_embeds, neg_embeds
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    t3 = time.time()
    print(f"[wan_local_i2v] Step 4/4: Optical-flow interpolating {len(frames_rgb)} frames ({int(src_fps)}fps) -> {fps}fps MP4...", flush=True)
    total_out = _interp_to_60fps_mp4(
        ffmpeg_bin,
        frames_rgb,
        output_mp4,
        src_fps=src_fps,
        target_fps=fps,
        pixel=pixel,
        ffmpeg_threads=thread_cap,
    )
    kb = round(os.path.getsize(output_mp4) / 1024)
    print(f"[wan_local_i2v] Done in {time.time() - t3:.1f}s: {output_mp4} ({kb} KB, {gen_w}x{gen_h} @ {fps}fps, {total_out} frames)", flush=True)
    return {
        "ok": True,
        "engine": "local-wan22-5b-cuda" if is_5b else "local-wan21-1.3b-inp-cuda",
        "modelVariant": "wan22-5b" if is_5b else "wan21-1.3b",
        "output": output_mp4,
        "width": gen_w,
        "height": gen_h,
        "fps": fps,
        "aiFrames": len(frames_rgb),
        "outputFrames": total_out,
        "bytes": os.path.getsize(output_mp4),
        "lowResource": bool(low_resource),
        "threads": thread_cap,
    }


def main():
    ap = argparse.ArgumentParser(description="Stage 6 Local CUDA Wan 2.1 Fun 1.3B InP First+Last Frame I2V -> 60fps")
    ap.add_argument("input_image", nargs="?", default="")
    ap.add_argument("output_mp4", nargs="?", default="")
    ap.add_argument("--prompt", default="")
    ap.add_argument("--negative-prompt", default="")
    ap.add_argument("--storyboard", default="")
    ap.add_argument("--model-variant", choices=["wan22-5b", "wan21-1.3b"], default="wan21-1.3b", help="Local Wan model variant (wan22-5b or wan21-1.3b)")
    ap.add_argument("--width", type=int, default=0)
    ap.add_argument("--height", type=int, default=0)
    ap.add_argument("--duration", type=float, default=0.0)
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--steps", type=int, default=20)
    ap.add_argument("--guidance", type=float, default=5.0)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--pixel", action="store_true")
    ap.add_argument("--open-loop", action="store_true")
    ap.add_argument("--low-resource", action="store_true", help="Use sequential CPU offload, capped threads, and lighter resolution/steps")
    ap.add_argument("--threads", type=int, default=0, help="Cap CPU/OpenCV/FFmpeg worker threads")
    ap.add_argument("--check-hardware", action="store_true", help="Check GPU VRAM & RAM readiness and exit without rendering")
    ap.add_argument("--cache-dir", default="")
    ap.add_argument("--ffmpeg", default="")
    args = ap.parse_args()

    low_res = bool(args.low_resource or os.environ.get("AGY_LOW_RESOURCE") == "1")
    if args.check_hardware:
        hw = check_hardware_guard(low_resource=low_res)
        print(json.dumps(hw, ensure_ascii=False))
        sys.exit(0 if hw["ok"] else 3)

    if not args.input_image or not args.output_mp4:
        ap.error("input_image and output_mp4 are required unless --check-hardware is passed")

    prompt = args.prompt.strip()
    neg = args.negative_prompt.strip()
    pixel = bool(args.pixel)
    if args.storyboard and os.path.isfile(args.storyboard):
        with open(args.storyboard, "r", encoding="utf-8") as f:
            sb = json.load(f)
        if not prompt:
            prompt = str(sb.get("videoMotionPrompt") or "").strip()
        if not neg:
            neg = str(sb.get("negativePrompt") or "").strip()
        if sb.get("isPixelArt"):
            pixel = True
    if not prompt:
        sys.stderr.write("[wan_local_i2v] Error: --prompt or --storyboard with videoMotionPrompt is required.\n")
        sys.exit(1)

    try:
        res = generate_wan_local_60fps(
            input_image=args.input_image,
            output_mp4=args.output_mp4,
            prompt=prompt,
            negative_prompt=neg,
            model_variant=args.model_variant,
            width=args.width,
            height=args.height,
            duration=args.duration,
            fps=args.fps,
            steps=args.steps,
            guidance_scale=args.guidance,
            seed=args.seed,
            pixel=pixel,
            open_loop=args.open_loop,
            low_resource=low_res,
            threads=args.threads,
            cache_dir=args.cache_dir,
            ffmpeg_path=args.ffmpeg,
        )
        print(json.dumps(res, ensure_ascii=False))
    except PermissionError as hw_err:
        sys.stderr.write(f"[wan_local_i2v] Hardware guard blocked local render: {hw_err}\n")
        sys.exit(3)


if __name__ == "__main__":
    main()
