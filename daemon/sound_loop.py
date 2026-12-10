#!/usr/bin/env python3
"""Video-agent tool: synthesize a theme's content-matched sound loop LOCALLY.

Reads the storyboard JSON, picks a sound recipe from the scene content
(stage 2 setting + stage 4 action + theme name), synthesizes a seamless
loop with numpy/scipy, and writes it to themes/assets/audio/<slug>_loop.wav.

No network, no downloads, no browser, no outside factor: pure synthesis.
Quality note: v1 is procedural (synth strings / water / wind / thunder /
drone). A recorded loop file with the same name replaces it without any
code change.

Usage:
    py -3 daemon/sound_loop.py --storyboard <sb.json> --slug <slug>
        [--duration 4.0] [--out themes/assets/audio/<slug>_loop.wav]
Output: JSON {ok, recipe, path, durationSec, sampleRate, peak}
Exit codes: 0 ok, 1 usage/runtime error.
"""
import argparse
import json
import math
import os
import sys
import wave

import numpy as np

SR = 44100


def _norm(x, peak=0.5):
    m = float(np.max(np.abs(x))) if x.size else 0.0
    if m < 1e-6:
        return x
    return (x * (peak / m)).astype(np.float32)


def _fade_ends(x, fade_sec=0.4):
    """Crossfade the loop ends so end flows back into start seamlessly.
    Length is preserved: start and end both become the same blend, so the
    loop point is continuous."""
    n = len(x)
    f = min(int(fade_sec * SR), n // 4)
    if f <= 0:
        return x
    ramp = np.linspace(0.0, 1.0, f, dtype=np.float32)
    blend = x[:f] * ramp + x[-f:] * (1.0 - ramp)
    y = x.copy()
    y[:f] = blend
    y[-f:] = blend
    return y


def _write_wav(path, stereo, sr=SR):
    """Write 16-bit PCM stereo WAV with the stdlib only (no extra deps)."""
    pcm = np.clip(stereo, -1.0, 1.0)
    ints = (pcm * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(ints.tobytes())


def _stereo(mono):
    # Gentle stereo width: second channel delayed 7ms + slight detune feel.
    delay = int(0.007 * SR)
    right = np.concatenate([np.zeros(delay, dtype=np.float32), mono[:-delay]]) if delay < len(mono) else mono.copy()
    return np.stack([mono, right], axis=1).astype(np.float32)


def _violin_note(freq, dur, sr=SR, vibrato_rate=5.5, vibrato_depth=0.006):
    """Saw-ish string tone: harmonics + vibrato + slow attack, soft release."""
    t = np.arange(int(dur * sr), dtype=np.float32) / sr
    vib = 1.0 + vibrato_depth * np.sin(2 * np.pi * vibrato_rate * t)
    phase = 2 * np.pi * freq * np.cumsum(vib) / sr
    tone = np.zeros_like(t)
    for h, amp in ((1, 1.0), (2, 0.45), (3, 0.28), (4, 0.14), (5, 0.07)):
        tone += amp * np.sin(h * phase)
    attack = np.minimum(1.0, t / 0.25)
    release = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.4))
    return tone * attack * release


def recipe_strings(duration, seed=7):
    """Slow minor arpeggio, violin-like: the WLOP violinist over Earth."""
    rng = np.random.default_rng(seed)
    # A minor, slow: A3 C4 E4 A4 E4 C4, one note per beat at 60bpm.
    notes = [220.0, 261.63, 329.63, 440.0, 329.63, 261.63]
    out = np.zeros(int(duration * SR), dtype=np.float32)
    beat = duration / len(notes)
    for i, f in enumerate(notes):
        seg = _violin_note(f * (1.0 + rng.uniform(-0.002, 0.002)), beat * 1.9)
        start = int(i * beat * SR)
        end = min(len(out), start + len(seg))
        out[start:end] += seg[: end - start] * 0.5
    # Airy space bed: soft filtered noise, very quiet.
    noise = rng.standard_normal(len(out)).astype(np.float32)
    kernel = np.ones(512, dtype=np.float32) / 512.0
    bed = np.convolve(noise, kernel, mode="same") * 0.06
    return _norm(out + bed, 0.45)


def _filtered_noise(duration, cutoff_hz, seed=7, gain=0.3):
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(int(duration * SR)).astype(np.float32)
    # One-pole lowpass, cheap and stable.
    alpha = 1.0 - math.exp(-2 * math.pi * cutoff_hz / SR)
    y = np.zeros_like(noise)
    acc = 0.0
    for i, v in enumerate(noise):
        acc += alpha * (v - acc)
        y[i] = acc
    return y * gain


