#!/usr/bin/env node
'use strict';

/**
 * Antigravity Custom Theme Daemon (Windows / macOS / Linux)
 * Connects to Antigravity CDP (DevToolsActivePort), injects dist/theme_payload.js,
 * persists user theme preferences in theme_config.json, and hot-reloads on rebuild.
 */

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');

if (typeof globalThis.WebSocket !== 'function') {
    console.error('[theme-daemon] Node.js >= 22 with built-in WebSocket is required.');
    process.exit(1);
}

const ROOT_DIR = path.resolve(__dirname, '..');
const PID_FILE = path.join(ROOT_DIR, 'daemon.pid');
const OVERLAY_PID_FILE = path.join(ROOT_DIR, 'overlay.pid');
const OVERLAY_SCRIPT_PATH = path.join(__dirname, 'pet_overlay.py');
const WIN_REGION_SCRIPT_PATH = path.join(__dirname, 'win_region.py');
const { designTheme } = require('./theme_designer');
const { generatePetVoiceClips } = require('./voice_generator');
const { buildPetOverlayHtml } = require('./pet_overlay_html');
const CONFIG_FILE = process.env.AGY_CONFIG_PATH || path.join(ROOT_DIR, 'theme_config.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const ENGINE_DIR = path.join(ROOT_DIR, 'engine');
const THEMES_DIR = path.join(ROOT_DIR, 'themes');
const ASSETS_DIR = path.join(THEMES_DIR, 'assets');
const USER_MEDIA_DIR = path.join(THEMES_DIR, 'user_media');
const THEMES_JSON_PATH = path.join(THEMES_DIR, 'themes.json');
const ENV_FILE_PATH = path.join(ROOT_DIR, '.env');
const API_I2V_SCRIPT_PATH = path.join(__dirname, 'api_i2v.py');
const PRELAUNCH_HTML_PATH = path.join(THEMES_DIR, 'prelaunch_boot.html');
const PAYLOAD_PATH = path.join(DIST_DIR, 'theme_payload.js');
const LOG_FILE = path.join(ROOT_DIR, 'daemon.log');
const MEDIA_HOST = '127.0.0.1';
const MEDIA_PORT = parseInt(process.env.AGY_MEDIA_PORT || '', 10) || 47821;
const MEDIA_BASE_URL = `http://${MEDIA_HOST}:${MEDIA_PORT}`;
const DEFAULT_CONFIG = {};
const DEFAULT_BOOT_ASSETS = {
    starfieldBg: 'assets/starfield-boot-bg.jpg',
    agyColorIcon: 'assets/agy-icon-color.png',
    voice1: 'assets/voice/tawa_voice1.mp3',
    voice2: 'assets/voice/tawa_voice2.mp3',
    voice3: 'assets/voice/tawa_voice3.mp3',
    voice4: 'assets/voice/tawa_voice4.mp3',
    greetingFontVi: 'assets/fonts/mali-500-vi.woff2',
    greetingFontLatinExt: 'assets/fonts/mali-500-latin-ext.woff2',
    greetingFontLatin: 'assets/fonts/mali-500-latin.woff2',
};

const PRELAUNCH_DONE_TTL_MS = 20000;
const PRELAUNCH_ACTIVE_TTL_MS = 120000;
let prelaunchDoneAt = 0;
let prelaunchStartedAt = 0;

function prelaunchRecentlyDone() {
    return prelaunchDoneAt > 0 && (Date.now() - prelaunchDoneAt) < PRELAUNCH_DONE_TTL_MS;
}

function isPrelaunchInFlight() {
    return prelaunchStartedAt > 0 && prelaunchStartedAt > prelaunchDoneAt && (Date.now() - prelaunchStartedAt) < PRELAUNCH_ACTIVE_TTL_MS;
}

function resolvePortFile() {
    if (process.env.AGY_PORT_FILE) {
        return process.env.AGY_PORT_FILE;
    }

    const home = os.homedir();
    let candidates;
    if (process.platform === 'win32') {
        const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
        candidates = [
            path.join(appData, 'antigravity', 'DevToolsActivePort'),
            path.join(appData, 'Antigravity', 'DevToolsActivePort'),
        ];
    } else if (process.platform === 'darwin') {
        const appSupport = path.join(home, 'Library', 'Application Support');
        candidates = [
            path.join(appSupport, 'antigravity', 'DevToolsActivePort'),
            path.join(appSupport, 'Antigravity', 'DevToolsActivePort'),
        ];
    } else {
        const xdgConfig = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
        candidates = [
            path.join(xdgConfig, 'antigravity', 'DevToolsActivePort'),
            path.join(xdgConfig, 'Antigravity', 'DevToolsActivePort'),
        ];
    }

    return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

function log(msg) {
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    try {
        if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 512 * 1024) {
            fs.writeFileSync(LOG_FILE, '');
        }
        fs.appendFileSync(LOG_FILE, line);
    } catch (_) {}
    if (process.stdout.isTTY || process.env.AGY_DAEMON_STDOUT === '1') {
        process.stdout.write(line);
    }
}

function isPidAlive(pid) {
    try {
        process.kill(pid, 0);
        return true;
    } catch (_) {
        return false;
    }
}

function acquirePidLock() {
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            fs.writeFileSync(PID_FILE, String(process.pid), { encoding: 'utf8', flag: 'wx' });
            return;
        } catch (err) {
            if (!err || err.code !== 'EEXIST') throw err;
            let existingPid = 0;
            try {
                existingPid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
            } catch (_) {}
            if (existingPid && existingPid !== process.pid && isPidAlive(existingPid)) {
                log(`Another daemon instance is already running (PID ${existingPid}). Exiting.`);
                process.exit(0);
            }
            if (attempt === 0) {
                try { fs.unlinkSync(PID_FILE); } catch (_) {}
            } else {
                log('PID lock race lost to another daemon instance. Exiting.');
                process.exit(0);
            }
        }
    }
}

function removePidLock() {
    try {
        if (fs.existsSync(PID_FILE)) {
            const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
            if (pid === process.pid) {
                fs.unlinkSync(PID_FILE);
            }
        }
    } catch (_) {}
}

function readConfig() {
    try {
        if (fs.existsSync(CONFIG_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
            if (parsed && typeof parsed === 'object') {
                return { ...DEFAULT_CONFIG, ...parsed };
            }
        }
    } catch (err) {
        log(`Failed reading theme_config.json: ${err.message}`);
    }
    return { ...DEFAULT_CONFIG };
}

function saveConfig(next) {
    const tmpFile = `${CONFIG_FILE}.${process.pid}.${Date.now()}.tmp`;
    try {
        const merged = { ...readConfig(), ...next };
        fs.writeFileSync(tmpFile, JSON.stringify(merged, null, 2), 'utf8');
        fs.renameSync(tmpFile, CONFIG_FILE);
        return merged;
    } catch (err) {
        try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch (_) {}
        log(`Failed saving theme_config.json: ${err.message}`);
        return null;
    }
}

let lastAppIconKey = '';
let appIconUpdateQueued = null;
let appIconUpdateRunning = false;

function buildIcoFromPngBuffer(pngBuf) {
    const header = Buffer.alloc(22);
    header.writeUInt16LE(0, 0); // Reserved
    header.writeUInt16LE(1, 2); // ICO type
    header.writeUInt16LE(1, 4); // Image count
    header.writeUInt8(128, 6);  // Width
    header.writeUInt8(128, 7);  // Height
    header.writeUInt8(0, 8);    // Color palette count
    header.writeUInt8(0, 9);    // Reserved
    header.writeUInt16LE(1, 10); // Color planes
    header.writeUInt16LE(32, 12); // Bits per pixel
    header.writeUInt32LE(pngBuf.length, 14); // Image size
    header.writeUInt32LE(22, 18); // Offset to image data
    return Buffer.concat([header, pngBuf]);
}

function flushWindowsAppIconQueue() {
    if (appIconUpdateRunning || !appIconUpdateQueued) return;
    const item = appIconUpdateQueued;
    appIconUpdateQueued = null;
    appIconUpdateRunning = true;
    try {
        fs.mkdirSync(USER_MEDIA_DIR, { recursive: true });
        const pngPath = path.join(USER_MEDIA_DIR, 'active_app_icon.png');
        const icoPath = path.join(USER_MEDIA_DIR, 'active_app_icon.ico');
        const slug = String(item.themeName || 'active').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'active';
        const hash = crypto.createHash('sha1').update(item.pngBuf).digest('hex').slice(0, 8);
        const versionedIcoName = `app_icon_${slug}_${hash}.ico`;
        const versionedIcoPath = path.join(USER_MEDIA_DIR, versionedIcoName);
        const psPath = path.join(USER_MEDIA_DIR, 'apply_win_icon.ps1');

        const icoBuf = buildIcoFromPngBuffer(item.pngBuf);
        fs.writeFileSync(pngPath, item.pngBuf);
        fs.writeFileSync(icoPath, icoBuf);
        fs.writeFileSync(versionedIcoPath, icoBuf);

        // Clean up older versioned .ico files (best effort if Windows Explorer still locks an older file)
        try {
            for (const f of fs.readdirSync(USER_MEDIA_DIR)) {
                if (/^app_icon_.*\.ico$/i.test(f) && f !== versionedIcoName) {
                    try { fs.unlinkSync(path.join(USER_MEDIA_DIR, f)); } catch (_) {}
                }
            }
        } catch (_) {}

        if (process.platform === 'win32') {
            const psCode = `param([string]$PngPath, [string]$IcoPath)
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Drawing
$cs = @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
public static class AgyIconWin32 {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr SendMessageTimeoutW(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);
    [DllImport("shell32.dll")] public static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
    public static int ApplyToAntigravity(IntPtr hSmall, IntPtr hBig) {
        int updated = 0;
        var pidCache = new Dictionary<uint, bool>();
        EnumWindows((hWnd, lParam) => {
            if (!IsWindowVisible(hWnd)) return true;
            uint pid;
            GetWindowThreadProcessId(hWnd, out pid);
            bool match;
            if (!pidCache.TryGetValue(pid, out match)) {
                match = false;
                try {
                    using (var p = Process.GetProcessById((int)pid)) {
                        match = string.Equals(p.ProcessName, "Antigravity", StringComparison.OrdinalIgnoreCase);
                    }
                } catch {}
                pidCache[pid] = match;
            }
            if (!match) {
                var sb = new StringBuilder(256);
                GetWindowText(hWnd, sb, sb.Capacity);
                if (sb.ToString().IndexOf("Antigravity", StringComparison.OrdinalIgnoreCase) >= 0 &&
                    sb.ToString().IndexOf("Prelaunch", StringComparison.OrdinalIgnoreCase) < 0) {
                    match = true;
                }
            }
            if (match) {
                IntPtr res;
                SendMessageTimeoutW(hWnd, 0x0080, (IntPtr)0, hSmall, 2, 600, out res);
                SendMessageTimeoutW(hWnd, 0x0080, (IntPtr)1, hBig, 2, 600, out res);
                updated++;
            }
            return true;
        }, IntPtr.Zero);
        return updated;
    }
}
"@
Add-Type -TypeDefinition $cs -Language CSharp | Out-Null
$bmp = New-Object System.Drawing.Bitmap($PngPath)
$bmpSmall = New-Object System.Drawing.Bitmap($bmp, 32, 32)
$bmpBig = New-Object System.Drawing.Bitmap($bmp, 128, 128)
$hSmall = $bmpSmall.GetHicon()
$hBig = $bmpBig.GetHicon()
[void][AgyIconWin32]::ApplyToAntigravity($hSmall, $hBig)
$bmpSmall.Dispose()
$bmpBig.Dispose()
$bmp.Dispose()

$WshShell = New-Object -ComObject WScript.Shell
$Dirs = @(
    [Environment]::GetFolderPath('DesktopDirectory'),
    [Environment]::GetFolderPath('Programs'),
    (Join-Path $env:APPDATA 'Microsoft\\Internet Explorer\\Quick Launch\\User Pinned\\TaskBar')
) | Where-Object { $_ -and (Test-Path $_) }
$ChangedLnk = $false
foreach ($D in $Dirs) {
    Get-ChildItem -Path $D -Recurse -Filter '*.lnk' -ErrorAction SilentlyContinue | ForEach-Object {
        if ($_.Name -ieq 'AntigravityCustomTheme.lnk') { return }
        try {
            $Sc = $WshShell.CreateShortcut($_.FullName)
            $IsAgy = ($Sc.Arguments -like '*launch-antigravity-themed.ps1*') -or ($Sc.TargetPath -imatch '\\\\Antigravity\\.exe$') -or ($Sc.IconLocation -like '*active_app_icon.ico*') -or ($Sc.IconLocation -like '*app_icon_*.ico*')
            if ($IsAgy) {
                $Desired = "$IcoPath,0"
                if ($Sc.IconLocation -ne $Desired) {
                    $Sc.IconLocation = $Desired
                    $Sc.Save()
                    $ChangedLnk = $true
                }
            }
        } catch {}
    }
}
if ($ChangedLnk) {
    [AgyIconWin32]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
}
`;
            fs.writeFileSync(psPath, psCode, 'utf8');
            execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', psPath, '-PngPath', pngPath, '-IcoPath', versionedIcoPath], {
                timeout: 15000,
                windowsHide: true,
            }, (err) => {
                if (err) {
                    log(`App icon Win32 update note: ${err.message}`);
                } else {
                    log(`Updated Antigravity app & shortcut icon for "${item.themeName || 'active'}" (${versionedIcoName})`);
                }
                appIconUpdateRunning = false;
                if (appIconUpdateQueued) flushWindowsAppIconQueue();
            });
            return;
        }
    } catch (err) {
        log(`App icon write error: ${err.message}`);
    }
    appIconUpdateRunning = false;
    if (appIconUpdateQueued) flushWindowsAppIconQueue();
}

