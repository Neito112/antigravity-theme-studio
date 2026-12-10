'use strict';

/**
 * 7-Stage Real Prompt-Driven AI Video Wallpaper Pipeline:
 *   Stage 1: Subject Analysis (phân tích chủ thể)
 *   Stage 2: Context Analysis (phân tích ngữ cảnh)
 *   Stage 3: Current Action Analysis (phân tích hành động ở frame 0)
 *   Stage 4: Action Prediction (dự đoán hành động tiếp theo từ 1-3)
 *   Stage 5: Looping Video Script Inference (suy luận kịch bản video vòng lặp từ 1-4)
 *            -> Stages 1-5 run via `daemon/gemini_storyboard.py` and are saved per theme
 *               at `themes/assets/storyboards/<slug>.json`.
 *   Stage 6: Real Prompt-Driven AI Video Render -> 60fps looping MP4
 *            - Tier 6A: Cloud Prompt-Driven AI I2V (`daemon/api_i2v.py --skip-upscale`:
 *              Gemini Omni 1.2 Flash -> HF Wan 2.2 -> HF LTX-2.3)
 *            - Tier 6B: Local CUDA Prompt-Driven AI I2V (`daemon/wan_local_i2v.py`:
 *              Wan 2.1 Fun V1.1 1.3B InP First+Last Frame on RTX 3050 CUDA)
 *            - NO silent fallback to fake HTML canvas (`hyperframes_wallpaper.js`),
 *              2D wobble (`animate_wallpaper.py`), promptless `svd_i2v.py`, or sparse
 *              3-frame `keyframes_to_video.py`. Fallbacks are strictly forbidden unless
 *              explicitly opted in via `allowFallback: true`, and NEVER overwrite an
 *              existing video file.
 *   Stage 7a: Automated Video Quality Gate (`daemon/video_qa.py`) — runs BEFORE 4K upscale
 *             so failed/static/corrupted Stage 6 clips fail loudly (or retry) without
 *             wasting time upscaling garbage.
 *   Stage 7b: Keyframe Extraction -> 4K Upscale (RealESRGAN CUDA + source detail transfer)
 *             -> Smooth 4K 60fps Cyclic Looping Reassembly (`daemon/video_upscale_4k.py`).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const STORYBOARD_PY = path.join(__dirname, 'gemini_storyboard.py');
const API_I2V_PY = path.join(__dirname, 'api_i2v.py');
const WAN_LOCAL_PY = path.join(__dirname, 'wan_local_i2v.py');
const VIDEO_QA_PY = path.join(__dirname, 'video_qa.py');
const UPSCALE_4K_PY = path.join(__dirname, 'video_upscale_4k.py');
const KEYFRAMES_PY = path.join(__dirname, 'keyframes_to_video.py');
const CFG_PATH = path.join(REPO_ROOT, 'theme_config.json');
const ENV_PATH = path.join(REPO_ROOT, '.env');
const PROTECTED_VIDEO_BASENAMES = new Set(['kaiju_crimson_live.mp4']);

function loadDotEnv(envPath = ENV_PATH) {
    const out = {};
    if (!fs.existsSync(envPath)) return out;
    try {
        const raw = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
        for (const lineRaw of raw.split(/\r?\n/)) {
            const line = lineRaw.trim();
            if (!line || line.startsWith('#') || !line.includes('=')) continue;
            const eq = line.indexOf('=');
            const k = line.slice(0, eq).trim().replace(/^\uFEFF/, '');
            const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
            if (k && v) out[k] = v;
        }
    } catch (_) {}
    return out;
}

function applyDotEnvToProcess(envPath = ENV_PATH) {
    const loaded = loadDotEnv(envPath);
    for (const [k, v] of Object.entries(loaded)) {
        if (!process.env[k] || !String(process.env[k]).trim()) {
            process.env[k] = v;
        }
    }
    return loaded;
}

function resolveGeminiApiKeys(opts = {}) {
    const keys = [];
    const add = (val) => {
        if (typeof val !== 'string') return;
        for (const part of val.split(',')) {
            const p = part.trim();
            if (p.length > 8 && !keys.includes(p)) keys.push(p);
        }
    };
    add(opts.geminiApiKey);
    const dot = loadDotEnv();
    add(dot.GEMINI_API_KEY);
    add(dot.GEMINI_API_KEYS);
    add(dot.GOOGLE_API_KEY);
    add(process.env.GEMINI_API_KEY);
    add(process.env.GEMINI_API_KEYS);
    add(process.env.GOOGLE_API_KEY);
    add(process.env.GEMINI_ACCESS_TOKEN);
    try {
        if (fs.existsSync(CFG_PATH)) {
            const cfg = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
            add(cfg && (cfg.geminiApiKey || cfg.GEMINI_API_KEY));
        }
    } catch (_) {}
    return keys;
}

function resolveGeminiApiKey(opts = {}) {
    return resolveGeminiApiKeys(opts)[0] || '';
}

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

function resolveAudioLoop(slug) {
    const dir = path.join(REPO_ROOT, 'themes', 'assets', 'audio');
    for (const ext of ['mp3', 'wav', 'ogg', 'm4a']) {
        const cand = path.join(dir, String(slug || '') + '_loop.' + ext);
        if (fs.existsSync(cand)) return cand;
    }
    return '';
}

// Stage 7d: mux a seamless content-matched sound loop into the finished
// video. The loop file repeats (stream_loop) until the video ends, so the
// audio restarts with every video loop. Never fails the render: on any
// error the caller ships the video silent.
function muxAudioLoop(ffmpegBin, videoPath, audioPath) {
    const tmp = videoPath + '.mux.mp4';
    const res = spawnSync(ffmpegBin, ['-y', '-i', videoPath, '-stream_loop', '-1', '-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', tmp], { windowsHide: true, encoding: 'utf8', timeout: 180000 });
    if (res.status !== 0 || !fs.existsSync(tmp)) {
        try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) {}
        return { ok: false, reason: String(((res.stderr || '') + ' ' + (res.stdout || '')).trim().slice(0, 300) || ('exit ' + res.status)) };
    }
    try {
        fs.renameSync(tmp, videoPath);
    } catch (e) {
        if (e && (e.code === 'EPERM' || e.code === 'EXDEV')) {
            fs.copyFileSync(tmp, videoPath);
            try { fs.unlinkSync(tmp); } catch (_) {}
        } else {
            throw e;
        }
    }
    return { ok: true };
}

function findPython() {
    const candidates = [];
    if (process.env.AGY_PYTHON_PATH && fs.existsSync(process.env.AGY_PYTHON_PATH)) {
        candidates.push([process.env.AGY_PYTHON_PATH, []]);
    }
    if (process.platform === 'win32') {
        if (fs.existsSync('C:\\Python313\\python.exe')) {
            candidates.push(['C:\\Python313\\python.exe', []]);
        }
        candidates.push(['py', ['-3']], ['python', []], ['python3', []]);
    } else {
        candidates.push(['python3', []], ['python', []]);
    }
    for (const [cmd, prefix] of candidates) {
        const res = spawnSync(cmd, [...prefix, '-c', 'import PIL, numpy, cv2; print("ok")'], {
            windowsHide: true,
            encoding: 'utf8',
        });
        if (res.status === 0 && String(res.stdout || '').includes('ok')) {
            return { cmd, prefix };
        }
    }
    return null;
}

function findOmniVideoScript() {
    const home = process.env.USERPROFILE || os.homedir();
    const candidates = [
        process.env.AGY_OMNI_VIDEO_SCRIPT,
        path.join(home, '.gemini', 'config', 'plugins', 'gemini-api', 'skills', 'gemini-omni-flash-api', 'scripts', 'video', 'generate_video.py'),
    ].filter(Boolean);
    for (const p of candidates) {
        if (fs.existsSync(p)) return p;
    }
    return null;
}

function resolveVideoScene(opts = {}) {
    const explicit = String(opts.scene || '').trim().toLowerCase();
    if (['cosmic', 'eclipse', 'grotto', 'kaiju', 'electric', 'water', 'ambient'].includes(explicit)) {
        return explicit;
    }
    const text = [
        opts.name,
        opts.concept,
        opts.archetype,
        opts.particleStyle,
        opts.fontVibe,
        opts.motion,
    ].filter(Boolean).join(' ').toLowerCase();
    if (/\b(kaiju|pixel|retro|8-bit|8bit|crimson|flame|fire|lava|magma|ember)\b/.test(text)) return 'kaiju';
    if (/\b(voltage|lightning|electric|thunder|miku|cyber|neon|visor|hud|circuit|matrix|anime-cyber)\b/.test(text) || opts.fontVibe === 'cyber') return 'electric';
    if (/\b(eclipse|black sun|orbital|orbit|rings|solar|corona)\b/.test(text)) return 'eclipse';
    if (/\b(grotto|flora|forest|botanical|leaf|nature|nature-zen|cavern|bamboo)\b/.test(text)) return 'grotto';
    if (/\b(furina|hydro|water|ocean|aqua|rain|wave|fontaine|sea)\b/.test(text)) return 'water';
    if (/\b(wlop|cosmic|star|starlight|violin|nebula|galaxy|astr|moon|gemini|celestial)\b/.test(text)) return 'cosmic';
    return 'ambient';
}

function buildSceneOmniPrompt(scene, customMotionPrompt = '', motionMode = 'progressive') {
    const sceneHints = {
        cosmic: 'The character gently breathes and sways while playing the violin, dark hair strands and ribbon catching cosmic wind, warm city lights and pinpoint stars twinkling in deep orbit.',
        eclipse: 'Luminous solar corona plasma slowly rotates around the obsidian eclipse while cosmic dust motes drift along smooth orbital arcs.',
        grotto: 'Bioluminescent cave flora sways softly, sunlit shafts of light shimmer down through misty air, and tiny spores drift upward over gentle floor ripples.',
        kaiju: 'The giant pixel Kaiju breathes heavily with glowing dorsal spines while fiery sunset clouds roll across the skyline and pixel embers rise, preserving razor-sharp pixel art.',
        electric: 'The mischievous grinning ghost surges with neon energy, thick stylized smoke billows and swirls beneath it, and crackling electric lightning flashes across the pop-art sky.',
        water: 'Soft liquid ripples shimmer across the water surface with crisp rain droplet glints and gentle hair and fabric breeze.',
        ambient: 'Subtle lifelike breathing, gentle hair and fabric movement, and sparse floating ambient dust motes.',
    };
    const coreMotion = String(customMotionPrompt || '').trim() || sceneHints[scene] || sceneHints.ambient;
    const isProg = String(motionMode || '').toLowerCase() === 'progressive';
    if (isProg) {
        return [
            'Continue this exact artwork forward as a seamless looping cinematic scene progression returning to frame 0.',
            coreMotion,
            'STRICT FIDELITY: Preserve exact character face, identity, art style, pixel/brush texture, and color palette without morphing or cuts.',
        ].join(' ');
    }
    return [
        'Animate this exact artwork into a seamless looping living desktop wallpaper returning cleanly to the opening pose.',
        coreMotion,
        'STRICT FIDELITY: Preserve exact character face, silhouette, art style, pixel/brush texture, and color palette without morphing or cuts.',
    ].join(' ');
}

function slugifyTheme(name, fallback = 'theme') {
    const s = String(name || fallback)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    return s || fallback;
}

function parseLastJson(stdout) {
    const lines = String(stdout || '').trim().split(/\r?\n/).reverse();
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
            try {
                return JSON.parse(trimmed);
            } catch (_) {}
        }
    }
    return null;
}

function defaultThreadCap(lowResource = false) {
    const cpus = (os.cpus() && os.cpus().length) || 4;
    const cap = Math.min(4, Math.max(2, Math.floor(cpus / 2)));
    return lowResource ? Math.min(2, cap) : cap;
}

function checkLocalWanHardware() {
    const totalRamGb = os.totalmem() / (1024 ** 3);
    if (totalRamGb < 15.0) {
        return {
            ok: false,
            ramGb: Number(totalRamGb.toFixed(1)),
            vramGb: 0,
            reason: `RAM ${totalRamGb.toFixed(1)}GB < 16GB minimum for local Wan 2.1`,
        };
    }
    const smi = spawnSync(
        'nvidia-smi',
        ['--query-gpu=memory.total', '--format=csv,noheader,nounits'],
        { windowsHide: true, encoding: 'utf8', timeout: 5000 }
    );
    if (smi.status !== 0 || !String(smi.stdout || '').trim()) {
        return {
            ok: false,
            ramGb: Number(totalRamGb.toFixed(1)),
            vramGb: 0,
            reason: 'No NVIDIA CUDA GPU detected via nvidia-smi',
        };
    }
    const mb = Number(String(smi.stdout).trim().split(/\r?\n/)[0]);
    const vramGb = Number.isFinite(mb) ? mb / 1024.0 : 0;
    if (vramGb < 7.5) {
        return {
            ok: false,
            ramGb: Number(totalRamGb.toFixed(1)),
            vramGb: Number(vramGb.toFixed(1)),
            reason: `GPU VRAM ${vramGb.toFixed(1)}GB < 8GB minimum for local Wan 2.1`,
        };
    }
    return {
        ok: true,
        ramGb: Number(totalRamGb.toFixed(1)),
        vramGb: Number(vramGb.toFixed(1)),
        reason: `OK (RAM=${totalRamGb.toFixed(1)}GB, VRAM=${vramGb.toFixed(1)}GB)`,
    };
}

function generateWallpaperVideo(srcImagePath, outMp4Path, opts = {}) {
    const log = typeof opts.log === 'function' ? opts.log : () => {};
    applyDotEnvToProcess();
    if (!srcImagePath || !fs.existsSync(srcImagePath)) {
        return { ok: false, reason: 'missing source image', path: '', engine: 'none', scene: 'ambient', bytes: 0 };
    }
    const outBasename = path.basename(String(outMp4Path || '')).toLowerCase();
    if (PROTECTED_VIDEO_BASENAMES.has(outBasename) && !opts.allowOverwriteProtected) {
        return {
            ok: false,
            reason: `Refusing to overwrite protected reference video (${outBasename}); pass allowOverwriteProtected=true only if intentional.`,
            path: '',
            engine: 'none',
            scene: resolveVideoScene(opts),
            bytes: 0,
        };
    }
    const ffmpegBin = findFfmpeg();
    if (!ffmpegBin) {
        return { ok: false, reason: 'ffmpeg not found', path: '', engine: 'none', scene: 'ambient', bytes: 0 };
    }
    const py = findPython();
    if (!py) {
        return { ok: false, reason: 'python with PIL+numpy+cv2 not found', path: '', engine: 'none', scene: 'ambient', bytes: 0 };
    }

    const scene = resolveVideoScene(opts);
    const slug = slugifyTheme(opts.slug || opts.name || path.basename(srcImagePath, path.extname(srcImagePath)), scene);
    const width = Number(opts.width) > 0 ? Number(opts.width) : 3840;
    const height = Number(opts.height) > 0 ? Number(opts.height) : 2160;
    const fps = Number(opts.fps) > 0 ? Number(opts.fps) : 60;
    const duration = Number(opts.duration) > 0 ? Number(opts.duration) : 4;
    const wanSteps = Number(opts.wanSteps) > 0 ? Number(opts.wanSteps) : 24;
    const qaRetries = Math.max(0, Number(opts.qaRetries) || 0);
    const lowResource = opts.lowResource !== undefined ? Boolean(opts.lowResource) : true;
    const workflow = String(opts.workflow || 'wlop').trim().toLowerCase();
    const isWlopWorkflow = workflow === 'wlop';
    const maxThreads = Number(opts.threads) > 0 ? Number(opts.threads) : defaultThreadCap(lowResource);
    const threadStr = String(maxThreads);
    const childEnv = {
        ...loadDotEnv(),
        ...process.env,
        OMP_NUM_THREADS: threadStr,
        OPENBLAS_NUM_THREADS: threadStr,
        MKL_NUM_THREADS: threadStr,
        NUMEXPR_NUM_THREADS: threadStr,
        OPENCV_NUM_THREADS: threadStr,
        AGY_LOW_RESOURCE: lowResource ? '1' : '0',
    };

    const storyboardsDir = opts.storyboardsDir || path.join(REPO_ROOT, 'themes', 'assets', 'storyboards');
    fs.mkdirSync(storyboardsDir, { recursive: true });
    fs.mkdirSync(path.dirname(path.resolve(outMp4Path)), { recursive: true });

    const storyboardOut = opts.storyboardOut || path.join(storyboardsDir, `${slug}.json`);
    const legacyStoryboardOut = path.join(storyboardsDir, `${slug}_storyboard.json`);
    const qcOut = opts.qcOut || path.join(storyboardsDir, `${slug}_qa.json`);
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), `agy_7stage_${slug}_`));
    const cleanup = () => {
        try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (_) {}
    };

    try {
        // =========================================================================
        // STAGES 1-5: Subject -> Context -> Current Action -> Prediction -> Loop Script
        // Saved per-theme JSON in themes/assets/storyboards/<slug>.json
        // =========================================================================
        let sb = (opts.storyboard && typeof opts.storyboard === 'object' && opts.storyboard.stages) ? opts.storyboard : null;
        if (!sb && opts.reuseStoryboard) {
            const candidatePaths = [storyboardOut, legacyStoryboardOut];
            for (const cand of candidatePaths) {
                if (!fs.existsSync(cand)) continue;
                try {
                    const cached = JSON.parse(fs.readFileSync(cand, 'utf8'));
                    if (cached && cached.ok && cached.stages && cached.stagesValid !== false && cached.videoMotionPrompt) {
                        sb = cached;
                        if (cand !== storyboardOut) {
                            fs.writeFileSync(storyboardOut, JSON.stringify(sb, null, 2), 'utf8');
                        }
                        log(`[Stages 1-5] Loaded cached 5-stage storyboard: ${cand}`);
                        break;
                    }
                } catch (_) {}
            }
        }

        if (!sb) {
            if (!fs.existsSync(STORYBOARD_PY)) {
                cleanup();
                return { ok: false, reason: 'missing daemon/gemini_storyboard.py', path: '', engine: 'none', scene, bytes: 0 };
            }
            log(`[Stages 1-5] Running 5-stage semantic analysis (Subject -> Context -> Action -> Prediction -> Loop Script)...`);
            const sbRes = spawnSync(
                py.cmd,
                [...py.prefix, STORYBOARD_PY, srcImagePath, '--name', String(opts.name || scene), '--out', storyboardOut],
                { windowsHide: true, encoding: 'utf8', timeout: 120000, env: childEnv }
            );
            const parsed = parseLastJson(sbRes.stdout);
            if (sbRes.status !== 0 || !parsed || !parsed.ok || !parsed.stages) {
                const err = String(sbRes.stderr || sbRes.stdout || `exit ${sbRes.status}`).trim().slice(0, 300);
                cleanup();
                return {
                    ok: false,
                    reason: `Stages 1-5 semantic storyboard failed: ${err}`,
                    path: '',
                    engine: 'none',
                    scene,
                    bytes: 0,
                };
            }
            sb = parsed;
            const s1 = sb.stages.stage1_subjectAnalysis || {};
            const s4 = sb.stages.stage4_actionPrediction || {};
            const s5 = sb.stages.stage5_loopScriptInference || {};
            log(`[Stages 1-5] OK (${sb.model}, valid=${sb.stagesValid}):`);
            log(`  Stage 1 Subject : ${String(s1.primarySubjectSummary || '').slice(0, 110)}`);
            log(`  Stage 4 Predict : ${String(s4.predictedTrajectory || '').slice(0, 110)}`);
            log(`  Stage 5 Loop    : ${String(s5.narrativeSummary || '').slice(0, 110)} (${(s5.beats || []).length} beats)`);
            log(`  Saved JSON      : ${storyboardOut}`);
        } else if (!fs.existsSync(storyboardOut)) {
            fs.writeFileSync(storyboardOut, JSON.stringify(sb, null, 2), 'utf8');
        }

        let activePrompt = String(sb.videoMotionPrompt || buildSceneOmniPrompt(scene, opts.videoMotionPrompt, 'progressive')).trim();
        let negativePrompt = String(sb.negativePrompt || '').trim();
        const isPixelArt = opts.pixel === true || Boolean(sb.isPixelArt) || /\b(pixel|8-bit|8bit|16-bit|16bit|sprite)\b/i.test([opts.name, opts.concept, opts.archetype].filter(Boolean).join(' '));
        const motionMode = String((sb.stages && sb.stages.stage5_loopScriptInference && sb.stages.stage5_loopScriptInference.motionMode) || sb.motionMode || 'progressive').trim().toLowerCase();
        const requestedEngine = String(opts.engine || 'ai').trim().toLowerCase();
        const isLocalWan5b = requestedEngine === 'local-wan5b';

        // =========================================================================
        // EXPLICIT OPT-IN ENGINE: HyperFrames / Three.js 4K Composition
        // (`--engine hyperframes` or `--engine threejs`)
        // NEVER used as a silent fallback for AI mode (`--workflow wlop`)!
        // =========================================================================
        if (requestedEngine === 'hyperframes' || requestedEngine === 'threejs') {
            const isThreeJs = requestedEngine === 'threejs';
            const engineLabel = isThreeJs ? 'threejs-4k' : 'hyperframes-4k';
            if (!fs.existsSync(VIDEO_QA_PY)) {
                cleanup();
                return { ok: false, reason: 'missing daemon/video_qa.py', path: '', engine: requestedEngine, scene, bytes: 0, storyboardPath: storyboardOut };
            }
            const { generateHyperframesVideo } = require('./hyperframes_wallpaper');
            const hfTmpMp4 = path.join(workDir, `${slug}_${requestedEngine}_4k.mp4`);
            const hfDuration = Number(opts.durationExplicit ? opts.duration : 0) ||
                Number(sb.continuationScript && sb.continuationScript.durationSeconds) ||
                Number(sb.stages && sb.stages.stage5_loopScriptInference && sb.stages.stage5_loopScriptInference.durationSeconds) ||
                5;

            log(`[Stage 6-${isThreeJs ? '3JS' : 'HF'}] Rendering explicit ${isThreeJs ? 'Three.js r186 + HyperFrames' : 'HyperFrames'} ${width}x${height}@${fps}fps (${hfDuration}s, lowResource=${lowResource})...`);
            const hfRes = generateHyperframesVideo(srcImagePath, hfTmpMp4, {
                ...opts,
                renderer: isThreeJs ? 'threejs' : opts.renderer,
                storyboard: sb,
                videoMotionPrompt: activePrompt,
                width,
                height,
                fps,
                duration: hfDuration,
                lowResource,
                threads: maxThreads,
                log,
            });
            if (!hfRes || !hfRes.ok || !fs.existsSync(hfTmpMp4) || fs.statSync(hfTmpMp4).size < 16384) {
                cleanup();
                return {
                    ok: false,
                    reason: `${engineLabel} render failed (existing video preserved): ${(hfRes && hfRes.reason) || 'unknown error'}`,
                    path: '',
                    engine: requestedEngine,
                    scene,
                    bytes: 0,
                    storyboardPath: storyboardOut,
                };
            }

            const qaArgs = [
                ...py.prefix,
                VIDEO_QA_PY,
                hfTmpMp4,
                '--src-image', srcImagePath,
                '--storyboard', storyboardOut,
                '--min-fps', String(Math.max(20, fps - 5)),
                '--min-width', String(width),
                '--min-height', String(height),
                '--out', qcOut,
            ];
            if (opts.skipVisionQc) qaArgs.push('--no-vision-qc');

            log(`[Stage 7a] Running Video Quality Gate (video_qa.py) on ${engineLabel} render...`);
            const qaRes = spawnSync(py.cmd, qaArgs, {
                windowsHide: true,
                encoding: 'utf8',
                timeout: 180000,
                env: childEnv,
            });
            const parsedQa = parseLastJson(qaRes.stdout);
            const qaPassed = qaRes.status === 0 && parsedQa && parsedQa.ok === true && parsedQa.passed !== false;
            if (!qaPassed) {
                const fails = (parsedQa && Array.isArray(parsedQa.reasons) && parsedQa.reasons.length)
                    ? parsedQa.reasons.join('; ')
                    : String(qaRes.stderr || qaRes.stdout || `exit ${qaRes.status}`).trim().slice(0, 300);
                log(`[Stage 7a] QA GATE REJECTED ${engineLabel} render (score=${parsedQa ? parsedQa.score : 'N/A'}): ${fails}`);
                cleanup();
                return {
                    ok: false,
                    reason: `Stage 7a QA Gate REJECTED ${engineLabel} render (score=${parsedQa ? parsedQa.score : 'N/A'}; existing video preserved): ${fails}`,
                    path: '',
                    engine: requestedEngine,
                    scene,
                    bytes: 0,
                    storyboardPath: storyboardOut,
                    qcPath: qcOut,
                    qcReport: parsedQa,
                };
            }

            try {
                fs.renameSync(hfTmpMp4, outMp4Path);
            } catch (e) {
                if (e && (e.code === 'EPERM' || e.code === 'EXDEV')) {
                    fs.copyFileSync(hfTmpMp4, outMp4Path);
                } else {
                    throw e;
                }
            }
            // Stage 7d: mux the theme's content-matched sound loop into the
            // video file (sound plays on first play and on every loop; the
            // app video element is unmuted). Silent when no loop exists yet.
            const audioLoop7d = resolveAudioLoop(slug);
            if (audioLoop7d && ffmpegBin) {
                const muxed7d = muxAudioLoop(ffmpegBin, outMp4Path, audioLoop7d);
                if (muxed7d.ok) log(`[Stage 7d] Audio loop muxed: ${path.basename(audioLoop7d)} -> ${outMp4Path}`);
                else log(`[Stage 7d] Audio mux FAILED (shipping silent): ${muxed7d.reason}`);
            } else if (!audioLoop7d) {
                log(`[Stage 7d] No audio loop for ${slug}, shipping silent`);
            }
            const bytes = fs.statSync(outMp4Path).size;
            log(`[Stage 7a] QA GATE PASSED (score=${parsedQa.score}/100) -> ${outMp4Path} (${Math.round(bytes / 1024)} KB)`);
            cleanup();
            return {
                ok: true,
                path: outMp4Path,
                engine: engineLabel,
                scene,
                bytes,
                storyboardPath: storyboardOut,
                qcPath: qcOut,
                qcScore: parsedQa.score,
            };
        }

        // =========================================================================
        // STAGE 6 -> STAGE 7a LOOP (Real Prompt-Driven AI I2V -> Automated QA Gate)
        // NEVER silently fall back to hyperframes_wallpaper.js, animate_wallpaper.py,
        // sparse 3-keyframe keyframes_to_video.py, or promptless svd_i2v.py.
        // =========================================================================
        if (!fs.existsSync(VIDEO_QA_PY)) {
            cleanup();
            return { ok: false, reason: 'missing daemon/video_qa.py', path: '', engine: 'none', scene, bytes: 0, storyboardPath: storyboardOut };
        }

        let stage6Mp4 = '';
        let stage6Engine = '';
        let qcReport = null;
        let lastFailureReason = '';
        const baseSeed = opts.seed != null ? Number(opts.seed) : 42;

        for (let attempt = 0; attempt <= qaRetries; attempt++) {
            const attemptMp4 = path.join(workDir, `${slug}_stage6_60fps_try${attempt}.mp4`);
            const attemptSeed = baseSeed + attempt;
            let attemptEngine = '';
            const stage6Errors = [];

            // Tier 6A: Cloud Prompt-Driven AI I2V (api_i2v.py --skip-upscale)
            // Under `--workflow wlop` (default): strictly `--provider hf-wan22 --preset wlop` ONLY.
            if (!isLocalWan5b && !opts.skipCloud && fs.existsSync(API_I2V_PY)) {
                const effectiveProvider = isWlopWorkflow ? 'hf-wan22' : (opts.provider || '');
                const apiArgs = [
                    ...py.prefix,
                    API_I2V_PY,
                    srcImagePath,
                    attemptMp4,
                    '--skip-upscale',
                    '--prompt', activePrompt,
                    '--fps', String(fps),
                    '--duration', String(duration),
                    '--storyboard', storyboardOut,
                    '--ffmpeg', ffmpegBin,
                ];
                if (effectiveProvider) apiArgs.push('--provider', String(effectiveProvider));
                if (isWlopWorkflow || opts.preset) apiArgs.push('--preset', String(opts.preset || 'wlop'));
                if (opts.retries != null) apiArgs.push('--retries', String(opts.retries));
                if (negativePrompt) apiArgs.push('--negative-prompt', negativePrompt);
                if (isPixelArt) apiArgs.push('--pixel');
                if (motionMode === 'progressive') apiArgs.push('--progressive');
                if (opts.skipGeminiOmni) apiArgs.push('--skip-gemini-omni');

                log(`[Stage 6A] Attempt ${attempt + 1}/${qaRetries + 1}: Cloud Prompt-Driven AI I2V (workflow=${workflow}, provider=${effectiveProvider || 'auto'}${isWlopWorkflow ? ', preset=wlop' : ''}, --skip-upscale -> ${fps}fps)...`);
                const apiRes = spawnSync(py.cmd, apiArgs, {
                    windowsHide: true,
                    encoding: 'utf8',
                    timeout: opts.apiTimeoutMs || 360000,
                    env: childEnv,
                });
                if (apiRes.status === 0 && fs.existsSync(attemptMp4) && fs.statSync(attemptMp4).size > 8192) {
                    const parsed6 = parseLastJson(apiRes.stdout) || {};
                    attemptEngine = parsed6.engine || (isWlopWorkflow ? 'hf-wan22-wlop' : 'cloud-i2v-api');
                    log(`[Stage 6A] SUCCESS via ${attemptEngine} (${Math.round(fs.statSync(attemptMp4).size / 1024)} KB @ ${fps}fps)`);
                } else {
                    const rawErr = String(apiRes.stderr || apiRes.stdout || `exit ${apiRes.status}`).trim().replace(/\s+/g, ' ');
                    const errTxt = rawErr.length > 420 ? `...${rawErr.slice(-420)}` : rawErr;
                    stage6Errors.push(`Cloud I2V: ${errTxt}`);
                    log(`[Stage 6A] Cloud I2V unavailable -> ${errTxt}`);
                }
            }

            // Tier 6B: Local CUDA Prompt-Driven AI I2V (NEVER used in strict `--workflow wlop` unless explicitly opted in or `--engine local-wan5b`)
            const allowLocalWan = isLocalWan5b || !isWlopWorkflow || opts.allowLocalWan === true;
            if (!attemptEngine && allowLocalWan && !opts.skipLocalWan && fs.existsSync(WAN_LOCAL_PY)) {
                const hw = checkLocalWanHardware();
                if (!hw.ok) {
                    const msg = `Skipped Local Wan (low-resource hardware guard: ${hw.reason})`;
                    stage6Errors.push(msg);
                    log(`[Stage 6B] ${msg}`);
                } else {
                    const wanW = Number(opts.wanWidth) > 0 ? Number(opts.wanWidth) : (isLocalWan5b ? 704 : 832);
                    const wanH = Number(opts.wanHeight) > 0 ? Number(opts.wanHeight) : (isLocalWan5b ? 384 : 480);
                    const wanDur = isLocalWan5b ? (opts.durationExplicit ? duration : 2.0) : duration;
                    const wanSt = isLocalWan5b ? (opts.stepsExplicit ? wanSteps : 20) : wanSteps;
                    const wanArgs = [
                        ...py.prefix,
                        WAN_LOCAL_PY,
                        srcImagePath,
                        attemptMp4,
                        '--prompt', activePrompt,
                        '--storyboard', storyboardOut,
                        '--width', String(wanW),
                        '--height', String(wanH),
                        '--duration', String(wanDur),
                        '--fps', String(fps),
                        '--steps', String(wanSt),
                        '--seed', String(attemptSeed),
                        '--ffmpeg', ffmpegBin,
                        '--threads', threadStr,
                    ];
                    if (isLocalWan5b) wanArgs.push('--model-variant', 'wan22-5b');
                    if (lowResource) wanArgs.push('--low-resource');
                    if (negativePrompt) wanArgs.push('--negative-prompt', negativePrompt);
                    if (isPixelArt) wanArgs.push('--pixel');

                    const modelLabel = isLocalWan5b ? 'Wan 2.2 TI2V 5B' : 'Wan 2.1 Fun 1.3B InP';
                    log(`[Stage 6B] Attempt ${attempt + 1}/${qaRetries + 1}: Local CUDA Prompt-Driven ${modelLabel} (seed=${attemptSeed}, ${hw.reason}, threads=${maxThreads} -> ${fps}fps)...`);
                    const wanRes = spawnSync(py.cmd, wanArgs, {
                        windowsHide: true,
                        encoding: 'utf8',
                        timeout: opts.localWanTimeoutMs || 2400000,
                        env: childEnv,
                    });
                    if (wanRes.status === 0 && fs.existsSync(attemptMp4) && fs.statSync(attemptMp4).size > 8192) {
                        attemptEngine = isLocalWan5b ? 'local-wan22-5b-cuda' : 'local-wan21-1.3b-inp-cuda';
                        log(`[Stage 6B] SUCCESS via ${attemptEngine} (${Math.round(fs.statSync(attemptMp4).size / 1024)} KB @ ${fps}fps)`);
                    } else {
                        const rawErr = String(wanRes.stderr || wanRes.stdout || `exit ${wanRes.status}`).trim().replace(/\s+/g, ' ');
                        const errTxt = rawErr.length > 420 ? `...${rawErr.slice(-420)}` : rawErr;
                        stage6Errors.push(`Local Wan 2.1 CUDA: ${errTxt}`);
                        log(`[Stage 6B] Local Wan 2.1 failed -> ${errTxt}`);
                    }
                }
            }

            if (!attemptEngine || !fs.existsSync(attemptMp4)) {
                lastFailureReason = `Stage 6 real prompt-driven AI I2V failed (refusing fake HTML/2D/promptless fallback; existing video preserved). Details: ${stage6Errors.join(' || ') || 'no Stage 6 backend enabled'}`;
                // No point retrying QA if Stage 6 itself produced no video
                break;
            }

            // =========================================================================
            // STAGE 7a: Automated Video Quality Gate (`daemon/video_qa.py`) BEFORE 4K Upscale
            // =========================================================================
            const qaArgs = [
                ...py.prefix,
                VIDEO_QA_PY,
                attemptMp4,
                '--src-image', srcImagePath,
                '--storyboard', storyboardOut,
                '--min-fps', String(Math.max(20, fps - 5)),
                '--out', qcOut,
            ];
            if (opts.skipVisionQc) qaArgs.push('--no-vision-qc');
            if (opts.skipContentQc === true) qaArgs.push('--no-content-qc'); // escape hatch only; run.js never sets it

            log(`[Stage 7a] Running Video Quality Gate (video_qa.py: motion, zero_step_ratio, seam, storyboard alignment)...`);
            const qaRes = spawnSync(py.cmd, qaArgs, {
                windowsHide: true,
                encoding: 'utf8',
                timeout: 300000,
                env: childEnv,
            });
            const parsedQa = parseLastJson(qaRes.stdout);
            const qaPassed = qaRes.status === 0 && parsedQa && parsedQa.ok === true && parsedQa.passed !== false;
            if (qaPassed) {
                stage6Mp4 = attemptMp4;
                stage6Engine = attemptEngine;
                qcReport = parsedQa;
                const tm = (parsedQa.checks && parsedQa.checks.temporalMotion) || {};
                const ls = (parsedQa.checks && parsedQa.checks.loopSeam) || {};
                log(
                    `[Stage 7a] QA GATE PASSED (score=${parsedQa.score}/100, ` +
                    `flow=${tm.mean_flow_px ?? tm.meanFlowPx ?? 'N/A'}px, zeroStep=${tm.zero_step_ratio ?? tm.zeroStepRatio ?? 'N/A'}, ` +
                    `seamMAD=${ls.seam_mad ?? ls.seamMad ?? 'N/A'}, saved=${qcOut})`
                );
                break;
            }

            const fails = (parsedQa && Array.isArray(parsedQa.reasons) && parsedQa.reasons.length)
                ? parsedQa.reasons.join('; ')
                : String(qaRes.stderr || qaRes.stdout || `exit ${qaRes.status}`).trim().slice(0, 300);
            qcReport = parsedQa;
            stage6Engine = attemptEngine;
            lastFailureReason = `Stage 7a QA Gate REJECTED Stage 6 video (score=${parsedQa ? parsedQa.score : 'N/A'}; existing video preserved): ${fails}`;
            log(`[Stage 7a] QA GATE REJECTED (attempt ${attempt + 1}/${qaRetries + 1}, score=${parsedQa ? parsedQa.score : 'N/A'}): ${fails}`);
            // Content-check failure => revise the PROMPT for the next attempt,
            // not just the seed: a gesture that reads as the wrong action is a
            // prompt problem, and re-rolling the seed will not fix it. The fix
            // comes from the check's own notes, so the agent corrects itself.
            const cc = parsedQa && parsedQa.checks && parsedQa.checks.contentCheck;
            if (cc && cc.ran && String(cc.verdict || 'fail').toLowerCase() !== 'pass') {
                const fixNote = String(cc.notes || cc.wrongRead || 'gesture reads as the wrong action').trim();
                const fixSentence = ` Fix the pose so the action reads unmistakably as intended: ${fixNote}. The subject's hands must stay clear of the face, and the instrument or object in use must be clearly recognizable with all its parts visible.`;
                if (!activePrompt.includes(fixSentence)) activePrompt += fixSentence;
                if (!negativePrompt.includes('hand touching face')) {
                    negativePrompt += (negativePrompt ? ', ' : '') + 'hand touching face, hand near nose or mouth, fingers near the face, unrecognizable instrument, gesture reading as a different action';
                }
                log(`[Stage 7a] Content-check failure -- prompt revised for next attempt: ${fixNote}`);
            }
        }

        if (!stage6Mp4 || !qcReport || !qcReport.ok) {
            if (opts.allowFallback === true) {
                const existingVideoExists = fs.existsSync(outMp4Path) && fs.statSync(outMp4Path).size > 0;
                if (existingVideoExists) {
                    log(`[Stage 6] Explicit --allow-fallback requested, but REFUSING to overwrite existing video: ${outMp4Path}`);
                    lastFailureReason += ' | Fallback refused: existing video must never be overwritten by a fallback.';
                } else {
                    log(`[Stage 6] Explicit --allow-fallback is not auto-wired to fake generators; refusing degraded output.`);
                    lastFailureReason += ' | Explicit fallback declined to protect visual quality.';
                }
            }
            cleanup();
            return {
                ok: false,
                reason: lastFailureReason || 'Stage 6/7a failed',
                path: '',
                engine: stage6Engine || 'none',
                scene,
                bytes: 0,
                storyboardPath: storyboardOut,
                qcPath: qcOut,
                qcReport,
            };
        }

        // =========================================================================
        // STAGE 7b: Extract Keyframes -> Upscale Each Keyframe to 4K -> Reassemble 4K 60fps MP4
        // =========================================================================
        if (!fs.existsSync(UPSCALE_4K_PY)) {
            cleanup();
            return { ok: false, reason: 'missing daemon/video_upscale_4k.py', path: '', engine: stage6Engine, scene, bytes: 0, storyboardPath: storyboardOut, qcPath: qcOut };
        }
        const stage7bOutMp4 = isLocalWan5b ? path.join(workDir, `${slug}_stage7b_4k.mp4`) : outMp4Path;
        const upArgs = [
            ...py.prefix,
            UPSCALE_4K_PY,
            stage6Mp4,
            stage7bOutMp4,
            '--src-image', srcImagePath,
            '--width', String(width),
            '--height', String(height),
            '--fps', String(fps),
            '--storyboard', storyboardOut,
            '--ffmpeg', ffmpegBin,
            '--threads', threadStr,
        ];
        if (lowResource) upArgs.push('--low-resource');
        if (isPixelArt) upArgs.push('--pixel');
        if (opts.maxKeyframes) upArgs.push('--max-keyframes', String(opts.maxKeyframes));

        log(`[Stage 7b] Extracting keyframes -> Upscaling to ${width}x${height} -> Reassembling ${width}x${height} @ ${fps}fps MP4...`);
        const upRes = spawnSync(py.cmd, upArgs, {
            windowsHide: true,
            encoding: 'utf8',
            timeout: opts.upscaleTimeoutMs || 900000,
            env: childEnv,
        });
        if (upRes.status !== 0 || !fs.existsSync(stage7bOutMp4) || fs.statSync(stage7bOutMp4).size < 16384) {
            const rawErr = String(upRes.stderr || upRes.stdout || `exit ${upRes.status}`).trim().replace(/\s+/g, ' ');
            const errTxt = rawErr.length > 420 ? `...${rawErr.slice(-420)}` : rawErr;
            cleanup();
            return {
                ok: false,
                reason: `Stage 7b 4K keyframe upscale failed: ${errTxt}`,
                path: '',
                engine: stage6Engine,
                scene,
                bytes: 0,
                storyboardPath: storyboardOut,
                qcPath: qcOut,
            };
        }

        let finalQcScore = qcReport.score;
        if (isLocalWan5b) {
            const finalQaArgs = [
                ...py.prefix,
                VIDEO_QA_PY,
                stage7bOutMp4,
                '--src-image', srcImagePath,
                '--storyboard', storyboardOut,
                '--min-fps', String(Math.max(20, fps - 5)),
                '--min-width', String(width),
                '--min-height', String(height),
                '--out', qcOut,
            ];
            if (opts.skipVisionQc) finalQaArgs.push('--no-vision-qc');
            if (opts.skipContentQc === true) finalQaArgs.push('--no-content-qc'); // escape hatch only; run.js never sets it
            log(`[Stage 7c] Running final Video Quality Gate (video_qa.py) on 4K upscaled output before promoting...`);
            const finalQaRes = spawnSync(py.cmd, finalQaArgs, {
                windowsHide: true,
                encoding: 'utf8',
                timeout: 300000,
                env: childEnv,
            });
            const finalParsedQa = parseLastJson(finalQaRes.stdout);
            const finalQaPassed = finalQaRes.status === 0 && finalParsedQa && finalParsedQa.ok === true && finalParsedQa.passed !== false;
            if (!finalQaPassed) {
                const fails = (finalParsedQa && Array.isArray(finalParsedQa.reasons) && finalParsedQa.reasons.length)
                    ? finalParsedQa.reasons.join('; ')
                    : String(finalQaRes.stderr || finalQaRes.stdout || `exit ${finalQaRes.status}`).trim().slice(0, 300);
                log(`[Stage 7c] FINAL QA GATE REJECTED 4K render (score=${finalParsedQa ? finalParsedQa.score : 'N/A'}; existing video preserved): ${fails}`);
                cleanup();
                return {
                    ok: false,
                    reason: `Final Stage 7c QA Gate REJECTED 4K render (score=${finalParsedQa ? finalParsedQa.score : 'N/A'}; existing video preserved): ${fails}`,
                    path: '',
                    engine: `${stage6Engine}+upscale4k`,
                    scene,
                    bytes: 0,
                    storyboardPath: storyboardOut,
                    qcPath: qcOut,
                    qcReport: finalParsedQa,
                };
            }
            finalQcScore = finalParsedQa.score;
            try {
                fs.renameSync(stage7bOutMp4, outMp4Path);
            } catch (e) {
                if (e && (e.code === 'EPERM' || e.code === 'EXDEV')) {
                    fs.copyFileSync(stage7bOutMp4, outMp4Path);
                } else {
                    throw e;
                }
            }
        }

        // Stage 7d: mux the theme's content-matched sound loop into the
        // video file (sound plays on first play and on every loop; the
        // app video element is unmuted). Silent when no loop exists yet.
        const audioLoop7d = resolveAudioLoop(slug);
        if (audioLoop7d && ffmpegBin) {
            const muxed7d = muxAudioLoop(ffmpegBin, outMp4Path, audioLoop7d);
            if (muxed7d.ok) log(`[Stage 7d] Audio loop muxed: ${path.basename(audioLoop7d)} -> ${outMp4Path}`);
            else log(`[Stage 7d] Audio mux FAILED (shipping silent): ${muxed7d.reason}`);
        } else if (!audioLoop7d) {
            log(`[Stage 7d] No audio loop for ${slug}, shipping silent`);
        }
        const bytes = fs.statSync(outMp4Path).size;
        log(`[Stage 7b] DONE: ${outMp4Path} (${Math.round(bytes / 1024)} KB, ${width}x${height} @ ${fps}fps, engine=${stage6Engine}, qc=${finalQcScore}/100)`);
        cleanup();
        return {
            ok: true,
            path: outMp4Path,
            engine: `${stage6Engine}+upscale4k`,
            scene,
            bytes,
            storyboardPath: storyboardOut,
            qcPath: qcOut,
            qcScore: finalQcScore,
        };
    } catch (err) {
        cleanup();
        return {
            ok: false,
            reason: String(err && err.message ? err.message : err).slice(0, 300),
            path: '',
            engine: 'none',
            scene,
            bytes: 0,
        };
    }
}

function assembleKeyframesToVideo(framePaths, outMp4Path, opts = {}) {
    const validFrames = (Array.isArray(framePaths) ? framePaths : []).filter((p) => p && fs.existsSync(p));
    if (validFrames.length < 2) {
        return { ok: false, reason: 'need at least 2 valid keyframe files', path: '', bytes: 0 };
    }
    const ffmpegBin = findFfmpeg();
    if (!ffmpegBin) return { ok: false, reason: 'ffmpeg not found', path: '', bytes: 0 };
    const py = findPython();
    if (!py) return { ok: false, reason: 'python with PIL+numpy+cv2 not found', path: '', bytes: 0 };
    fs.mkdirSync(path.dirname(path.resolve(outMp4Path)), { recursive: true });
    const fps = Number(opts.fps) > 0 ? Number(opts.fps) : 24;
    const steps = Number(opts.steps) > 0 ? Number(opts.steps) : 36;
    const width = Number(opts.width) > 0 ? Number(opts.width) : 1920;
    const height = Number(opts.height) > 0 ? Number(opts.height) : 1080;
    const args = [
        ...py.prefix,
        KEYFRAMES_PY,
        outMp4Path,
        ...validFrames,
        '--fps', String(fps),
        '--steps', String(steps),
        '--width', String(width),
        '--height', String(height),
        '--ffmpeg', ffmpegBin,
    ];
    if (opts.pixel) args.push('--pixel');
    const res = spawnSync(py.cmd, args, {
        windowsHide: true,
        encoding: 'utf8',
        timeout: opts.timeoutMs || 180000,
    });
    if (res.status === 0 && fs.existsSync(outMp4Path) && fs.statSync(outMp4Path).size > 8192) {
        return { ok: true, path: outMp4Path, bytes: fs.statSync(outMp4Path).size, engine: 'keyframes-flow' };
    }
    return {
        ok: false,
        reason: String(res.stderr || `exit ${res.status}`).trim().slice(0, 260),
        path: '',
        bytes: 0,
    };
}

module.exports = {
    generateWallpaperVideo,
    assembleKeyframesToVideo,
    resolveVideoScene,
    resolveGeminiApiKey,
    resolveGeminiApiKeys,
    loadDotEnv,
    applyDotEnvToProcess,
    slugifyTheme,
    findOmniVideoScript,
    buildSceneOmniPrompt,
    findFfmpeg,
    findPython,
    muxAudioLoop,
    resolveAudioLoop,
    defaultThreadCap,
    checkLocalWanHardware,
};
