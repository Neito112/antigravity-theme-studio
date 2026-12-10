---
name: antigravity-custom-theme
description: Use when the user wants to design, customize, install, update, or troubleshoot an Antigravity IDE or Manager visual theme from a wallpaper image, color palette, aesthetic mood, or preset.
---

# Antigravity Theme Studio — Fusion Edition

Creates and applies custom glassmorphic themes (wallpapers, cohesive palettes, custom composer ornaments, pre-baked glass panels, 4K 16:9 AI outpainting, Dark Smoked Glass WCAG AAA contrast, and split-browser-safe overlays) to Antigravity without modifying application binaries.

## Repository Layout

- `themes/themes.json` — 12 built-in presets (`WLOP Cosmic`, `Furina Live`, `Gemini-chan Live`, `Celestial Eclipse`, `Luminous Grotto`, `Miku Cyber`, `Midnight Obsidian`, `Codex Dark Pro`, `Claude Warm Charcoal`, `Kaiju Crimson`, `Pixel Kaiju`, `Phantom Voltage`) including OKLCH crystal colors, `fontVibe`, `causticStyle`, wallpaper/video paths, SVG ornaments, `dynamicPack`, `vfxSpec`, `workIdentity`, `petDirective`, `petSpriteUrl`, and `petVoices`.
- `themes/assets/` — Raster wallpapers (`.webp`), 1080p looping videos (`*_live.mp4`), sprite sheets (`pets/pet_*.webp`), neural pet voices (`voice/pets/*.mp3`), and SVG stickers/corner flourishes.
- `engine/core.js` — Standalone DOM + CSS injection engine (Zero Live Blur Clear Optical Crystal Glass, OKLCH ink harmony, Vietnamese-safe per-theme font pairing, theme-matched edge caustic SVG motifs, Hide/Show Reply Area topbar button `#agy-toggle-chat-feed-btn`, Search Conversations `Ctrl+K` portal fix, compact 720px center cards, split-browser hole cutout, Custom Theme Studio V2, Companion Pet `8×11`, Inline YouTube Music Player `#agy-yt-bar`, Dynamic App Icon & Favicon sync, and Pet Neural Voice playback/UI).
- `daemon/animate_wallpaper.py` & `daemon/video_wallpaper_generator.js` — Scene-matched 1080p looping live video wallpaper synthesizer (`cv2.remap` single-pass pixel-displacement for cosmic/eclipse/grotto/kaiju/electric/water/ambient + `gemini-api video` Tier 1 when available).
- `install.bat`, `uninstall.bat`, `requirements.txt`, `scripts/doctor.js` — Turnkey one-click Windows/Unix installation, Python/ffmpeg dependency verification, asset integrity check across all 12 built-in themes, and uninstall.
- `scripts/build_payload.js` — Zero-dependency Node >= 22 compiler: `themes/themes.json` + `engine/core.js` into gitignored `dist/theme_payload.js` (no Python required).
- `scripts/build_payload.py` — Optional Python + Pillow compiler (auto-downscales >2560px rasters to WebP when Pillow is installed).
- `daemon/theme_daemon.js` — Cross-platform Node.js (>= 22) CDP daemon watching `DevToolsActivePort` (or `AGY_CDP_PORT` / `9222`), `dist/theme_payload.js`, bridging `agySaveThemeConfig`, `agyDesignThemeV2`, `agyYtSearch`, `agyYtResolve`, `agyUpdateAppIcon`, and `agyGeneratePetVoice`, serving media over `:47821`, and applying Swarm Board glass.
- `daemon/theme_designer.js` — AI/fallback theme designer & prompt refiner (`designTheme`, `normalizeTo4k16x9Webp`, SVG brand emblems, plus auto-generated `petSpriteUrl` and `petVoices`).
- `daemon/pet_generator.js` — Generates and validates `8×11` (`1536×2288`) companion pet sprite atlases and `256×256` SVG/PNG brand logos.
- `daemon/voice_generator.js` — Synthesizes character-synced neural `.mp3` clips via Python `edge-tts` with automatic `vi`/`ja`/`en` language routing.
- `scripts/install-win.ps1`, `scripts/launch-antigravity-themed.ps1`, `scripts/install-unix.sh`, `scripts/uninstall.js`, `scripts/verify_cdp.js` — OS setup, prelaunch Boot HUD wrapper, duplicate-daemon cleanup, clean uninstall (restoring `.lnk` icons), and live CDP verification.
- `references/theme-schema.md` — Exact `themes.json` schema, contrast rules, and Antigravity selector notes.

