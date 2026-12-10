/**
 * Video Agent runner -- the sub-agent that makes live video wallpapers.
 *
 * Protocol (job files, no network, no outside calls):
 *   1. The caller (agy) writes jobs/<id>.json:
 *        { "id": "wlop-20261203-1", "theme": "WLOP Cosmic",
 *          "engine": "ai",            // "ai" (default, real I2V) | "hyperframes" (draft only)
 *          "width": 3840, "height": 2160, "fps": 60, "duration": 4,
 *          "includeWlop": true,       // required for protected themes
 *          "skipVisionQc": false }    // true only when no Gemini key is
 *                                      // available: numeric QA gates still
 *                                      // apply; a human eye-checks instead.
 *   2. The caller launches this runner DETACHED (hidden, survives the
 *      caller's shell) and returns immediately:
 *        wscript //nologo agents\video-agent\launch.vbs jobs\<id>.json
 *      The job may carry an optional "out" path (tests/drafts only): when
 *      present, the video is written there instead of the theme's
 *      production wallpaperVideo, so a test can never overwrite a shipped
 *      video. Production jobs omit "out".
 *   3. The caller polls jobs/<id>.status.json until state is done/failed:
 *        { "id", "state": "starting|audio|rendering|done|failed",
 *          "stage", "theme", "video", "engine", "qcScore", "audio",
 *          "error", "updatedAt" }
 *      Full log: jobs/<id>.log
 *   4. On done, the caller reports the video path. On failed, it reports
 *      the error -- never re-runs the same job blindly.
 *
 * What the agent does, in order, using only in-repo tools:
 *   audio    : daemon/sound_loop.py synthesizes the theme's content-matched
 *              sound loop from the storyboard (local synthesis, no download).
 *              A failure here only warns; Stage 7d ships silent instead.
 *   rendering: daemon/video_wallpaper_generator.js (storyboard reuse,
 *              AI I2V or HyperFrames draft, strict QA with retries,
 *              4K upscale, Stage 7d audio mux).
 *
 * Usage: node agents/video-agent/run.js --job jobs/<id>.json
 * Exit: 0 done, 2 failed, 1 usage error.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const AGENT_DIR = __dirname;
const REPO_ROOT = path.resolve(AGENT_DIR, '..', '..');
const JOBS_DIR = path.join(REPO_ROOT, 'jobs');
const THEMES_PATH = path.join(REPO_ROOT, 'themes', 'themes.json');
const THEMES_DIR = path.join(REPO_ROOT, 'themes');
const STORYBOARDS_DIR = path.join(REPO_ROOT, 'themes', 'assets', 'storyboards');
const SOUND_LOOP_PY = path.join(REPO_ROOT, 'daemon', 'sound_loop.py');

const gen = require(path.join(REPO_ROOT, 'daemon', 'video_wallpaper_generator.js'));

function parseArgs(argv) {
    const out = {};
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--job' && argv[i + 1]) out.job = argv[++i];
    }
    return out;
}

function writeStatus(jobPath, status) {
    const statusPath = jobPath.replace(/\.json$/i, '') + '.status.json';
    status.updatedAt = new Date().toISOString();
    fs.writeFileSync(statusPath, JSON.stringify(status, null, 2), 'utf8');
    return statusPath;
}

function appendLog(jobPath, line) {
    const logPath = jobPath.replace(/\.json$/i, '') + '.log';
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${line}\n`, 'utf8');
}

function main() {
    const args = parseArgs(process.argv.slice(2));
    if (!args.job) {
        console.error('usage: node run.js --job jobs/<id>.json');
        return 1;
    }
    const jobPath = path.resolve(args.job);
    if (!fs.existsSync(jobPath)) {
        console.error(`job file not found: ${jobPath}`);
        return 1;
    }
    let job;
    try {
        job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
    } catch (e) {
        // A malformed job must still produce a failed status, never silence.
        const badId = path.basename(jobPath, '.json');
        writeStatus(jobPath, { id: badId, theme: '', state: 'failed', stage: 'job parse', video: '', engine: '', qcScore: null, audio: '', error: `Invalid job JSON: ${e.message}` });
        console.error(`invalid job JSON in ${jobPath}: ${e.message}`);
        return 2;
    }
    const id = String(job.id || path.basename(jobPath, '.json'));
    const themeName = String(job.theme || '').trim();
    const engine = String(job.engine || 'ai').trim().toLowerCase();
    const width = Number(job.width) > 0 ? Number(job.width) : 3840;
    const height = Number(job.height) > 0 ? Number(job.height) : 2160;
    const fps = Number(job.fps) > 0 ? Number(job.fps) : 60;
    const duration = Number(job.duration) > 0 ? Number(job.duration) : 4;

    const base = { id, theme: themeName, state: 'starting', stage: 'starting', video: '', engine: '', qcScore: null, audio: '', error: '' };
    const log = (m) => { console.log(m); appendLog(jobPath, m); };
    writeStatus(jobPath, base);
    log(`[video-agent] job ${id} theme="${themeName}" engine=${engine} ${width}x${height}@${fps} ${duration}s`);

    try {
        if (!fs.existsSync(THEMES_PATH)) throw new Error(`Missing themes.json at ${THEMES_PATH}`);
        const themes = JSON.parse(fs.readFileSync(THEMES_PATH, 'utf8'));
        const entry = Object.entries(themes).find(([name]) => name.toLowerCase() === themeName.toLowerCase());
        if (!entry) throw new Error(`Theme not found in themes.json: "${themeName}"`);
        const [name, t] = entry;
        const isProtected = (name === 'Kaiju Crimson' && !job.includeKaiju) || (name === 'WLOP Cosmic' && !job.includeWlop);
        if (isProtected) throw new Error(`Protected theme "${name}" needs its --include flag (includeWlop/includeKaiju in the job).`);
        const srcAbs = path.join(THEMES_DIR, String(t.wallpaper).split('?')[0]);
        const outAbs = job.out
            ? path.resolve(String(job.out))
            : path.join(THEMES_DIR, String(t.wallpaperVideo).split('?')[0]);
        const isTestOut = Boolean(job.out);
        if (!fs.existsSync(srcAbs)) throw new Error(`Missing wallpaper ${srcAbs}`);

        const scene = gen.resolveVideoScene({
            name, concept: t.concept,
            archetype: t.dynamicPack && t.dynamicPack.archetype,
            particleStyle: t.dynamicPack && t.dynamicPack.particleStyle,
            fontVibe: t.fontVibe,
        });
        const slug = gen.slugifyTheme(name, scene);
        const sbPath = path.join(STORYBOARDS_DIR, `${slug}.json`);

        // Stage A: sound loop (local synthesis; warn-only on failure).
        writeStatus(jobPath, { ...base, state: 'audio', stage: 'sound loop' });
        let audio = '';
        try {
            const py = gen.findPython();
            if (py) {
                const res = spawnSync(py.cmd, [...py.prefix, SOUND_LOOP_PY, '--storyboard', sbPath, '--slug', slug, '--theme', name, '--duration', String(duration)], { windowsHide: true, encoding: 'utf8', timeout: 120000 });
                const out = String(res.stdout || '').trim();
                log(`[video-agent] sound_loop: ${out || '(no output)'} rc=${res.status}`);
                try { const parsed = JSON.parse(out.split('\n').pop()); if (parsed && parsed.ok) audio = parsed.path; } catch (_) {}
            } else {
                log('[video-agent] sound_loop skipped: no python found');
            }
        } catch (e) {
            log(`[video-agent] sound_loop FAILED (continuing silent): ${e.message}`);
        }

        // Stage B: render (storyboard reuse, QA + retries, upscale, Stage 7d).
        writeStatus(jobPath, { ...base, state: 'rendering', stage: 'render + QA + upscale + audio mux', audio });
        const res = gen.generateWallpaperVideo(srcAbs, outAbs, {
            name, concept: t.concept,
            archetype: t.dynamicPack && t.dynamicPack.archetype,
            particleStyle: t.dynamicPack && t.dynamicPack.particleStyle,
            fontVibe: t.fontVibe,
            videoMotionPrompt: t.videoMotionPrompt || '',
            primary: t.primary, secondary: t.secondary,
            width, height, fps, duration,
            durationExplicit: true,
            engine, qaRetries: 2,
            // Local Wan is the main engine (user rule): opt in to Tier 6B so a
            // failed cloud tier falls back to local CUDA Wan instead of failing
            // the whole job. Without this, the strict WLOP workflow never runs
            // local Wan and a cloud-only failure (e.g. missing gradio_client)
            // kills the job in seconds with no video.
            allowLocalWan: true,
            skipVisionQc: Boolean(job.skipVisionQc),
            reuseStoryboard: true,
            allowOverwriteProtected: Boolean(job.includeKaiju || job.includeWlop),
            log: (m) => log(`  ${m}`),
        });
        if (!res.ok) {
            writeStatus(jobPath, { ...base, state: 'failed', stage: 'render', audio, error: res.reason || 'render failed' });
            log(`[video-agent] FAILED: ${res.reason}`);
            return 2;
        }
        writeStatus(jobPath, {
            ...base, state: 'done', stage: 'done',
            video: res.path, engine: res.engine, qcScore: res.qcScore != null ? res.qcScore : null,
            audio, error: '',
        });
        log(`[video-agent] DONE: ${res.path} engine=${res.engine} qc=${res.qcScore}/100 audio=${audio || 'silent'}`);
        return 0;
    } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        writeStatus(jobPath, { ...base, state: 'failed', stage: 'error', error: msg.slice(0, 500) });
        log(`[video-agent] FAILED: ${msg}`);
        return 2;
    }
}

process.exit(main());