function handleUpdateAppIcon(payloadStr) {
    try {
        const job = JSON.parse(payloadStr || '{}');
        const key = String(job.key || '');
        const pngDataUrl = String(job.pngDataUrl || '');
        if (!pngDataUrl.startsWith('data:image/png;base64,')) return;
        const b64 = pngDataUrl.slice('data:image/png;base64,'.length);
        const pngBuf = Buffer.from(b64, 'base64');
        if (!pngBuf || pngBuf.length < 32) return;
        const slug = String(job.themeName || 'active').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'active';
        const hash = crypto.createHash('sha1').update(pngBuf).digest('hex').slice(0, 8);
        const versionedIcoPath = path.join(USER_MEDIA_DIR, `app_icon_${slug}_${hash}.ico`);
        if (key && key === lastAppIconKey && fs.existsSync(versionedIcoPath)) return;
        if (key) lastAppIconKey = key;
        appIconUpdateQueued = { key, themeName: String(job.themeName || ''), pngBuf };
        flushWindowsAppIconQueue();
    } catch (err) {
        log(`App icon payload parse error: ${err.message}`);
    }
}

let overlayProc = null;
let overlayStarting = false;
let overlayDisabled = false;
let livePetState = null;
let pendingOpenTarget = null;

function resolveAntigravityExePath() {
    if (process.platform !== 'win32') return '';
    const localApp = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const candidates = [
        path.join(localApp, 'Programs', 'antigravity', 'Antigravity.exe'),
        path.join(localApp, 'Programs', 'Antigravity', 'Antigravity.exe'),
    ];
    return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

function uriToFsPath(uri) {
    try {
        const s = String(uri || '').trim();
        if (!s.startsWith('file:///')) return s;
        let p = decodeURIComponent(s.slice('file:///'.length));
        if (process.platform === 'win32') p = p.replace(/\//g, '\\');
        return p;
    } catch (_) {
        return String(uri || '');
    }
}

function getRecentChatsAndProjects(limitChats = 12, limitProjects = 8) {
    const dbPath = path.join(os.homedir(), '.gemini', 'antigravity', 'conversation_summaries.db');
    const chats = [];
    const projects = [];
    const seenProj = new Set();
    if (!fs.existsSync(dbPath)) return { chats, projects };
    try {
        const { DatabaseSync } = require('node:sqlite');
        const db = new DatabaseSync(dbPath, { readOnly: true });
        try {
            const rows = db.prepare(
                `SELECT conversation_id, title, project_id, workspace_uris, last_modified_time
                 FROM conversation_summaries
                 WHERE title != '' AND COALESCE(killed, 0) = 0
                 ORDER BY last_modified_time DESC
                 LIMIT 40`
            ).all();
            for (const row of rows) {
                let workspacePath = '';
                try {
                    const uris = JSON.parse(row.workspace_uris || '[]');
                    if (Array.isArray(uris) && uris.length > 0) workspacePath = uriToFsPath(uris[0]);
                } catch (_) {}
                const projectName = workspacePath ? path.basename(workspacePath) : '';
                if (chats.length < limitChats) {
                    chats.push({
                        id: String(row.conversation_id || ''),
                        title: String(row.title || '').trim(),
                        projectId: String(row.project_id || ''),
                        workspacePath,
                        projectName,
                        lastModified: String(row.last_modified_time || ''),
                    });
                }
                if (workspacePath && !seenProj.has(workspacePath.toLowerCase()) && projects.length < limitProjects) {
                    seenProj.add(workspacePath.toLowerCase());
                    projects.push({
                        projectId: String(row.project_id || ''),
                        name: projectName || workspacePath,
                        path: workspacePath,
                        lastModified: String(row.last_modified_time || ''),
                    });
                }
                if (chats.length >= limitChats && projects.length >= limitProjects) break;
            }
        } finally {
            db.close();
        }
    } catch (err) {
        log(`Failed reading conversation_summaries.db: ${err.message}`);
    }
    return { chats, projects };
}

let winRegionProc = null;
let winRegionWaiters = [];

function ensureWinRegionHelper() {
    if (process.platform !== 'win32') return null;
    if (winRegionProc && winRegionProc.exitCode === null && !winRegionProc.killed && winRegionProc.stdin && !winRegionProc.stdin.destroyed) {
        return winRegionProc;
    }
    if (!fs.existsSync(WIN_REGION_SCRIPT_PATH)) return null;
    const pyExe = fs.existsSync('C:\\Python313\\python.exe') ? 'C:\\Python313\\python.exe' : 'py';
    const pyArgs = pyExe === 'py' ? ['-3.13', WIN_REGION_SCRIPT_PATH] : [WIN_REGION_SCRIPT_PATH];
    try {
        const proc = spawn(pyExe, pyArgs, {
            cwd: ROOT_DIR,
            stdio: ['pipe', 'pipe', 'ignore'],
            windowsHide: true,
        });
        winRegionProc = proc;
        if (proc.stdout) {
            let buf = '';
            proc.stdout.on('data', (chunk) => {
                buf += chunk.toString('utf8');
                const lines = buf.split(/\r?\n/);
                buf = lines.pop() || '';
                for (const ln of lines) {
                    const trimmed = ln.trim();
                    if (!trimmed) continue;
                    log(`win_region: ${trimmed}`);
                    let parsed = { ok: false };
                    try { parsed = JSON.parse(trimmed); } catch (_) {}
                    const w = winRegionWaiters.shift();
                    if (w) w(parsed);
                }
            });
        }
        proc.on('exit', () => {
            if (winRegionProc === proc) winRegionProc = null;
            while (winRegionWaiters.length) {
                const w = winRegionWaiters.shift();
                if (w) w({ ok: false, reason: 'helper_exited' });
            }
        });
        proc.on('error', () => {
            if (winRegionProc === proc) winRegionProc = null;
        });
        return proc;
    } catch (_) {
        return null;
    }
}

function sendWinRegionCommand(obj) {
    if (process.platform !== 'win32') return Promise.resolve({ ok: false, reason: 'unsupported_platform' });
    const proc = obj && obj.cmd === 'reset' ? winRegionProc : ensureWinRegionHelper();
    if (!proc || !proc.stdin || proc.stdin.destroyed) {
        return Promise.resolve({ ok: false, reason: 'no_helper' });
    }
    return new Promise((resolve) => {
        let done = false;
        const finish = (res) => {
            if (done) return;
            done = true;
            clearTimeout(t);
            resolve(res);
        };
        const t = setTimeout(() => finish({ ok: false, reason: 'timeout' }), 600);
        winRegionWaiters.push(finish);
        try {
            proc.stdin.write(JSON.stringify(obj) + '\n');
        } catch (err) {
            finish({ ok: false, reason: err.message });
        }
    });
}

function stopWinRegionHelper() {
    if (winRegionProc) {
        sendWinRegionCommand({ cmd: 'reset' });
        const p = winRegionProc;
        winRegionProc = null;
        try { p.stdin && p.stdin.end(); } catch (_) {}
        setTimeout(() => { try { p.kill('SIGTERM'); } catch (_) {} }, 120);
    }
}

function shouldRunOverlay() {
    return false;
}

function isOverlayActive() {
    if (overlayStarting) return true;
    if (overlayProc && overlayProc.exitCode === null && !overlayProc.killed) return true;
    try {
        if (fs.existsSync(OVERLAY_PID_FILE)) {
            const pid = parseInt(fs.readFileSync(OVERLAY_PID_FILE, 'utf8').trim(), 10);
            if (Number.isFinite(pid) && pid > 0 && isPidAlive(pid)) return true;
        }
    } catch (_) {}
    return false;
}

function broadcastOverlayActive(active) {
    const expr = `window.__AGY_OVERLAY_PET_ACTIVE__ = ${active ? 'true' : 'false'}; if (typeof window.__AGY_SET_OVERLAY_PET_ACTIVE__ === 'function') window.__AGY_SET_OVERLAY_PET_ACTIVE__(${active ? 'true' : 'false'});`;
    for (const s of sessions.values()) {
        if (s.evalExpr) s.evalExpr(expr);
    }
}

function removeOverlayPidFile() {
    try {
        if (fs.existsSync(OVERLAY_PID_FILE)) fs.unlinkSync(OVERLAY_PID_FILE);
    } catch (_) {}
}

function stopOverlay() {
    if (overlayProc) {
        const proc = overlayProc;
        overlayProc = null;
        try { proc.kill('SIGTERM'); } catch (_) {}
        if (process.platform === 'win32' && proc.pid) {
            try {
                execFile('taskkill', ['/F', '/PID', String(proc.pid)], { windowsHide: true }, () => {});
            } catch (_) {}
        }
    }
    try {
        if (fs.existsSync(OVERLAY_PID_FILE)) {
            const pid = parseInt(fs.readFileSync(OVERLAY_PID_FILE, 'utf8').trim(), 10);
            if (Number.isFinite(pid) && pid > 0 && isPidAlive(pid)) {
                try { process.kill(pid, 'SIGTERM'); } catch (_) {}
                if (process.platform === 'win32') {
                    try {
                        execFile('taskkill', ['/F', '/PID', String(pid)], { windowsHide: true }, () => {});
                    } catch (_) {}
                }
            }
        }
    } catch (_) {}
    removeOverlayPidFile();
    broadcastOverlayActive(false);
}

function resolvePythonwCmd() {
    const candidates = [
        'C:\\Python313\\pythonw.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python313', 'pythonw.exe'),
    ];
    for (const c of candidates) {
        if (c && fs.existsSync(c)) return { cmd: c, args: [OVERLAY_SCRIPT_PATH, '--port', String(MEDIA_PORT)] };
    }
    return { cmd: 'pyw', args: ['-3.13', OVERLAY_SCRIPT_PATH, '--port', String(MEDIA_PORT)] };
}

function startOverlay(usePythonFallback = false) {
    if (process.platform !== 'win32' || overlayDisabled) return;
    if (!fs.existsSync(OVERLAY_SCRIPT_PATH)) return;
    if (isOverlayActive()) return;

    overlayStarting = true;
    const spec = usePythonFallback
        ? { cmd: 'pythonw', args: [OVERLAY_SCRIPT_PATH, '--port', String(MEDIA_PORT)] }
        : resolvePythonwCmd();

    try {
        const cmdLine = `"${spec.cmd}" "${OVERLAY_SCRIPT_PATH}" --port ${MEDIA_PORT}`;
        const vbsPath = path.join(os.tmpdir(), 'agy_launch_overlay.vbs');
        const vbsBody = `CreateObject("WScript.Shell").Run "${cmdLine.replace(/"/g, '""')}", 4, False\r\n`;
        fs.writeFileSync(vbsPath, vbsBody, 'utf8');
        execFile('powershell.exe', [
            '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
            `Start-Process -FilePath 'explorer.exe' -ArgumentList '"${vbsPath.replace(/'/g, "''")}"'`
        ], {
            cwd: ROOT_DIR,
            timeout: 5000,
            windowsHide: true,
        }, (err) => {
            if (err && err.code === 'ENOENT') {
                overlayStarting = false;
                if (!usePythonFallback) {
                    startOverlay(true);
                    return;
                }
                log(`Pet overlay spawn error (${spec.cmd}): ${err.message}`);
                broadcastOverlayActive(false);
                return;
            }
            setTimeout(() => {
                execFile('powershell.exe', [
                    '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
                    `Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -and $_.CommandLine -match 'pet_overlay\\.py' } | Select-Object -First 1 -ExpandProperty ProcessId`
                ], { timeout: 5000, windowsHide: true }, (_e, stdout) => {
                    overlayStarting = false;
                    const pid = parseInt(String(stdout || '').trim(), 10);
                    if (Number.isFinite(pid) && pid > 0) {
                        try { fs.writeFileSync(OVERLAY_PID_FILE, String(pid), 'utf8'); } catch (_) {}
                        log(`Started pet overlay (${spec.cmd} PID ${pid})`);
                        broadcastOverlayActive(true);
                    } else {
                        log(`Started pet overlay (${spec.cmd})`);
                        broadcastOverlayActive(true);
                    }
                });
            }, 600);
        });
    } catch (err) {
        overlayStarting = false;
        log(`Failed to start pet overlay: ${err.message}`);
    }
}

function buildFallbackPetState() {
    const cfg = readConfig();
    const petPreset = String(cfg.petPreset || '').trim() || 'rocky';
    return {
        petSpriteUrl: String(cfg.petCustomSpriteUrl || '').trim() || `assets/pets/${petPreset}.webp`,
        activePetName: String(cfg.petCustomName || '').trim() || 'Companion',
        petConcept: '',
        petPos: cfg.petPos && typeof cfg.petPos === 'object' ? cfg.petPos : null,
        compW: Number(cfg.petCompW) || 340,
        statusState: 'idle',
        pillTone: 'idle',
        pillLabel: `${String(cfg.petCustomName || '').trim() || 'Companion'} · Idle`,
        primary: '#38bdf8',
        secondary: '#a855f7',
        glow: 'rgba(56, 189, 248, 0.28)',
        surface: 'rgba(12, 16, 28, 0.90)',
        borderColor: 'rgba(255, 255, 255, 0.16)',
        ink: '#f8fafc',
        muted: '#cbd5e1',
        isLight: false,
        radius: 14,
        frameBg: '#38bdf8',
        inputStyle: cfg.inputStyle || 'framed',
        inputCardBg: 'rgba(12, 16, 28, 0.94)',
        inputGlassBg: 'rgba(12, 16, 28, 0.84)',
        sticker: '',
        isOrnament: false,
        stickerW: 72,
        stickerH: 28,
        stickerTop: -14,
        stickerRight: 16,
        modelName: '',
        permissionMode: '',
        petChatDocked: cfg.petChatDocked !== false,
        voiceUrls: [],
    };
}

function pickPrimarySession() {
    for (const s of sessions.values()) {
        if (s && s.evalExpr) return s;
    }
    return null;
}

async function handlePetAction(payload) {
    if (!payload || typeof payload !== 'object') return {};
    const action = String(payload.action || '');

    if (action === 'save-pos') {
        const x = Number(payload.x);
        const y = Number(payload.y);
        if (Number.isFinite(x) && Number.isFinite(y)) {
            saveConfig({ petPos: { x: Math.round(x), y: Math.round(y) } });
            if (livePetState) livePetState.petPos = { x: Math.round(x), y: Math.round(y) };
        }
        return { ok: true };
    }

    if (action === 'set-comp-w') {
        const compW = Math.max(280, Math.min(1100, Math.round(Number(payload.compW) || 340)));
        saveConfig({ petCompW: compW });
        if (livePetState) livePetState.compW = compW;
        const s = pickPrimarySession();
        if (s && s.evalExpr) {
            s.evalExpr(`window.__AGY_BETTER_PET_CTRL__ && window.__AGY_BETTER_PET_CTRL__.setExternalCompW && window.__AGY_BETTER_PET_CTRL__.setExternalCompW(${compW});`);
        }
        return { compW };
    }

    if (action === 'hide-pet') {
        saveConfig({ petEnabled: false });
        stopOverlay();
        for (const s of sessions.values()) {
            s.reinject && s.reinject();
        }
        return { hidden: true };
    }

    if (action === 'launch-antigravity') {
        const conversationId = String(payload.conversationId || '').trim();
        const projectId = String(payload.projectId || '').trim();
        const projectPath = String(payload.projectPath || '').trim();
        const sNow = pickPrimarySession();
        if (sNow && sNow.evalExpr && conversationId) {
            const targetPath = `/c/${encodeURIComponent(conversationId)}${projectId ? `?project=${encodeURIComponent(projectId)}` : ''}`;
            sNow.evalExpr(`window.location.href = ${JSON.stringify(targetPath)};`);
            return { ok: true, navigated: true };
        }
        if (conversationId) {
            pendingOpenTarget = { conversationId, projectId, createdAt: Date.now() };
        }
        const exe = resolveAntigravityExePath();
        if (!exe || !fs.existsSync(exe)) {
            return { ok: false, error: 'Antigravity.exe not found' };
        }
        const args = [];
        if (projectPath && fs.existsSync(projectPath)) args.push(projectPath);
        args.push('--remote-debugging-port=0');
        try {
            const child = spawn(exe, args, { detached: true, stdio: 'ignore' });
            child.unref();
            log(`Launched Antigravity from pet overlay (args=${JSON.stringify(args)})`);
            return { ok: true, launched: true };
        } catch (err) {
            return { ok: false, error: err.message };
        }
    }

    const s = pickPrimarySession();
    if (!s || !s.send) {
        return { ok: false, error: 'No active Antigravity session' };
    }

    if (action === 'anchor') {
        const data = JSON.stringify({
            screenX: Number(payload.screenX) || 0,
            screenY: Number(payload.screenY) || 0,
            pillBottomScreenY: Number(payload.pillBottomScreenY) || 0,
        });
        s.evalExpr(`window.__AGY_BETTER_PET_CTRL__ && window.__AGY_BETTER_PET_CTRL__.setExternalAnchor && window.__AGY_BETTER_PET_CTRL__.setExternalAnchor(${data});`);
        return { ok: true };
    }

    if (action === 'toggle-chat') {
        const data = JSON.stringify({
            screenX: Number(payload.screenX) || 0,
            screenY: Number(payload.screenY) || 0,
            pillBottomScreenY: Number(payload.pillBottomScreenY) || 0,
            compW: Number(payload.compW) || 340,
        });
        const res = await s.send('Runtime.evaluate', {
            expression: `(function(){ const c = window.__AGY_BETTER_PET_CTRL__; if (!c || typeof c.toggleExternalChat !== 'function') return false; return Boolean(c.toggleExternalChat(${data})); })()`,
            returnByValue: true,
        });
        return { chatOpen: Boolean(res && res.result && res.result.value) };
    }

    if (action === 'toggle-dock') {
        const res = await s.send('Runtime.evaluate', {
            expression: `(function(){ const c = window.__AGY_BETTER_PET_CTRL__; if (c && typeof c.toggleExternalDock === 'function') return c.toggleExternalDock(); return false; })()`,
            returnByValue: true,
        });
        return { docked: Boolean(res && res.result && res.result.value) };
    }

    if (action === 'studio') {
        s.evalExpr(`document.getElementById('agy-btn-open') && document.getElementById('agy-btn-open').click();`);
        return { ok: true };
    }

    if (action === 'gen-voice') {
        s.evalExpr(`window.__AGY_BETTER_PET_CTRL__ && window.__AGY_BETTER_PET_CTRL__.openVoiceGenerator && window.__AGY_BETTER_PET_CTRL__.openVoiceGenerator();`);
        return { ok: true };
    }

    if (action === 'send-chat') {
        const text = JSON.stringify(String(payload.text || ''));
        const res = await s.send('Runtime.evaluate', {
            expression: `(function(){
                const txt = ${text};
                if (!txt) return false;
                const comp = document.querySelector('.surface-composer[data-agy-composer-host="1"]') || document.querySelector('.surface-composer');
                if (!comp) return false;
                const ed = comp.querySelector('[data-lexical-editor="true"], [contenteditable="true"], textarea');
                if (!ed) return false;
                ed.focus();
                if (ed.tagName === 'TEXTAREA') {
                    ed.value = txt;
                    ed.dispatchEvent(new Event('input', { bubbles: true }));
                } else {
                    try { document.execCommand('selectAll', false, null); } catch (_) {}
                    try { document.execCommand('insertText', false, txt); } catch (_) {
                        ed.textContent = txt;
                        ed.dispatchEvent(new InputEvent('input', { bubbles: true, data: txt, inputType: 'insertText' }));
                    }
                }
                setTimeout(() => {
                    const sendBtn = comp.querySelector('button[aria-label*="Send" i], button[data-testid*="send" i], button[type="submit"]');
                    if (sendBtn && !sendBtn.disabled) {
                        sendBtn.click();
                    } else {
                        ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
                    }
                }, 40);
                return true;
            })()`,
            returnByValue: true,
        });
        return { sent: Boolean(res && res.result && res.result.value) };
    }

    return {};
}

let missingPayloadLogged = false;
function buildInjectedSource() {
    if (!fs.existsSync(PAYLOAD_PATH)) {
        if (!missingPayloadLogged) {
            log(`Payload not built yet (${PAYLOAD_PATH}). Run: python scripts/build_payload.py`);
            missingPayloadLogged = true;
        }
        return null;
    }
    missingPayloadLogged = false;

    const cfg = readConfig();
    const cfgJson = JSON.stringify(cfg);
    const payloadCode = fs.readFileSync(PAYLOAD_PATH, 'utf8');
    const overlayActive = isOverlayActive() || shouldRunOverlay(cfg);
    const suppressBootPrefix = (prelaunchRecentlyDone() || isPrelaunchInFlight())
        ? 'window.__AGY_BOOT_PLAYED__ = true;\nwindow.__AGY_BOOT_FINISHED__ = true;\nwindow.__AGY_INTRO_SHOWN_ONCE__ = true;\n'
        : '';
    return `window.__AGY_MEDIA_BASE_URL__ = ${JSON.stringify(MEDIA_BASE_URL)};\nwindow.__AGY_INITIAL_CONFIG__ = ${cfgJson};\nwindow.__AGY_OVERLAY_PET_ACTIVE__ = ${overlayActive ? 'true' : 'false'};\n${suppressBootPrefix}${payloadCode}`;
}

function getPortInfo() {
    const portFile = resolvePortFile();
    if (fs.existsSync(portFile)) {
        const lines = fs
            .readFileSync(portFile, 'utf8')
            .trim()
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
        const port = parseInt(lines[0], 10);
        if (Number.isFinite(port) && port > 0) {
            return { port, token: lines[1] || '', source: portFile };
        }
    }
    const envPort = parseInt(process.env.AGY_CDP_PORT || '', 10);
    if (Number.isFinite(envPort) && envPort > 0) {
        return { port: envPort, token: '', source: 'AGY_CDP_PORT' };
    }
    return { port: 9222, token: '', source: 'fallback:9222', isFallback: true };
}

function fetchJson(url) {
    return new Promise((resolve, reject) => {
        const req = http.get(url, { timeout: 2000 }, (res) => {
            let body = '';
            res.on('data', (chunk) => {
                body += chunk;
            });
            res.on('end', () => {
                try {
                    resolve(JSON.parse(body));
                } catch (err) {
                    reject(err);
                }
            });
        });
        req.on('timeout', () => req.destroy(new Error('HTTP timeout')));
        req.on('error', reject);
    });
}

const sessions = new Map();
const pluginSessions = new Map();

function buildPluginGlassExpr() {
    const cfg = readConfig() || {};
    let activeThemeObj = (cfg.customThemes && cfg.themeName && cfg.customThemes[cfg.themeName]) || null;
    if (!activeThemeObj && cfg.themeName) {
        try {
            const themesPath = path.join(ROOT_DIR, 'themes', 'themes.json');
            if (fs.existsSync(themesPath)) {
                const builtIns = JSON.parse(fs.readFileSync(themesPath, 'utf8'));
                if (builtIns && builtIns[cfg.themeName]) activeThemeObj = builtIns[cfg.themeName];
            }
        } catch (_) {}
    }
    const isLight = Boolean(
        activeThemeObj && typeof activeThemeObj.isLight === 'boolean'
            ? activeThemeObj.isLight
            : (cfg.themeName && /light|paper|sakura|snow|ivory|day/i.test(String(cfg.themeName)))
    );
    const accent = (activeThemeObj && activeThemeObj.primary) || '#ff6b35';
    const bodyInk = (activeThemeObj && activeThemeObj.uiTextColor) || (isLight ? '#0f172a' : '#f8fafc');
    const mutedInk = (activeThemeObj && activeThemeObj.uiMutedColor) || (isLight ? '#334155' : '#e8eeff');
    const headingInk = (activeThemeObj && activeThemeObj.headingColor) || accent;
    const shadowRgb = (activeThemeObj && activeThemeObj.textShadowRgb) || (isLight ? '255, 255, 255' : '0, 0, 0');
    const fontVibe = (activeThemeObj && activeThemeObj.fontVibe)
        || (activeThemeObj && activeThemeObj.dynamicPack && activeThemeObj.dynamicPack.uiDesign && activeThemeObj.dynamicPack.uiDesign.fontVibe)
        || 'sans';
    const fontPairs = {
        serif: { heading: '"Cormorant Garamond", "Playfair Display", Georgia, serif', body: '"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif' },
        literary: { heading: '"Lora", Georgia, serif', body: '"Lora", "Be Vietnam Pro", Georgia, serif' },
        rounded: { heading: '"Quicksand", "Nunito", "Segoe UI", sans-serif', body: '"Nunito", "Be Vietnam Pro", "Segoe UI", sans-serif' },
        cyber: { heading: '"Chakra Petch", "Space Grotesk", "Segoe UI", sans-serif', body: '"Space Grotesk", "Be Vietnam Pro", "Segoe UI", sans-serif' },
        display: { heading: '"Chakra Petch", "Space Grotesk", "Segoe UI", sans-serif', body: '"Space Grotesk", "Be Vietnam Pro", "Segoe UI", sans-serif' },
        pixel: { heading: '"Chakra Petch", "JetBrains Mono", Consolas, monospace', body: '"Be Vietnam Pro", "Space Grotesk", "Segoe UI", sans-serif' },
        mono: { heading: '"JetBrains Mono", "Cascadia Code", Consolas, monospace', body: '"JetBrains Mono", "Be Vietnam Pro", Consolas, monospace' },
        sans: { heading: '"Plus Jakarta Sans", "Be Vietnam Pro", "Segoe UI", sans-serif', body: '"Be Vietnam Pro", "Plus Jakarta Sans", "Segoe UI", sans-serif' },
    };
    const fPair = fontPairs[fontVibe] || fontPairs.sans;
    const hairline = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.22)';
    const crispShadow = isLight
        ? '0 1px 2px rgba(255, 255, 255, 0.90)'
        : `0 1px 2px rgba(${shadowRgb}, 0.98), 0 0 4px rgba(${shadowRgb}, 0.90), 0 0 9px rgba(${shadowRgb}, 0.62)`;
    const fontsHref = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Chakra+Petch:wght@500;600;700&family=Cormorant+Garamond:wght@600;700&family=JetBrains+Mono:wght@400;500;600&family=Lora:wght@400;500;600;700&family=Nunito:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Quicksand:wght@500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap';
    const css = `
      html, body, #root, #app, main, header, .header, nav, .tabs, .app, .board, [class*="container"], [class*="shell"] {
        background: transparent !important;
        background-color: transparent !important;
      }
      body, body :is(p, span, div, a, button, label, li, small, time) {
        font-family: ${fPair.body} !important;
        color: ${bodyInk} !important;
        text-shadow: ${crispShadow} !important;
      }
      body :is(h1, h2, h3, h4, .title) {
        font-family: ${fPair.heading} !important;
        color: ${headingInk} !important;
        text-shadow: ${crispShadow} !important;
      }
      body :is(pre, code, kbd, samp) {
        font-family: ui-monospace, "JetBrains Mono", "Cascadia Code", Consolas, monospace !important;
      }
      body :is(button, a, span, div, p)[style*="color"],
      body :is(.muted, .subtitle, .desc, .meta, [class*="muted"], [class*="secondary"], [class*="sub"], [class*="dim"]) {
        color: ${mutedInk} !important;
        opacity: 0.96 !important;
        text-shadow: ${crispShadow} !important;
      }
      body :is(.dot, [class*="dot"], [class*="badge"], [class*="status"]):not(div.header) {
        color: revert !important;
      }
      /* Keep Swarm Board header + search toolbar pinned above the scroll container so feed text never overlaps behind transparent Glass */
      html:has(> body > #board),
      html:has(> body > #board) > body {
        height: 100% !important;
        overflow: hidden !important;
      }
      #board {
        display: flex !important;
        flex-direction: column !important;
        height: 100vh !important;
        overflow: hidden !important;
      }
      #board > header.header {
        position: relative !important;
        top: auto !important;
        flex-shrink: 0 !important;
        background: transparent !important;
        border-bottom: 1px solid ${hairline} !important;
      }
      #board > main.main {
        flex: 1 1 0% !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        padding-top: 12px !important;
      }
      #board > main.main:has(> #tab-feed.active) {
        display: flex !important;
        flex-direction: column !important;
        overflow: hidden !important;
      }
      #board #tab-feed.active {
        flex: 1 1 0% !important;
        min-height: 0 !important;
        display: flex !important;
        flex-direction: column !important;
      }
      #board #tab-feed > .toolbar {
        position: relative !important;
        top: auto !important;
        flex-shrink: 0 !important;
        margin-top: 0 !important;
        padding: 0 0 10px 0 !important;
        background: transparent !important;
        box-shadow: none !important;
        clip-path: none !important;
        border-bottom: 1px solid ${hairline} !important;
      }
      #board #tab-feed > #feed {
        flex: 1 1 0% !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        padding-top: 10px !important;
      }
      :is(.card, .panel, .surface, [class*="card"], [class*="panel"], [class*="box"]):not(button):not(.header-row) {
        background: ${isLight ? 'rgba(255, 255, 255, 0.56)' : 'rgba(8, 12, 24, 0.44)'} !important;
        border-color: ${hairline} !important;
        backdrop-filter: none !important;
      }
      ::-webkit-scrollbar { width: 5px; height: 5px; }
      ::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent !important; }
      ::-webkit-scrollbar-thumb { background: ${accent}66 !important; border-radius: 9999px; }
    `;
    return `(() => {
      try {
        if (!document.getElementById('agy-plugin-fonts')) {
          const fl = document.createElement('link');
          fl.id = 'agy-plugin-fonts';
          fl.rel = 'stylesheet';
          fl.href = ${JSON.stringify(fontsHref)};
          (document.head || document.documentElement).appendChild(fl);
        }
        let s = document.getElementById('agy-plugin-glass-style');
        if (!s) {
          s = document.createElement('style');
          s.id = 'agy-plugin-glass-style';
          (document.head || document.documentElement).appendChild(s);
        }
        s.textContent = ${JSON.stringify(css)};
      } catch (_) {}
    })();`;
}