def recipe_water(duration, seed=7):
    """Flowing water: lowpassed noise with slow swell + sparse droplet pings."""
    rng = np.random.default_rng(seed)
    base = _filtered_noise(duration, 420.0, seed, 0.30)
    t = np.arange(len(base), dtype=np.float32) / SR
    swell = 0.75 + 0.25 * np.sin(2 * np.pi * t / (duration / 2.0))
    out = base * swell
    # Droplets: short sine pings on a pentatonic ladder, exponential decay.
    scale = [523.25, 587.33, 659.25, 783.99, 880.0]
    n_drops = max(3, int(duration * 1.2))
    for _ in range(n_drops):
        f = float(rng.choice(scale)) * rng.uniform(0.99, 1.01)
        start = int(rng.uniform(0, duration - 0.4) * SR)
        ln = int(0.35 * SR)
        tt = np.arange(ln, dtype=np.float32) / SR
        ping = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 14.0) * 0.22
        end = min(len(out), start + ln)
        out[start:end] += ping[: end - start]
    return _norm(out, 0.45)


def recipe_wind(duration, seed=7):
    """Wind: bandpassed noise whose centre wanders slowly."""
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(int(duration * SR)).astype(np.float32)
    # Two one-pole filters in series = rough bandpass around 300-900 Hz.
    def lowpass(x, cutoff):
        alpha = 1.0 - math.exp(-2 * math.pi * cutoff / SR)
        y = np.zeros_like(x)
        acc = 0.0
        for i, v in enumerate(x):
            acc += alpha * (v - acc)
            y[i] = acc
        return y
    lp = lowpass(noise, 900.0)
    hp = lp - lowpass(lp, 250.0)
    t = np.arange(len(hp), dtype=np.float32) / SR
    gust = 0.6 + 0.4 * np.sin(2 * np.pi * t / (duration / 1.5) + 0.7)
    return _norm(hp * gust * 0.9, 0.4)


def recipe_thunder(duration, seed=7):
    """Distant thunder: deep brown rumble + one slow swell."""
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(int(duration * SR)).astype(np.float32)
    brown = np.cumsum(noise).astype(np.float32)
    brown -= np.linspace(brown[0], brown[-1], len(brown))
    kernel = np.ones(2048, dtype=np.float32) / 2048.0
    rumble = np.convolve(brown, kernel, mode="same")
    t = np.arange(len(rumble), dtype=np.float32) / SR
    swell = 0.5 + 0.5 * np.sin(np.pi * t / duration) ** 2
    return _norm(rumble * swell, 0.45)


def recipe_drone(duration, seed=7):
    """Neutral ambient drone: two detuned low sines + soft shimmer."""
    t = np.arange(int(duration * SR), dtype=np.float32) / SR
    tone = (np.sin(2 * np.pi * 110.0 * t) * 0.5
            + np.sin(2 * np.pi * 110.7 * t) * 0.35
            + np.sin(2 * np.pi * 220.5 * t) * 0.15)
    tone *= 0.8 + 0.2 * np.sin(2 * np.pi * t / duration)
    return _norm(tone.astype(np.float32), 0.4)


RECIPES = {
    "strings": recipe_strings,
    "water": recipe_water,
    "wind": recipe_wind,
    "thunder": recipe_thunder,
    "drone": recipe_drone,
}

KEYWORDS = (
    ("strings", ("violin", "string", "cello", "bow", "music", "concert", "seraph", "wlop")),
    ("water", ("water", "ocean", "sea", "rain", "river", "wave", "fountain", "furina", "hydro")),
    ("wind", ("wind", "storm", "breeze", "sky", "cloud", "snow", "winter")),
    ("thunder", ("thunder", "lightning", "voltage", "electric", "phantom", "energy")),
)


def pick_recipe(storyboard, theme_name):
    text = ""
    if isinstance(storyboard, dict):
        text += json.dumps(storyboard, ensure_ascii=False)[:8000]
    text = (text + " " + str(theme_name or "")).lower()
    for name, words in KEYWORDS:
        if any(w in text for w in words):
            return name
    return "drone"


def main():
    ap = argparse.ArgumentParser(description="Video-agent tool: synthesize a theme sound loop locally")
    ap.add_argument("--storyboard", default="")
    ap.add_argument("--slug", required=True)
    ap.add_argument("--theme", default="")
    ap.add_argument("--duration", type=float, default=4.0)
    ap.add_argument("--recipe", default="", choices=[""] + list(RECIPES))
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    if not os.path.isfile(args.storyboard) and args.storyboard:
        print(json.dumps({"ok": False, "reason": "storyboard not found: " + args.storyboard}))
        return 1

    storyboard = {}
    if args.storyboard and os.path.isfile(args.storyboard):
        with open(args.storyboard, "r", encoding="utf-8") as f:
            storyboard = json.load(f)

    recipe = args.recipe or pick_recipe(storyboard, args.theme or args.slug)
    duration = max(1.0, float(args.duration))
    mono = RECIPES[recipe](duration)
    mono = _fade_ends(mono)
    stereo = _stereo(_norm(mono, 0.5))

    out = args.out
    if not out:
        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        out = os.path.join(repo_root, "themes", "assets", "audio", args.slug + "_loop.wav")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    _write_wav(out, stereo, SR)
    print(json.dumps({
        "ok": True, "recipe": recipe, "path": out,
        "durationSec": round(duration, 3), "sampleRate": SR,
        "peak": round(float(np.max(np.abs(stereo))), 3),
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
