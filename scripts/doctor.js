#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');
const themesPath = path.join(repoRoot, 'themes', 'themes.json');
const themesDir = path.dirname(themesPath);
const payloadPath = path.join(repoRoot, 'dist', 'theme_payload.js');

let fails = 0;
let warns = 0;

function ok(msg) { console.log(`[OK]   ${msg}`); }
function warn(msg) { warns++; console.log(`[WARN] ${msg}`); }
function fail(msg) { fails++; console.log(`[FAIL] ${msg}`); }

// 1. Node.js >= 22
const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
if (nodeMajor >= 22) {
  ok(`Node.js v${process.versions.node} (>= 22)`);
} else {
  fail(`Node.js >= 22 required, found v${process.versions.node}`);
}

// 2. Python 3 + modules (PIL, numpy, cv2, edge_tts)
function probePython() {
  const candidates = process.platform === 'win32'
    ? [['py', ['-3']], ['python', []], ['python3', []]]
    : [['python3', []], ['python', []]];
  for (const [cmd, prefix] of candidates) {
    const res = spawnSync(cmd, [
      ...prefix,
      '-c',
      'import importlib.util as u, json; mods=["PIL","numpy","cv2","edge_tts"]; print(json.dumps({m: bool(u.find_spec(m)) for m in mods}))',
    ], { windowsHide: true, encoding: 'utf8' });
    if (res.status === 0 && res.stdout) {
      try {
        return { cmd: `${cmd} ${prefix.join(' ')}`.trim(), mods: JSON.parse(res.stdout.trim()) };
      } catch (_) {}
    }
  }
  return null;
}

const py = probePython();
if (!py) {
  warn('Python 3 not found in PATH (pre-built theme assets work, but video/voice generation needs Python 3 + requirements.txt)');
} else {
  const missing = Object.entries(py.mods).filter(([, has]) => !has).map(([m]) => m);
  if (missing.length === 0) {
    ok(`Python (${py.cmd}): PIL, numpy, cv2, edge_tts`);
  } else {
    warn(`Python (${py.cmd}) missing: ${missing.join(', ')} (run: pip install -r requirements.txt)`);
  }
}

// 3. ffmpeg
function findFfmpeg() {
  const candidates = [
    process.env.AGY_FFMPEG_PATH,
    process.platform === 'win32' ? 'C:\\ffmpeg\\bin\\ffmpeg.exe' : '/usr/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
    '/opt/homebrew/bin/ffmpeg',
    'ffmpeg',
  ].filter(Boolean);
  for (const bin of candidates) {
    if (path.isAbsolute(bin)) {
      if (fs.existsSync(bin)) return bin;
      continue;
    }
    const probe = spawnSync(bin, ['-version'], { windowsHide: true, encoding: 'utf8' });
    if (probe.status === 0) return bin;
  }
  return null;
}
const ffmpegBin = findFfmpeg();
if (ffmpegBin) {
  ok(`ffmpeg found: ${ffmpegBin}`);
} else {
  warn('ffmpeg not found (pre-built MP4 videos work out of the box; generating new MP4s requires ffmpeg)');
}

// 3b. HyperFrames CLI + skills check
const isWin = process.platform === 'win32';
const hfVer = isWin
  ? spawnSync('cmd.exe', ['/d', '/c', 'hyperframes.cmd', '--version'], { windowsHide: true, encoding: 'utf8', timeout: 8000 })
  : spawnSync('hyperframes', ['--version'], { windowsHide: true, encoding: 'utf8', timeout: 8000 });
if (hfVer.status === 0) {
  const ver = String(hfVer.stdout || '').trim().split(/\r?\n/)[0];
  const hfSkills = isWin
    ? spawnSync('cmd.exe', ['/d', '/c', 'hyperframes.cmd', 'skills', 'check'], { windowsHide: true, encoding: 'utf8', timeout: 10000 })
    : spawnSync('hyperframes', ['skills', 'check'], { windowsHide: true, encoding: 'utf8', timeout: 10000 });
  if (hfSkills.status === 0) {
    ok(`HyperFrames CLI v${ver} + skills installed`);
  } else {
    warn(`HyperFrames CLI v${ver} found, but hyperframes skills not installed (run: hyperframes skills update)`);
  }
} else {
  warn('HyperFrames CLI not installed globally (run: npm install -g hyperframes && hyperframes skills update)');
}

// 4. Built-in themes & referenced assets check
if (!fs.existsSync(themesPath)) {
  fail(`Missing themes.json at ${themesPath}`);
} else {
  const themes = JSON.parse(fs.readFileSync(themesPath, 'utf8'));
  const names = Object.keys(themes);
  let assetChecks = 0;
  for (const name of names) {
    const t = themes[name] || {};
    const fields = ['wallpaper', 'wallpaperVideo', 'hyperframeUrl', 'posterUrl', 'petSpriteUrl', 'sticker', 'cornerSvg', 'brandLogoUrl'];
    for (const f of fields) {
      const val = String(t[f] || '').split('?')[0].trim();
      if (!val || !val.startsWith('assets/')) continue;
      assetChecks++;
      const full = path.join(themesDir, val);
      if (!fs.existsSync(full) || fs.statSync(full).size <= 0) {
        fail(`Theme "${name}" missing asset (${f}): ${val}`);
      }
    }
    if (Array.isArray(t.petVoices)) {
      t.petVoices.forEach((v, idx) => {
        const val = String((v && v.url) || '').split('?')[0].trim();
        if (!val || !val.startsWith('assets/')) return;
        assetChecks++;
        const full = path.join(themesDir, val);
        if (!fs.existsSync(full) || fs.statSync(full).size <= 0) {
          fail(`Theme "${name}" missing petVoices[${idx}]: ${val}`);
        }
      });
    }
  }
  ok(`Verified ${names.length} theme(s) and ${assetChecks} referenced asset file(s) in themes/themes.json`);
}

// 5. Payload check
if (!fs.existsSync(payloadPath)) {
  fail('Missing dist/theme_payload.js (run: node scripts/build_payload.js)');
} else {
  const chk = spawnSync(process.execPath, ['--check', payloadPath], { windowsHide: true, encoding: 'utf8' });
  if (chk.status === 0) {
    const kb = (fs.statSync(payloadPath).size / 1024).toFixed(1);
    ok(`dist/theme_payload.js syntax valid (${kb} KB)`);
  } else {
    fail(`dist/theme_payload.js syntax error: ${chk.stderr}`);
  }
}

console.log('');
if (fails > 0) {
  console.log(`[doctor] FAIL: ${fails} error(s), ${warns} warning(s).`);
  process.exit(1);
}
console.log(`[doctor] PASS: 0 error(s), ${warns} warning(s).`);