function createPluginSession(target) {
    let ws;
    try {
        ws = new WebSocket(target.webSocketDebuggerUrl);
    } catch (_) {
        return;
    }
    const pSession = { id: target.id, ws, evalGlass: null };
    pluginSessions.set(target.id, pSession);

    let nextId = 1;
    const send = (method, params = {}) => new Promise((resolve) => {
        if (ws.readyState !== 1) return resolve(null);
        const id = nextId++;
        const onMsg = (ev) => {
            try {
                const d = JSON.parse(String(ev.data));
                if (d.id === id) { ws.removeEventListener('message', onMsg); resolve(d.result); }
            } catch (_) {}
        };
        ws.addEventListener('message', onMsg);
        ws.send(JSON.stringify({ id, method, params }));
        setTimeout(() => { ws.removeEventListener('message', onMsg); resolve(null); }, 4000);
    });

    pSession.evalGlass = async () => {
        const expr = buildPluginGlassExpr();
        await send('Runtime.evaluate', { expression: expr, awaitPromise: false });
    };

    ws.addEventListener('message', async (ev) => {
        try {
            const msg = JSON.parse(String(ev.data));
            if (msg.method === 'Page.loadEventFired' || msg.method === 'Page.domContentEventFired') {
                await pSession.evalGlass();
            }
        } catch (_) {}
    });

    ws.addEventListener('open', async () => {
        await send('Page.enable');
        await send('Runtime.enable');
        const expr = buildPluginGlassExpr();
        await send('Page.addScriptToEvaluateOnNewDocument', { source: expr });
        await send('Runtime.evaluate', { expression: expr, awaitPromise: false });
    });

    const cleanup = () => {
        if (pluginSessions.get(target.id) === pSession) pluginSessions.delete(target.id);
    };
    ws.addEventListener('close', cleanup);
    ws.addEventListener('error', cleanup);
}
let lastPort = null;
let reloadTimer = null;