## Workflow

1. **Gather aesthetic & prepare 4K workspace wallpaper**
   - Ask briefly for any missing intent only if ambiguous (mood: cozy warm, cyberpunk neon, anime cel, cosmic gold, minimalist pure-CSS gradient, etc.).
   - If the user provides an image with an unwanted corner watermark/signature, clean/crop it cleanly before staging.
   - **Mandatory Generative 4K 16:9 Outpainting ("Vẽ bù"):** Regardless of the source image's aspect ratio (portrait, square, 4:3, ultra-wide) or resolution, preserve the original image's content, composition, lighting, and style and use `image-generator` to generatively paint/outpaint ("vẽ bù") a new seamless **4K 16:9 (`3840x2160`)** widescreen artwork (never pad with blurred bars, solid borders, or letterboxing!), then normalize/sharpen to `3840x2160` WebP (`quality=90`) with Pillow `LANCZOS` + `UnsharpMask`.
2. **Design cohesive, strictly readable tokens (Dark or Light Glass)**
   - Read `references/theme-schema.md` for every `themes.json` key.
   - Extract dominant & accent colors from the image to populate `primary`, `secondary`, `overlayRgb`, `bg`, `frameBg`, `sidebarBg`, `aiCardBg`, `headerBg`, `inputCardBg`, and `modalBg` with **strict WCAG AAA readability (>= 7:1 for primary/bubble/pill text, >= 4.8:1 for muted text)**.
   - Never use overly transparent glass where busy wallpaper details wash out text: enforce minimum opacity floors (`aiCardBg` >= `0.84` dark / `0.88` light, `sidebarBg` & `headerBg` >= `0.48` dark / `0.62` light, `inputGlassBg` >= `0.72`, `pillBg` >= `0.78`, `modalBg` >= `0.95`, `sidebarEnhanceText: true`).
   - For bright/daytime/pastel wallpapers, set `"isLight": true` with high-contrast dark ink (`#0f172a` / `#334155`) and bright frosted `aiCardBg`/`overlayRgb`.
   - When the user wants matching chat avatars (or provides character/themed artwork), also craft or crop square `userAvatar` & `agentAvatar` assets (PNG/WebP or bespoke SVG emblems) and custom `sticker`/`cornerSvg` flourishes.
3. **Stage assets & edit `themes/themes.json`**
   - Save wallpaper under `themes/assets/<slug>.webp` (or `.png`), optional SVG stickers/corners, and optional `userAvatar` / `agentAvatar` files under `themes/assets/`.
   - Add a new entry in `themes/themes.json` referencing `"assets/<filename>"` (keep existing sample presets unless asked to remove them).
   - Never hardcode personal OS paths (`C:\Users\...`, `/Users/...`, `/home/...`) in JSON, JS, or scripts.
4. **Compile & syntax-check payload**
   - Run `node scripts/build_payload.js` (or `python scripts/build_payload.py` when compressing >2K images with Pillow).
   - Run `node --check dist/theme_payload.js` to ensure zero syntax issues.
