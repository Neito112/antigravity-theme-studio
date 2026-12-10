'use strict';

/**
 * Generates deterministic 1080p looping MP4 video backgrounds using HyperFrames
 * (`hyperframes check` + `hyperframes render` via Chrome + GSAP + Canvas2D).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { resolveVideoScene, slugifyTheme } = require('./video_wallpaper_generator');

function resolveHyperframesRunner() {
  const isWin = process.platform === 'win32';
  const localBin = path.resolve(__dirname, '..', 'node_modules', '.bin', isWin ? 'hyperframes.cmd' : 'hyperframes');
  if (fs.existsSync(localBin)) {
    return isWin ? { bin: 'cmd.exe', prefix: ['/d', '/c', localBin] } : { bin: localBin, prefix: [] };
  }
  const globalCmd = isWin ? 'hyperframes.cmd' : 'hyperframes';
  const probe = isWin
    ? spawnSync('cmd.exe', ['/d', '/c', globalCmd, '--version'], { windowsHide: true, encoding: 'utf8', timeout: 8000 })
    : spawnSync(globalCmd, ['--version'], { windowsHide: true, encoding: 'utf8', timeout: 8000 });
  if (probe.status === 0) {
    return isWin ? { bin: 'cmd.exe', prefix: ['/d', '/c', globalCmd] } : { bin: globalCmd, prefix: [] };
  }
  return isWin
    ? { bin: 'cmd.exe', prefix: ['/d', '/c', 'npx.cmd', '--yes', 'hyperframes'] }
    : { bin: 'npx', prefix: ['--yes', 'hyperframes'] };
}

const SCENE_DECOMPOSER_PY = path.join(__dirname, 'scene_decomposer.py');
const GEMINI_STORYBOARD_PY = path.join(__dirname, 'gemini_storyboard.py');

function findDecomposerPython() {
  const candidates = process.platform === 'win32'
    ? [['py', ['-3']], ['python', []], ['python3', []], ['C:\\Python313\\python.exe', []]]
    : [['python3', []], ['python', []]];
  for (const [cmd, prefix] of candidates) {
    try {
      if (path.isAbsolute(cmd) && !fs.existsSync(cmd)) continue;
      const res = spawnSync(cmd, [...prefix, '-c', 'import PIL, cv2, numpy; print("ok")'], {
        windowsHide: true,
        encoding: 'utf8',
        timeout: 8000,
      });
      if (res.status === 0 && String(res.stdout || '').includes('ok')) {
        return { cmd, prefix };
      }
    } catch (_) {}
  }
  return null;
}

function runGeminiStoryboard(srcImagePath, themeName = '', log = () => {}) {
  if (!srcImagePath || !fs.existsSync(srcImagePath) || !fs.existsSync(GEMINI_STORYBOARD_PY)) return null;
  const py = findDecomposerPython();
  if (!py) return null;
  const res = spawnSync(
    py.cmd,
    [...py.prefix, GEMINI_STORYBOARD_PY, srcImagePath, '--name', String(themeName || '')],
    { windowsHide: true, encoding: 'utf8', timeout: 300000 }
  );
  if (res.status !== 0 || !res.stdout) {
    log(`gemini_storyboard failed: ${String(res.stderr || res.stdout || '').trim().slice(0, 300)}`);
    return null;
  }
  try {
    const line = String(res.stdout).trim().split(/\r?\n/).filter(Boolean).pop();
    const parsed = JSON.parse(line);
    if (parsed && parsed.ok) {
      log(`gemini_storyboard (${parsed.model}): mood=${parsed.mood}, mode=${parsed.motionMode || 'progressive'}, beats=${(parsed.continuationScript && Array.isArray(parsed.continuationScript.beats)) ? parsed.continuationScript.beats.length : 0}`);
      return parsed;
    }
  } catch (_) {}
  return null;
}


const STORYBOARDS_DIR = path.join(__dirname, '..', 'themes', 'assets', 'storyboards');

function isValidSavedStoryboard(parsed) {
  if (!parsed || typeof parsed !== 'object') return false;
  if (parsed.ok === false) return false;
  if (parsed.stagesValid !== true) return false;
  if (!parsed.stages || typeof parsed.stages !== 'object') return false;
  return Boolean(parsed.continuationScript || parsed.videoMotionPrompt || parsed.stages.stage5_loopScriptInference);
}

function loadSavedStoryboard(srcImagePath, themeName, scene, log = () => {}) {
  // Reuse the validated storyboard JSON already on disk
  // (themes/assets/storyboards/<slug>.json, written by Stages 1-5).
  // Never re-analyse an image that already has a good script: fresh
  // analysis is the flaky path (Gemini retries, then the 60s agy -p
  // fallback) and is what produced wrong motion.
  let slug = '';
  try {
    slug = slugifyTheme(themeName || scene || '', scene || '');
  } catch (_) {}
  if (!slug) {
    try { slug = path.basename(srcImagePath, path.extname(srcImagePath || '')); } catch (_) {}
  }
  if (!slug) return null;
  const candidates = [path.join(STORYBOARDS_DIR, `${slug}.json`), path.join(STORYBOARDS_DIR, `${slug}_storyboard.json`)];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (isValidSavedStoryboard(parsed)) {
        const beats = (parsed.continuationScript && Array.isArray(parsed.continuationScript.beats))
          ? parsed.continuationScript.beats.length : 0;
        log(`reusing saved storyboard ${path.basename(file)} (model=${parsed.model || 'unknown'}, beats=${beats})`);
        return parsed;
      }
      log(`saved storyboard ${path.basename(file)} invalid (stagesValid=${parsed && parsed.stagesValid}), re-analysing`);
    } catch (e) {
      log(`saved storyboard ${path.basename(file)} unreadable (${String((e && e.message) || e).slice(0, 120)}), re-analysing`);
    }
  }
  return null;
}

function resolveStoryboard(srcImagePath, themeName, scene, log = () => {}, skipStoryboard = false) {
  if (skipStoryboard) return null;
  const saved = loadSavedStoryboard(srcImagePath, themeName, scene, log);
  if (saved) return saved;
  return runGeminiStoryboard(srcImagePath, themeName, log);
}

function runSceneDecomposer(srcImagePath, assetsDir, width, height, log = () => {}) {
  if (!fs.existsSync(SCENE_DECOMPOSER_PY)) return null;
  const py = findDecomposerPython();
  if (!py) {
    log('scene_decomposer skipped: Python (PIL/cv2/numpy) not found');
    return null;
  }
  fs.mkdirSync(assetsDir, { recursive: true });
  const res = spawnSync(
    py.cmd,
    [...py.prefix, SCENE_DECOMPOSER_PY, srcImagePath, assetsDir, '--width', String(width), '--height', String(height)],
    { windowsHide: true, encoding: 'utf8', timeout: 30000 }
  );
  if (res.status !== 0) {
    log(`scene_decomposer warning: ${String(res.stderr || res.stdout || '').trim().slice(0, 220)}`);
    return null;
  }
  try {
    const line = String(res.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop();
    const parsed = JSON.parse(line);
    if (parsed && parsed.ok) return parsed;
  } catch (_) {}
  const metaPath = path.join(assetsDir, 'scene_meta.json');
  if (fs.existsSync(metaPath)) {
    try {
      return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch (_) {}
  }
  return null;
}

function resolveVisualProfile({ scene, name, concept, videoMotionPrompt, hasSourceImage }) {
  const n = String(name || '').toLowerCase();
  if (!hasSourceImage) {
    if (n.includes('midnight') || n.includes('obsidian')) return 'procedural_obsidian';
    if (n.includes('codex')) return 'procedural_codex';
    if (n.includes('claude')) return 'procedural_claude';
    return 'procedural_ambient';
  }
  if (n.includes('celestial eclipse') || scene === 'eclipse') return 'eclipse';
  if (n.includes('luminous grotto') || scene === 'grotto') return 'grotto';
  if (n.includes('pixel kaiju')) return 'kaiju_pixel';
  if (n.includes('kaiju crimson')) return 'kaiju_crimson';
  if (n.includes('phantom voltage') || scene === 'electric') return 'electric';
  if (n.includes('wlop')) return 'wlop_cosmic';
  if (scene === 'kaiju') return 'kaiju_crimson';

  const promptText = `${concept || ''} ${videoMotionPrompt || ''}`.toLowerCase();
  if (/(eclipse|corona|orbit|ring)/.test(promptText)) return 'eclipse';
  if (/(grotto|sunbeam|shaft|bioluminescen|fern|cave)/.test(promptText)) return 'grotto';
  if (/(lightning|electric|voltage|thunder|bolt)/.test(promptText)) return 'electric';
  if (/(kaiju|ember|lava|dorsal|explosion)/.test(promptText)) return 'kaiju_crimson';
  if (/(violin|city light|starlight|cosmic|snow|aurora)/.test(promptText)) return 'wlop_cosmic';
  return scene || 'ambient';
}

function parsePromptEffects(videoMotionPrompt, scene, beats = []) {
  const beatText = Array.isArray(beats)
    ? beats.map((b) => [b.subjectAction, b.environmentReaction, ...(Array.isArray(b.vfxCues) ? b.vfxCues : [])].join(' ')).join(' ')
    : '';
  const p = `${String(videoMotionPrompt || '')} ${beatText}`.toLowerCase();
  return {
    snow: /(snow|crystal|flake)/.test(p),
    stars: /(star|twinkle|bokeh|constellation|sparkle|city light)/.test(p) || scene === 'cosmic',
    embers: /(ember|ash|fire|spark|flame|molten)/.test(p) || scene === 'kaiju',
    water: /(water|ripple|stream|ocean|sea|wave|rain)/.test(p) || scene === 'water',
    sunbeams: /(sunbeam|sunlit|shaft|ray|beam)/.test(p) || scene === 'grotto',
    lightning: /(lightning|electric|bolt|crackl|surge)/.test(p) || scene === 'electric',
    smoke: /(smoke|mist|fog|cloud|billow)/.test(p),
    wind: /(wind|breeze|sway|hair|ribbon|petal|leaf|leaves)/.test(p),
  };
}

function buildHyperframesHtml({
  scene,
  slug = '',
  name = '',
  concept = '',
  videoMotionPrompt = '',
  primary,
  secondary,
  overlayRgb = '10, 16, 28',
  hasSourceImage = true,
  bgFile = 'assets/bg.webp',
  fgFile = '',
  sceneMeta = null,
  keyframeFiles = [],
  duration = 6,
  width = 3840,
  height = 2160,
}) {
  const profile = resolveVisualProfile({ scene, name, concept, videoMotionPrompt, hasSourceImage });
  const metaObj = (sceneMeta && typeof sceneMeta === 'object') ? sceneMeta : {};
  const cs = (metaObj.continuationScript && typeof metaObj.continuationScript === 'object') ? metaObj.continuationScript : null;
  const sbBeats = (cs && Array.isArray(cs.beats)) ? cs.beats : [];
  const motionMode = String((cs && cs.motionMode) || metaObj.motionMode || 'ambient').toLowerCase();
  const fx = parsePromptEffects(videoMotionPrompt, scene, sbBeats);
  const metaMood = String(metaObj.mood || '').trim() || (
    profile === 'kaiju_crimson' ? 'crimson_action'
      : profile === 'wlop_cosmic' ? 'cosmic_ethereal'
      : profile === 'electric' ? 'neon_electric'
      : profile === 'grotto' ? 'bioluminescent'
      : profile === 'eclipse' ? 'solar_eclipse'
      : profile === 'kaiju_pixel' ? 'pixel_retro'
      : 'cinematic_ambient'
  );
  const defaultHotspots = [
    { x_norm: 0.48, y_norm: 0.34, radius_norm: 0.12, r: 255, g: 180, b: 120 },
    { x_norm: 0.32, y_norm: 0.52, radius_norm: 0.10, r: 160, g: 210, b: 255 },
    { x_norm: 0.68, y_norm: 0.58, radius_norm: 0.10, r: 255, g: 140, b: 190 },
  ];
  const effPrimary = primary || (metaObj.palette && metaObj.palette.primary) || '#38bdf8';
  const effSecondary = secondary || (metaObj.palette && metaObj.palette.secondary) || '#e2e8f0';
  const parseHexRgbTuple = (hex, fallback) => {
    const s = String(hex || '').replace('#', '').trim();
    const full = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
    if (!/^[0-9a-f]{6}$/i.test(full)) return fallback;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  };
  const [priR, priG, priB] = parseHexRgbTuple(effPrimary, [56, 189, 248]);
  const rawHotspots = Array.isArray(metaObj.hotspots) && metaObj.hotspots.length > 0
    ? metaObj.hotspots
    : defaultHotspots;
  const metaHotspots = rawHotspots.map((hs) => {
    const hasNorm = typeof hs.x_norm === 'number' && typeof hs.y_norm === 'number';
    const xNorm = Number.isFinite(Number(hs.x_norm)) ? Number(hs.x_norm) : (Number.isFinite(Number(hs.x)) ? Number(hs.x) : 0.5);
    const yNorm = Number.isFinite(Number(hs.y_norm)) ? Number(hs.y_norm) : (Number.isFinite(Number(hs.y)) ? Number(hs.y) : 0.45);
    const radNorm = Number.isFinite(Number(hs.radius_norm))
      ? Number(hs.radius_norm)
      : (Number.isFinite(Number(hs.r)) && hs.r <= 1.0 ? Math.max(0.05, Number(hs.r)) : 0.14);
    const red = hasNorm && Number.isFinite(Number(hs.r)) ? Math.round(Number(hs.r)) : priR;
    const green = Number.isFinite(Number(hs.g)) ? Math.round(Number(hs.g)) : priG;
    const blue = Number.isFinite(Number(hs.b)) ? Math.round(Number(hs.b)) : priB;
    return { x_norm: xNorm, y_norm: yNorm, radius_norm: radNorm, r: red, g: green, b: blue };
  });

  const safeProfile = JSON.stringify(profile);
  const safeSlug = JSON.stringify(String(slug || profile || 'wallpaper'));
  const safeMood = JSON.stringify(metaMood);
  const safeHotspots = JSON.stringify(metaHotspots);
  const safeScene = JSON.stringify(scene || 'ambient');
  const safePri = JSON.stringify(effPrimary);
  const safeSec = JSON.stringify(effSecondary);
  const safeOverlayRgb = JSON.stringify(overlayRgb || '10, 16, 28');
  const safeFx = JSON.stringify(fx);
  const safeBgFile = JSON.stringify(bgFile || 'assets/bg.webp');
  const safeFgFile = JSON.stringify(fgFile || '');
  const safeKfs = JSON.stringify(Array.isArray(keyframeFiles) ? keyframeFiles : []);
  const safeHasImg = JSON.stringify(Boolean(hasSourceImage));
  const safeBeats = JSON.stringify(sbBeats);
  const safeMotionMode = JSON.stringify(motionMode);
  const safeIsPixelSb = JSON.stringify(Boolean(metaObj.isPixelArt));
  const hfPlan = (metaObj.hyperframesPlan && typeof metaObj.hyperframesPlan === 'object')
    ? metaObj.hyperframesPlan
    : ((cs && cs.hyperframesPlan && typeof cs.hyperframesPlan === 'object') ? cs.hyperframesPlan : {});
  const safeHfPlan = JSON.stringify({
    depthLayers: Array.isArray(hfPlan.depthLayers) ? hfPlan.depthLayers : [],
    focalMotionZones: Array.isArray(hfPlan.focalMotionZones) ? hfPlan.focalMotionZones : [],
    cameraTrajectory: (hfPlan.cameraTrajectory && typeof hfPlan.cameraTrajectory === 'object') ? hfPlan.cameraTrajectory : { type: 'slow_push_orbit', zoomRange: [1.0, 1.03], panX: 0.003, panY: 0.002, tiltDeg: 0.4 },
    lightingCues: (hfPlan.lightingCues && typeof hfPlan.lightingCues === 'object') ? hfPlan.lightingCues : { keyLightOrigin: { x: 0.5, y: 0.45 }, rimColor: effSecondary, sweepType: 'light_sweep', intensity: 0.6 },
    registryPresets: Array.isArray(hfPlan.registryPresets) ? hfPlan.registryPresets : [],
  });
  const safeSubjectAnchor = JSON.stringify(
    (metaObj.subjectAnchor && typeof metaObj.subjectAnchor === 'object')
      ? metaObj.subjectAnchor
      : { x: 0.5, y: 0.55 }
  );
  const safeVfxEffects = JSON.stringify(
    (metaObj.vfxEffects && typeof metaObj.vfxEffects === 'object')
      ? metaObj.vfxEffects
      : ((cs && cs.hyperframes && cs.hyperframes.vfxEffects) ? cs.hyperframes.vfxEffects : {})
  );
  const dur = Number(duration) > 0 ? Number(duration) : 6;
  const presets = Array.isArray(hfPlan.registryPresets) ? hfPlan.registryPresets : [];
  const rimCol = (hfPlan.lightingCues && hfPlan.lightingCues.rimColor) ? hfPlan.lightingCues.rimColor : effSecondary;

  return `<!doctype html>
<html lang="en"
  data-composition-variables='${JSON.stringify([
    { id: 'primaryColor', type: 'color', label: 'Primary Color', default: effPrimary },
    { id: 'secondaryColor', type: 'color', label: 'Secondary Color', default: effSecondary },
    { id: 'rimColor', type: 'color', label: 'Rim Light Color', default: rimCol },
    { id: 'mood', type: 'string', label: 'Mood', default: metaMood },
  ]).replace(/'/g, '&#39;')}'
>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root {
        --primaryColor: ${effPrimary};
        --secondaryColor: ${effSecondary};
        --rimColor: ${rimCol};
        --light-x: 0.25;
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body {
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: ${hasSourceImage ? '#050811' : '#060913'};
      }
      #root {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: hidden;
        perspective: 1600px;
        transform-style: preserve-3d;
      }
      .hf-plane {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        will-change: transform, opacity;
      }
      #backdrop-img, #hero-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        user-select: none;
        ${Boolean(metaObj.isPixelArt) || profile === 'kaiju_pixel' || profile === 'kaiju_crimson' ? 'image-rendering: pixelated;' : ''}
      }
      #layer-midground-atm {
        mix-blend-mode: screen;
        opacity: 0.45;
        background: radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--rimColor) 28%, transparent), transparent 68%);
      }
      #layer-lighting-sweep {
        mix-blend-mode: screen;
        opacity: 0.38;
        background: linear-gradient(112deg, transparent calc(var(--light-x) * 100% - 18%), color-mix(in srgb, var(--rimColor) 32%, transparent) calc(var(--light-x) * 100%), transparent calc(var(--light-x) * 100% + 18%));
      }
      #bg-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
      }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${dur}"
      data-width="${width}"
      data-height="${height}"
    >
      <div id="layer-backdrop" class="clip hf-plane" data-start="0" data-duration="${dur}" data-track-index="0" data-track-kind="graphics" data-layout-allow-overflow>
        ${hasSourceImage ? `<img id="backdrop-img" src="${bgFile}" alt="backdrop" data-layout-allow-overflow />` : ''}
      </div>
      <div id="layer-midground-atm" class="clip hf-plane" data-start="0" data-duration="${dur}" data-track-index="1" data-track-kind="graphics" data-layout-allow-overlap></div>
      ${fgFile ? `<div id="layer-hero" class="clip hf-plane" data-start="0" data-duration="${dur}" data-track-index="2" data-track-kind="graphics" data-layout-allow-overflow data-layout-allow-overlap>
        <img id="hero-img" src="${fgFile}" alt="hero" data-layout-allow-overflow />
      </div>` : ''}
      <div id="layer-lighting-sweep" class="clip hf-plane" data-start="0" data-duration="${dur}" data-track-index="${fgFile ? 3 : 2}" data-track-kind="graphics" data-layout-allow-overlap></div>
      <div id="stage-clip" class="clip hf-plane" data-start="0" data-duration="${dur}" data-track-index="${fgFile ? 4 : 3}" data-track-kind="graphics" data-presets="${presets.join(',')}" data-layout-allow-overflow data-layout-allow-overlap>
        <canvas id="bg-canvas" data-layout-allow-overflow width="${width}" height="${height}"></canvas>
      </div>
    </div>
    <script>
      (function () {
        const BASE_W = ${width};
        const BASE_H = ${height};
        let W = BASE_W;
        let H = BASE_H;
        const DUR = ${dur};
        const SLUG = ${safeSlug};
        const PROFILE = ${safeProfile};
        const MOOD = ${safeMood};
        const HOTSPOTS = ${safeHotspots};
        const SCENE = ${safeScene};
        const PRI = ${safePri};
        const SEC = ${safeSec};
        const OVERLAY_RGB = ${safeOverlayRgb};
        const FX = ${safeFx};
        const BG_FILE = ${safeBgFile};
        const FG_FILE = ${safeFgFile};
        const KF_FILES = ${safeKfs};
        const HAS_IMG = ${safeHasImg};
        const STORYBOARD_BEATS = ${safeBeats};
        const MOTION_MODE = ${safeMotionMode};
        const SB_IS_PIXEL = ${safeIsPixelSb};
        const HF_PLAN = ${safeHfPlan};
        const SUBJECT_ANCHOR = ${safeSubjectAnchor};
        const VFX_EFFECTS = ${safeVfxEffects};
        const PRESET_SET = new Set(Array.isArray(HF_PLAN.registryPresets) ? HF_PLAN.registryPresets : []);
        const backdropEl = document.getElementById('layer-backdrop');
        const midgroundEl = document.getElementById('layer-midground-atm');
        const heroEl = document.getElementById('layer-hero');
        const lightSweepEl = document.getElementById('layer-lighting-sweep');

        function hexToRgba(hex, alpha) {
          const s = String(hex || '').replace('#', '').trim();
          const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s;
          if (!/^[0-9a-f]{6}$/i.test(full)) return 'rgba(56, 189, 248, ' + alpha + ')';
          const r = parseInt(full.slice(0, 2), 16);
          const g = parseInt(full.slice(2, 4), 16);
          const b = parseInt(full.slice(4, 6), 16);
          return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
        }

        function smoothstep(x) {
          const c = Math.max(0, Math.min(1, x));
          return c * c * (3 - 2 * c);
        }

        function mulberry32(seed) {
          let a = seed >>> 0;
          return function () {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
        }

        const rand = mulberry32((PROFILE + ':' + SCENE).split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 1337));

        // Pre-seeded deterministic data
        const particles = Array.from({ length: 76 }, (_, i) => ({
          x: rand(),
          y: rand(),
          r: 1.4 + rand() * 3.2,
          speedX: (rand() < 0.5 ? -1 : 1) * (1 + Math.floor(rand() * 2)),
          speedY: (FX.snow || SCENE === 'water') ? (1 + Math.floor(rand() * 2)) : -(1 + Math.floor(rand() * 2)),
          phase: rand() * Math.PI * 2,
          freq: 1 + Math.floor(rand() * 2),
          useSec: i % 2 === 1,
          isWhite: i % 4 === 0,
        }));

        // Eclipse dust grains on tilted orbital ellipses matching celestial_eclipse.webp (-12.6 deg)
        const eclipseDust = Array.from({ length: 110 }, (_, i) => ({
          rxNorm: 0.28 + rand() * 0.34,
          ryNorm: 0.075 + rand() * 0.13,
          rot: -0.22 + (rand() - 0.5) * 0.06,
          phase: rand() * Math.PI * 2,
          dir: i % 5 === 0 ? -1 : 1,
          size: 1.0 + rand() * 1.8,
          alpha: 0.35 + rand() * 0.55,
        }));

        // Comic lightning bolts radiating outward from Gengar's silhouette (51%, 48%) into the yellow sky
        const electricBolts = Array.from({ length: 14 }, (_, i) => {
          const baseAngles = [-2.75, -2.42, -2.08, -1.72, -1.35, -0.96, -0.58, -0.24, -2.92, -0.10, -2.25, -0.78, -1.55, -1.15];
          const ang = baseAngles[i % baseAngles.length] + (rand() - 0.5) * 0.14;
          const r0 = (155 + rand() * 70) / 1920;
          const len = (180 + rand() * 290) / 1920;
          const cx = 0.51, cy = 0.48;
          const x0 = cx + Math.cos(ang) * r0;
          const y0 = cy + Math.sin(ang) * r0 * 1.52;
          const segs = 6 + Math.floor(rand() * 4);
          const pts = [{ x: x0, y: y0 }];
          const ux = Math.cos(ang), uy = Math.sin(ang);
          const nx = -uy, ny = ux;
          for (let s = 1; s <= segs; s++) {
            const jit = s < segs ? ((rand() - 0.5) * 46) / 1920 : 0;
            pts.push({
              x: x0 + ux * (len / segs) * s + nx * jit,
              y: y0 + (uy * (len / segs) * s + ny * jit) * (16 / 9),
            });
          }
          const colMode = i % 3; // 0: white+pink, 1: white+cyan, 2: white+navy
          return { pts, peak: (i + 0.35) / 14, width: 0.042 + rand() * 0.025, colMode };
        });

        // WLOP city-light twinkle points along Earth horizon arc & continents
        const wlopTwinkles = Array.from({ length: 48 }, (_, i) => {
          let x, y;
          if (i < 24) {
            const u = rand();
            x = (0.08 + u * 0.46) + (rand() - 0.5) * 0.036;
            y = (0.64 - u * 0.46) + (rand() - 0.5) * 0.05;
          } else {
            x = 0.04 + rand() * 0.92;
            y = 0.08 + rand() * 0.84;
          }
          return { x, y, r: 2.2 + rand() * 4.5, phase: rand() * Math.PI * 2, gold: i % 4 !== 0 };
        });

        // Kaiju Crimson building window / neon sign flickers (left x:0..26%, right x:74%..100%)
        const neonWindows = Array.from({ length: 28 }, (_, i) => {
          const leftSide = i % 2 === 0;
          const x = leftSide ? (0.02 + rand() * 0.22) : (0.76 + rand() * 0.22);
          const y = 0.30 + rand() * 0.52;
          return {
            x,
            y,
            w: (12 + Math.floor(rand() * 20)) / 1920,
            h: (8 + Math.floor(rand() * 14)) / 1080,
            phase: rand() * Math.PI * 2,
            col: i % 3 === 0 ? '#fbbf24' : (i % 3 === 1 ? '#fb7850' : '#f472b6'),
          };
        });

        // Pixel Kaiju explosion & dorsal embers
        const kaijuSparks = Array.from({ length: 56 }, (_, i) => ({
          x0: 0.31 + rand() * 0.22,
          y0: 0.70 + rand() * 0.14,
          vx: (rand() - 0.45) * 0.14,
          vy: -(0.18 + rand() * 0.32),
          sz: 4 + Math.floor(rand() * 6),
          phase: rand(),
          col: i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#fde047' : '#fb923c'),
        }));

        const canvas = document.getElementById('bg-canvas');
        const ctx = canvas.getContext('2d');

        // Offscreen buffer for deterministic wave/smoke strip displacement
        const waveCanvas = document.createElement('canvas');
        waveCanvas.width = W;
        waveCanvas.height = H;
        const waveCtx = waveCanvas.getContext('2d');

        const imgs = [];
        let bgImg = null;
        let fgImg = null;
        let loadedCount = 0;
        const filesToLoad = HAS_IMG ? [BG_FILE, ...(FG_FILE ? [FG_FILE] : []), ...KF_FILES] : [];
        const totalToLoad = filesToLoad.length;
        function notifyParentReady() {
          if (window.parent && window.parent !== window) {
            try { window.parent.postMessage({ type: 'hf-ready', slug: SLUG, duration: DUR }, '*'); } catch (_) {}
          }
        }
        const readyPromise = new Promise((resolve) => {
          if (totalToLoad === 0) {
            renderAt(0);
            notifyParentReady();
            resolve();
            return;
          }
          filesToLoad.forEach((src, idx) => {
            const im = new Image();
            imgs[idx] = im;
            if (idx === 0) bgImg = im;
            else if (FG_FILE && idx === 1) fgImg = im;
            im.onload = () => {
              loadedCount++;
              if (loadedCount === totalToLoad) {
                renderAt(0);
                notifyParentReady();
                resolve();
              }
            };
            im.onerror = () => {
              loadedCount++;
              if (loadedCount === totalToLoad) {
                renderAt(0);
                notifyParentReady();
                resolve();
              }
            };
            im.src = src;
          });
        });

        function syncCanvasSize() {
          const vw = window.innerWidth || BASE_W;
          const vh = window.innerHeight || BASE_H;
          if (vw > 0 && vh > 0) {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const nextW = Math.min(BASE_W, Math.max(320, Math.round(vw * dpr)));
            const nextH = Math.min(BASE_H, Math.max(180, Math.round(vh * dpr)));
            if (canvas.width !== nextW || canvas.height !== nextH) {
              canvas.width = nextW;
              canvas.height = nextH;
            }
            if (waveCanvas.width !== nextW || waveCanvas.height !== nextH) {
              waveCanvas.width = nextW;
              waveCanvas.height = nextH;
            }
            W = nextW;
            H = nextH;
          }
        }

        function drawImageCover(targetCtx, img, scale, dx, dy, alpha, pixelArt) {
          if (!img || !img.complete || !img.naturalWidth) return;
          targetCtx.save();
          targetCtx.globalAlpha = alpha;
          targetCtx.imageSmoothingEnabled = !pixelArt;
          const iw = img.naturalWidth || W;
          const ih = img.naturalHeight || H;
          const baseScale = Math.max(W / iw, H / ih) * scale;
          const dw = iw * baseScale;
          const dh = ih * baseScale;
          targetCtx.drawImage(img, (W - dw) * 0.5 + dx, (H - dh) * 0.5 + dy, dw, dh);
          targetCtx.restore();
        }

        function drawFgCover(targetCtx, img, scaleX, scaleY, dx, dy, alpha, pixelArt) {
          if (!img || !img.complete || !img.naturalWidth) return;
          targetCtx.save();
          targetCtx.globalAlpha = alpha;
          targetCtx.imageSmoothingEnabled = !pixelArt;
          const iw = img.naturalWidth || W;
          const ih = img.naturalHeight || H;
          const baseScale = Math.max(W / iw, H / ih);
          const dw = iw * baseScale * scaleX;
          const dh = ih * baseScale * scaleY;
          // Anchor near lower-center (85% H) so breathing/anticipation rises naturally from ground
          const ax = W * 0.5 + dx;
          const ay = H * 0.85 + dy;
          targetCtx.drawImage(img, ax - dw * 0.5, ay - dh * 0.85, dw, dh);
          targetCtx.restore();
        }

        function drawWaveBand(yStartPx, yEndPx, ampX, freqY, speedCycles, ang) {
          waveCtx.clearRect(0, 0, W, H);
          waveCtx.drawImage(canvas, 0, 0);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          const step = 2;
          for (let y = yStartPx; y < yEndPx; y += step) {
            const normY = (y - yStartPx) / Math.max(1, yEndPx - yStartPx);
            const env = Math.sin(normY * Math.PI);
            const shift = Math.sin(y * freqY + ang * speedCycles) * ampX * env;
            ctx.drawImage(waveCanvas, 0, y, W, step, shift, y, W, step);
          }
          ctx.restore();
        }

        function drawStar4(x, y, size, color) {
          ctx.save();
          ctx.translate(x, y);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(0, -size);
          ctx.quadraticCurveTo(size * 0.14, -size * 0.14, size, 0);
          ctx.quadraticCurveTo(size * 0.14, size * 0.14, 0, size);
          ctx.quadraticCurveTo(-size * 0.14, size * 0.14, -size, 0);
          ctx.quadraticCurveTo(-size * 0.14, -size * 0.14, 0, -size);
          ctx.fill();
          ctx.restore();
        }

        function renderProcedural(t, ang, s1, c1, S) {
          // Deep dark backdrop derived from theme overlayRgb
          ctx.fillStyle = 'rgb(' + OVERLAY_RGB + ')';
          ctx.fillRect(0, 0, W, H);
          const darkWash = ctx.createLinearGradient(0, 0, W, H);
          darkWash.addColorStop(0, 'rgba(6, 9, 16, 0.72)');
          darkWash.addColorStop(0.5, 'rgba(8, 12, 22, 0.58)');
          darkWash.addColorStop(1, 'rgba(4, 6, 12, 0.82)');
          ctx.fillStyle = darkWash;
          ctx.fillRect(0, 0, W, H);

          // Soft drifting ambient nebula/glow orbs
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const orbs = [
            { cx: 0.28 + 0.04 * s1, cy: 0.34 + 0.03 * c1, r: 520 * S, col: PRI, a: 0.16 },
            { cx: 0.74 - 0.04 * s1, cy: 0.66 - 0.03 * c1, r: 580 * S, col: SEC, a: 0.12 },
            { cx: 0.50 + 0.03 * c1, cy: 0.50 + 0.02 * s1, r: 420 * S, col: PRI, a: 0.09 },
          ];
          for (const o of orbs) {
            const g = ctx.createRadialGradient(o.cx * W, o.cy * H, 20 * S, o.cx * W, o.cy * H, o.r);
            g.addColorStop(0, hexToRgba(o.col, o.a));
            g.addColorStop(0.55, hexToRgba(o.col, o.a * 0.35));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
          }

          if (PROFILE === 'procedural_codex') {
            // Concentric telemetry arcs + subtle precision grid
            ctx.strokeStyle = hexToRgba(PRI, 0.10);
            ctx.lineWidth = Math.max(1, S);
            const grid = 80 * S;
            for (let gx = 0; gx < W; gx += grid) {
              ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
            }
            for (let gy = 0; gy < H; gy += grid) {
              ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
            }
            ctx.save();
            ctx.translate(W * 0.5, H * 0.5);
            [240 * S, 380 * S, 520 * S].forEach((rad, idx) => {
              ctx.save();
              ctx.rotate(ang * (idx % 2 === 0 ? 1 : -1) * 0.5);
              ctx.strokeStyle = hexToRgba(idx === 1 ? SEC : PRI, 0.18);
              ctx.lineWidth = 1.5 * S;
              ctx.setLineDash([28 * S, 18 * S, 8 * S, 18 * S]);
              ctx.beginPath();
              ctx.arc(0, 0, rad, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            });
            ctx.restore();
          } else if (PROFILE === 'procedural_claude') {
            // Warm editorial silk light ribbons
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              const yBase = H * (0.32 + i * 0.18);
              const xStep = Math.max(20, 60 * S);
              for (let x = 0; x <= W; x += xStep) {
                const y = yBase + Math.sin((x / S) * 0.003 + ang + i * 1.4) * 55 * S;
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.strokeStyle = hexToRgba(i % 2 === 0 ? PRI : SEC, 0.15);
              ctx.lineWidth = (42 - i * 10) * S;
              ctx.stroke();
            }
          } else {
            // Midnight Obsidian: subtle orbital arc + constellation dots
            ctx.save();
            ctx.translate(W * 0.5, H * 0.48);
            ctx.rotate(-0.22);
            ctx.strokeStyle = hexToRgba(PRI, 0.16);
            ctx.lineWidth = 1.5 * S;
            ctx.beginPath();
            ctx.ellipse(0, 0, 560 * S, 170 * S, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Subtle floating particles (integer-cycle seamless wrap)
          for (const p of particles.slice(0, 42)) {
            const px = (((p.x + p.speedX * t) % 1) + 1) % 1 * W;
            const py = (((p.y + p.speedY * t) % 1) + 1) % 1 * H;
            const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(ang * 2 + p.phase));
            ctx.fillStyle = hexToRgba(p.useSec ? SEC : PRI, 0.45 * tw);
            ctx.beginPath();
            ctx.arc(px, py, p.r * 0.8 * S, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const fxState = {
          bgScale: 1.0,
          bgX: 0,
          bgY: 0,
          fgScale: 1.0,
          fgScaleY: 1.0,
          fgX: 0,
          fgY: 0,
          swayDeg: 0,
          tiltDeg: 0,
          lightX: 0.15,
          charge: 0,
          climax: 0,
          shake: 0,
          bloom: 0,
          beamLen: 0,
          ringExpand: 0,
        };

        let tl = null;
        if (typeof gsap !== 'undefined') {
          tl = gsap.timeline({ paused: true });
          const isProgressive = MOTION_MODE === 'progressive';
          const camTraj = (HF_PLAN && HF_PLAN.cameraTrajectory) ? HF_PLAN.cameraTrajectory : {};
          const maxTilt = Number(camTraj.tiltDeg || 0.4);
          if (Array.isArray(STORYBOARD_BEATS) && STORYBOARD_BEATS.length > 0) {
            const hasStructuredBeats = STORYBOARD_BEATS.some((b) => b && b.camera && b.fgMotion && b.vfx);
            if (hasStructuredBeats) {
              STORYBOARD_BEATS.forEach((b, idx) => {
                const rawStart = Math.max(0, Math.min(1, Number(b.tStart ?? (idx / STORYBOARD_BEATS.length))));
                const rawEnd = Math.max(rawStart + 0.05, Math.min(1, Number(b.tEnd ?? ((idx + 1) / STORYBOARD_BEATS.length))));
                const tStart = rawStart * DUR;
                const tEnd = rawEnd * DUR;
                const beatDur = Math.max(0.08, tEnd - tStart - 0.002);
                const cam = b.camera || {};
                const fgm = b.fgMotion || {};
                const vfx = b.vfx || {};
                const isLast = idx === STORYBOARD_BEATS.length - 1;
                const targetZoom = Math.max(1.0, Math.min(1.08, Number(cam.zoom ?? (1.0 + Number(b.zoomDelta || 0)))));
                const targetFgScale = Math.max(1.0, Math.min(1.06, Number(fgm.scale ?? 1.0)));
                tl.to(fxState, {
                  overwrite: 'auto',
                  bgScale: isLast ? 1.0 : targetZoom,
                  bgX: isLast ? 0 : Number(cam.panX || 0),
                  bgY: isLast ? 0 : Number(cam.panY || 0),
                  fgScale: isLast ? 1.0 : targetFgScale,
                  fgScaleY: isLast ? 1.0 : targetFgScale,
                  fgX: isLast ? 0 : Number(fgm.shiftX || 0),
                  fgY: isLast ? 0 : Number(fgm.shiftY || 0),
                  swayDeg: isLast ? 0 : Number(fgm.swayDeg || 0),
                  tiltDeg: isLast ? 0 : (idx % 2 === 0 ? maxTilt : -maxTilt * 0.6),
                  lightX: isLast ? 0.15 : Math.min(0.92, 0.18 + rawEnd * 0.72),
                  charge: Number(vfx.charge ?? (isLast ? 0 : 0.5)),
                  climax: Number(vfx.climax ?? (isLast ? 0 : 0.4)),
                  shake: Number(cam.shake ?? 0),
                  bloom: Number(vfx.bloom ?? (isLast ? 0 : 0.35)),
                  beamLen: Number(vfx.beamLen ?? 0),
                  ringExpand: Number(vfx.ringExpand ?? 0),
                  duration: beatDur,
                  ease: String(b.ease || (isLast ? 'power2.inOut' : 'sine.inOut')),
                }, tStart);
              });
            } else {
              // Legacy keyword-driven beat fallback
              let accBgScale = 1.0, accBgX = 0, accBgY = 0;
              let accFgScale = 1.0, accFgX = 0, accFgY = 0;
              STORYBOARD_BEATS.forEach((b, idx) => {
                const rawStart = Math.max(0, Math.min(1, Number(b.tStart ?? (idx / STORYBOARD_BEATS.length))));
                const rawEnd = Math.max(rawStart + 0.05, Math.min(1, Number(b.tEnd ?? ((idx + 1) / STORYBOARD_BEATS.length))));
                const tStart = rawStart * (DUR * 0.90);
                const tEnd = rawEnd * (DUR * 0.90);
                const beatDur = Math.max(0.08, tEnd - tStart);
                const text = [b.cameraMove, b.subjectAction, b.environmentReaction, ...(b.vfxCues || [])].join(' ').toLowerCase();

                const isZoomIn = /(push|zoom in|dolly in|close|approach)/.test(text);
                const isZoomOut = /(pull|zoom out|widen|reveal)/.test(text);
                const isPanLeft = /(pan left|track left|left)/.test(text);
                const isPanRight = /(pan right|track right|right)/.test(text);
                const isTiltUp = /(tilt up|rise|ascend|upward)/.test(text);
                const isTiltDown = /(tilt down|descend|drop)/.test(text);
                const isShake = /(shake|tremor|quake|impact|roar|blast|lightning|strike)/.test(text);
                const isClimax = /(climax|blast|beam|surge|erupt|strike|release|flash|bolt)/.test(text) || idx === 1;
                const isSettle = /(settle|calm|aftermath|fade|resolve)/.test(text) && idx === STORYBOARD_BEATS.length - 1;

                if (isSettle && !isProgressive) {
                  accBgScale = 1.0; accBgX = 0; accBgY = 0;
                  accFgScale = 1.0; accFgX = 0; accFgY = 0;
                } else {
                  accBgScale = Math.max(1.0, Math.min(1.075, accBgScale + (isZoomIn ? 0.022 : isZoomOut ? -0.012 : 0.012)));
                  accFgScale = Math.max(1.0, Math.min(1.055, accFgScale + (isZoomIn ? 0.016 : isZoomOut ? -0.008 : 0.008)));
                  accBgX += isPanLeft ? 0.008 : (isPanRight ? -0.008 : 0.002 * (idx % 2 === 0 ? 1 : -1));
                  accBgY += isTiltUp ? 0.007 : (isTiltDown ? -0.007 : 0);
                  accFgX += isPanLeft ? 0.012 : (isPanRight ? -0.012 : 0.003 * (idx % 2 === 0 ? 1 : -1));
                  accFgY += isTiltUp ? -0.006 : (isTiltDown ? 0.006 : -0.003);
                }

                tl.to(fxState, {
                  bgScale: accBgScale,
                  bgX: accBgX,
                  bgY: accBgY,
                  fgScale: accFgScale,
                  fgScaleY: accFgScale,
                  fgX: accFgX,
                  fgY: accFgY,
                  lightX: isSettle ? 0.15 : 0.18 + rawEnd * 0.7,
                  charge: isSettle ? 0.25 : (idx === 0 ? 0.95 : 0.85),
                  climax: isSettle ? 0.15 : (isClimax ? 1.0 : 0.35),
                  shake: isShake ? (isClimax ? 1.0 : 0.45) : 0.0,
                  bloom: isSettle ? 0.2 : (isClimax ? 0.88 : 0.42),
                  beamLen: isClimax ? 1.0 : 0.25,
                  ringExpand: isClimax ? 1.0 : 0.3,
                  duration: beatDur,
                  ease: isClimax ? 'power2.out' : 'sine.inOut',
                }, tStart);
              });
              tl.to(fxState, {
                bgScale: 1.0, bgX: 0, bgY: 0,
                fgScale: 1.0, fgScaleY: 1.0, fgX: 0, fgY: 0,
                lightX: 0.15, charge: 0, climax: 0, shake: 0, bloom: 0, beamLen: 0, ringExpand: 0,
                duration: Math.max(0.25, DUR * 0.10),
                ease: 'power2.inOut',
              }, DUR * 0.90);
            }
          } else {
            const b1 = DUR * 0.30;
            const b2a = DUR * 0.1833;
            const b2b = DUR * 0.1833;
            const b3 = DUR - b1 - b2a - b2b;

            tl.to(fxState, {
              bgScale: 1.016, bgX: -0.004, bgY: -0.002,
              fgScale: 1.010, fgScaleY: 1.012, fgX: 0.003, fgY: -0.004,
              charge: 1.0, climax: 0.12, bloom: 0.35,
              duration: b1, ease: 'sine.inOut',
            }, 0);

            tl.to(fxState, {
              bgScale: 1.035, bgX: 0.004, bgY: 0.003,
              fgScale: 1.024, fgScaleY: 1.026, fgX: -0.004, fgY: -0.008,
              charge: 0.85, climax: 1.0, shake: 1.0, bloom: 0.85, beamLen: 1.0,
              duration: b2a, ease: 'power2.out',
            }, b1);

            tl.to(fxState, {
              ringExpand: 1.0, climax: 0.82, shake: 0.50, bloom: 0.65,
              duration: b2b, ease: 'power1.inOut',
            }, b1 + b2a);

            tl.to(fxState, {
              bgScale: 1.0, bgX: 0, bgY: 0,
              fgScale: 1.0, fgScaleY: 1.0, fgX: 0, fgY: 0,
              charge: 0, climax: 0, shake: 0, bloom: 0, beamLen: 0, ringExpand: 0,
              duration: b3, ease: 'expo.out',
            }, b1 + b2a + b2b);
          }

          window.__timelines = window.__timelines || {};
          window.__timelines['main'] = tl;
        }

        function renderAt(timeSec) {
          syncCanvasSize();
          const S = W / 1920;
          const tSec = ((timeSec % DUR) + DUR) % DUR;
          if (tl) tl.seek(tSec);
          const t = tSec / DUR;
          const ang = t * Math.PI * 2;
          const s1 = Math.sin(ang);
          const c1 = Math.cos(ang);

          ctx.clearRect(0, 0, W, H);

          if (!HAS_IMG) {
            renderProcedural(t, ang, s1, c1, S);
            return;
          }

          const isPixel = SB_IS_PIXEL || PROFILE === 'kaiju_pixel' || PROFILE === 'kaiju_crimson' || MOOD === 'pixel_retro';
          const effMode = (
            PROFILE === 'kaiju_crimson' || PROFILE === 'wlop_cosmic' || PROFILE === 'electric' ||
            PROFILE === 'grotto' || PROFILE === 'eclipse' || PROFILE === 'kaiju_pixel'
          ) ? PROFILE : MOOD;

          const shakeAmp = (effMode === 'kaiju_crimson' || effMode === 'crimson_action' || effMode === 'kaiju_pixel' || effMode === 'pixel_retro')
            ? fxState.shake * 5.0 * S
            : fxState.shake * 1.4 * S;
          const shakeX = Math.sin(ang * 14) * shakeAmp;
          const shakeY = Math.cos(ang * 11) * shakeAmp * 0.7;

          const bgZoom = isPixel ? (1.0 + (fxState.bgScale - 1.0) * 0.45) : fxState.bgScale;
          const panX = fxState.bgX * W + shakeX;
          const panY = fxState.bgY * H + shakeY;
          const fgPanX = fxState.fgX * W + shakeX * 1.15;
          const fgPanY = fxState.fgY * H + shakeY * 1.15;

          // Drive HyperFrames CSS 3D depth planes when DOM layers exist
          if (backdropEl) {
            const rotY = (fxState.bgX * 120).toFixed(3);
            const rotX = (-fxState.bgY * 90 + (fxState.tiltDeg || 0) * 0.35).toFixed(3);
            backdropEl.style.transform =
              'translate3d(' + panX.toFixed(2) + 'px,' + panY.toFixed(2) + 'px,-120px) scale(' + (bgZoom * 1.08).toFixed(4) + ') rotateX(' + rotX + 'deg) rotateY(' + rotY + 'deg)';
          } else {
            drawImageCover(ctx, bgImg || imgs[0], bgZoom, panX, panY, 1, isPixel);
          }

          if (midgroundEl) {
            midgroundEl.style.opacity = String((0.32 + 0.35 * fxState.bloom).toFixed(3));
            midgroundEl.style.transform =
              'translate3d(' + (panX * 1.15).toFixed(2) + 'px,' + (panY * 1.15).toFixed(2) + 'px,-40px) scale(' + (1.03 + (bgZoom - 1) * 0.5).toFixed(4) + ')';
          }

          if (heroEl && FG_FILE) {
            const axPct = ((SUBJECT_ANCHOR && typeof SUBJECT_ANCHOR.x === 'number') ? SUBJECT_ANCHOR.x : 0.5) * 100;
            const ayPct = ((SUBJECT_ANCHOR && typeof SUBJECT_ANCHOR.y === 'number') ? SUBJECT_ANCHOR.y : 0.56) * 100;
            heroEl.style.transformOrigin = axPct.toFixed(1) + '% ' + ayPct.toFixed(1) + '%';
            heroEl.style.transform =
              'translate3d(' + fgPanX.toFixed(2) + 'px,' + fgPanY.toFixed(2) + 'px,48px) scale(' + fxState.fgScale.toFixed(4) + ',' + fxState.fgScaleY.toFixed(4) + ') rotateZ(' + (fxState.swayDeg || 0).toFixed(3) + 'deg)';
          } else if (fgImg && fgImg.complete && fgImg.naturalWidth) {
            drawFgCover(ctx, fgImg, fxState.fgScale, fxState.fgScaleY, fgPanX, fgPanY, 1, isPixel);
          }

          if (lightSweepEl) {
            lightSweepEl.style.setProperty('--light-x', String((fxState.lightX || 0.25).toFixed(3)));
            lightSweepEl.style.opacity = String((0.18 + 0.32 * fxState.climax).toFixed(3));
          }

          // Atmospheric color/bloom shift between background and foreground hero
          if (fxState.bloom > 0.01) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const keyOrigin = (HF_PLAN && HF_PLAN.lightingCues && HF_PLAN.lightingCues.keyLightOrigin) || HOTSPOTS[0] || { x: 0.5, y: 0.4 };
            const kx = Number(keyOrigin.x_norm ?? keyOrigin.x ?? 0.5) * W + panX;
            const ky = Number(keyOrigin.y_norm ?? keyOrigin.y ?? 0.45) * H + panY;
            const rimHex = (HF_PLAN && HF_PLAN.lightingCues && HF_PLAN.lightingCues.rimColor) || PRI;
            const atm = ctx.createRadialGradient(kx, ky, 10 * S, kx, ky, W * 0.55);
            atm.addColorStop(0, hexToRgba(rimHex, 0.16 * fxState.bloom));
            atm.addColorStop(0.55, hexToRgba(SEC, 0.07 * fxState.bloom));
            atm.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = atm;
            ctx.fillRect(0, 0, W, H);
            ctx.restore();
          }

          // Scene-faithful Focal Motion Zones from hyperframesPlan.focalMotionZones
          const zones = (HF_PLAN && Array.isArray(HF_PLAN.focalMotionZones)) ? HF_PLAN.focalMotionZones : [];
          if (zones.length > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            zones.forEach((z, zIdx) => {
              const zb = z.bbox || {};
              const zx = (Number(zb.x ?? 0.4) + Number(zb.w ?? 0.2) * 0.5) * W + fgPanX;
              const zy = (Number(zb.y ?? 0.4) + Number(zb.h ?? 0.2) * 0.5) * H + fgPanY;
              const zw = Math.max(40 * S, Number(zb.w ?? 0.2) * W);
              const zh = Math.max(40 * S, Number(zb.h ?? 0.2) * H);
              const inten = Math.max(0.15, Math.min(1.0, Number(z.intensity ?? 0.65))) * (0.45 + 0.55 * fxState.climax);
              const dirRad = (Number(z.directionDeg ?? 0) * Math.PI) / 180;
              const mType = String(z.motion || 'glow_pulse');

              if (mType === 'bow_sweep') {
                // Soft localized golden resonance glow around bow/violin (no hard vector lines)
                const rad = Math.max(zw, zh) * 0.48;
                const pulse = 0.72 + 0.28 * Math.sin(ang + zIdx);
                const bg = ctx.createRadialGradient(zx, zy, 4 * S, zx, zy, rad);
                bg.addColorStop(0, hexToRgba(SEC, 0.24 * inten * pulse));
                bg.addColorStop(0.5, hexToRgba(PRI, 0.08 * inten * pulse));
                bg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = bg;
                ctx.beginPath();
                ctx.arc(zx, zy, rad, 0, Math.PI * 2);
                ctx.fill();
              } else if (mType === 'hair_flow' || mType === 'robe_flutter') {
                // Soft atmospheric rim shimmer inside hair/fabric zone (no hard strokes)
                const rad = Math.max(zw, zh) * 0.45;
                const sh = 0.65 + 0.35 * Math.sin(ang * 2 + zIdx);
                const sg = ctx.createRadialGradient(zx, zy, 2 * S, zx, zy, rad);
                sg.addColorStop(0, hexToRgba(PRI, 0.11 * inten * sh));
                sg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = sg;
                ctx.beginPath();
                ctx.arc(zx, zy, rad, 0, Math.PI * 2);
                ctx.fill();
              } else {
                // glow_pulse / beam_charge / spark_emit / water_ripple
                const rad = Math.max(zw, zh) * 0.55;
                const zg = ctx.createRadialGradient(zx, zy, 4 * S, zx, zy, rad);
                zg.addColorStop(0, hexToRgba(SEC, 0.24 * inten));
                zg.addColorStop(0.55, hexToRgba(PRI, 0.10 * inten));
                zg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = zg;
                ctx.beginPath();
                ctx.arc(zx, zy, rad, 0, Math.PI * 2);
                ctx.fill();
              }
            });
            ctx.restore();
          }

          // HyperFrames Registry-matched atmospheric overlays (starfield, aurora-drift, lens-flare, organic-light-leak-overlay)
          if (PRESET_SET.size > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            if (PRESET_SET.has('aurora-drift')) {
              for (let a = 0; a < 3; a++) {
                const ax = W * (0.25 + a * 0.25 + Math.sin(ang + a * 1.7) * 0.04);
                const ay = H * (0.22 + (a % 2) * 0.16 + Math.cos(ang + a) * 0.03);
                const ag = ctx.createRadialGradient(ax, ay, 10 * S, ax, ay, W * 0.34);
                ag.addColorStop(0, hexToRgba(a % 2 === 0 ? PRI : SEC, 0.09 + 0.05 * fxState.bloom));
                ag.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = ag;
                ctx.fillRect(0, 0, W, H);
              }
            }
            if (PRESET_SET.has('lens-flare')) {
              const ko = (HF_PLAN && HF_PLAN.lightingCues && HF_PLAN.lightingCues.keyLightOrigin) || { x: 0.55, y: 0.48 };
              const fx = Number(ko.x ?? 0.55) * W + fgPanX;
              const fy = Number(ko.y ?? 0.48) * H + fgPanY;
              const flareAlpha = 0.10 + 0.18 * fxState.climax;
              const flareRad = W * 0.14;
              const fg = ctx.createRadialGradient(fx, fy, 2 * S, fx, fy, flareRad);
              fg.addColorStop(0, hexToRgba(SEC, flareAlpha));
              fg.addColorStop(0.45, hexToRgba(PRI, flareAlpha * 0.35));
              fg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = fg;
              ctx.beginPath();
              ctx.arc(fx, fy, flareRad, 0, Math.PI * 2);
              ctx.fill();
            }
            if (PRESET_SET.has('organic-light-leak-overlay')) {
              const lx = W * (0.88 - 0.08 * Math.sin(ang));
              const ly = H * 0.18;
              const lg = ctx.createRadialGradient(lx, ly, 10 * S, lx, ly, W * 0.42);
              lg.addColorStop(0, hexToRgba(SEC, 0.10 + 0.10 * fxState.climax));
              lg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = lg;
              ctx.fillRect(0, 0, W, H);
            }
            ctx.restore();
          }

          if (effMode === 'eclipse' || effMode === 'solar_eclipse') {
            const topHs = HOTSPOTS[0] || { x_norm: 0.5, y_norm: 0.375, radius_norm: 0.147 };
            const isBuiltInEclipse = effMode === 'eclipse';
            const ex = (isBuiltInEclipse ? W * 0.5 : W * topHs.x_norm) + panX;
            const ey = (isBuiltInEclipse ? H * 0.375 : H * topHs.y_norm) + panY;
            const er = (isBuiltInEclipse ? W * 0.147 : W * Math.max(0.10, topHs.radius_norm)) * bgZoom;

            // 1. Subtle water ripple strictly on the lower shoreline
            drawWaveBand(Math.round(H * 0.89), H, 2.5 + 1.5 * fxState.climax, 0.09, 2, ang);

            // 2. Soft silver-white lunar rim corona + Beat 2 rotating corona rays
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const coronaPulse = 0.14 + 0.06 * fxState.charge + 0.12 * fxState.climax;
            const cg = ctx.createRadialGradient(ex, ey, er * 0.99, ex, ey, er * (1.24 + 0.12 * fxState.climax));
            cg.addColorStop(0, 'rgba(220, 236, 252, ' + coronaPulse.toFixed(3) + ')');
            cg.addColorStop(0.45, 'rgba(160, 194, 224, ' + (coronaPulse * 0.45).toFixed(3) + ')');
            cg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.arc(ex, ey, er * (1.28 + 0.12 * fxState.climax), 0, Math.PI * 2);
            ctx.fill();

            if (fxState.climax > 0.02) {
              ctx.save();
              ctx.translate(ex, ey);
              ctx.rotate(ang * 0.5);
              for (let r = 0; r < 12; r++) {
                const a0 = (r / 12) * Math.PI * 2;
                ctx.rotate((Math.PI * 2) / 12);
                const rg = ctx.createLinearGradient(er * 0.95, 0, er * (1.45 + 0.35 * fxState.climax), 0);
                rg.addColorStop(0, 'rgba(225, 240, 255, ' + (0.14 * fxState.climax).toFixed(3) + ')');
                rg.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = rg;
                ctx.beginPath();
                ctx.moveTo(er * 0.95, -6 * S);
                ctx.lineTo(er * (1.55 + 0.35 * fxState.climax), 0);
                ctx.lineTo(er * 0.95, 6 * S);
                ctx.closePath();
                ctx.fill();
              }
              ctx.restore();
            }

            // 3. Pinpoint silver-white dust grains gliding along the -12.6 deg elliptical rings
            for (const d of eclipseDust) {
              const oa = d.dir * ang + d.phase;
              const lx = Math.cos(oa) * (d.rxNorm * W);
              const ly = Math.sin(oa) * (d.ryNorm * H);
              const ct = Math.cos(d.rot), st = Math.sin(d.rot);
              const px = ex + (lx * ct - ly * st);
              const py = ey + (lx * st + ly * ct);
              const dist = Math.hypot(px - ex, py - ey);
              if (Math.sin(oa) < 0 && dist < er * 1.01) continue;
              const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(ang * 2 + d.phase));
              ctx.fillStyle = 'rgba(235, 245, 255, ' + (d.alpha * tw * (0.85 + 0.3 * fxState.climax)).toFixed(2) + ')';
              ctx.beginPath();
              ctx.arc(px, py, d.size * S, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          } else if (effMode === 'grotto' || effMode === 'bioluminescent') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // Stream caustic shimmer
            for (let i = 0; i < 6; i++) {
              const cx = W * (0.38 + i * 0.075) + Math.sin(ang + i * 1.4) * 18 * S;
              const cy = H * (0.91 + (i % 2) * 0.035);
              const ca = (0.04 + 0.035 * (0.5 + 0.5 * Math.sin(ang * 2 + i * 1.1))) * (0.8 + 0.5 * fxState.climax);
              const cg = ctx.createRadialGradient(cx, cy, 4 * S, cx, cy, 68 * S);
              cg.addColorStop(0, 'rgba(167, 243, 208, ' + ca.toFixed(3) + ')');
              cg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = cg;
              ctx.beginPath();
              ctx.ellipse(cx, cy, 68 * S, 16 * S, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            // Swaying volumetric diagonal sunbeams (boosted in Beat 2)
            const slantX = H * 1.15;
            for (let i = 0; i < 5; i++) {
              const bx = W * (-0.18 + i * 0.22) + Math.sin(ang + i * 1.3) * 24 * S;
              const bw = (130 + (i % 2) * 50) * S;
              const alpha = (0.055 + 0.035 * (0.5 + 0.5 * Math.sin(ang + i * 1.1))) * (0.75 + 0.65 * fxState.climax);
              const grad = ctx.createLinearGradient(bx, 0, bx + slantX * 0.55, H * 0.9);
              grad.addColorStop(0, 'rgba(225, 255, 248, ' + alpha.toFixed(3) + ')');
              grad.addColorStop(0.55, hexToRgba(PRI, alpha * 0.55));
              grad.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.moveTo(bx, 0);
              ctx.lineTo(bx + bw, 0);
              ctx.lineTo(bx + bw + slantX, H);
              ctx.lineTo(bx + slantX, H);
              ctx.closePath();
              ctx.fill();
            }

            // Hotspot bioluminescent blooms (Beat 1 charge + Beat 2 pulse)
            HOTSPOTS.forEach((hs, idx) => {
              const pulse = (0.10 + 0.12 * fxState.charge + 0.14 * fxState.climax) * (0.7 + 0.3 * Math.sin(ang + idx * 1.2));
              const rad = Math.max(90, hs.radius_norm * W * 0.9) * S * (W / 1920 > 1.2 ? 0.55 : 1.0);
              const g = ctx.createRadialGradient(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 6 * S, hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, rad);
              g.addColorStop(0, 'rgba(' + hs.r + ',' + hs.g + ',' + hs.b + ',' + pulse.toFixed(3) + ')');
              g.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, rad, 0, Math.PI * 2);
              ctx.fill();
            });

            // Rising bioluminescent spores (seamless 1-cycle wrap)
            for (const p of particles.slice(0, 52)) {
              const px = (((p.x + Math.sin(ang + p.phase) * 0.018) % 1) + 1) % 1 * W;
              const py = (((p.y - t) % 1) + 1) % 1 * H;
              const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(ang * 2 + p.phase));
              ctx.fillStyle = hexToRgba(p.isWhite ? '#fef9c3' : (p.useSec ? SEC : PRI), (0.52 + 0.25 * fxState.climax) * tw);
              ctx.beginPath();
              ctx.arc(px, py, p.r * 0.85 * S, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          } else if (effMode === 'electric' || effMode === 'neon_electric') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // 1. Hotspot energy surge (Beat 1 charge + Beat 2 climax)
            const surge = 0.14 + 0.14 * fxState.charge + 0.18 * fxState.climax;
            HOTSPOTS.forEach((hs, idx) => {
              const eg = ctx.createRadialGradient(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 10 * S, hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 190 * S);
              eg.addColorStop(0, 'rgba(' + hs.r + ',' + hs.g + ',' + hs.b + ',' + (surge * (idx === 0 ? 1 : 0.7)).toFixed(3) + ')');
              eg.addColorStop(0.5, hexToRgba(idx % 2 === 0 ? PRI : SEC, surge * 0.45));
              eg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = eg;
              ctx.beginPath();
              ctx.arc(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 190 * S, 0, Math.PI * 2);
              ctx.fill();
            });

            // 2. Crackling lightning arcs between detected hotspots during Beat 2 climax
            if (fxState.climax > 0.08 && HOTSPOTS.length >= 2) {
              for (let a = 0; a < HOTSPOTS.length; a++) {
                const h1 = HOTSPOTS[a];
                const h2 = HOTSPOTS[(a + 1) % HOTSPOTS.length];
                const arcAlpha = fxState.climax * (0.45 + 0.55 * Math.abs(Math.sin(ang * 5 + a * 2.1)));
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                const steps = 8;
                for (let s = 0; s <= steps; s++) {
                  const u = s / steps;
                  const jit = (s === 0 || s === steps) ? 0 : Math.sin(ang * 13 + s * 4.7 + a * 3) * 0.025;
                  const lx = (h1.x_norm + (h2.x_norm - h1.x_norm) * u + jit) * W + fgPanX;
                  const ly = (h1.y_norm + (h2.y_norm - h1.y_norm) * u - jit * 0.8) * H + fgPanY;
                  if (s === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
                }
                ctx.strokeStyle = hexToRgba(a % 2 === 0 ? PRI : SEC, 0.7 * arcAlpha);
                ctx.lineWidth = 9 * S;
                ctx.stroke();
                ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * arcAlpha).toFixed(2) + ')';
                ctx.lineWidth = 2.6 * S;
                ctx.stroke();
              }
            }

            // 3. Radiating comic lightning bolts
            for (const b of electricBolts) {
              const dt = Math.abs((((t - b.peak + 0.5) % 1) + 1) % 1 - 0.5);
              const inten = Math.exp(-Math.pow(dt / b.width, 2)) * (0.55 + 0.65 * fxState.climax);
              if (inten < 0.08) continue;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              const outerCol = b.colMode === 0 ? hexToRgba(PRI, 0.72 * inten) : (b.colMode === 1 ? hexToRgba(SEC, 0.72 * inten) : 'rgba(56, 189, 248, ' + (0.65 * inten).toFixed(2) + ')');
              ctx.strokeStyle = outerCol;
              ctx.lineWidth = 10 * S;
              ctx.beginPath();
              b.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x * W + fgPanX, pt.y * H + fgPanY) : ctx.lineTo(pt.x * W + fgPanX, pt.y * H + fgPanY));
              ctx.stroke();
              ctx.strokeStyle = 'rgba(255,255,255,' + (0.94 * Math.min(1, inten)).toFixed(2) + ')';
              ctx.lineWidth = 3 * S;
              ctx.stroke();
            }

            // 4. Pop-art halftone stars in upper sky
            for (const p of particles.slice(0, 26)) {
              if (p.y > 0.52) continue;
              const tw = Math.max(0, Math.sin(ang * 2 + p.phase));
              if (tw < 0.2) continue;
              drawStar4(p.x * W, p.y * H, p.r * 2.2 * tw * S, hexToRgba(p.useSec ? SEC : PRI, 0.75 * tw));
            }
            ctx.restore();
          } else if (effMode === 'kaiju_pixel' || effMode === 'pixel_retro') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const blastHs = HOTSPOTS[0] || { x_norm: 0.40, y_norm: 0.76 };
            const bx = (effMode === 'kaiju_pixel' ? 0.40 : blastHs.x_norm) * W + fgPanX;
            const by = (effMode === 'kaiju_pixel' ? 0.76 : blastHs.y_norm) * H + fgPanY;
            const blastPulse = 0.14 + 0.12 * fxState.charge + 0.16 * fxState.climax;
            const bg = ctx.createRadialGradient(bx, by, 12 * S, bx, by, 240 * S);
            bg.addColorStop(0, 'rgba(253, 224, 71, ' + blastPulse.toFixed(3) + ')');
            bg.addColorStop(0.5, 'rgba(251, 146, 60, ' + (blastPulse * 0.6).toFixed(3) + ')');
            bg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(bx, by, 240 * S, 0, Math.PI * 2);
            ctx.fill();

            // Crisp geometric shockwave in Beat 2
            if (fxState.climax > 0.05) {
              const ringR = (0.04 + 0.24 * fxState.ringExpand) * W;
              ctx.strokeStyle = hexToRgba(PRI, 0.55 * fxState.climax);
              ctx.lineWidth = Math.max(4, Math.round(6 * S));
              ctx.strokeRect(bx - ringR * 0.7, by - ringR * 0.5, ringR * 1.4, ringR);
            }

            // Smooth gliding pixel sparks bursting from explosion
            for (const sp of kaijuSparks) {
              const lt = (t + sp.phase) % 1;
              const px = (sp.x0 + sp.vx * lt) * W + fgPanX;
              const py = (sp.y0 + sp.vy * lt) * H + fgPanY;
              const alpha = Math.sin(lt * Math.PI) * (0.75 + 0.25 * fxState.climax);
              ctx.globalAlpha = Math.min(1, alpha * 0.88);
              ctx.fillStyle = sp.col;
              const sz = Math.max(4, Math.round(sp.sz * S));
              ctx.fillRect(px, py, sz, sz);
            }
            ctx.restore();
          } else if (effMode === 'kaiju_crimson' || effMode === 'crimson_action') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const charge = fxState.charge;
            const blast = fxState.climax;

            // 1. Beat 1: Energy charge pulses along detected hotspots + dorsal spine
            if (effMode === 'kaiju_crimson') {
              const spines = [
                [0.57, 0.46], [0.56, 0.39], [0.55, 0.32], [0.53, 0.26], [0.50, 0.21]
              ];
              spines.forEach(([sx, sy], idx) => {
                const wave = Math.max(0, Math.sin(ang - idx * 0.55));
                const rad = (0.045 + 0.036 * wave * charge) * H;
                const g = ctx.createRadialGradient(sx * W + fgPanX, sy * H + fgPanY, 0, sx * W + fgPanX, sy * H + fgPanY, rad);
                g.addColorStop(0, 'rgba(255, 110, 60, ' + (0.48 * (0.25 + 0.75 * charge)).toFixed(3) + ')');
                g.addColorStop(0.5, 'rgba(239, 68, 68, ' + (0.26 * (0.25 + 0.75 * charge)).toFixed(3) + ')');
                g.addColorStop(1, 'rgba(239, 68, 68, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(sx * W + fgPanX, sy * H + fgPanY, rad, 0, Math.PI * 2);
                ctx.fill();
              });
            }
            HOTSPOTS.forEach((hs, idx) => {
              const wave = 0.5 + 0.5 * Math.sin(ang * 2 - idx * 0.9);
              const rad = (0.05 + 0.05 * wave) * H * (0.4 + 0.8 * charge);
              const g = ctx.createRadialGradient(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 0, hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, rad);
              g.addColorStop(0, 'rgba(' + hs.r + ',' + hs.g + ',' + hs.b + ',' + (0.42 * charge).toFixed(3) + ')');
              g.addColorStop(1, 'rgba(239, 68, 68, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, rad, 0, Math.PI * 2);
              ctx.fill();
            });

            // 2. Beat 2: Blazing diagonal atomic-breath plasma beam from upper-center/jaw hotspot + sky shockwave ring
            if (blast > 0.02) {
              const sortedByY = HOTSPOTS.slice().sort((a, b) => a.y_norm - b.y_norm);
              const jaw = effMode === 'kaiju_crimson' ? { x_norm: 0.435, y_norm: 0.195 } : (sortedByY[0] || { x_norm: 0.45, y_norm: 0.22 });
              const jx = jaw.x_norm * W + fgPanX;
              const jy = jaw.y_norm * H + fgPanY;
              const coreG = ctx.createRadialGradient(jx, jy, 0, jx, jy, H * (0.045 + 0.03 * blast));
              coreG.addColorStop(0, 'rgba(255, 250, 230, ' + (0.95 * blast).toFixed(3) + ')');
              coreG.addColorStop(0.4, 'rgba(255, 110, 45, ' + (0.70 * blast).toFixed(3) + ')');
              coreG.addColorStop(1, 'rgba(220, 38, 38, 0)');
              ctx.fillStyle = coreG;
              ctx.beginPath();
              ctx.arc(jx, jy, H * (0.045 + 0.03 * blast), 0, Math.PI * 2);
              ctx.fill();

              ctx.save();
              ctx.translate(jx, jy);
              ctx.rotate(-2.45);
              const len = W * 0.68 * (0.35 + 0.65 * fxState.beamLen);
              const bw = H * (0.040 + 0.062 * blast);
              const bg = ctx.createLinearGradient(0, 0, len, 0);
              bg.addColorStop(0, 'rgba(255, 244, 214, ' + (0.90 * blast).toFixed(3) + ')');
              bg.addColorStop(0.18, 'rgba(255, 90, 40, ' + (0.74 * blast).toFixed(3) + ')');
              bg.addColorStop(0.6, 'rgba(220, 38, 38, ' + (0.34 * blast).toFixed(3) + ')');
              bg.addColorStop(1, 'rgba(220, 38, 38, 0)');
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.moveTo(0, -bw * 0.14);
              ctx.lineTo(len, -bw);
              ctx.lineTo(len, bw);
              ctx.lineTo(0, bw * 0.14);
              ctx.closePath();
              ctx.fill();
              ctx.restore();

              const ringR = (0.05 + 0.28 * fxState.ringExpand) * W;
              ctx.strokeStyle = 'rgba(251, 146, 60, ' + (0.40 * blast).toFixed(3) + ')';
              ctx.lineWidth = 3.5 * S;
              ctx.beginPath();
              ctx.arc((jaw.x_norm - 0.11) * W + panX, Math.max(0.06, jaw.y_norm - 0.08) * H + panY, ringR, 0, Math.PI * 2);
              ctx.stroke();
            }

            // 3. Wet street crimson firelight reflection pulse
            const streetPulse = 0.5 + 0.5 * Math.sin(ang * 2);
            const sg = ctx.createRadialGradient(0.54 * W, 0.96 * H, 0, 0.54 * W, 0.96 * H, 0.28 * W);
            sg.addColorStop(0, 'rgba(249, 115, 22, ' + (0.16 + 0.18 * blast + 0.06 * streetPulse).toFixed(3) + ')');
            sg.addColorStop(1, 'rgba(239, 68, 68, 0)');
            ctx.fillStyle = sg;
            ctx.fillRect(0.24 * W, 0.68 * H, 0.6 * W, 0.32 * H);

            // 4. Flickering pixel neon windows on left/right alley buildings
            for (const nw of neonWindows) {
              const fl = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(ang * 3 + nw.phase));
              ctx.globalAlpha = 0.22 * fl;
              ctx.fillStyle = nw.col;
              ctx.fillRect(nw.x * W + panX, nw.y * H + panY, nw.w * W, nw.h * H);
            }

            // 5. Smooth rising pixel embers (seamless 1-cycle wrap)
            for (const p of particles.slice(0, 48)) {
              const px = (((p.x + Math.sin(ang + p.phase) * 0.012) % 1) + 1) % 1 * W;
              const py = (((p.y - t) % 1) + 1) % 1 * H;
              const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(ang * 2 + p.phase));
              ctx.globalAlpha = (0.78 * tw) * (0.72 + 0.28 * blast);
              ctx.fillStyle = p.isWhite ? '#fde68a' : (p.useSec ? SEC : PRI);
              const sz = Math.max(4, Math.round(p.r * 1.4 * S));
              ctx.fillRect(px, py, sz, sz);
            }
            ctx.restore();
          } else if (effMode === 'wlop_cosmic' || effMode === 'cosmic_ethereal') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // Beat 1 & 2: Hotspot resonance aura
            HOTSPOTS.forEach((hs, idx) => {
              const a = (0.08 + 0.14 * fxState.charge + 0.16 * fxState.climax) * (0.75 + 0.25 * Math.sin(ang + idx));
              const g = ctx.createRadialGradient(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 6 * S, hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 180 * S);
              g.addColorStop(0, 'rgba(' + hs.r + ',' + hs.g + ',' + hs.b + ',' + a.toFixed(3) + ')');
              g.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 180 * S, 0, Math.PI * 2);
              ctx.fill();
            });
            // Twinkling golden city lights & orbital starlight along Earth horizon
            for (const tw of wlopTwinkles) {
              const b = (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(ang * 2 + tw.phase))) * (0.8 + 0.35 * fxState.climax);
              drawStar4(tw.x * W + panX, tw.y * H + panY, tw.r * b * S, tw.gold ? 'rgba(253, 224, 130, ' + (0.72 * Math.min(1, b)).toFixed(2) + ')' : 'rgba(186, 230, 253, ' + (0.68 * Math.min(1, b)).toFixed(2) + ')');
            }
            // Gentle stardust drifting around violinist bow (seamless 1-cycle wrap)
            for (const p of particles.slice(0, 32)) {
              const px = (((p.x + p.speedX * t) % 1) + 1) % 1 * W;
              const py = (((p.y + p.speedY * t) % 1) + 1) % 1 * H;
              const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(ang * 2 + p.phase));
              drawStar4(px, py, p.r * 1.6 * S, hexToRgba(p.useSec ? SEC : PRI, 0.55 * tw));
            }
            ctx.restore();
          } else {
            // Cinematic ambient & prompt-driven generic scene for any arbitrary image
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            HOTSPOTS.forEach((hs, idx) => {
              const pulse = (0.08 + 0.10 * fxState.charge + 0.14 * fxState.climax) * (0.7 + 0.3 * Math.sin(ang + idx * 1.1));
              const rad = Math.max(100, hs.radius_norm * W * 0.7) * S * (W / 1920 > 1.2 ? 0.55 : 1.0);
              const g = ctx.createRadialGradient(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, 6 * S, hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, rad);
              g.addColorStop(0, 'rgba(' + hs.r + ',' + hs.g + ',' + hs.b + ',' + pulse.toFixed(3) + ')');
              g.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(hs.x_norm * W + fgPanX, hs.y_norm * H + fgPanY, rad, 0, Math.PI * 2);
              ctx.fill();
            });
            if (FX.sunbeams || fxState.climax > 0.15) {
              const slantX = H * 0.9;
              for (let i = 0; i < 4; i++) {
                const bx = W * (0.05 + i * 0.25) + Math.sin(ang + i) * 20 * S;
                const rayAlpha = (FX.sunbeams ? 0.08 : 0.045) * (0.6 + 0.6 * fxState.climax);
                const grad = ctx.createLinearGradient(bx, 0, bx + slantX * 0.5, H * 0.85);
                grad.addColorStop(0, hexToRgba(PRI, rayAlpha));
                grad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(bx, 0); ctx.lineTo(bx + 120 * S, 0);
                ctx.lineTo(bx + 120 * S + slantX, H); ctx.lineTo(bx + slantX, H);
                ctx.closePath(); ctx.fill();
              }
            }
            for (const p of particles.slice(0, 48)) {
              const px = (((p.x + p.speedX * t + Math.sin(ang + p.phase) * 0.015) % 1) + 1) % 1 * W;
              const py = (((p.y + p.speedY * t) % 1) + 1) % 1 * H;
              const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(ang * 2 + p.phase));
              const col = p.isWhite ? 'rgba(255,255,255,' + (0.65 * tw).toFixed(2) + ')' : hexToRgba(p.useSec ? SEC : PRI, 0.65 * tw);
              if (FX.stars && p.isWhite) {
                drawStar4(px, py, p.r * 1.9 * S, col);
              } else {
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(px, py, p.r * S, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            ctx.restore();
          }
        }

        window.addEventListener('hf-seek', function (e) {
          if (e && e.detail && typeof e.detail.waitUntil === 'function' && loadedCount < totalToLoad) {
            e.detail.waitUntil(readyPromise);
          }
          renderAt((e && e.detail && typeof e.detail.time === 'number') ? e.detail.time : 0);
        });
        window.addEventListener('message', function (e) {
          if (e && e.data && e.data.type === 'hf-seek' && typeof e.data.time === 'number') {
            renderAt(e.data.time);
          }
        });
        renderAt(0);
      })();
    </script>
  </body>
</html>
`;
}

function extractStoryboardSceneMeta(sb, decomp = null, opts = {}) {
  const s1 = sb && sb.stages && sb.stages.stage1_subjectAnalysis;
  const hero = s1 && Array.isArray(s1.subjects) && s1.subjects[0] ? s1.subjects[0] : null;
  const cs = (sb && sb.continuationScript) || null;
  const s5 = sb && sb.stages && sb.stages.stage5_loopScriptInference;
  const hfPlan = (sb && sb.hyperframesPlan)
    || (s5 && s5.hyperframesPlan)
    || (cs && cs.hyperframesPlan)
    || null;
  const vfxEffects = (s5 && s5.hyperframes && s5.hyperframes.vfxEffects)
    || (cs && cs.hyperframes && cs.hyperframes.vfxEffects)
    || null;
  const subjectAnchor = (hero && hero.anchor) || { x: 0.5, y: 0.55 };

  return {
    mood: (sb && sb.mood) || (decomp && decomp.mood),
    palette: (sb && sb.palette) || (decomp && decomp.palette),
    hotspots: (sb && Array.isArray(sb.hotspots) && sb.hotspots.length > 0) ? sb.hotspots : (decomp && decomp.hotspots),
    fgRatio: decomp ? decomp.fgRatio : undefined,
    isPixelArt: sb ? Boolean(sb.isPixelArt) : Boolean(decomp && decomp.mood === 'pixel_retro'),
    motionMode: (sb && sb.motionMode) || opts.motionMode || (decomp ? 'ambient' : 'progressive'),
    continuationScript: cs,
    hyperframesPlan: hfPlan,
    vfxEffects,
    subjectAnchor,
  };
}

function exportHyperframesProject(srcImagePath, outDir, opts = {}) {
  const log = typeof opts.log === 'function' ? opts.log : () => {};
  const hasSourceImage = Boolean(srcImagePath && fs.existsSync(srcImagePath));
  if (!hasSourceImage && !opts.allowProcedural) {
    return { ok: false, reason: 'missing source image', dir: '', indexPath: '' };
  }
  const scene = resolveVideoScene(opts);
  const width = Number(opts.width) > 0 ? Number(opts.width) : 3840;
  const height = Number(opts.height) > 0 ? Number(opts.height) : 2160;

  const absDir = path.resolve(outDir);
  fs.mkdirSync(absDir, { recursive: true });
  const assetsDir = path.join(absDir, 'assets');
  const slug = String(opts.slug || path.basename(absDir) || 'wallpaper').toLowerCase().replace(/[^a-z0-9_]+/g, '_');

  let bgFile = 'assets/bg.webp';
  let fgFile = '';
  let sceneMeta = null;
  let activePrompt = opts.videoMotionPrompt || '';
  let sb = null;

  if (hasSourceImage) {
    sb = (opts.storyboard && typeof opts.storyboard === 'object')
      ? opts.storyboard
      : resolveStoryboard(srcImagePath, opts.name || scene, scene, log, opts.skipStoryboard);

    const useAutoDecompose = opts.autoDecompose !== false;
    if (useAutoDecompose) {
      const decomp = runSceneDecomposer(srcImagePath, assetsDir, width, height, log);
      if (decomp) {
        bgFile = 'assets/bg.webp';
        if (fs.existsSync(path.join(assetsDir, 'fg.png'))) {
          fgFile = 'assets/fg.png';
        }
        sceneMeta = extractStoryboardSceneMeta(sb, decomp, opts);
      }
    }
    if (!sceneMeta && sb) {
      sceneMeta = extractStoryboardSceneMeta(sb, null, opts);
    }
    if (!activePrompt && sb && sb.videoMotionPrompt) {
      activePrompt = sb.videoMotionPrompt;
    }
    if (!sceneMeta || !fs.existsSync(path.join(assetsDir, 'bg.webp'))) {
      if (opts.bgRelFromOut) {
        bgFile = String(opts.bgRelFromOut).replace(/\\/g, '/');
      } else {
        fs.mkdirSync(assetsDir, { recursive: true });
        const bgExt = path.extname(srcImagePath) || '.webp';
        const bgName = `bg${bgExt}`;
        bgFile = `assets/${bgName}`;
        fs.copyFileSync(srcImagePath, path.join(assetsDir, bgName));
      }
    }
  }
  const sbDur = sb && sb.continuationScript && Number(sb.continuationScript.durationSeconds);
  const duration = Number(opts.duration) > 0 ? Number(opts.duration) : (sbDur > 0 ? sbDur : 6);

  fs.writeFileSync(path.join(absDir, 'hyperframes.json'), JSON.stringify({
    $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json',
    paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' },
    media: { autoProxy: true },
  }, null, 2), 'utf8');

  const indexPath = path.join(absDir, 'index.html');
  const htmlBuilder = opts.renderer === 'threejs' ? buildThreeJsHyperframesHtml : buildHyperframesHtml;
  fs.writeFileSync(indexPath, htmlBuilder({
    scene,
    slug,
    name: opts.name,
    concept: opts.concept,
    videoMotionPrompt: activePrompt,
    primary: opts.primary,
    secondary: opts.secondary,
    overlayRgb: opts.overlayRgb,
    hasSourceImage,
    bgFile,
    fgFile,
    sceneMeta,
    keyframeFiles: [],
    duration,
    width,
    height,
  }), 'utf8');

  let checkOk = true;
  let checkOutput = '';
  if (opts.runCheck !== false) {
    const runner = resolveHyperframesRunner();
    const checkRes = spawnSync(runner.bin, [...runner.prefix, 'check', '--json'], {
      cwd: absDir,
      windowsHide: true,
      encoding: 'utf8',
      timeout: 90000,
    });
    checkOk = checkRes.status === 0;
    checkOutput = String(checkRes.stdout || checkRes.stderr || '').trim();
    if (!checkOk) {
      log(`hyperframes check warning/err: ${checkOutput.slice(0, 260)}`);
    }
  }

  return {
    ok: true,
    checkOk,
    checkOutput,
    dir: absDir,
    indexPath,
    scene,
    engine: 'hyperframes-live',
  };
}

function generateHyperframesVideo(srcImagePath, outMp4Path, opts = {}) {
  const log = typeof opts.log === 'function' ? opts.log : () => {};
  const hasSourceImage = Boolean(srcImagePath && fs.existsSync(srcImagePath));
  if (!hasSourceImage && !opts.allowProcedural) {
    return { ok: false, reason: 'missing source image', path: '', bytes: 0 };
  }
  const scene = resolveVideoScene(opts);
  const fps = Number(opts.fps) >= 30 ? Number(opts.fps) : 60;
  const width = Number(opts.width) > 0 ? Number(opts.width) : 3840;
  const height = Number(opts.height) > 0 ? Number(opts.height) : 2160;
  const lowResource = opts.lowResource !== false;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy_hf_'));
  const assetsDir = path.join(tmpDir, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });
  let bgFile = 'assets/bg.webp';
  let fgFile = '';
  let sceneMeta = null;
  let activePrompt = opts.videoMotionPrompt || '';
  let sb = null;
  if (hasSourceImage) {
    sb = (opts.storyboard && typeof opts.storyboard === 'object')
      ? opts.storyboard
      : resolveStoryboard(srcImagePath, opts.name || scene, scene, log, opts.skipStoryboard);

    const useAutoDecompose = opts.autoDecompose !== false;
    if (useAutoDecompose) {
      const decomp = runSceneDecomposer(srcImagePath, assetsDir, width, height, log);
      if (decomp) {
        bgFile = 'assets/bg.webp';
        if (fs.existsSync(path.join(assetsDir, 'fg.png'))) {
          fgFile = 'assets/fg.png';
        }
        sceneMeta = extractStoryboardSceneMeta(sb, decomp, opts);
      }
    }
    if (!sceneMeta && sb) {
      sceneMeta = extractStoryboardSceneMeta(sb, null, opts);
    }
    if (!activePrompt && sb && sb.videoMotionPrompt) {
      activePrompt = sb.videoMotionPrompt;
    }
    if (!fs.existsSync(path.join(assetsDir, 'bg.webp'))) {
      const bgExt = path.extname(srcImagePath) || '.webp';
      const bgName = `bg${bgExt}`;
      bgFile = `assets/${bgName}`;
      fs.copyFileSync(srcImagePath, path.join(assetsDir, bgName));
    }
  }
  if (hasSourceImage && !sb && !opts.skipStoryboard) {
    return { ok: false, reason: 'no valid storyboard: saved storyboard missing/invalid and fresh analysis failed (see log); refusing regex-guessed motion', path: '', bytes: 0 };
  }
  const sbDur = sb && sb.continuationScript && Number(sb.continuationScript.durationSeconds);
  const duration = Number(opts.duration) > 0 ? Number(opts.duration) : (sbDur > 0 ? sbDur : 6);

  const keyframeFiles = [];
  if (Array.isArray(opts.keyframes)) {
    opts.keyframes.forEach((kfPath, idx) => {
      if (kfPath && fs.existsSync(kfPath)) {
        const ext = path.extname(kfPath) || '.webp';
        const fname = `kf${idx + 1}${ext}`;
        fs.copyFileSync(kfPath, path.join(assetsDir, fname));
        keyframeFiles.push(`assets/${fname}`);
      }
    });
  }

  fs.writeFileSync(path.join(tmpDir, 'hyperframes.json'), JSON.stringify({
    $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json',
    paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' },
    media: { autoProxy: true },
  }, null, 2), 'utf8');

  const htmlBuilder = opts.renderer === 'threejs' ? buildThreeJsHyperframesHtml : buildHyperframesHtml;
  fs.writeFileSync(path.join(tmpDir, 'index.html'), htmlBuilder({
    scene,
    name: opts.name,
    concept: opts.concept,
    videoMotionPrompt: activePrompt,
    primary: opts.primary,
    secondary: opts.secondary,
    overlayRgb: opts.overlayRgb,
    hasSourceImage,
    bgFile,
    fgFile,
    sceneMeta,
    keyframeFiles,
    duration,
    width,
    height,
  }), 'utf8');

  const runner = resolveHyperframesRunner();
  const checkRes = spawnSync(runner.bin, [...runner.prefix, 'check', '--json'], {
    cwd: tmpDir,
    windowsHide: true,
    encoding: 'utf8',
    timeout: 90000,
  });
  if (checkRes.status !== 0) {
    log(`hyperframes check warning/err: ${String(checkRes.stdout || checkRes.stderr || '').slice(0, 260)}`);
  }

  if (opts.snapshotDir) {
    fs.mkdirSync(opts.snapshotDir, { recursive: true });
    spawnSync(runner.bin, [...runner.prefix, 'snapshot', '--at', '0,1.5,3,4.5', '-o', opts.snapshotDir], {
      cwd: tmpDir,
      windowsHide: true,
      encoding: 'utf8',
      timeout: 90000,
    });
  }

  fs.mkdirSync(path.dirname(path.resolve(outMp4Path)), { recursive: true });
  const absOut = path.resolve(outMp4Path);
  const rawRenderOut = path.join(tmpDir, 'raw_render.mp4');
  const renderArgs = [...runner.prefix, 'render', '.', '-o', rawRenderOut, '--fps', String(fps), '--crf', '18', '--quiet'];
  if (lowResource) {
    renderArgs.push('--low-memory-mode');
  }
  const renderRes = spawnSync(
    runner.bin,
    renderArgs,
    {
      cwd: tmpDir,
      windowsHide: true,
      encoding: 'utf8',
      timeout: opts.timeoutMs || 600000,
    }
  );

  // Fast-seek + lightweight H.264 re-encode: 1s keyframes (-g fps), B-frames (-bf 2), compact size
  let finalOk = false;
  if (renderRes.status === 0 && fs.existsSync(rawRenderOut) && fs.statSync(rawRenderOut).size > 8192) {
    const ffmpegBin = process.platform === 'win32'
      ? (fs.existsSync('C:\\ffmpeg\\bin\\ffmpeg.exe') ? 'C:\\ffmpeg\\bin\\ffmpeg.exe' : 'ffmpeg')
      : 'ffmpeg';
    const optTmp = `${absOut}.opt.mp4`;
    const gop = Math.max(30, Math.round(fps));
    const ffArgs = [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-i', rawRenderOut,
      '-c:v', 'libx264',
      '-preset', 'slow',
      '-crf', '22',
      '-g', String(gop),
      '-keyint_min', String(Math.round(gop / 2)),
      '-bf', '2',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      '-an',
    ];
    if (lowResource) {
      ffArgs.push('-threads', String(Number(opts.threads) > 0 ? Number(opts.threads) : 2));
    }
    ffArgs.push(optTmp);
    const ffRes = spawnSync(ffmpegBin, ffArgs, { windowsHide: true, encoding: 'utf8', timeout: 180000 });
    if (ffRes.status === 0 && fs.existsSync(optTmp) && fs.statSync(optTmp).size > 8192) {
      try {
        fs.renameSync(optTmp, absOut);
        finalOk = true;
      } catch (renameErr) {
        try {
          fs.copyFileSync(optTmp, absOut);
          try { fs.unlinkSync(optTmp); } catch (_) {}
          finalOk = true;
        } catch (copyErr) {
          log(`hyperframes output locked (${absOut}), kept temp: ${optTmp} (${copyErr.code || copyErr.message})`);
        }
      }
    } else {
      try { if (fs.existsSync(optTmp)) fs.unlinkSync(optTmp); } catch (_) {}
      try {
        fs.copyFileSync(rawRenderOut, absOut);
        finalOk = true;
      } catch (_) {}
    }
  }

  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}

  if (finalOk && fs.existsSync(absOut) && fs.statSync(absOut).size > 8192) {
    const bytes = fs.statSync(absOut).size;
    log(`Rendered HyperFrames MP4 (${Math.round(bytes / 1024)} KB, ${fps}fps, scene=${scene}, kfs=${keyframeFiles.length})`);
    return { ok: true, path: absOut, bytes, scene, engine: 'hyperframes' };
  }
  return {
    ok: false,
    reason: String(renderRes.stderr || renderRes.stdout || `exit ${renderRes.status}`).trim().slice(0, 300),
    path: '',
    bytes: 0,
    scene,
    engine: 'hyperframes',
  };
}

function buildThreeJsHyperframesHtml({
  scene,
  slug = '',
  name = '',
  primary,
  secondary,
  hasSourceImage = true,
  bgFile = 'assets/bg.webp',
  fgFile = '',
  sceneMeta = null,
  duration = 5,
  width = 3840,
  height = 2160,
}) {
  const metaObj = (sceneMeta && typeof sceneMeta === 'object') ? sceneMeta : {};
  const cs = (metaObj.continuationScript && typeof metaObj.continuationScript === 'object') ? metaObj.continuationScript : null;
  const sbBeats = (cs && Array.isArray(cs.beats)) ? cs.beats : [];
  const hfPlan = (metaObj.hyperframesPlan && typeof metaObj.hyperframesPlan === 'object')
    ? metaObj.hyperframesPlan
    : ((cs && cs.hyperframesPlan && typeof cs.hyperframesPlan === 'object') ? cs.hyperframesPlan : {});
  const effPrimary = primary || (metaObj.palette && metaObj.palette.primary) || '#1A365D';
  const effSecondary = secondary || (metaObj.palette && metaObj.palette.secondary) || '#FFB74D';
  const isPixel = Boolean(metaObj.isPixelArt);
  const dur = Number(duration) > 0 ? Number(duration) : 5;
  const moodStr = String(metaObj.mood || scene || 'ambient').toLowerCase();
  const vfxFx = (metaObj.vfxEffects && typeof metaObj.vfxEffects === 'object')
    ? metaObj.vfxEffects
    : ((cs && cs.hyperframes && cs.hyperframes.vfxEffects) ? cs.hyperframes.vfxEffects : {});
  const hotspotsArr = Array.isArray(metaObj.hotspots) ? metaObj.hotspots : [];

  const zones = Array.isArray(hfPlan.focalMotionZones) ? hfPlan.focalMotionZones.slice(0, 4) : [];
  const camTraj = (hfPlan.cameraTrajectory && typeof hfPlan.cameraTrajectory === 'object') ? hfPlan.cameraTrajectory : {};
  const lightCues = (hfPlan.lightingCues && typeof hfPlan.lightingCues === 'object') ? hfPlan.lightingCues : {};

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <script type="importmap">
      {
        "imports": {
          "three": "https://cdn.jsdelivr.net/npm/three@0.186.0/build/three.module.js",
          "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/"
        }
      }
    </script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 100%; height: 100%; overflow: hidden; background: #050811; }
      #root { position: relative; width: 100%; height: 100%; overflow: hidden; }
      #gl-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-width="${width}" data-height="${height}">
      <div id="stage-clip" class="clip" data-start="0" data-duration="${dur}" data-track-index="0" data-track-kind="graphics" style="position:absolute;inset:0;">
        <canvas id="gl-canvas" data-layout-allow-overflow width="${width}" height="${height}"></canvas>
      </div>
    </div>
    <script type="module">
      import * as THREE from 'three';
      import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
      import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
      import { RenderPixelatedPass } from 'three/addons/postprocessing/RenderPixelatedPass.js';
      import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
      import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

      const W = ${width};
      const H = ${height};
      const DUR = ${dur};
      const SLUG = ${JSON.stringify(String(slug || 'wallpaper'))};
      const PRI = ${JSON.stringify(effPrimary)};
      const SEC = ${JSON.stringify(effSecondary)};
      const BG_FILE = ${JSON.stringify(bgFile || 'assets/bg.webp')};
      const FG_FILE = ${JSON.stringify(fgFile || '')};
      const HAS_IMG = ${JSON.stringify(Boolean(hasSourceImage))};
      const IS_PIXEL = ${JSON.stringify(isPixel)};
      const MOOD = ${JSON.stringify(moodStr)};
      const VFX_FX = ${JSON.stringify(vfxFx)};
      const HOTSPOTS = ${JSON.stringify(hotspotsArr)};
      const BEATS = ${JSON.stringify(sbBeats)};
      const ZONES = ${JSON.stringify(zones)};
      const CAM_TRAJ = ${JSON.stringify(camTraj)};
      const LIGHT_CUES = ${JSON.stringify(lightCues)};

      const MODE_ID = (MOOD.includes('electric') || VFX_FX.lightning) ? 1
        : (MOOD.includes('bioluminescen') || MOOD.includes('grotto') || VFX_FX.sunbeams) ? 2
        : (MOOD.includes('eclipse') || MOOD.includes('solar')) ? 3
        : 0;

      const canvas = document.getElementById('gl-canvas');
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const threeScene = new THREE.Scene();
      threeScene.background = new THREE.Color('#050811');

      const aspect = W / H;
      const fovDeg = 40;
      const camera = new THREE.PerspectiveCamera(fovDeg, aspect, 0.1, 20);
      const baseCamZ = 2.6;
      camera.position.set(0, 0, baseCamZ);

      const fxState = {
        zoom: 1.0, panX: 0, panY: 0, tiltDeg: 0,
        fgScale: 1.0, fgShiftX: 0, fgShiftY: 0, swayDeg: 0,
        charge: 0, climax: 0, bloom: 0.2,
      };

      const tl = gsap.timeline({ paused: true });
      const maxTilt = Number(CAM_TRAJ.tiltDeg || 0.75);
      const trajZoomMax = Array.isArray(CAM_TRAJ.zoomRange) && CAM_TRAJ.zoomRange.length >= 2 ? Number(CAM_TRAJ.zoomRange[1]) : 1.04;
      if (Array.isArray(BEATS) && BEATS.length > 0) {
        BEATS.forEach((b, idx) => {
          const rawS = Math.max(0, Math.min(1, Number(b.tStart ?? (idx / BEATS.length))));
          const rawE = Math.max(rawS + 0.05, Math.min(1, Number(b.tEnd ?? ((idx + 1) / BEATS.length))));
          const isLast = idx === BEATS.length - 1;
          const cam = b.camera || {};
          const fgm = b.fgMotion || {};
          const vfx = b.vfx || {};
          const beatZoom = Math.max(1.0, Math.min(1.06, Number(cam.zoom ?? trajZoomMax)));
          const effZoom = isLast ? 1.0 : Math.max(beatZoom, idx === 1 ? Math.min(1.045, trajZoomMax + 0.01) : 1.02);
          tl.to(fxState, {
            overwrite: 'auto',
            zoom: effZoom,
            panX: isLast ? 0 : Number(cam.panX || (idx % 2 === 0 ? 0.006 : -0.006)),
            panY: isLast ? 0 : Number(cam.panY || (idx % 2 === 0 ? -0.004 : 0.004)),
            tiltDeg: isLast ? 0 : (idx % 2 === 0 ? maxTilt : -maxTilt * 0.7),
            fgScale: isLast ? 1.0 : Math.max(1.0, Math.min(1.06, Number(fgm.scale ?? 1.02))),
            fgShiftX: isLast ? 0 : Number(fgm.shiftX || 0),
            fgShiftY: isLast ? 0 : Number(fgm.shiftY || 0),
            swayDeg: isLast ? 0 : Number(fgm.swayDeg || 0),
            charge: Number(vfx.charge ?? (isLast ? 0 : 0.65)),
            climax: Number(vfx.climax ?? (isLast ? 0 : 0.75)),
            bloom: Number(vfx.bloom ?? (isLast ? 0.15 : 0.65)),
            duration: Math.max(0.08, (rawE - rawS) * DUR - 0.002),
            ease: String(b.ease || (isLast ? 'power2.inOut' : 'sine.inOut')),
          }, rawS * DUR);
        });
      } else {
        tl.to(fxState, { zoom: 1.038, panX: 0.006, panY: -0.004, tiltDeg: 0.6, charge: 0.9, climax: 1.0, bloom: 0.75, duration: DUR * 0.55, ease: 'sine.inOut' }, 0);
        tl.to(fxState, { zoom: 1.0, panX: 0, panY: 0, tiltDeg: 0, charge: 0, climax: 0, bloom: 0.15, duration: DUR * 0.45, ease: 'power2.inOut' }, DUR * 0.55);
      }
      window.__timelines = window.__timelines || {};
      window.__timelines['main'] = tl;

      // Zone uniforms for localized pixel-space flow (hair, fabric, bow)
      const zoneRects = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
      const zoneDirs = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
      const zoneInten = [0, 0, 0, 0];
      const zoneCount = Math.min(4, ZONES.length);
      for (let i = 0; i < zoneCount; i++) {
        const zb = ZONES[i].bbox || {};
        zoneRects[i].set(Number(zb.x ?? 0.4), Number(zb.y ?? 0.4), Number(zb.w ?? 0.2), Number(zb.h ?? 0.2));
        const rad = (Number(ZONES[i].directionDeg ?? 0) * Math.PI) / 180;
        zoneDirs[i].set(Math.cos(rad), Math.sin(rad));
        zoneInten[i] = Math.max(0.1, Math.min(1.0, Number(ZONES[i].intensity ?? 0.65)));
      }

      const keyOrigin = new THREE.Vector2(
        Number((LIGHT_CUES.keyLightOrigin && LIGHT_CUES.keyLightOrigin.x) ?? (HOTSPOTS[0] && HOTSPOTS[0].x) ?? 0.50),
        Number((LIGHT_CUES.keyLightOrigin && LIGHT_CUES.keyLightOrigin.y) ?? (HOTSPOTS[0] && HOTSPOTS[0].y) ?? 0.45)
      );

      const flowVert = \`
        varying vec2 vUv;
        uniform float uAngle;
        uniform float uParallax;
        void main() {
          vUv = uv;
          vec3 pos = position;
          pos.z += sin(uv.x * 3.14159 + uAngle) * 0.010 * uParallax;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      \`;

      const flowFrag = \`
        uniform sampler2D uMap;
        uniform float uAngle;
        uniform float uEnergy;
        uniform float uIsFg;
        uniform int uMode;
        uniform vec4 uZoneRects[4];
        uniform vec2 uZoneDirs[4];
        uniform float uZoneInten[4];
        uniform int uZoneCount;
        uniform vec2 uKeyLight;
        uniform vec3 uPriColor;
        uniform vec3 uRimColor;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          vec2 uvImg = vec2(uv.x, 1.0 - uv.y);
          vec2 flowOffset = vec2(0.0);

          for (int i = 0; i < 4; i++) {
            if (i >= uZoneCount) break;
            vec4 r = uZoneRects[i];
            vec2 center = vec2(r.x + r.z * 0.5, r.y + r.w * 0.5);
            vec2 halfSize = max(vec2(0.10), vec2(r.z * 0.5, r.w * 0.5));
            float dist = length((uvImg - center) / halfSize);
            float mask = smoothstep(1.0, 0.0, dist);
            mask = mask * mask;
            float wave = sin(uAngle + uvImg.y * 2.8 + uvImg.x * 2.2 + float(i) * 1.1);
            float amp = 0.0022 * uZoneInten[i] * (0.45 + 0.55 * uEnergy) * mask;
            flowOffset += uZoneDirs[i] * wave * amp;
          }

          // Subtle shoreline water shimmer for Grotto (2) & Eclipse (3)
          if (uMode == 2 && uvImg.y > 0.78) {
            float wm = smoothstep(0.78, 0.98, uvImg.y);
            flowOffset.x += sin(uAngle * 2.0 + uvImg.y * 34.0) * 0.0028 * wm;
          } else if (uMode == 3 && uvImg.y > 0.85) {
            float wm = smoothstep(0.85, 0.99, uvImg.y);
            flowOffset.x += sin(uAngle * 2.0 + uvImg.y * 40.0) * 0.0024 * wm;
          }

          vec2 sampleUv = clamp(uv + flowOffset, vec2(0.001), vec2(0.999));
          vec4 tex = texture2D(uMap, sampleUv);
          if (uIsFg > 0.5 && tex.a < 0.02) discard;

          float kd = length(uvImg - uKeyLight);
          if (uMode == 1) {
            // Neon Electric: pulsing aura around character core + subtle voltage rim flash
            float surge = 0.5 + 0.5 * sin(uAngle * 3.0);
            float aura = exp(-kd * kd * 8.0) * (0.08 + 0.16 * uEnergy * surge);
            tex.rgb += mix(uPriColor, uRimColor, surge) * aura;
          } else if (uMode == 2) {
            // Luminous Grotto: sweeping diagonal volumetric sunbeams
            float beamCoord = uvImg.x - uvImg.y * 0.62 + sin(uAngle) * 0.04;
            float beam = pow(max(0.0, sin(beamCoord * 18.0)), 6.0) * smoothstep(0.85, 0.0, uvImg.y);
            tex.rgb += mix(vec3(0.85, 1.0, 0.95), uPriColor, 0.4) * beam * (0.07 + 0.10 * uEnergy);
            float glow = exp(-kd * kd * 7.0) * 0.08 * uEnergy;
            tex.rgb += uRimColor * glow;
          } else if (uMode == 3) {
            // Celestial Eclipse: rotating lunar corona rays around eclipse center
            vec2 dv = uvImg - uKeyLight;
            float angR = atan(dv.y, dv.x) + uAngle * 0.5;
            float rays = pow(max(0.0, sin(angR * 6.0)), 4.0) * exp(-kd * 6.5) * smoothstep(0.11, 0.16, kd);
            float ring = exp(-pow((kd - 0.145) / 0.025, 2.0));
            tex.rgb += vec3(0.85, 0.93, 1.0) * (rays * (0.14 + 0.18 * uEnergy) + ring * (0.08 + 0.10 * uEnergy));
          } else {
            float glow = exp(-kd * kd * 9.0) * 0.06 * uEnergy;
            tex.rgb += uRimColor * glow;
          }

          gl_FragColor = tex;
        }
      \`;

      function createLayerMat(tex, isFg, parallax) {
        return new THREE.ShaderMaterial({
          transparent: isFg,
          depthWrite: !isFg,
          uniforms: {
            uMap: { value: tex },
            uAngle: { value: 0 },
            uEnergy: { value: 0.2 },
            uIsFg: { value: isFg ? 1.0 : 0.0 },
            uMode: { value: MODE_ID },
            uParallax: { value: parallax },
            uZoneRects: { value: zoneRects },
            uZoneDirs: { value: zoneDirs },
            uZoneInten: { value: zoneInten },
            uZoneCount: { value: zoneCount },
            uKeyLight: { value: keyOrigin },
            uPriColor: { value: new THREE.Color(PRI) },
            uRimColor: { value: new THREE.Color(SEC) },
          },
          vertexShader: flowVert,
          fragmentShader: flowFrag,
        });
      }

      // Compute plane size at z=0 to cover camera frustum cleanly
      const distBg = baseCamZ - (-0.45);
      const visH = 2 * Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5)) * distBg;
      const visW = visH * aspect;

      let bgMesh = null;
      let fgMesh = null;
      let bgMat = null;
      let fgMat = null;

      // 3D GPU Particle Field (mode-aware: 0=stardust, 1=electric sparks, 2=rising spores, 3=eclipse orbital dust)
      const pCount = 200;
      const pPos = new Float32Array(pCount * 3);
      const pSeed = new Float32Array(pCount * 3);
      let s = 1337;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < pCount; i++) {
        if (MODE_ID === 3) {
          const oa = rand() * Math.PI * 2;
          const rad = 0.25 + rand() * 0.42;
          pPos[i * 3] = (keyOrigin.x - 0.5) * visW + Math.cos(oa) * rad * visW;
          pPos[i * 3 + 1] = (0.5 - keyOrigin.y) * visH + Math.sin(oa) * rad * visH * 0.32;
        } else if (MODE_ID === 1) {
          const oa = rand() * Math.PI * 2;
          const rad = 0.14 + rand() * 0.36;
          pPos[i * 3] = (keyOrigin.x - 0.5) * visW + Math.cos(oa) * rad * visW * 0.85;
          pPos[i * 3 + 1] = (0.5 - keyOrigin.y) * visH + Math.sin(oa) * rad * visH * 0.95;
        } else {
          pPos[i * 3] = (rand() - 0.5) * visW * 1.04;
          pPos[i * 3 + 1] = (rand() - 0.5) * visH * 1.04;
        }
        pPos[i * 3 + 2] = -0.15 + rand() * 0.85;
        pSeed[i * 3] = rand() * Math.PI * 2;
        pSeed[i * 3 + 1] = (MODE_ID === 1 ? 3.5 : 2.8) + rand() * 5.2;
        pSeed[i * 3 + 2] = i % 3 === 0 ? 1.0 : 0.0;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 3));
      const pMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uAngle: { value: 0 },
          uEnergy: { value: 0.3 },
          uMode: { value: MODE_ID },
          uColPri: { value: new THREE.Color(PRI) },
          uColSec: { value: new THREE.Color(SEC) },
        },
        vertexShader: \`
          attribute vec3 aSeed;
          uniform float uAngle;
          uniform int uMode;
          varying float vAlpha;
          varying float vKind;
          void main() {
            vec3 pos = position;
            if (uMode == 1) {
              pos.x += sin(uAngle * 2.0 + aSeed.x) * 0.065;
              pos.y += cos(uAngle * 2.0 + aSeed.x * 1.4) * 0.065;
            } else if (uMode == 2) {
              pos.x += sin(uAngle + aSeed.x) * 0.04;
              pos.y += sin(uAngle + aSeed.x * 0.7) * 0.09;
            } else {
              pos.x += sin(uAngle + aSeed.x) * 0.05;
              pos.y += cos(uAngle + aSeed.x * 1.3) * 0.035;
            }
            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = aSeed.y * (2.8 / -mv.z) * (W / 1920.0);
            vAlpha = 0.30 + 0.70 * (0.5 + 0.5 * sin(uAngle * 2.0 + aSeed.x));
            vKind = aSeed.z;
          }
        \`.replace('W / 1920.0', (W / 1920.0).toFixed(2)),
        fragmentShader: \`
          uniform float uEnergy;
          uniform vec3 uColPri;
          uniform vec3 uColSec;
          varying float vAlpha;
          varying float vKind;
          void main() {
            vec2 c = gl_PointCoord - 0.5;
            float r = length(c) * 2.0;
            if (r > 1.0) discard;
            float soft = exp(-r * r * 4.0);
            vec3 col = mix(uColSec, uColPri, vKind);
            gl_FragColor = vec4(col, soft * vAlpha * (0.5 + 0.5 * uEnergy));
          }
        \`,
      });
      const particles = new THREE.Points(pGeo, pMat);
      threeScene.add(particles);

      // Post-Processing EffectComposer (HalfFloat + MSAA + Contrast-Adaptive Sharpening + OutputPass)
      const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
      const composer = new EffectComposer(renderer, rt);
      composer.setPixelRatio(1);
      composer.setSize(W, H);
      const renderPass = IS_PIXEL ? new RenderPixelatedPass(6, threeScene, camera) : new RenderPass(threeScene, camera);
      composer.addPass(renderPass);

      const CASShader = {
        uniforms: {
          tDiffuse: { value: null },
          uTexel: { value: new THREE.Vector2(1 / W, 1 / H) },
          uSharpness: { value: IS_PIXEL ? 0.0 : 0.38 },
        },
        vertexShader: \`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        \`,
        fragmentShader: \`
          uniform sampler2D tDiffuse;
          uniform vec2 uTexel;
          uniform float uSharpness;
          varying vec2 vUv;
          void main() {
            vec4 c = texture2D(tDiffuse, vUv);
            if (uSharpness <= 0.001) { gl_FragColor = c; return; }
            vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb;
            vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).rgb;
            vec3 e = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).rgb;
            vec3 w = texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).rgb;
            vec3 mn = min(c.rgb, min(min(n, s), min(e, w)));
            vec3 mx = max(c.rgb, max(max(n, s), max(e, w)));
            vec3 contrast = clamp(mx - mn, 0.0, 1.0);
            vec3 blur = (n + s + e + w) * 0.25;
            vec3 sharp = c.rgb + (c.rgb - blur) * uSharpness * (1.0 - contrast * 0.5);
            gl_FragColor = vec4(clamp(sharp, 0.0, 1.0), c.a);
          }
        \`,
      };
      const casPass = new ShaderPass(CASShader);
      composer.addPass(casPass);
      composer.addPass(new OutputPass());

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const loader = new THREE.TextureLoader();
      function loadTex(url) {
        return new Promise((resolve) => {
          loader.load(url, (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = maxAniso;
            if (IS_PIXEL) {
              tex.minFilter = THREE.NearestFilter;
              tex.magFilter = THREE.NearestFilter;
              tex.generateMipmaps = false;
            } else {
              tex.minFilter = THREE.LinearFilter;
              tex.magFilter = THREE.LinearFilter;
              tex.generateMipmaps = false;
            }
            resolve(tex);
          }, undefined, () => resolve(null));
        });
      }

      const readyPromise = (async () => {
        if (HAS_IMG) {
          const bgTex = await loadTex(BG_FILE);
          if (bgTex) {
            bgMat = createLayerMat(bgTex, false, 1.0);
            // 1.04x overscan covers smooth camera pan/tilt without zoom-blurring frame 0
            bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(visW * 1.04, visH * 1.04, 64, 36), bgMat);
            bgMesh.position.set(0, 0, -0.45);
            threeScene.add(bgMesh);
          }
        }
        renderAt(0);
      })();

      function renderAt(timeSec) {
        const tSec = ((timeSec % DUR) + DUR) % DUR;
        tl.seek(tSec);
        const ang = (tSec / DUR) * Math.PI * 2;
        const energy = Math.max(0, Math.min(1, 0.3 * fxState.charge + 0.7 * fxState.climax));

        camera.position.x = fxState.panX * 2.4;
        camera.position.y = -fxState.panY * 2.0;
        camera.position.z = baseCamZ / Math.max(1.0, fxState.zoom);
        camera.rotation.x = THREE.MathUtils.degToRad(fxState.tiltDeg * 0.70);
        camera.rotation.y = -fxState.panX * 0.85;

        if (bgMat) {
          bgMat.uniforms.uAngle.value = ang;
          bgMat.uniforms.uEnergy.value = energy;
        }
        if (fgMesh && fgMat) {
          fgMat.uniforms.uAngle.value = ang;
          fgMat.uniforms.uEnergy.value = energy;
          fgMesh.scale.set(fxState.fgScale, fxState.fgScale, 1);
          fgMesh.position.x = fxState.fgShiftX * 1.6;
          fgMesh.position.y = -fxState.fgShiftY * 1.4;
          fgMesh.rotation.z = THREE.MathUtils.degToRad(-fxState.swayDeg);
        }
        pMat.uniforms.uAngle.value = ang;
        pMat.uniforms.uEnergy.value = energy;

        composer.render();
      }

      window.addEventListener('hf-seek', (e) => {
        if (e && e.detail && typeof e.detail.waitUntil === 'function') {
          e.detail.waitUntil(readyPromise);
        }
        renderAt((e && e.detail && typeof e.detail.time === 'number') ? e.detail.time : 0);
      });
      window.addEventListener('message', (e) => {
        if (e && e.data && e.data.type === 'hf-seek' && typeof e.data.time === 'number') {
          renderAt(e.data.time);
        }
      });
    </script>
  </body>
</html>`;
}

module.exports = {
  generateHyperframesVideo,
  exportHyperframesProject,
  buildHyperframesHtml,
  buildThreeJsHyperframesHtml,
  resolveHyperframesRunner,
  resolveVisualProfile,
};