function createSession(target) {
    const ws = new globalThis.WebSocket(target.webSocketDebuggerUrl);
    let nextId = 1;
    const pending = new Map();
    const session = { id: target.id, ws, target };
    sessions.set(target.id, session);

    function send(method, params = {}) {
        return new Promise((resolve, reject) => {
            if (ws.readyState !== 1) {
                reject(new Error('WebSocket is not open'));
                return;
            }
            const id = nextId++;
            pending.set(id, { resolve, reject });
            ws.send(JSON.stringify({ id, method, params }));
        });
    }

    session.send = send;
    session.evalExpr = async (expression) => {
        try {
            await send('Runtime.evaluate', { expression, awaitPromise: false });
        } catch (_) {}
    };
    session.evalValue = async (expression) => {
        try {
            const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
            return res && res.result ? res.result.value : undefined;
        } catch (_) {
            return undefined;
        }
    };

    async function ensureBindings() {
        const names = ['agySaveThemeConfig', 'agyDesignThemeV2', 'agyYtSearch', 'agyYtResolve', 'agyUpdateAppIcon', 'agyGeneratePetVoice'];
        for (const name of names) {
            try { await send('Runtime.removeBinding', { name }); } catch (_) {}
            try { await send('Runtime.addBinding', { name }); } catch (_) {}
        }
    }

    let reinjecting = false;
    let reinjectTimer = null;
    session.reinject = async () => {
        if (reinjecting) return;
        const src = buildInjectedSource();
        if (!src) return;
        reinjecting = true;
        try {
            await ensureBindings();
            await send('Runtime.evaluate', { expression: src, awaitPromise: false });
        } catch (_) {
        } finally {
            reinjecting = false;
        }
    };

    session.scheduleReinject = (delayMs = 150) => {
        if (reinjectTimer) clearTimeout(reinjectTimer);
        reinjectTimer = setTimeout(() => {
            reinjectTimer = null;
            session.reinject();
        }, delayMs);
    };

    const targetUrlStr = String((target && target.url) || '');
    const isThemeableTarget = isThemeableUrl(targetUrlStr);

    session.ensureHealthy = async () => {
        if (!isThemeableTarget || ws.readyState !== 1 || reinjecting) return;
        try {
            const res = await send('Runtime.evaluate', {
                expression: "Boolean(document.getElementById('antigravity-custom-theme-active') && document.getElementById('agy-custom-theme-topbar-btn'))",
                returnByValue: true,
                awaitPromise: false,
            });
            if (!res || !res.result || res.result.value !== true) {
                log(`Self-healing target ${target.id} (theme or topbar button missing).`);
                await session.reinject();
            }
        } catch (_) {}
    };

    ws.addEventListener('message', async (event) => {
        let msg;
        try {
            msg = JSON.parse(String(event.data));
        } catch (_) {
            return;
        }

        if (msg.id && pending.has(msg.id)) {
            const p = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) p.reject(new Error(msg.error.message || 'CDP error'));
            else p.resolve(msg.result);
            return;
        }

        if (msg.method === 'Runtime.bindingCalled' && msg.params && msg.params.name === 'agySaveThemeConfig') {
            try {
                const payload = JSON.parse(msg.params.payload || '{}');
                const merged = saveConfig(payload);
                const cfgNow = merged || readConfig();
                if (shouldRunOverlay(cfgNow)) {
                    startOverlay();
                } else {
                    stopOverlay();
                }
                const syncExpr = merged
                    ? `window.__AGY_INITIAL_CONFIG__ = ${JSON.stringify(merged)};`
                    : '';
                for (const other of sessions.values()) {
                    if (other.id !== target.id) {
                        if (syncExpr) {
                            other.evalExpr && other.evalExpr(syncExpr);
                        }
                        other.reinject();
                    }
                }
                for (const ps of pluginSessions.values()) {
                    ps.evalGlass && ps.evalGlass();
                }
            } catch (err) {
                log(`Config binding error: ${err.message}`);
            }
            return;
        }

        if (msg.method === 'Runtime.bindingCalled' && msg.params && msg.params.name === 'agyYtSearch') {
            let job = null;
            try { job = JSON.parse(msg.params.payload || '{}'); } catch (_) {}
            if (job && job.id && job.q) {
                const reply = (obj) => {
                    const expr = `window.__AGY_YT_SEARCH_CB__ && window.__AGY_YT_SEARCH_CB__(${JSON.stringify(job.id)}, ${JSON.stringify(JSON.stringify(obj))})`;
                    send('Runtime.evaluate', { expression: expr }).catch(() => {});
                };
                searchYouTubeTracks(job.q)
                    .then((results) => reply({ ok: true, results }))
                    .catch((err) => reply({ ok: false, error: err.message }));
            }
            return;
        }

        if (msg.method === 'Runtime.bindingCalled' && msg.params && msg.params.name === 'agyYtResolve') {
            let job = null;
            try { job = JSON.parse(msg.params.payload || '{}'); } catch (_) {}
            if (job && job.id && job.v) {
                const reply = (obj) => {
                    const expr = `window.__AGY_YT_RESOLVE_CB__ && window.__AGY_YT_RESOLVE_CB__(${JSON.stringify(job.id)}, ${JSON.stringify(JSON.stringify(obj))})`;
                    send('Runtime.evaluate', { expression: expr }).catch(() => {});
                };
                resolveYtAudioStream(job.v, false)
                    .then((info) => reply({ ok: true, url: info.url, durationSec: info.durationSec }))
                    .catch((err) => reply({ ok: false, error: err.message }));
            }
            return;
        }

        if (msg.method === 'Runtime.bindingCalled' && msg.params && msg.params.name === 'agyDesignThemeV2') {
            let job = null;
            try {
                job = JSON.parse(msg.params.payload || '{}');
            } catch (_) {}
            if (job && job.id && (job.image || job.existingWallpaperPath)) {
                const reply = (obj) => {
                    const expr = `window.__AGY_DESIGN_RESULT_V2__ && window.__AGY_DESIGN_RESULT_V2__(${JSON.stringify(job.id)}, ${JSON.stringify(JSON.stringify(obj))})`;
                    send('Runtime.evaluate', { expression: expr }).catch(() => {});
                };
                designTheme(job.image || '', {
                    log,
                    width: job.width,
                    height: job.height,
                    userPrompt: typeof job.userPrompt === 'string' ? job.userPrompt : '',
                    existingThemeName: typeof job.existingThemeName === 'string' ? job.existingThemeName : '',
                    existingTheme: job.existingTheme && typeof job.existingTheme === 'object' ? job.existingTheme : null,
                    existingWallpaperPath: typeof job.existingWallpaperPath === 'string' ? job.existingWallpaperPath : '',
                })
                    .then((res) => reply({
                        theme: res.theme,
                        wallpaperDataUrl: res.wallpaperDataUrl || '',
                        wpMeta: res.wpMeta || null,
                    }))
                    .catch((err) => {
                        log(`Theme design failed: ${err.message}`);
                        reply({ error: err.message });
                    });
            }
            return;
        }

        if (msg.method === 'Runtime.bindingCalled' && msg.params && msg.params.name === 'agyUpdateAppIcon') {
            handleUpdateAppIcon(msg.params.payload || '{}');
            return;
        }

        if (msg.method === 'Runtime.bindingCalled' && msg.params && msg.params.name === 'agyGeneratePetVoice') {
            let job = null;
            try { job = JSON.parse(msg.params.payload || '{}'); } catch (_) {}
            if (job && job.id) {
                const reply = (obj) => {
                    const expr = `window.__AGY_VOICE_GEN_CB__ && window.__AGY_VOICE_GEN_CB__(${JSON.stringify(job.id)}, ${JSON.stringify(JSON.stringify(obj))})`;
                    send('Runtime.evaluate', { expression: expr }).catch(() => {});
                };
                generatePetVoiceClips(job)
                    .then((res) => reply({ ok: true, ...res }))
                    .catch((err) => reply({ ok: false, error: err.message || String(err) }));
            }
            return;
        }

        if (
            (msg.method === 'Page.frameNavigated' && msg.params && msg.params.frame && !msg.params.frame.parentId) ||
            msg.method === 'Page.loadEventFired' ||
            msg.method === 'Page.domContentEventFired'
        ) {
            session.scheduleReinject(150);
        }
    });

    ws.addEventListener('open', async () => {
        try {
            await send('Page.enable');
            await send('Runtime.enable');
            await ensureBindings();

            const src = buildInjectedSource();
            if (src) {
                await send('Page.addScriptToEvaluateOnNewDocument', { source: src });
                await send('Runtime.evaluate', { expression: src, awaitPromise: false });
            }
            log(`Attached target ${target.id} (${target.url})`);
            if (pendingOpenTarget && (Date.now() - pendingOpenTarget.createdAt) < 45000) {
                const pt = pendingOpenTarget;
                pendingOpenTarget = null;
                const navPath = `/c/${encodeURIComponent(pt.conversationId)}${pt.projectId ? `?project=${encodeURIComponent(pt.projectId)}` : ''}`;
                setTimeout(() => {
                    session.evalExpr(`window.location.href = ${JSON.stringify(navPath)};`);
                }, 900);
            }
        } catch (err) {
            log(`Attach error for ${target.id}: ${err.message}`);
        }
    });

    const healthTimer = setInterval(() => {
        session.ensureHealthy();
    }, 10000);

    const cleanup = () => {
        clearInterval(healthTimer);
        if (reinjectTimer) {
            clearTimeout(reinjectTimer);
            reinjectTimer = null;
        }
        for (const p of pending.values()) {
            p.reject(new Error('WebSocket closed'));
        }
        pending.clear();
        sessions.delete(target.id);
    };
    ws.addEventListener('close', cleanup);
    ws.addEventListener('error', cleanup);
}

