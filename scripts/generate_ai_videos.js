#!/usr/bin/env node
'use strict';

/**
 * 7-Stage Real Prompt-Driven AI Video Wallpaper Generator CLI.
 * Stages 1-5: Subject -> Context -> Current Action -> Action Prediction -> Loop Script (gemini_storyboard.py)
 *             Saved per-theme JSON in themes/assets/storyboards/<slug>.json
 * Stage 6   : Real prompt-driven AI video -> 60fps looping MP4 (api_i2v.py --skip-upscale or Local CUDA Wan 2.1 Fun 1.3B InP)
 * Stage 7a  : Automated Video Quality Gate (video_qa.py) — rejects garbage before 4K upscale
 * Stage 7b  : Keyframe Extraction -> 4K Upscale -> 4K 60fps Reassembly (video_upscale_4k.py)
 *
 * Auto-loads `.env` into process.env at startup.
 * Protects `Kaiju Crimson` (`themes/assets/kaiju_crimson_live.mp4`) by default unless
 * `--include-kaiju` is explicitly passed.
 * NEVER silently falls back to fake HTML canvas, 2D wobble, sparse 3-frame keyframes,
 * or promptless SVD.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    generateWallpaperVideo,
    resolveVideoScene,
    resolveGeminiApiKeys,
    applyDotEnvToProcess,
    slugifyTheme,
    buildSceneOmniPrompt,
    findFfmpeg,
    findPython,
} = require('../daemon/video_wallpaper_generator');

const repoRoot = path.resolve(__dirname, '..');
const themesDir = path.join(repoRoot, 'themes');
const themesPath = path.join(themesDir, 'themes.json');
const storyboardsDir = path.join(themesDir, 'assets', 'storyboards');

// Auto-load .env before resolving keys or spawning child processes
applyDotEnvToProcess(path.join(repoRoot, '.env'));

const PROTECTED_THEMES = new Set(['Kaiju Crimson', 'WLOP Cosmic']);

const IMAGE_ANIMATED_THEMES = new Set([
    'WLOP Cosmic',
    'Celestial Eclipse',
    'Luminous Grotto',
    'Kaiju Crimson',
    'Pixel Kaiju',
    'Phantom Voltage',
]);

function parseArgs(argv) {
    const opts = {
        theme: '',
        dryRun: false,
        all: false,
        includeKaiju: false,
        includeWlop: false,
        skipCloud: false,
        skipLocalWan: false,
        allowLocalWan: false,
        skipGeminiOmni: false,
        skipVisionQc: false,
        reuseStoryboard: true,
        allowFallback: false,
        rebuildPayload: false,
        lowResource: true,
        threads: 0,
        engine: 'ai',
        workflow: 'wlop',
        preset: 'wlop',
        provider: '',
        qaRetries: 2,
        width: 3840,
        height: 2160,
        fps: 60,
        duration: 4,
        durationExplicit: false,
        wanSteps: 24,
        stepsExplicit: false,
        seed: 42,
    };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--theme' && argv[i + 1]) opts.theme = argv[++i];
        else if (a === '--engine' && argv[i + 1]) opts.engine = String(argv[++i]).trim().toLowerCase();
        else if (a === '--workflow' && argv[i + 1]) opts.workflow = String(argv[++i]).trim().toLowerCase();
        else if (a === '--preset' && argv[i + 1]) opts.preset = String(argv[++i]).trim().toLowerCase();
        else if (a === '--provider' && argv[i + 1]) opts.provider = argv[++i];
        else if (a === '--qa-retries' && argv[i + 1]) opts.qaRetries = Math.max(0, Number(argv[++i]) || 0);
        else if (a === '--width' && argv[i + 1]) opts.width = Number(argv[++i]) || 3840;
        else if (a === '--height' && argv[i + 1]) opts.height = Number(argv[++i]) || 2160;
        else if (a === '--fps' && argv[i + 1]) opts.fps = Number(argv[++i]) || 60;
        else if (a === '--duration' && argv[i + 1]) { opts.duration = Number(argv[++i]) || 4; opts.durationExplicit = true; }
        else if (a === '--steps' && argv[i + 1]) { opts.wanSteps = Number(argv[++i]) || 24; opts.stepsExplicit = true; }
        else if (a === '--seed' && argv[i + 1]) opts.seed = Number(argv[++i]) || 42;
        else if (a === '--dry-run') opts.dryRun = true;
        else if (a === '--all') opts.all = true;
        else if (a === '--include-kaiju') opts.includeKaiju = true;
        else if (a === '--include-wlop') opts.includeWlop = true;
        else if (a === '--skip-cloud') opts.skipCloud = true;
        else if (a === '--skip-local-wan') opts.skipLocalWan = true;
        else if (a === '--allow-local-wan') opts.allowLocalWan = true;
        else if (a === '--skip-gemini-omni') opts.skipGeminiOmni = true;
        else if (a === '--skip-vision-qc') opts.skipVisionQc = true;
        else if (a === '--reuse-storyboard') opts.reuseStoryboard = true;
        else if (a === '--allow-fallback') opts.allowFallback = true;
        else if (a === '--rebuild-payload') opts.rebuildPayload = true;
        else if (a === '--low-resource') opts.lowResource = true;
        else if (a === '--no-low-resource') opts.lowResource = false;
        else if (a === '--threads' && argv[i + 1]) opts.threads = Math.max(1, Number(argv[++i]) || 2);
    }
    return opts;
}

function main() {
    const opts = parseArgs(process.argv.slice(2));
    if (!fs.existsSync(themesPath)) {
        console.error(`[generate_ai_videos] Missing themes.json at ${themesPath}`);
        process.exit(1);
    }
    const themes = JSON.parse(fs.readFileSync(themesPath, 'utf8'));
    const explicitTheme = opts.theme.trim().toLowerCase();

    const isProtected = (name) => {
        if (name === 'Kaiju Crimson' && !opts.includeKaiju) return true;
        if (name === 'WLOP Cosmic' && !opts.includeWlop) return true;
        return false;
    };

    const targets = Object.entries(themes).filter(([name, t]) => {
        if (explicitTheme) {
            if (name.toLowerCase() !== explicitTheme) return false;
            if (isProtected(name)) {
                const flag = name === 'Kaiju Crimson' ? '--include-kaiju' : '--include-wlop';
                console.error(`[generate_ai_videos] Refusing to overwrite protected theme "${name}" without ${flag}.`);
                return false;
            }
            return true;
        }
        if (isProtected(name)) return false;
        if (!opts.all && !IMAGE_ANIMATED_THEMES.has(name)) return false;
        const wp = String(t.wallpaper || '').trim();
        const vid = String(t.wallpaperVideo || '').trim();
        return wp.startsWith('assets/') && vid.startsWith('assets/');
    });

    if (targets.length === 0) {
        console.log('[generate_ai_videos] No matching themes with local wallpaper + wallpaperVideo found.');
        process.exit(0);
    }

    const geminiKeys = resolveGeminiApiKeys();
    const hasHfToken = Boolean(process.env.HF_TOKEN || process.env.HUGGINGFACE_HUB_TOKEN);
    const ffmpegBin = findFfmpeg();
    const py = findPython();
    const protectedList = [
        ...(!opts.includeKaiju ? ['Kaiju Crimson'] : []),
        ...(!opts.includeWlop ? ['WLOP Cosmic'] : []),
    ];
    console.log(
        `[generate_ai_videos] 7-Stage Pipeline (workflow=${opts.workflow}, engine=${opts.engine}) | Targets: ${targets.length} theme(s) | ` +
        `Gemini keys: ${geminiKeys.length} | HF_TOKEN: ${hasHfToken ? 'present' : 'none'} | ` +
        `Output: ${opts.width}x${opts.height}@${opts.fps}fps | ` +
        `Protected: ${protectedList.length ? protectedList.join(', ') : 'NONE'}`
    );

    if (opts.dryRun) {
        const requiredScripts = [
            'daemon/gemini_storyboard.py',
            'daemon/api_i2v.py',
            'daemon/video_qa.py',
            'daemon/video_upscale_4k.py',
        ];
        const missing = requiredScripts.filter((rel) => !fs.existsSync(path.join(repoRoot, rel)));
        console.log(`[dry-run] Python: ${py ? `${py.cmd} ${py.prefix.join(' ')}`.trim() : 'MISSING'} | FFmpeg: ${ffmpegBin || 'MISSING'}`);
        console.log(`[dry-run] Pipeline scripts: ${missing.length === 0 ? 'ALL PRESENT (7 stages ready)' : `MISSING: ${missing.join(', ')}`}`);
        const stage6Desc = opts.engine === 'local-wan5b'
            ? `wan_local_i2v.py --model-variant wan22-5b${opts.lowResource ? ' --low-resource' : ''} -> (7a) video_qa.py -> (7b) video_upscale_4k.py -> final video_qa.py`
            : (opts.engine === 'threejs'
                ? 'hyperframes_wallpaper.js (renderer=threejs, 4K 60fps)'
                : (opts.engine === 'hyperframes'
                    ? 'hyperframes_wallpaper.js (4K 60fps)'
                    : (opts.workflow === 'wlop'
                        ? 'api_i2v.py --provider hf-wan22 --preset wlop --skip-upscale (strict Wan 2.2 14B, ZERO local/2D fallback)'
                        : `api_i2v.py --skip-upscale${opts.allowLocalWan ? ' / wan_local_i2v.py' : ''}`)));
        for (const [name, t] of targets) {
            const scene = resolveVideoScene({
                name,
                concept: t.concept,
                archetype: t.dynamicPack && t.dynamicPack.archetype,
                particleStyle: t.dynamicPack && t.dynamicPack.particleStyle,
                fontVibe: t.fontVibe,
            });
            const slug = slugifyTheme(name, scene);
            const sbPath = path.join(storyboardsDir, `${slug}.json`);
            const prompt = buildSceneOmniPrompt(scene, t.videoMotionPrompt);
            console.log(`\n--- ${name} (slug=${slug}, scene=${scene}) ---`);
            console.log(`  src        : ${t.wallpaper}`);
            console.log(`  out        : ${t.wallpaperVideo}`);
            console.log(`  storyboard : themes/assets/storyboards/${slug}.json (${fs.existsSync(sbPath) ? 'exists' : 'will generate'})`);
            console.log(`  stages     : (1-5) gemini_storyboard.py -> (6) ${stage6Desc} -> (7a) video_qa.py -> (7b) video_upscale_4k.py${opts.lowResource ? ' --low-resource' : ''}`);
            console.log(`  hint       : ${prompt}`);
        }
        process.exit(missing.length === 0 && py && ffmpegBin ? 0 : 1);
    }

    let okCount = 0;
    const failures = [];
    for (const [name, t] of targets) {
        const srcAbs = path.join(themesDir, String(t.wallpaper).split('?')[0]);
        const outAbs = path.join(themesDir, String(t.wallpaperVideo).split('?')[0]);
        if (!fs.existsSync(srcAbs)) {
            console.error(`[SKIP] ${name}: missing wallpaper ${srcAbs}`);
            failures.push(`${name}: missing wallpaper`);
            continue;
        }
        console.log(`\n[generate_ai_videos] === "${name}" (${t.wallpaper} -> ${t.wallpaperVideo}) ===`);
        const res = generateWallpaperVideo(srcAbs, outAbs, {
            name,
            concept: t.concept,
            archetype: t.dynamicPack && t.dynamicPack.archetype,
            particleStyle: t.dynamicPack && t.dynamicPack.particleStyle,
            fontVibe: t.fontVibe,
            videoMotionPrompt: t.videoMotionPrompt || '',
            primary: t.primary,
            secondary: t.secondary,
            width: opts.width,
            height: opts.height,
            fps: opts.fps,
            duration: opts.duration,
            durationExplicit: opts.durationExplicit,
            wanSteps: opts.wanSteps,
            stepsExplicit: opts.stepsExplicit,
            seed: opts.seed,
            engine: opts.engine,
            workflow: opts.workflow,
            preset: opts.preset,
            provider: opts.provider,
            qaRetries: opts.qaRetries,
            skipCloud: opts.skipCloud,
            skipLocalWan: opts.skipLocalWan,
            allowLocalWan: opts.allowLocalWan,
            skipGeminiOmni: opts.skipGeminiOmni,
            skipVisionQc: opts.skipVisionQc,
            reuseStoryboard: opts.reuseStoryboard,
            allowFallback: opts.allowFallback,
            allowOverwriteProtected: opts.includeKaiju,
            lowResource: opts.lowResource,
            threads: opts.threads,
            log: (m) => console.log(`  ${m}`),
        });
        console.log(
            `  => ok=${res.ok} engine=${res.engine} scene=${res.scene} kb=${Math.round((res.bytes || 0) / 1024)} ` +
            `${res.qcScore != null ? `qc=${res.qcScore}/100 ` : ''}${res.reason || ''}`
        );
        if (res.ok) okCount++;
        else failures.push(`${name}: ${res.reason}`);
    }

    console.log(`\n[generate_ai_videos] Completed ${okCount}/${targets.length} video(s).`);
    if (okCount > 0 && opts.rebuildPayload) {
        const buildScript = path.join(repoRoot, 'scripts', 'build_payload.js');
        if (fs.existsSync(buildScript)) {
            console.log('[generate_ai_videos] Rebuilding dist/theme_payload.js...');
            const bRes = spawnSync(process.execPath, [buildScript], { cwd: repoRoot, stdio: 'inherit' });
            if (bRes.status !== 0) {
                console.error('[generate_ai_videos] build_payload.js failed.');
                process.exit(1);
            }
        }
    }
    if (failures.length > 0) {
        console.error('[generate_ai_videos] Failures:\n  - ' + failures.join('\n  - '));
        process.exit(1);
    }
}

main();
