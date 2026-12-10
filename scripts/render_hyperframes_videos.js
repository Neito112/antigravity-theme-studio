#!/usr/bin/env node
'use strict';

/**
 * Renders 1080p looping background videos for all themes using HyperFrames (`hyperframes render`).
 * By default renders all 6 artwork-backed themes + 3 pure-CSS themes + any customThemes in theme_config.json,
 * while keeping the 3 original studio anime MP4s (Gemini-chan Live, Furina Live, Miku Cyber) intact.
 *
 * Usage:
 *   node scripts/render_hyperframes_videos.js                       # renders all HyperFrames themes + customThemes
 *   node scripts/render_hyperframes_videos.js --theme "WLOP Cosmic" # renders a single theme by name
 *   node scripts/render_hyperframes_videos.js --include-studio      # also includes studio anime themes
 */

const fs = require('fs');
const path = require('path');
const { generateHyperframesVideo } = require('../daemon/hyperframes_wallpaper');

const repoRoot = path.resolve(__dirname, '..');
const themesDir = path.join(repoRoot, 'themes');
const themesPath = path.join(themesDir, 'themes.json');
const configPath = path.join(repoRoot, 'theme_config.json');

const STUDIO_ANIME_THEMES = new Set([
  'Gemini-chan Live',
  'Furina Live',
  'Miku Cyber',
]);

function parseArgs(argv) {
  const opts = { theme: '', includeStudio: false, snapshotBaseDir: '' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--theme' && argv[i + 1]) opts.theme = argv[++i];
    else if (argv[i] === '--include-studio') opts.includeStudio = true;
    else if (argv[i] === '--snapshots' && argv[i + 1]) opts.snapshotBaseDir = argv[++i];
  }
  return opts;
}

function resolveRelAsset(rel) {
  const clean = String(rel || '').split('?')[0].trim().replace(/^\.\//, '').replace(/^\/+/, '');
  if (!clean || clean.startsWith('data:') || clean.startsWith('http://') || clean.startsWith('https://')) return '';
  return path.join(themesDir, clean);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const themes = JSON.parse(fs.readFileSync(themesPath, 'utf8'));

  let cfg = null;
  let customThemes = {};
  if (fs.existsSync(configPath)) {
    try {
      cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (cfg && cfg.customThemes && typeof cfg.customThemes === 'object') {
        customThemes = cfg.customThemes;
      }
    } catch (_) {}
  }

  const allEntries = [
    ...Object.entries(themes).map(([name, t]) => ({ name, t, isCustom: false })),
    ...Object.entries(customThemes).map(([name, t]) => ({ name, t, isCustom: true })),
  ];

  const targets = allEntries.filter(({ name, t }) => {
    if (opts.theme) return name.toLowerCase() === opts.theme.trim().toLowerCase();
    if (STUDIO_ANIME_THEMES.has(name) && !opts.includeStudio) return false;
    return Boolean(t && typeof t === 'object');
  });

  if (!targets.length) {
    console.log('[render_hyperframes_videos] No matching themes found.');
    process.exit(0);
  }

  let okCount = 0;
  let cfgDirty = false;

  for (const { name, t, isCustom } of targets) {
    const wpRel = String(t.wallpaper || t.wallpaperUrl || '').split('?')[0].trim();
    const srcAbs = wpRel ? resolveRelAsset(wpRel) : '';
    const hasSrc = Boolean(srcAbs && fs.existsSync(srcAbs));

    let outRel = String(t.wallpaperVideo || t.videoUrl || '').split('?')[0].trim();
    if (!outRel) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'custom';
      outRel = isCustom ? `user_media/wp_live_${slug}.mp4` : `assets/${slug}_live.mp4`;
    }
    const outAbs = resolveRelAsset(outRel) || path.join(themesDir, outRel);

    const kfAbs = [];

    const snapshotDir = opts.snapshotBaseDir
      ? path.join(opts.snapshotBaseDir, name.toLowerCase().replace(/[^a-z0-9]+/g, '_'))
      : '';

    console.log(`[hyperframes] Rendering "${name}" -> ${outRel} (src=${hasSrc ? path.basename(srcAbs) : 'procedural'}, kfs=${kfAbs.length}) ...`);
    const t0 = Date.now();
    const res = generateHyperframesVideo(hasSrc ? srcAbs : null, outAbs, {
      name,
      concept: t.concept,
      archetype: t.dynamicPack && t.dynamicPack.archetype,
      particleStyle: t.dynamicPack && t.dynamicPack.particleStyle,
      fontVibe: t.fontVibe,
      videoMotionPrompt: t.videoMotionPrompt || '',
      primary: t.primary,
      secondary: t.secondary,
      overlayRgb: t.overlayRgb || '10, 16, 28',
      motion: (t.dynamicPack && t.dynamicPack.particleMotion) || 'float',
      allowProcedural: !hasSrc,
      fps: 60,
      keyframes: kfAbs,
      snapshotDir,
      log: (m) => console.log(`  ${m}`),
    });
    console.log(`  => ok=${res.ok} scene=${res.scene} kb=${Math.round(res.bytes / 1024)} ms=${Date.now() - t0} ${res.reason || ''}`);
    if (res.ok) {
      okCount++;
      if (isCustom && !t.wallpaperVideo) {
        t.wallpaperVideo = outRel;
        t.videoUrl = outRel;
        if (!t.mediaType) t.mediaType = 'video';
        cfgDirty = true;
      }
    }
  }

  if (cfgDirty && cfg) {
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
    console.log('[render_hyperframes_videos] Updated theme_config.json with new customTheme wallpaperVideo paths.');
  }

  console.log(`\n[render_hyperframes_videos] Rendered ${okCount}/${targets.length} video(s).`);
  if (okCount !== targets.length) process.exit(1);
}

main();