let missingCdpLogged = false;
let scanInProgress = false;

function isThemeableUrl(url) {
    if (
        !url ||
        url.startsWith('devtools://') ||
        url.startsWith('chrome-extension://') ||
        url.startsWith('data:') ||
        url.startsWith('about:') ||
        url.includes(`:${MEDIA_PORT}/prelaunch_boot.html`)
    ) {
        return false;
    }
    return (
        url.includes('127.0.0.1') ||
        url.includes('localhost') ||
        url.includes('workbench') ||
        url.includes('launchpad') ||
        url.startsWith('vscode-file://') ||
        url.startsWith('antigravity://')
    );
}

async function scanPages() {
    if (scanInProgress) return;
    scanInProgress = true;
    try {
    const info = getPortInfo();
    if (!info) return;

    if (lastPort !== null && lastPort !== info.port) {
        for (const s of sessions.values()) {
            try {
                s.ws.close();
            } catch (_) {}
        }
        sessions.clear();
    }
    lastPort = info.port;

    let targets;
    try {
        targets = await fetchJson(`http://127.0.0.1:${info.port}/json`);
        missingCdpLogged = false;
    } catch (_) {
        if (!missingCdpLogged) {
            log(`Waiting for Antigravity CDP (${info.source}, port ${info.port}). Ensure Antigravity is running with DevToolsActivePort or --remote-debugging-port=9222.`);
            missingCdpLogged = true;
        }
        return;
    }
    if (!Array.isArray(targets)) return;

    const pages = targets.filter((t) => {
        if (!t || t.type !== 'page' || !t.webSocketDebuggerUrl) return false;
        return isThemeableUrl(String(t.url || ''));
    });

    const liveIds = new Set(pages.map((p) => p.id));
    for (const [id, session] of sessions.entries()) {
        if (!liveIds.has(id)) {
            try {
                session.ws.close();
            } catch (_) {}
            sessions.delete(id);
        }
    }

    for (const page of pages) {
        if (!sessions.has(page.id)) {
            createSession(page);
        }
    }

    const pluginFrames = targets.filter((t) =>
        t && t.type === 'iframe' && t.webSocketDebuggerUrl && String(t.url || '').startsWith('plugin://')
    );
    const livePluginIds = new Set(pluginFrames.map((f) => f.id));
    for (const [id, ps] of pluginSessions.entries()) {
        if (!livePluginIds.has(id)) {
            try { ps.ws.close(); } catch (_) {}
            pluginSessions.delete(id);
        }
    }
    for (const pf of pluginFrames) {
        if (!pluginSessions.has(pf.id)) {
            createPluginSession(pf);
        }
    }
    } finally {
        scanInProgress = false;
    }
}

function watchPayload() {
    try {
        if (!fs.existsSync(DIST_DIR)) {
            fs.mkdirSync(DIST_DIR, { recursive: true });
        }
        fs.watch(DIST_DIR, (_eventType, filename) => {
            if (filename && filename !== 'theme_payload.js') return;
            clearTimeout(reloadTimer);
            reloadTimer = setTimeout(() => {
                log('Detected dist/theme_payload.js update; hot-reloading attached pages.');
                for (const s of sessions.values()) {
                    s.reinject();
                }
            }, 250);
        });
    } catch (err) {
        log(`fs.watch skipped: ${err.message}`);
    }
}

function execAsync(cmd, args, opts = {}) {
    return new Promise((resolve, reject) => {
        execFile(cmd, args, {
            cwd: ROOT_DIR,
            windowsHide: true,
            timeout: opts.timeout || 25000,
            env: {
                ...process.env,
                GIT_TERMINAL_PROMPT: '0',
                GCM_INTERACTIVE: 'never',
            },
        }, (err, stdout, stderr) => {
            if (err) {
                err.stderr = stderr;
                err.stdout = stdout;
                reject(err);
            } else {
                resolve({ stdout: String(stdout || '').trim(), stderr: String(stderr || '').trim() });
            }
        });
    });
}

let updateInProgress = false;
let lastUpdateErr = '';
async function checkForUpdates() {
    if (updateInProgress || process.env.AGY_AUTO_UPDATE === '0') return;
    if (!fs.existsSync(path.join(ROOT_DIR, '.git'))) return;
    updateInProgress = true;
    try {
        const statusRes = await execAsync('git', ['status', '--porcelain', '--untracked-files=no'], { timeout: 10000 });
        if (statusRes.stdout) {
            return; // Skip auto-update when local tracked files are modified
        }

        await execAsync('git', ['fetch', '--quiet', 'origin'], { timeout: 25000 });
        const headRes = await execAsync('git', ['rev-parse', 'HEAD'], { timeout: 5000 });
        let upstreamRef = '@{u}';
        let remoteRes;
        try {
            remoteRes = await execAsync('git', ['rev-parse', upstreamRef], { timeout: 5000 });
        } catch (_) {
            upstreamRef = 'origin/main';
            remoteRes = await execAsync('git', ['rev-parse', upstreamRef], { timeout: 5000 });
        }

        const oldHead = headRes.stdout;
        const newHead = remoteRes.stdout;
        if (!oldHead || !newHead || oldHead === newHead) {
            lastUpdateErr = '';
            return;
        }

        log(`Auto-update: found new commit ${newHead.slice(0, 7)} (current ${oldHead.slice(0, 7)}). Pulling...`);
        await execAsync('git', ['pull', '--ff-only', '--quiet'], { timeout: 30000 });

        const diffRes = await execAsync('git', ['diff', '--name-only', oldHead, newHead], { timeout: 10000 });
        const changedFiles = diffRes.stdout.split(/\r?\n/).filter(Boolean);
        log(`Auto-update: pulled ${changedFiles.length} file(s): ${changedFiles.join(', ')}`);

        const buildScript = path.join(ROOT_DIR, 'scripts', 'build_payload.js');
        if (fs.existsSync(buildScript)) {
            await execAsync(process.execPath, [buildScript], { timeout: 30000 });
            log('Auto-update: rebuilt dist/theme_payload.js.');
        }

        lastUpdateErr = '';
        const needsDaemonRestart = changedFiles.some((f) => f === 'daemon/theme_daemon.js' || f === 'daemon/theme_designer.js');
        if (needsDaemonRestart) {
            log('Auto-update: daemon code changed; restarting daemon process...');
            for (const s of sessions.values()) {
                try { s.ws.close(); } catch (_) {}
            }
            sessions.clear();
            removePidLock();
            const child = spawn(process.execPath, [__filename], {
                cwd: ROOT_DIR,
                detached: true,
                stdio: 'ignore',
                windowsHide: true,
            });
            child.unref();
            process.exit(0);
        }
    } catch (err) {
        const msg = (err.stderr || err.message || String(err)).trim().split(/\r?\n/)[0];
        if (msg !== lastUpdateErr) {
            lastUpdateErr = msg;
            log(`Auto-update check skipped: ${msg}`);
        }
    } finally {
        updateInProgress = false;
    }
}