5. **Run / hot-reload daemon**
   - Always maintain **only one** installation (prefer `~/.gemini/config/skills/antigravity-custom-theme/`).
   - **Windows:** `powershell -ExecutionPolicy Bypass -File scripts/install-win.ps1` (stops old duplicate `theme_daemon.js` processes, rebuilds payload, creates Startup shortcut).
     - **Important for Windows AI Agent runners:** Shell runners often terminate child processes via Windows Job Objects when a command finishes. Check in a subsequent shell call if `daemon.pid` is still alive; if not, run `node daemon/theme_daemon.js` in persistent daemon mode (`IsDaemon: true`) for the current session and instruct the user to run `install-win.ps1` once in their own PowerShell terminal for persistent Windows Startup auto-launch.
   - **macOS / Linux:** `bash scripts/install-unix.sh` (or `--foreground` for interactive testing).
   - If the daemon is already running, rebuilding `dist/theme_payload.js` triggers automatic hot-reload via `fs.watch`.
   - Users can also generate/manage/delete presets directly from the topbar ✨ button / Custom Theme Studio.
6. **Verify live via CDP**
   - Run `node scripts/verify_cdp.js` while Antigravity is open.
   - Confirm `themeActive: true`, `topbarButtonPresent: true`, `topbarButtonVisible: true`, `hasLiveBlurRule: false`, valid `.agy-shell` background, and readable composer pills before reporting success.

## Video Wallpaper

When the user asks for a live video wallpaper, do NOT analyse the image
yourself and do NOT write your own storyboard or motion beats. The storyboard
already exists and is the only source of motion truth.

### The Video Agent does the work (protocol, not inline commands)

You never render video inline. A render can take over an hour -- an inline
command will be killed mid-render. Delegate to the Video Agent
(`agents/video-agent/AGENT.md`), a separate sub-agent with its own tools:

1. Write the job file `jobs/<id>.json`:
   `{"id": "<id>", "theme": "<Theme Name>", "engine": "ai",
   "width": 3840, "height": 2160, "fps": 60, "duration": 4,
   "includeWlop": true}` (add `includeWlop` for `WLOP Cosmic`,
   `includeKaiju` for `Kaiju Crimson`; use `"engine": "hyperframes"`
   only for a fast draft preview, never for the final video).
2. Launch it detached (hidden, survives your shell) and return at once:
   `wscript //nologo agents\video-agent\launch.vbs jobs\<id>.json`
3. Poll `jobs/<id>.status.json` until `state` is `done` or `failed`
   (check every few minutes; read `jobs/<id>.log` for progress). Then
   report the finished file path or the error. Never re-run the same job
   blindly; never start a second render for the same theme while one runs.

The agent runs, in order, using only in-repo tools: sound loop synthesis
(`daemon/sound_loop.py`, local, from the storyboard), then Stages 1–5
from the saved storyboard, Stage 6 AI I2V (cloud Gemini Omni / HF Wan
2.2 / LTX-2.3, or local CUDA Wan on the RTX 3050), Stage 7a QA, Stage 7b
4K upscale, final QA, and Stage 7d audio mux. QA failures retry
automatically with a different seed (up to 2 retries).

### Manual fallback (only for a quick check, never for a real render)

  node scripts/generate_ai_videos.js --theme "<Theme Name>" --reuse-storyboard

### Draft only: HyperFrames

HyperFrames is a fast 2D draft preview, NEVER the final video: it can only
drift/parallax the still image, it cannot move the subject. Use it only when
the user explicitly asks for a quick preview:

  node scripts/generate_ai_videos.js --theme "<Theme Name>" --engine hyperframes --reuse-storyboard

Label the result a draft. If its QA report carries a `subjectFlow` warning
(subject moves less than the background), say so plainly and offer the AI
render instead of presenting the draft as finished.

### Rules for both engines

- `--reuse-storyboard` loads `themes/assets/storyboards/<slug>.json`
  (already validated, `stagesValid: true`). Reuse defaults to on; never
  turn it off for a theme that already has a storyboard file.
- If the storyboard file for the theme does not exist, create it once with
  `python daemon/gemini_storyboard.py <wallpaper> --name "<Theme Name>" --out
  themes/assets/storyboards/<slug>.json`, verify `stagesValid` is true in
  the JSON, then run the command above.
- If a command fails with "no valid storyboard", stop and report the log
  instead of guessing motion from keywords. Never fall back to 2D wobble,
  sparse keyframes, or a HyperFrames run without a storyboard.