function startAutoUpdater() {
    if (process.env.AGY_AUTO_UPDATE === '0') {
        log('Auto-update disabled (AGY_AUTO_UPDATE=0).');
        return;
    }
    const rawInterval = parseInt(process.env.AGY_UPDATE_INTERVAL_MS || '', 10);
    const intervalMs = Number.isFinite(rawInterval) && rawInterval >= 60000 ? rawInterval : 30 * 60 * 1000;
    setTimeout(() => { checkForUpdates(); }, 10000);
    setInterval(() => { checkForUpdates(); }, intervalMs);
}

const MEDIA_MIME_TYPES = {
    '.mp4': 'video/mp4',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.woff2': 'font/woff2',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
};

const MAX_UPLOAD_BYTES = 150 * 1024 * 1024;
let mediaServer = null;
const ytStreamCache = new Map();

function ytPostJson(apiPath, payload, userAgent) {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify(payload);
        const req = https.request({
            hostname: 'www.youtube.com',
            path: apiPath,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(data),
                'User-Agent': userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            },
        }, (res) => {
            let buf = '';
            res.on('data', (c) => { buf += c; });
            res.on('end', () => {
                try { resolve(JSON.parse(buf)); } catch (err) { reject(err); }
            });
        });
        req.setTimeout(12000, () => req.destroy(new Error('YouTube API timeout')));
        req.on('error', reject);
        req.write(data);
        req.end();
    });
}

function parseDurationText(text) {
    if (!text) return 0;
    const parts = String(text).trim().split(':').map((n) => parseInt(n, 10));
    if (parts.some((n) => !Number.isFinite(n))) return 0;
    return parts.reduce((acc, n) => acc * 60 + n, 0);
}

function extractYouTubeId(input) {
    const raw = String(input || '').trim();
    const m = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
    return '';
}

async function searchYouTubeTracks(rawQuery) {
    const q = String(rawQuery || '').trim();
    if (!q) return [];
    const directId = extractYouTubeId(q);
    if (directId) {
        try {
            const info = await resolveYtAudioStream(directId, false);
            return [{
                videoId: info.videoId,
                title: info.title,
                author: info.author,
                durationSec: info.durationSec,
                durationText: info.durationSec ? `${Math.floor(info.durationSec / 60)}:${String(info.durationSec % 60).padStart(2, '0')}` : '',
                thumbnail: `https://i.ytimg.com/vi/${info.videoId}/mqdefault.jpg`,
            }];
        } catch (_) {
            return [{
                videoId: directId,
                title: `YouTube (${directId})`,
                author: 'YouTube',
                durationSec: 0,
                durationText: '',
                thumbnail: `https://i.ytimg.com/vi/${directId}/mqdefault.jpg`,
            }];
        }
    }
    const searchRes = await ytPostJson('/youtubei/v1/search?prettyPrint=false', {
        context: { client: { clientName: 'WEB', clientVersion: '2.20241126.01.00', hl: 'vi', gl: 'VN' } },
        query: q,
    });
    const contents = searchRes?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const results = [];
    for (const sec of contents) {
        const items = sec?.itemSectionRenderer?.contents || [];
        for (const item of items) {
            const v = item?.videoRenderer;
            if (!v || !v.videoId) continue;
            const durationText = v.lengthText?.simpleText || '';
            if (!durationText) continue;
            const thumbs = v.thumbnail?.thumbnails;
            const thumbUrl = (Array.isArray(thumbs) && thumbs.length > 0 && thumbs[0]?.url)
                ? thumbs[0].url
                : `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`;
            results.push({
                videoId: v.videoId,
                title: v.title?.runs?.map((r) => r.text).join('') || v.videoId,
                author: v.ownerText?.runs?.map((r) => r.text).join('') || '',
                durationText,
                durationSec: parseDurationText(durationText),
                thumbnail: thumbUrl,
            });
            if (results.length >= 8) break;
        }
        if (results.length >= 8) break;
    }
    return results;
}

async function resolveYtAudioStream(videoId, forceRefresh) {
    const now = Date.now();
    if (!forceRefresh) {
        const cached = ytStreamCache.get(videoId);
        if (cached && cached.expiresAt > now) return cached;
    }
    const vrUa = 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip';
    const data = await ytPostJson('/youtubei/v1/player?prettyPrint=false', {
        context: {
            client: {
                clientName: 'ANDROID_VR',
                clientVersion: '1.60.19',
                deviceMake: 'Oculus',
                deviceModel: 'Quest 3',
                osName: 'Android',
                osVersion: '12L',
                androidSdkVersion: 32,
            },
        },
        videoId,
        contentCheckOk: true,
        racyCheckOk: true,
    }, vrUa);
    if (data?.playabilityStatus?.status !== 'OK') {
        throw new Error(data?.playabilityStatus?.reason || data?.playabilityStatus?.status || 'Video unavailable');
    }
    const adaptive = Array.isArray(data?.streamingData?.adaptiveFormats) ? data.streamingData.adaptiveFormats : [];
    const audios = adaptive
        .filter((f) => f && f.mimeType && f.mimeType.startsWith('audio/') && f.url)
        .sort((a, b) => {
            const aMp4 = a.mimeType.includes('audio/mp4') ? 1 : 0;
            const bMp4 = b.mimeType.includes('audio/mp4') ? 1 : 0;
            if (aMp4 !== bMp4) return bMp4 - aMp4;
            return (b.bitrate || 0) - (a.bitrate || 0);
        });
    const chosen = audios[0];
    if (!chosen || !chosen.url) {
        throw new Error('No direct audio stream found');
    }
    const info = {
        videoId,
        url: chosen.url,
        mimeType: String(chosen.mimeType).split(';')[0] || 'audio/mp4',
        title: data?.videoDetails?.title || videoId,
        author: data?.videoDetails?.author || '',
        durationSec: parseInt(data?.videoDetails?.lengthSeconds || '0', 10) || 0,
        expiresAt: now + 90 * 60 * 1000,
    };
    ytStreamCache.set(videoId, info);
    return info;
}

function proxyYtAudio(req, res, streamInfo, allowRetry) {
    const u = new URL(streamInfo.url);
    const headers = {
        'User-Agent': 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    };
    if (req.headers.range) headers.Range = req.headers.range;
    const upReq = https.request({
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'GET',
        headers,
    }, async (upRes) => {
        if ((upRes.statusCode === 403 || upRes.statusCode === 410) && allowRetry) {
            upRes.resume();
            try {
                const fresh = await resolveYtAudioStream(streamInfo.videoId, true);
                proxyYtAudio(req, res, fresh, false);
            } catch (err) {
                if (!res.headersSent) sendJson(res, 502, { ok: false, error: err.message });
            }
            return;
        }
        const outHeaders = {
            'Content-Type': upRes.headers['content-type'] || streamInfo.mimeType || 'audio/mp4',
            'Accept-Ranges': upRes.headers['accept-ranges'] || 'bytes',
            'Cache-Control': 'no-store',
        };
        if (upRes.headers['content-length']) outHeaders['Content-Length'] = upRes.headers['content-length'];
        if (upRes.headers['content-range']) outHeaders['Content-Range'] = upRes.headers['content-range'];
        res.writeHead(upRes.statusCode || 200, outHeaders);
        upRes.pipe(res);
    });
    upReq.setTimeout(20000, () => upReq.destroy(new Error('Stream timeout')));
    upReq.on('error', (err) => {
        if (!res.headersSent) sendJson(res, 502, { ok: false, error: err.message });
    });
    req.on('close', () => { try { upReq.destroy(); } catch (_) {} });
    upReq.end();
}

function setCorsHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
}

function sendJson(res, statusCode, data) {
    const body = Buffer.from(JSON.stringify(data), 'utf8');
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
    });
    res.end(body);
}

function resolveSafeSubpath(baseDir, relPath) {
    let decoded;
    try {
        decoded = decodeURIComponent(String(relPath || ''));
    } catch (_) {
        return null;
    }
    const normalized = decoded.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normalized || normalized.includes('\0')) return null;
    const resolvedBase = path.resolve(baseDir);
    const resolvedTarget = path.resolve(resolvedBase, normalized);
    const rel = path.relative(resolvedBase, resolvedTarget);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
        return null;
    }
    return resolvedTarget;
}

function serveStaticFile(req, res, filePath, cacheControl) {
    let stat;
    try {
        stat = fs.statSync(filePath);
    } catch (_) {
        sendJson(res, 404, { ok: false, error: 'Not found' });
        return;
    }
    if (!stat.isFile()) {
        sendJson(res, 404, { ok: false, error: 'Not found' });
        return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MEDIA_MIME_TYPES[ext] || 'application/octet-stream';
    const total = stat.size;
    const baseHeaders = {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
    };
    if (cacheControl) {
        baseHeaders['Cache-Control'] = cacheControl;
    }

    const rangeHeader = req.headers.range;
    if (rangeHeader && total > 0) {
        const match = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim());
        if (!match || (match[1] === '' && match[2] === '')) {
            res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${total}` });
            res.end();
            return;
        }
        let start;
        let end;
        if (match[1] === '') {
            const suffix = parseInt(match[2], 10);
            start = Math.max(0, total - suffix);
            end = total - 1;
        } else {
            start = parseInt(match[1], 10);
            end = match[2] ? Math.min(total - 1, parseInt(match[2], 10)) : total - 1;
        }
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= total) {
            res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${total}` });
            res.end();
            return;
        }
        res.writeHead(206, {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': end - start + 1,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
    }

    res.writeHead(200, {
        ...baseHeaders,
        'Content-Length': total,
    });
    fs.createReadStream(filePath).pipe(res);
}

function listUserMedia() {
    const files = [];
    const images = [];
    const videos = [];
    const audios = [];
    try {
        if (!fs.existsSync(USER_MEDIA_DIR)) {
            return { files, images, videos, audios };
        }
        const entries = fs.readdirSync(USER_MEDIA_DIR, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isFile()) continue;
            const name = entry.name;
            files.push(name);
            const ext = path.extname(name).toLowerCase();
            const relUrl = `user_media/${name}`;
            if (['.webp', '.png', '.jpg', '.jpeg', '.gif', '.avif', '.svg'].includes(ext)) {
                images.push(relUrl);
            } else if (['.mp4', '.webm', '.mov'].includes(ext)) {
                videos.push(relUrl);
            } else if (['.mp3', '.wav', '.ogg', '.m4a', '.aac'].includes(ext)) {
                audios.push(relUrl);
            }
        }
    } catch (err) {
        log(`Failed listing user_media: ${err.message}`);
    }
    return { files, images, videos, audios };
}

function collectThemeAssetRefs(obj, out = new Set()) {
    if (!obj) return out;
    if (typeof obj === 'string') {
        const clean = obj.split('?')[0].trim().replace(/^\.\//, '').replace(/^\/+/, '');
        if (clean.startsWith('assets/')) {
            out.add(clean);
        }
        return out;
    }
    if (Array.isArray(obj)) {
        for (const item of obj) collectThemeAssetRefs(item, out);
        return out;
    }
    if (typeof obj === 'object') {
        for (const val of Object.values(obj)) collectThemeAssetRefs(val, out);
    }
    return out;
}

async function deletePresetPermanently(id) {
    if (!id) {
        return { statusCode: 400, body: { ok: false, error: 'Missing preset id' } };
    }

    let themes = {};
    try {
        if (fs.existsSync(THEMES_JSON_PATH)) {
            const parsed = JSON.parse(fs.readFileSync(THEMES_JSON_PATH, 'utf8'));
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                themes = parsed;
            }
        }
    } catch (err) {
        return { statusCode: 500, body: { ok: false, error: `Failed reading themes.json: ${err.message}` } };
    }

    const cfg = readConfig();
    const customThemes = (cfg.customThemes && typeof cfg.customThemes === 'object' && !Array.isArray(cfg.customThemes))
        ? { ...cfg.customThemes }
        : {};
    const inBuiltin = Object.prototype.hasOwnProperty.call(themes, id);
    const inCustom = Object.prototype.hasOwnProperty.call(customThemes, id);

    if (!inBuiltin && !inCustom) {
        return { statusCode: 404, body: { ok: false, error: `Preset "${id}" not found` } };
    }
    if (inBuiltin && Object.keys(themes).length <= 1) {
        return { statusCode: 400, body: { ok: false, error: 'Cannot delete the last remaining built-in theme' } };
    }

    const targetAssets = new Set();
    if (inBuiltin) collectThemeAssetRefs(themes[id], targetAssets);
    if (inCustom) collectThemeAssetRefs(customThemes[id], targetAssets);

    if (inBuiltin) {
        delete themes[id];
        const tmpPath = `${THEMES_JSON_PATH}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFileSync(tmpPath, JSON.stringify(themes, null, 2) + '\n', 'utf8');
        fs.renameSync(tmpPath, THEMES_JSON_PATH);
    }

    const remainingIds = Object.keys(themes);
    const currentActive = String(cfg.theme || cfg.activeTheme || '').trim();
    let nextActive = currentActive;
    let configChanged = false;
    const nextCfgPatch = {};

    if (inCustom) {
        delete customThemes[id];
        nextCfgPatch.customThemes = customThemes;
        configChanged = true;
    }
    if (Array.isArray(cfg.hiddenThemes) && cfg.hiddenThemes.includes(id)) {
        nextCfgPatch.hiddenThemes = cfg.hiddenThemes.filter((x) => x !== id);
        configChanged = true;
    }
    if (currentActive === id) {
        nextActive = remainingIds[0] || Object.keys(customThemes)[0] || '';
        nextCfgPatch.theme = nextActive;
        nextCfgPatch.activeTheme = nextActive;
        configChanged = true;
    }
    if (configChanged) {
        saveConfig(nextCfgPatch);
    }

    const keepAssets = new Set(Object.values(DEFAULT_BOOT_ASSETS));
    for (const t of Object.values(themes)) collectThemeAssetRefs(t, keepAssets);
    for (const t of Object.values(customThemes)) collectThemeAssetRefs(t, keepAssets);

    const deletedAssets = [];
    for (const rel of targetAssets) {
        if (keepAssets.has(rel)) continue;
        const full = resolveSafeSubpath(ASSETS_DIR, rel.slice('assets/'.length));
        if (!full) continue;
        try {
            if (fs.existsSync(full) && fs.statSync(full).isFile()) {
                fs.unlinkSync(full);
                deletedAssets.push(rel);
                const parent = path.dirname(full);
                const hfDir = path.join(ASSETS_DIR, 'hyperframes');
                if (parent.startsWith(hfDir + path.sep) && fs.existsSync(parent)) {
                    if (fs.readdirSync(parent).length === 0) fs.rmdirSync(parent);
                }
            }
        } catch (err) {
            log(`Failed deleting unreferenced asset ${rel}: ${err.message}`);
        }
    }

    const buildScript = path.join(ROOT_DIR, 'scripts', 'build_payload.js');
    if (fs.existsSync(buildScript)) {
        await execAsync(process.execPath, [buildScript], { timeout: 30000 });
    }

    return {
        statusCode: 200,
        body: {
            ok: true,
            deleted: id,
            activeTheme: nextActive,
            themes,
            deletedAssets,
        },
    };
}

function maskSecretToken(tok) {
    const s = String(tok || '').trim();
    if (!s) return '';
    if (s.length <= 10) return '*'.repeat(Math.max(4, s.length));
    return `${s.slice(0, 5)}...${s.slice(-4)}`;
}

function readDotEnvMap() {
    const out = {};
    try {
        if (!fs.existsSync(ENV_FILE_PATH)) return out;
        const lines = fs.readFileSync(ENV_FILE_PATH, 'utf8').split(/\r?\n/);
        for (const raw of lines) {
            const line = raw.trim();
            if (!line || line.startsWith('#') || !line.includes('=')) continue;
            const idx = line.indexOf('=');
            const k = line.slice(0, idx).trim().replace(/^\uFEFF/, '');
            let v = line.slice(idx + 1).trim();
            if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
                v = v.slice(1, -1);
            }
            if (k && v) out[k] = v;
        }
    } catch (err) {
        log(`Failed reading .env: ${err.message}`);
    }
    return out;
}

function updateDotEnvKey(key, value) {
    const cleanVal = String(value || '').trim();
    let lines = [];
    if (fs.existsSync(ENV_FILE_PATH)) {
        lines = fs.readFileSync(ENV_FILE_PATH, 'utf8').split(/\r?\n/);
    }
    const keyRe = new RegExp(`^\\s*(?:\\uFEFF)?${key}\\s*=`);
    const nextLines = [];
    let replaced = false;
    for (const line of lines) {
        if (keyRe.test(line)) {
            if (cleanVal && !replaced) {
                nextLines.push(`${key}=${cleanVal}`);
                replaced = true;
            }
            continue;
        }
        nextLines.push(line);
    }
    if (cleanVal && !replaced) {
        if (nextLines.length > 0 && nextLines[nextLines.length - 1].trim() !== '') {
            nextLines.push('');
        }
        nextLines.push(`${key}=${cleanVal}`);
    }
    while (nextLines.length > 0 && nextLines[nextLines.length - 1] === '') {
        nextLines.pop();
    }
    const body = nextLines.length > 0 ? nextLines.join('\n') + '\n' : '';
    const tmpPath = `${ENV_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, body, 'utf8');
    fs.renameSync(tmpPath, ENV_FILE_PATH);
}

async function runApiI2vProbe() {
    if (!fs.existsSync(API_I2V_SCRIPT_PATH)) {
        return { ok: false, error: 'daemon/api_i2v.py not found' };
    }
    const candidates = process.platform === 'win32'
        ? [
            ['C:\\Python313\\python.exe', [API_I2V_SCRIPT_PATH, '--probe']],
            ['py', ['-3', API_I2V_SCRIPT_PATH, '--probe']],
            ['python', [API_I2V_SCRIPT_PATH, '--probe']],
        ]
        : [
            ['python3', [API_I2V_SCRIPT_PATH, '--probe']],
            ['python', [API_I2V_SCRIPT_PATH, '--probe']],
        ];
    let lastErr = '';
    for (const [cmd, args] of candidates) {
        if (path.isAbsolute(cmd) && !fs.existsSync(cmd)) continue;
        try {
            const res = await execAsync(cmd, args, { timeout: 20000 });
            if (res.stdout) {
                return JSON.parse(res.stdout);
            }
        } catch (err) {
            lastErr = err.message || String(err);
        }
    }
    return { ok: false, error: lastErr || 'Python 3 probe failed' };
}

async function buildHfStatusPayload() {
    const envMap = readDotEnvMap();
    const rawHf = envMap.HF_TOKEN || process.env.HF_TOKEN || '';
    const probe = await runApiI2vProbe();
    const validTokenCount = Number(probe && probe.hfValidTokenCount) || (rawHf ? 1 : 0);
    const hasToken = Boolean(rawHf || (probe && probe.hfTokenValid));
    return {
        ok: true,
        hasToken,
        maskedToken: maskSecretToken(rawHf),
        validTokenCount,
        probe,
        freeTierInfo: {
            anonymous: '~2 min/day ZeroGPU',
            freeToken: '~5 min/day ZeroGPU',
            proToken: '~40 min/day ZeroGPU',
        },
    };
}

function readRequestBody(req, maxBytes) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let total = 0;
        let settled = false;
        req.on('data', (chunk) => {
            if (settled) return;
            total += chunk.length;
            if (total > maxBytes) {
                settled = true;
                req.destroy();
                reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            if (!settled) {
                settled = true;
                resolve(Buffer.concat(chunks));
            }
        });
        req.on('error', (err) => {
            if (!settled) {
                settled = true;
                reject(err);
            }
        });
    });
}

function sanitizeUploadFilename(rawName) {
    let base = '';
    try {
        base = path.basename(decodeURIComponent(String(rawName || '')));
    } catch (_) {
        base = path.basename(String(rawName || ''));
    }
    const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
    return cleaned || `upload_${Date.now()}.bin`;
}