- Strict QA (`daemon/video_qa.py`) runs on every render: whole-frame flow,
  subject-vs-background flow, loop seam, source fidelity, Gemini vision
  against the storyboard, AND a **mandatory local content check**
  (`daemon/content_check.py`, Ollama VLM `gemma3:12b`, one-time setup
  `ollama pull gemma3:12b`): does the pose read, at a glance, as the
  intended action -- instrument recognizable, hands clear of the face, no
  wrong reading? Numeric QA alone never ships a video: on 2026-12-03 a
  render passed 100/100 while the violinist's hand at her chin read as
  picking her nose, and only a human caught it. If the content check cannot
  run, the QA gate fails loudly instead of passing blind. A QA rejection
  means the video is not shipped -- the existing production file is kept.
  Do NOT lower QA thresholds to make a bad render pass; fix the render
  instead. A content-check failure retries with the check's own notes folded
  into the motion + negative prompts, so the next attempt fixes the pose
  instead of re-rolling the same wrong gesture.

### Sound: content-matched loop, not background music

Every live video carries its own sound, taken from the scene itself -- not
a generic music track. The sound plays on first play and on every loop,
in sync with the video.

- The sound loop file lives at `themes/assets/audio/<slug>_loop.mp3` (same
  slug as the video file, e.g. `wlop_cosmic_loop.mp3`). Stage 7d muxes it
  into the finished video with ffmpeg; if no loop file exists yet, the
  video ships silent and the log says so -- never fail the render for
  missing audio.
- Choose the sound from the storyboard content (stage 2 setting + stage 4
  action): a violinist gets violin, water gets water, thunder gets thunder.
  Never reuse one track across unrelated themes.
- The loop file must be seamless: its end must flow back into its start
  (crossfade the ends when preparing it), and its length should divide the
  video duration (ideally equal to it) so the video loop restart has no
  click or gap.
- The app plays the video's own audio track: the live video element is
  unmuted and follows the user's sound volume/mute settings. If the
  browser blocks autoplay with sound (no user gesture yet), the video
  falls back to muted and sounds again on the next theme switch.

## Non-Negotiable Architecture Rules

- **Zero Live Blur:** Never add CSS `backdrop-filter: blur(...)` to `.agy-shell`, `.agy-chat-frame`, or scrollable panes — Electron scrolling drops frames badly under live blur. `engine/core.js` pre-bakes blurred canvas textures (`syncPrebakedGlass`) instead.
- **Data-Only Theme Authoring:** Add themes in `themes/themes.json` + `themes/assets/`. Leave `engine/core.js` untouched unless Antigravity changes its upstream DOM selectors.
- **Split Browser Cutout:** Never paint opaque overlays over the right-side browser pane; keep `data-has-browser-hole` + `evenodd` `clip-path` behavior intact so embedded Chromium views stay sharp.
- **No Personal Data Leakage:** Check modified files for absolute user paths or personal `theme_config.json` state before committing.

## Troubleshooting: Theme Disappeared After Antigravity Update

Antigravity v2.33.0+ no longer opens `DevToolsActivePort` by default when launched without `--remote-debugging-port=0`, and its auto-updater relaunches `Antigravity.exe --updated` directly (which can also reset shortcuts).

- **Windows:**
  1. Re-run `powershell -ExecutionPolicy Bypass -File scripts/install-win.ps1` — it patches `--remote-debugging-port=0` onto `Antigravity.lnk` shortcuts (Desktop, Start Menu, Startup, Taskbar).
  2. **Quit Antigravity completely** (System Tray -> Quit, not just closing the window) and reopen from **Start Menu**.
  3. If you launch from a **Taskbar pin**, unpin the old icon and re-pin it from the Start Menu `Antigravity` shortcut (direct `.exe` pins drop shortcut arguments).
- **macOS / Linux:**
  - Launch Antigravity with `--remote-debugging-port=0` (e.g., `open -a Antigravity --args --remote-debugging-port=0` on macOS, or add `--remote-debugging-port=0` to the `Exec=` line in your `.desktop` launcher on Linux).