async function handleMediaRequest(req, res) {
    setCorsHeaders(res);
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    let reqUrl;
    try {
        reqUrl = new URL(req.url || '/', MEDIA_BASE_URL);
    } catch (_) {
        sendJson(res, 400, { ok: false, error: 'Invalid URL' });
        return;
    }

    const pathname = reqUrl.pathname;

    if (req.method === 'GET' && pathname.startsWith('/assets/')) {
        const rel = pathname.slice('/assets/'.length);
        const filePath = resolveSafeSubpath(ASSETS_DIR, rel);
        if (!filePath) {
            sendJson(res, 403, { ok: false, error: 'Forbidden' });
            return;
        }
        serveStaticFile(req, res, filePath, 'no-store, no-cache, must-revalidate');
        return;
    }

    if (req.method === 'GET' && (pathname === '/engine/boot.js' || pathname === '/engine/reveal.js')) {
        const fileName = pathname.slice('/engine/'.length);
        const filePath = resolveSafeSubpath(ENGINE_DIR, fileName);
        if (!filePath) {
            sendJson(res, 403, { ok: false, error: 'Forbidden' });
            return;
        }
        serveStaticFile(req, res, filePath, 'no-cache');
        return;
    }

    if (req.method === 'GET' && pathname.startsWith('/user_media/')) {
        const rel = pathname.slice('/user_media/'.length);
        const filePath = resolveSafeSubpath(USER_MEDIA_DIR, rel);
        if (!filePath) {
            sendJson(res, 403, { ok: false, error: 'Forbidden' });
            return;
        }
        serveStaticFile(req, res, filePath, 'no-store, no-cache, must-revalidate');
        return;
    }

    if (req.method === 'GET' && pathname === '/user_media_list') {
        const media = listUserMedia();
        sendJson(res, 200, { ok: true, ...media });
        return;
    }

    if (req.method === 'POST' && pathname === '/upload') {
        try {
            const body = await readRequestBody(req, MAX_UPLOAD_BYTES);
            const rawName = reqUrl.searchParams.get('name') || req.headers['x-file-name'] || '';
            const safeName = sanitizeUploadFilename(rawName);
            fs.mkdirSync(USER_MEDIA_DIR, { recursive: true });
            const targetPath = resolveSafeSubpath(USER_MEDIA_DIR, safeName);
            if (!targetPath) {
                sendJson(res, 403, { ok: false, error: 'Forbidden filename' });
                return;
            }
            fs.writeFileSync(targetPath, body);
            const media = listUserMedia();
            sendJson(res, 200, {
                ok: true,
                file: safeName,
                url: `user_media/${safeName}`,
                media,
            });
        } catch (err) {
            sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'POST' && pathname === '/delete_media') {
        try {
            const raw = await readRequestBody(req, 1024 * 1024);
            let parsed = {};
            try {
                parsed = JSON.parse(raw.toString('utf8') || '{}');
            } catch (_) {
                sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
                return;
            }
            let target = String(parsed.url || parsed.file || parsed.name || '').trim();
            target = target.replace(/^https?:\/\/[^/]+\//i, '').replace(/^\/+/, '');
            if (target.startsWith('user_media/')) {
                target = target.slice('user_media/'.length);
            }
            if (!target || target.includes('/') || target.includes('\\')) {
                sendJson(res, 400, { ok: false, error: 'Invalid media target' });
                return;
            }
            const targetPath = resolveSafeSubpath(USER_MEDIA_DIR, target);
            if (!targetPath) {
                sendJson(res, 403, { ok: false, error: 'Forbidden' });
                return;
            }
            if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
                fs.unlinkSync(targetPath);
            }
            const media = listUserMedia();
            sendJson(res, 200, { ok: true, deleted: target, media });
        } catch (err) {
            sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'GET' && pathname === '/prelaunch_boot.html') {
        if (!fs.existsSync(PRELAUNCH_HTML_PATH)) {
            sendJson(res, 404, { ok: false, error: 'prelaunch_boot.html not found' });
            return;
        }
        prelaunchStartedAt = Date.now();
        let builtinThemes = {};
        try {
            if (fs.existsSync(THEMES_JSON_PATH)) {
                const parsed = JSON.parse(fs.readFileSync(THEMES_JSON_PATH, 'utf8'));
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    builtinThemes = parsed;
                }
            }
        } catch (err) {
            log(`Failed reading themes.json for prelaunch: ${err.message}`);
        }
        const cfg = readConfig();
        const mergedThemes = {
            ...builtinThemes,
            ...(cfg.customThemes && typeof cfg.customThemes === 'object' && !Array.isArray(cfg.customThemes) ? cfg.customThemes : {}),
        };
        const bootstrapJson = JSON.stringify({
            mediaBaseUrl: MEDIA_BASE_URL,
            config: cfg,
            themes: mergedThemes,
            bootAssets: DEFAULT_BOOT_ASSETS,
        }).replace(/</g, '\\u003c');
        let html = fs.readFileSync(PRELAUNCH_HTML_PATH, 'utf8');
        const placeholder = '/*__PRELAUNCH_BOOTSTRAP__*/{}';
        if (html.includes(placeholder)) {
            html = html.replace(placeholder, () => bootstrapJson);
        }
        const body = Buffer.from(html, 'utf8');
        res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Length': body.length,
            'Cache-Control': 'no-store',
        });
        res.end(body);
        return;
    }

    if (req.method === 'POST' && pathname === '/prelaunch_done') {
        try {
            await readRequestBody(req, 64 * 1024);
        } catch (_) {}
        prelaunchDoneAt = Date.now();
        prelaunchStartedAt = 0;
        const dismissExpr = `(() => {
  try {
    window.__AGY_BOOT_PLAYED__ = true;
    window.__AGY_BOOT_FINISHED__ = true;
    window.__AGY_INTRO_SHOWN_ONCE__ = true;
    const curtain = document.getElementById('agy-preboot-curtain');
    if (curtain) curtain.remove();
    if (document.getElementById('agy-boot-overlay') && window.__AGY_INTERNAL__ && typeof window.__AGY_INTERNAL__.teardownBootOverlay === 'function') {
      window.__AGY_INTERNAL__.teardownBootOverlay();
      if (typeof window.__AGY_INTERNAL__.scheduleRevealWhenReady === 'function') {
        window.__AGY_INTERNAL__.scheduleRevealWhenReady(true);
      }
    }
  } catch (_) {}
})();`;
        for (const s of sessions.values()) {
            s.evalExpr && s.evalExpr(dismissExpr);
        }
        sendJson(res, 200, { ok: true, prelaunchDoneAt });
        return;
    }

    if (req.method === 'GET' && pathname === '/api/yt-search') {
        const q = String(reqUrl.searchParams.get('q') || '').trim();
        if (!q) {
            sendJson(res, 400, { ok: false, error: 'Missing q' });
            return;
        }
        try {
            const results = await searchYouTubeTracks(q);
            sendJson(res, 200, { ok: true, results });
        } catch (err) {
            sendJson(res, 500, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'GET' && pathname === '/api/yt-stream') {
        const videoId = extractYouTubeId(reqUrl.searchParams.get('v') || '');
        if (!videoId) {
            sendJson(res, 400, { ok: false, error: 'Invalid video id' });
            return;
        }
        try {
            const info = await resolveYtAudioStream(videoId, false);
            proxyYtAudio(req, res, info, true);
        } catch (err) {
            sendJson(res, 502, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'GET' && pathname === '/prelaunch_status') {
        const cfg = readConfig();
        sendJson(res, 200, {
            ok: true,
            prelaunchDoneAt,
            prelaunchStartedAt,
            prelaunchRecentlyDone: prelaunchRecentlyDone(),
            inFlight: isPrelaunchInFlight(),
            bootIntro: cfg.bootIntro === true,
            themeMode: cfg.themeMode || 'dynamic',
        });
        return;
    }

    if (req.method === 'GET' && pathname === '/pet-overlay.html') {
        const html = buildPetOverlayHtml(MEDIA_BASE_URL);
        const body = Buffer.from(html, 'utf8');
        res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Length': body.length,
            'Cache-Control': 'no-store',
        });
        res.end(body);
        return;
    }

    if (req.method === 'GET' && pathname === '/api/pet-state') {
        const baseState = livePetState ? { ...buildFallbackPetState(), ...livePetState } : buildFallbackPetState();
        const antigravityOpen = sessions.size > 0;
        let activeChatTitle = baseState.activeChatTitle || '';
        let activeChatId = baseState.activeChatId || '';
        if (!activeChatTitle && antigravityOpen) {
            const primary = pickPrimarySession();
            if (primary && primary.target) {
                activeChatTitle = String(primary.target.title || '').trim();
            }
        }
        sendJson(res, 200, { ok: true, ...baseState, antigravityOpen, activeChatId, activeChatTitle });
        return;
    }

    if (req.method === 'GET' && pathname === '/api/pet-launcher') {
        const list = getRecentChatsAndProjects(12, 8);
        sendJson(res, 200, {
            ok: true,
            antigravityOpen: sessions.size > 0,
            activeChatId: (livePetState && livePetState.activeChatId) || '',
            activeChatTitle: (livePetState && livePetState.activeChatTitle) || '',
            ...list,
        });
        return;
    }

    if (req.method === 'POST' && pathname === '/api/pet-state') {
        try {
            const raw = await readRequestBody(req, 2 * 1024 * 1024);
            const parsed = JSON.parse(raw.toString('utf8') || '{}');
            if (parsed && typeof parsed === 'object') {
                livePetState = { ...buildFallbackPetState(), ...parsed, updatedAt: Date.now() };
            }
            sendJson(res, 200, { ok: true });
        } catch (err) {
            sendJson(res, err.statusCode || 400, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'POST' && pathname === '/api/win-region') {
        try {
            const raw = await readRequestBody(req, 256 * 1024);
            const parsed = JSON.parse(raw.toString('utf8') || '{}');
            if (parsed && parsed.active) {
                const resObj = await sendWinRegionCommand({
                    cmd: 'set',
                    rects: Array.isArray(parsed.rects) ? parsed.rects : [],
                    dpr: Number(parsed.dpr) || 1,
                });
                sendJson(res, 200, resObj || { ok: false });
            } else {
                await sendWinRegionCommand({ cmd: 'reset' });
                sendJson(res, 200, { ok: true, reset: true });
            }
        } catch (err) {
            sendJson(res, err.statusCode || 400, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'POST' && pathname === '/api/pet-action') {
        try {
            const raw = await readRequestBody(req, 1024 * 1024);
            const parsed = JSON.parse(raw.toString('utf8') || '{}');
            const result = await handlePetAction(parsed);
            sendJson(res, 200, { ok: true, ...(result || {}) });
        } catch (err) {
            sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'POST' && pathname === '/api/presets/delete-permanent') {
        try {
            const raw = await readRequestBody(req, 256 * 1024);
            let parsed = {};
            try {
                parsed = JSON.parse(raw.toString('utf8') || '{}');
            } catch (_) {
                sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
                return;
            }
            const id = String(parsed.id || parsed.name || '').trim();
            const result = await deletePresetPermanently(id);
            sendJson(res, result.statusCode || 200, result.body);
        } catch (err) {
            sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'GET' && pathname === '/api/hf-status') {
        try {
            const statusPayload = await buildHfStatusPayload();
            sendJson(res, 200, statusPayload);
        } catch (err) {
            sendJson(res, 500, { ok: false, error: err.message });
        }
        return;
    }

    if (req.method === 'POST' && pathname === '/api/hf-token') {
        try {
            const raw = await readRequestBody(req, 64 * 1024);
            let parsed = {};
            try {
                parsed = JSON.parse(raw.toString('utf8') || '{}');
            } catch (_) {
                sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
                return;
            }
            if (typeof parsed.token !== 'string') {
                sendJson(res, 400, { ok: false, error: 'token must be a string' });
                return;
            }
            const cleanToken = parsed.token.trim();
            if (/[\r\n]/.test(cleanToken)) {
                sendJson(res, 400, { ok: false, error: 'Invalid token format' });
                return;
            }
            updateDotEnvKey('HF_TOKEN', cleanToken);
            if (cleanToken) {
                process.env.HF_TOKEN = cleanToken;
            } else {
                delete process.env.HF_TOKEN;
            }
            const statusPayload = await buildHfStatusPayload();
            sendJson(res, 200, statusPayload);
        } catch (err) {
            sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
        }
        return;
    }

    sendJson(res, 404, { ok: false, error: 'Not found' });
}

let exitingOnDuplicate = false;

function startMediaServer() {
    if (mediaServer) return mediaServer;
    const server = http.createServer((req, res) => {
        handleMediaRequest(req, res).catch((err) => {
            log(`Media server request error: ${err.message}`);
            if (!res.headersSent) {
                sendJson(res, 500, { ok: false, error: 'Internal server error' });
            }
        });
    });

    server.on('error', (err) => {
        if (err && err.code === 'EADDRINUSE') {
            log(`Media server port ${MEDIA_PORT} already in use (EADDRINUSE); exiting cleanly.`);
            exitingOnDuplicate = true;
            removePidLock();
            process.exit(0);
        }
        log(`Media server error: ${err.message}`);
    });

    server.listen(MEDIA_PORT, MEDIA_HOST, () => {
        log(`Media server listening on ${MEDIA_BASE_URL}`);
    });
    mediaServer = server;
    return server;
}

function shutdown(signal) {
    log(`Shutting down on ${signal}.`);
    if (!exitingOnDuplicate) {
        stopWinRegionHelper();
        stopOverlay();
    }
    if (mediaServer) {
        try {
            mediaServer.close();
        } catch (_) {}
        mediaServer = null;
    }
    for (const s of sessions.values()) {
        try {
            s.ws.close();
        } catch (_) {}
    }
    sessions.clear();
    removePidLock();
    process.exit(0);
}

acquirePidLock();
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
    log(`Uncaught exception (kept alive): ${err && err.stack ? err.stack : err}`);
});
process.on('unhandledRejection', (reason) => {
    log(`Unhandled rejection (kept alive): ${reason && reason.stack ? reason.stack : reason}`);
});
process.on('exit', () => {
    if (!exitingOnDuplicate) {
        stopWinRegionHelper();
        stopOverlay();
    }
    removePidLock();
});

log(`Theme daemon started (PID ${process.pid}, platform=${process.platform}, portFile=${resolvePortFile()}).`);
startMediaServer();
setTimeout(() => {
    if (shouldRunOverlay(readConfig()) && !isOverlayActive()) {
        startOverlay();
    }
}, 1500);
watchPayload();

let portWatchTimer = null;
function watchPortFile() {
    const portDir = path.dirname(resolvePortFile());
    try {
        if (fs.existsSync(portDir)) {
            fs.watch(portDir, (_eventType, filename) => {
                if (filename && filename !== 'DevToolsActivePort') return;
                if (portWatchTimer) clearTimeout(portWatchTimer);
                portWatchTimer = setTimeout(() => {
                    portWatchTimer = null;
                    scanPages().catch(() => {});
                }, 120);
            });
        }
    } catch (_) {}
}
watchPortFile();

async function scheduleScanLoop() {
    try {
        await scanPages();
    } catch (_) {}
    setTimeout(scheduleScanLoop, 1500);
}
scheduleScanLoop();
startAutoUpdater();
