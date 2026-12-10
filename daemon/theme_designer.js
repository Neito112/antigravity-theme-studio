'use strict';

/**
 * Asks the Antigravity CLI (`agy -p`, using the user's own Antigravity quota/login)
 * to look at a reference image and design a full theme preset, the same way the
 * antigravity-custom-theme skill does by hand. No API key needed.
 */

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { generatePetSprite, generateBrandLogo, buildFallbackResult, buildLogoFallbackResult, FALLBACK_SPRITE_URL } = require('./pet_generator');
const { generatePetVoiceClips } = require('./voice_generator');
const { generateWallpaperVideo } = require('./video_wallpaper_generator');
const { generateHyperframesVideo, exportHyperframesProject } = require('./hyperframes_wallpaper');

const ROOT_DIR = path.resolve(__dirname, '..');
const THEMES_JSON = path.join(ROOT_DIR, 'themes', 'themes.json');
const USER_MEDIA_DIR = path.join(ROOT_DIR, 'themes', 'user_media');
const HYPERFRAMES_ASSETS_DIR = path.join(ROOT_DIR, 'themes', 'assets', 'hyperframes');
const DEFAULT_SIGIL_SVG_INNER = '<path d="M12 2.4L15.6 6.2L19.8 7.8L18.2 12L19.8 16.2L15.6 17.8L12 21.6L8.4 17.8L4.2 16.2L5.8 12L4.2 7.8L8.4 6.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" fill="none"/><path d="M12 6.2L14.5 9.8L17.8 12L14.5 14.2L12 17.8L9.5 14.2L6.2 12L9.5 9.8Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" fill="none"/><path d="M12 2.4V6.2M12 17.8V21.6M4.2 12H6.2M17.8 12H19.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/><polygon points="12,9.4 14.6,12 12,14.6 9.4,12" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="4.4" r="0.8" fill="currentColor" stroke="none"/>';

const TARGET_W = 3840;
const TARGET_H = 2160;
const TARGET_ASPECT = 16 / 9;

const STR = { type: 'string' };
const BOOL = { type: 'boolean' };
const NUM = { type: 'number' };

const FONT_VIBES = ['sans', 'mono', 'serif', 'display'];
const BORDER_STYLES = ['solid', 'double', 'dashed', 'glow-frame', 'chamfered'];
const SIDEBAR_STYLES = ['floating-cards', 'sleek-rail', 'framed-panel'];
const COMPOSER_STYLES = ['floating-dock', 'command-bar', 'hud-console'];
const CHAT_CARD_LAYOUTS = ['hud-panel', 'clean-sheet', 'terminal-block', 'floating-bubble'];
const DOCK_POSITIONS = ['right-vertical', 'bottom-right', 'top-right'];
const DOCK_SHAPES = ['circle', 'hex', 'pill', 'square'];
const PARTICLE_MOTIONS = ['fall', 'rise', 'float', 'orbit', 'pulse', 'drift'];
const SOUND_WAVEFORMS = ['sine', 'triangle', 'sawtooth', 'square'];

const VFX_SURFACE_MODES = ['smoked-glass', 'matte-tint', 'rail-accent'];
const VFX_DENSITIES = ['compact', 'balanced', 'spacious'];
const VFX_BORDER_HAIRLINES = ['subtle', 'accent-left', 'none'];
const VFX_CARD_STYLES = ['glass-card', 'editorial-sheet', 'hud-hairline'];
const VFX_TYPOGRAPHY_VIBES = ['sans', 'mono', 'serif'];
const VFX_CONTRAST_FLOORS = ['wcag-aa-dark', 'wcag-aa-light'];
const VFX_PANEL_MODES = ['unified-glass', 'clean-slate', 'split-accent'];
const VFX_SASH_GLOWS = ['subtle', 'crisp', 'none'];
const VFX_TAB_INDICATORS = ['underline', 'pill', 'dot'];
const VFX_MOTION_BUDGETS = ['calm', 'atmospheric', 'kinetic'];
const PET_STYLES = ['pixel', 'plush', 'sticker', 'vector'];

const ARCHETYPE_DEFAULTS = {
    'rpg-fantasy': {
        archetypeLabel: 'RPG Fantasy',
        particleStyle: 'crystals',
        hudRingStyle: 'magic-circle',
        soundProfile: 'crystalline',
        introTitle: 'CARDINAL SYSTEM // LINK START',
        introSubtitle: 'AETHERIC SYNC 100%',
        introChecks: ['VISUAL', 'AUDIO', 'AETHER', 'SYNC'],
        voiceWelcome: 'Link start. Welcome back, adventurer.',
        voiceSwitch: 'Realm synchronized.',
        uiDesign: {
            fontVibe: 'serif', cardRadiusPx: 12, borderStyle: 'double', accentGlowIntensity: 0.75,
            layoutPreset: 'floating-hud', sidebarStyle: 'floating-cards', composerStyle: 'hud-console',
            chatCardLayout: 'hud-panel', dockPosition: 'right-vertical', dockShape: 'hex',
            hudWidget: { badge: 'LVL 99', title: 'CARDINAL ONLINE', subtitle: 'AINCRAD SECTOR', statusText: 'SYNC 100%' },
            topBarPillText: 'CARDINAL // SYSTEM LOG'
        },
        particleShape: 'crystal-shard',
        particleMotion: 'float',
        particleCount: 12,
        soundSynth: { waveform: 'triangle', notes: [523.25, 659.25, 783.99, 1046.5], noteStepMs: 80, decayMs: 280 },
        voicePitch: 1.0,
        voiceRate: 0.98
    },
    'anime-celestial': {
        archetypeLabel: 'Anime Celestial',
        particleStyle: 'petals',
        hudRingStyle: 'orbital-halo',
        soundProfile: 'crystalline',
        introTitle: 'STARLIGHT NEXUS // AWAKEN',
        introSubtitle: 'CELESTIAL RESONANCE ACTIVE',
        introChecks: ['STARLIGHT', 'RESONANCE', 'AURA', 'READY'],
        voiceWelcome: 'Celestial nexus online. Welcome back.',
        voiceSwitch: 'Starlight aligned.',
        uiDesign: {
            fontVibe: 'display', cardRadiusPx: 16, borderStyle: 'glow-frame', accentGlowIntensity: 0.8,
            layoutPreset: 'floating-hud', sidebarStyle: 'floating-cards', composerStyle: 'floating-dock',
            chatCardLayout: 'floating-bubble', dockPosition: 'top-right', dockShape: 'circle',
            hudWidget: { badge: 'AURA MAX', title: 'STARLIGHT NEXUS', subtitle: 'CELESTIAL REALM', statusText: 'RESONANCE ON' },
            topBarPillText: 'STARLIGHT // CELESTIAL FEED'
        },
        particleShape: 'sakura-petal',
        particleMotion: 'fall',
        particleCount: 14,
        soundSynth: { waveform: 'sine', notes: [587.33, 739.99, 880, 1174.66], noteStepMs: 75, decayMs: 320 },
        voicePitch: 1.08,
        voiceRate: 1.0
    },
    'cyberpunk-sci-fi': {
        archetypeLabel: 'Cyberpunk HUD',
        particleStyle: 'sparks',
        hudRingStyle: 'cyber-radar',
        soundProfile: 'synth-chime',
        introTitle: 'NEURAL LINK // ONLINE',
        introSubtitle: 'BIOMETRIC SYNC 100%',
        introChecks: ['UPLINK', 'OPTICS', 'CIPHER', 'SYNC'],
        voiceWelcome: 'Neural interface online. Welcome back.',
        voiceSwitch: 'Uplink synchronized.',
        uiDesign: {
            fontVibe: 'mono', cardRadiusPx: 6, borderStyle: 'chamfered', accentGlowIntensity: 0.9,
            layoutPreset: 'orbital-dock', sidebarStyle: 'framed-panel', composerStyle: 'hud-console',
            chatCardLayout: 'terminal-block', dockPosition: 'right-vertical', dockShape: 'hex',
            hudWidget: { badge: 'NETRUN', title: 'NEURAL UPLINK', subtitle: 'NIGHT SECTOR 07', statusText: 'CIPHER LOCK' },
            topBarPillText: 'NEURAL // UPLINK STREAM'
        },
        particleShape: 'data-spark',
        particleMotion: 'rise',
        particleCount: 14,
        soundSynth: { waveform: 'sawtooth', notes: [329.63, 440, 659.25, 880], noteStepMs: 55, decayMs: 180 },
        voicePitch: 0.95,
        voiceRate: 1.06
    },
    'kaiju-mecha': {
        archetypeLabel: 'Kaiju Mecha',
        particleStyle: 'embers',
        hudRingStyle: 'cyber-radar',
        soundProfile: 'power-chord',
        introTitle: 'TITAN CORE // IGNITION',
        introSubtitle: 'REACTOR OUTPUT NOMINAL',
        introChecks: ['REACTOR', 'ARMOR', 'THRUST', 'LOCKED'],
        voiceWelcome: 'Reactor online. All systems nominal.',
        voiceSwitch: 'Core engaged.',
        uiDesign: {
            fontVibe: 'mono', cardRadiusPx: 4, borderStyle: 'chamfered', accentGlowIntensity: 0.95,
            layoutPreset: 'arcade-frame', sidebarStyle: 'framed-panel', composerStyle: 'hud-console',
            chatCardLayout: 'hud-panel', dockPosition: 'right-vertical', dockShape: 'square',
            hudWidget: { badge: 'CORE 99%', title: 'TITAN REACTOR', subtitle: 'HANGAR BAY 01', statusText: 'OUTPUT NOMINAL' },
            topBarPillText: 'TITAN // REACTOR TELEMETRY'
        },
        particleShape: 'reactor-ember',
        particleMotion: 'rise',
        particleCount: 15,
        soundSynth: { waveform: 'sawtooth', notes: [196, 293.66, 392, 587.33], noteStepMs: 65, decayMs: 260 },
        voicePitch: 0.85,
        voiceRate: 0.95
    },
    'minimal-office': {
        archetypeLabel: 'Minimal Office',
        particleStyle: 'grid-dots',
        hudRingStyle: 'minimal-arc',
        soundProfile: 'warm-bell',
        introTitle: 'FOCUS WORKSPACE // ONLINE',
        introSubtitle: 'AMBIENT DESK READY',
        introChecks: ['LAYOUT', 'FOCUS', 'AUDIO', 'READY'],
        voiceWelcome: 'Workspace ready. Have a focused session.',
        voiceSwitch: 'Workspace updated.',
        uiDesign: {
            fontVibe: 'sans', cardRadiusPx: 12, borderStyle: 'solid', accentGlowIntensity: 0.35,
            layoutPreset: 'minimal-rail', sidebarStyle: 'sleek-rail', composerStyle: 'command-bar',
            chatCardLayout: 'clean-sheet', dockPosition: 'bottom-right', dockShape: 'pill',
            hudWidget: { badge: 'DEEP WORK', title: 'FOCUS DESK', subtitle: 'AMBIENT OFFICE', statusText: 'FLOW READY' },
            topBarPillText: 'STUDIO // FOCUS SESSION'
        },
        particleShape: 'soft-dot',
        particleMotion: 'drift',
        particleCount: 8,
        soundSynth: { waveform: 'sine', notes: [392, 493.88, 587.33], noteStepMs: 110, decayMs: 360 },
        voicePitch: 1.0,
        voiceRate: 0.96
    },
    'nature-zen': {
        archetypeLabel: 'Nature Zen',
        particleStyle: 'leaves',
        hudRingStyle: 'minimal-arc',
        soundProfile: 'warm-bell',
        introTitle: 'SANCTUARY // BREATHE',
        introSubtitle: 'SERENE AMBIENCE ACTIVE',
        introChecks: ['FLORA', 'BREEZE', 'CHIME', 'CALM'],
        voiceWelcome: 'Sanctuary open. Breathe and begin.',
        voiceSwitch: 'Ambience shifted.',
        uiDesign: {
            fontVibe: 'serif', cardRadiusPx: 18, borderStyle: 'solid', accentGlowIntensity: 0.45,
            layoutPreset: 'editorial-glass', sidebarStyle: 'floating-cards', composerStyle: 'floating-dock',
            chatCardLayout: 'floating-bubble', dockPosition: 'bottom-right', dockShape: 'pill',
            hudWidget: { badge: 'ZEN MODE', title: 'SANCTUARY', subtitle: 'SERENE AMBIENCE', statusText: 'BREATHE 100%' },
            topBarPillText: 'SANCTUARY // AMBIENT LOG'
        },
        particleShape: 'leaf',
        particleMotion: 'drift',
        particleCount: 10,
        soundSynth: { waveform: 'triangle', notes: [349.23, 440, 523.25, 698.46], noteStepMs: 120, decayMs: 420 },
        voicePitch: 0.96,
        voiceRate: 0.9
    },
    'retro-arcade': {
        archetypeLabel: 'Retro Arcade',
        particleStyle: 'grid-dots',
        hudRingStyle: 'pixel-frame',
        soundProfile: 'retro-blip',
        introTitle: 'ARCADE OS // INSERT COIN',
        introSubtitle: 'PLAYER 1 READY',
        introChecks: ['VRAM', 'CHIPTUNE', 'STAGE', 'START'],
        voiceWelcome: 'Player one ready. Let us begin.',
        voiceSwitch: 'Stage selected.',
        uiDesign: {
            fontVibe: 'mono', cardRadiusPx: 4, borderStyle: 'dashed', accentGlowIntensity: 0.85,
            layoutPreset: 'arcade-frame', sidebarStyle: 'framed-panel', composerStyle: 'command-bar',
            chatCardLayout: 'terminal-block', dockPosition: 'top-right', dockShape: 'square',
            hudWidget: { badge: '1UP READY', title: 'ARCADE OS', subtitle: 'STAGE 01-A', statusText: 'HIGH SCORE' },
            topBarPillText: 'ARCADE // PLAYER 1 ACTIVE'
        },
        particleShape: 'pixel-block',
        particleMotion: 'pulse',
        particleCount: 12,
        soundSynth: { waveform: 'square', notes: [440, 554.37, 659.25, 880], noteStepMs: 50, decayMs: 140 },
        voicePitch: 1.1,
        voiceRate: 1.08
    },
    'cosmic-arcane': {
        archetypeLabel: 'Cosmic Arcane',
        particleStyle: 'stars',
        hudRingStyle: 'orbital-halo',
        soundProfile: 'crystalline',
        introTitle: 'ASTRAL OBSERVATORY // ACTIVE',
        introSubtitle: 'ORBITAL TELEMETRY LOCKED',
        introChecks: ['ORBIT', 'AETHER', 'TELEMETRY', 'SYNC'],
        voiceWelcome: 'Astral observatory online. Welcome back.',
        voiceSwitch: 'Orbit locked.',
        uiDesign: {
            fontVibe: 'display', cardRadiusPx: 14, borderStyle: 'glow-frame', accentGlowIntensity: 0.78,
            layoutPreset: 'orbital-dock', sidebarStyle: 'framed-panel', composerStyle: 'hud-console',
            chatCardLayout: 'hud-panel', dockPosition: 'right-vertical', dockShape: 'hex',
            hudWidget: { badge: 'ORBIT 01', title: 'ASTRAL NEXUS', subtitle: 'DEEP SPACE', statusText: 'TELEMETRY ON' },
            topBarPillText: 'OBSERVATORY // ORBITAL LOG'
        },
        particleShape: 'starlight',
        particleMotion: 'orbit',
        particleCount: 12,
        soundSynth: { waveform: 'sine', notes: [440, 523.25, 659.25, 987.77], noteStepMs: 90, decayMs: 340 },
        voicePitch: 1.0,
        voiceRate: 0.96
    }
};

const HUD_WIDGET_SCHEMA = {
    type: 'object',
    properties: {
        badge: STR,
        title: STR,
        subtitle: STR,
        statusText: STR
    },
    required: ['badge', 'title', 'subtitle', 'statusText']
};

const UI_DESIGN_SCHEMA = {
    type: 'object',
    properties: {
        fontVibe: { type: 'string', enum: FONT_VIBES },
        cardRadiusPx: NUM,
        borderStyle: { type: 'string', enum: BORDER_STYLES },
        accentGlowIntensity: NUM,
        layoutPreset: STR,
        sidebarStyle: { type: 'string', enum: SIDEBAR_STYLES },
        composerStyle: { type: 'string', enum: COMPOSER_STYLES },
        chatCardLayout: { type: 'string', enum: CHAT_CARD_LAYOUTS },
        dockPosition: { type: 'string', enum: DOCK_POSITIONS },
        dockShape: { type: 'string', enum: DOCK_SHAPES },
        hudWidget: HUD_WIDGET_SCHEMA,
        topBarPillText: STR
    },
    required: [
        'fontVibe', 'cardRadiusPx', 'borderStyle', 'accentGlowIntensity',
        'layoutPreset', 'sidebarStyle', 'composerStyle', 'chatCardLayout',
        'dockPosition', 'dockShape', 'hudWidget', 'topBarPillText'
    ]
};

const SOUND_SYNTH_SCHEMA = {
    type: 'object',
    properties: {
        waveform: { type: 'string', enum: SOUND_WAVEFORMS },
        notes: { type: 'array', items: NUM },
        noteStepMs: NUM,
        decayMs: NUM
    },
    required: ['waveform', 'notes', 'noteStepMs', 'decayMs']
};

const DYNAMIC_PACK_SCHEMA = {
    type: 'object',
    properties: {
        archetype: STR,
        archetypeLabel: STR,
        particleStyle: STR,
        hudRingStyle: STR,
        soundProfile: STR,
        introTitle: STR,
        introSubtitle: STR,
        introChecks: { type: 'array', items: STR },
        voiceWelcome: STR,
        voiceSwitch: STR,
        uiDesign: UI_DESIGN_SCHEMA,
        particleShape: STR,
        particleSvgInner: STR,
        particleMotion: { type: 'string', enum: PARTICLE_MOTIONS },
        particleCount: NUM,
        hudSvgInner: STR,
        soundSynth: SOUND_SYNTH_SCHEMA,
        voicePitch: NUM,
        voiceRate: NUM
    },
    required: [
        'archetype', 'archetypeLabel', 'particleStyle', 'hudRingStyle', 'soundProfile',
        'introTitle', 'introSubtitle', 'introChecks', 'voiceWelcome', 'voiceSwitch',
        'uiDesign', 'particleShape', 'particleMotion', 'particleCount',
        'soundSynth', 'voicePitch', 'voiceRate'
    ]
};

const VFX_SPEC_SCHEMA = {
    type: 'object',
    properties: {
        leftColumn: {
            type: 'object',
            properties: {
                surfaceMode: { type: 'string', enum: VFX_SURFACE_MODES },
                density: { type: 'string', enum: VFX_DENSITIES },
                borderHairline: { type: 'string', enum: VFX_BORDER_HAIRLINES },
                showOrnament: BOOL
            },
            required: ['surfaceMode', 'density', 'borderHairline', 'showOrnament']
        },
        centerStage: {
            type: 'object',
            properties: {
                cardStyle: { type: 'string', enum: VFX_CARD_STYLES },
                radiusPx: NUM,
                typographyVibe: { type: 'string', enum: VFX_TYPOGRAPHY_VIBES },
                contrastFloor: { type: 'string', enum: VFX_CONTRAST_FLOORS }
            },
            required: ['cardStyle', 'radiusPx', 'typographyVibe', 'contrastFloor']
        },
        rightColumn: {
            type: 'object',
            properties: {
                panelMode: { type: 'string', enum: VFX_PANEL_MODES },
                sashGlow: { type: 'string', enum: VFX_SASH_GLOWS },
                tabIndicator: { type: 'string', enum: VFX_TAB_INDICATORS }
            },
            required: ['panelMode', 'sashGlow', 'tabIndicator']
        },
        motionRules: {
            type: 'object',
            properties: {
                budget: { type: 'string', enum: VFX_MOTION_BUDGETS },
                particleCount: NUM,
                particleOpacity: { type: 'array', items: NUM }
            },
            required: ['budget', 'particleCount', 'particleOpacity']
        }
    },
    required: ['leftColumn', 'centerStage', 'rightColumn', 'motionRules']
};

const PET_DIRECTIVE_SCHEMA = {
    type: 'object',
    properties: {
        hasCharacter: BOOL,
        sourceObject: STR,
        petName: STR,
        personifiedConcept: STR,
        style: { type: 'string', enum: PET_STYLES },
        palette: { type: 'array', items: STR },
        idleMood: STR,
        prop: STR,
        signatureAction: STR,
        spritePrompt: STR,
        animationMood: STR
    },
    required: [
        'hasCharacter', 'sourceObject', 'petName', 'personifiedConcept',
        'style', 'palette', 'idleMood', 'prop', 'signatureAction',
        'spritePrompt', 'animationMood'
    ]
};

const WORK_IDENTITY_SCHEMA = {
    type: 'object',
    properties: {
        brandTitle: STR,
        franchise: STR,
        characterName: STR,
        operator: STR,
        bootTagline: STR,
        secondary: STR,
        sigilSvgInner: STR,
        role: STR,
        badge: STR,
        tagline: STR,
        focusLabel: STR
    },
    required: [
        'brandTitle', 'franchise', 'characterName', 'operator', 'bootTagline', 'secondary', 'sigilSvgInner'
    ]
};

const BASE_PROPERTIES = {
    name: STR, concept: STR, primary: STR, secondary: STR, glow: STR, secondaryGlow: STR,
    bg: STR, frameBg: STR, textColor: STR, borderColor: STR, innerBorder: STR,
    overlayRgb: STR, bgPosition: STR,
    sidebarBg: STR, sidebarHoverBg: STR, sidebarEnhanceText: BOOL,
    aiCardBg: STR, aiCardBorder: STR, headerBg: STR, headerBorder: STR,
    btnBg: STR, inputGlassBg: STR, inputCardBg: STR,
    modalBg: STR, modalHeaderBg: STR, cardBg: STR, cardSelectedBg: STR,
    isLight: BOOL, uiTextColor: STR, uiMutedColor: STR,
    pillBg: STR, pillHoverBg: STR, pillTextColor: STR, pillBorder: STR,
    stickerW: NUM, stickerH: NUM, stickerTop: NUM, stickerRight: NUM,
    cornerSvgMarkup: STR, stickerSvgMarkup: STR,
    workIdentity: WORK_IDENTITY_SCHEMA,
    dynamicPack: DYNAMIC_PACK_SCHEMA,
    vfxSpec: VFX_SPEC_SCHEMA,
    petDirective: PET_DIRECTIVE_SCHEMA,
    videoMotionPrompt: STR,
    generatedImagePath: STR
};

const BASE_REQUIRED = [
    'name', 'concept', 'primary', 'secondary', 'glow', 'secondaryGlow', 'bg', 'frameBg', 'textColor',
    'borderColor', 'innerBorder', 'overlayRgb', 'bgPosition', 'sidebarBg', 'sidebarHoverBg',
    'aiCardBg', 'aiCardBorder', 'headerBg', 'headerBorder', 'btnBg', 'inputGlassBg', 'inputCardBg',
    'modalBg', 'modalHeaderBg', 'cardBg', 'cardSelectedBg', 'isLight',
    'cornerSvgMarkup', 'stickerSvgMarkup', 'workIdentity', 'dynamicPack', 'vfxSpec', 'petDirective'
];

function buildSchema(needsAiPaint) {
    return {
        type: 'object',
        properties: BASE_PROPERTIES,
        required: needsAiPaint ? [...BASE_REQUIRED, 'generatedImagePath'] : BASE_REQUIRED
    };
}

const SCHEMA = buildSchema(false);

function findPython() {
    for (const cmd of process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python']) {
        const res = spawnSync(cmd, ['-c', 'import PIL; print(1)'], { windowsHide: true, encoding: 'utf8' });
        if (res.status === 0 && String(res.stdout).trim() === '1') return cmd;
    }
    return null;
}

function probeImageDimensions(filePath) {
    const py = findPython();
    if (!py) return null;
    const script = 'from PIL import Image, ImageOps; import sys, json; im=ImageOps.exif_transpose(Image.open(sys.argv[1])); print(json.dumps(im.size))';
    const res = spawnSync(py, ['-c', script, filePath], { windowsHide: true, encoding: 'utf8' });
    if (res.status !== 0) return null;
    try {
        const parsed = JSON.parse(String(res.stdout || '').trim());
        if (Array.isArray(parsed) && parsed.length === 2 && parsed[0] > 0 && parsed[1] > 0) {
            return { width: parsed[0], height: parsed[1] };
        }
    } catch (_) {}
    return null;
}

function hexToRgbTuple(hex, fallback = [148, 163, 184]) {
    if (typeof hex !== 'string') return fallback;
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return fallback;
    const h = m[1].length === 3
        ? m[1].split('').map((c) => c + c).join('')
        : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function srgbToLinear(c) {
    const x = Math.max(0, Math.min(1, c / 255));
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

function linearToSrgb(x) {
    const v = Math.max(0, Math.min(1, x));
    const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(255, s * 255)));
}

function rgbToOklab(r, g, b) {
    const lr = srgbToLinear(r), lg = srgbToLinear(g), lb = srgbToLinear(b);
    const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
    const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
    return [
        0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    ];
}

function rgbToOklch(r, g, b) {
    const [L, a, bb] = rgbToOklab(r, g, b);
    const C = Math.hypot(a, bb);
    let h = Math.atan2(bb, a) * (180 / Math.PI);
    if (h < 0) h += 360;
    return [L, C, h];
}

function oklabToLinearRgb(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return [
        +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
}

function oklchToRgb(L, C, hDeg) {
    const Lc = Math.max(0, Math.min(1, L));
    const rad = (((hDeg % 360) + 360) % 360) * (Math.PI / 180);
    const cosH = Math.cos(rad), sinH = Math.sin(rad);
    const inGamut = (c) => {
        const [lr, lg, lb] = oklabToLinearRgb(Lc, c * cosH, c * sinH);
        return lr >= -1e-4 && lr <= 1.0001 && lg >= -1e-4 && lg <= 1.0001 && lb >= -1e-4 && lb <= 1.0001;
    };
    let useC = Math.max(0, C);
    if (!inGamut(useC)) {
        let lo = 0, hi = useC;
        for (let i = 0; i < 14; i++) {
            const mid = (lo + hi) * 0.5;
            if (inGamut(mid)) lo = mid;
            else hi = mid;
        }
        useC = lo;
    }
    const [lr, lg, lb] = oklabToLinearRgb(Lc, useC * cosH, useC * sinH);
    return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}

function hueDistDeg(h1, h2) {
    const d = Math.abs((((h1 - h2) % 360) + 360) % 360);
    return Math.min(d, 360 - d);
}

function rgbToHex(rgb) {
    return '#' + rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('');
}

function relLum(rgb) {
    return 0.2126 * srgbToLinear(rgb[0]) + 0.7152 * srgbToLinear(rgb[1]) + 0.0722 * srgbToLinear(rgb[2]);
}

function contrastRatio(c1, c2) {
    const l1 = relLum(c1), l2 = relLum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function obsidianChromaCap(hDeg) {
    const h = ((hDeg % 360) + 360) % 360;
    // Pure Zero-Chalk Crystal Glass chroma caps: vivid stained glass clarity with zero gray-white chalk
    if (h >= 82 && h <= 138) return { targetC: 0.090, maxC: 0.125 };
    if (h >= 15 && h < 82) return { targetC: 0.115, maxC: 0.155 };
    if (h > 138 && h <= 265) return { targetC: 0.125, maxC: 0.165 };
    return { targetC: 0.130, maxC: 0.175 };
}

function tuneAccentHex(hex, isLight = false, minCr = 5.5, opts = {}) {
    const allowNeutral = Boolean(opts && opts.allowNeutral);
    const raw = hexToRgbTuple(hex, isLight ? [37, 99, 235] : [125, 211, 252]);
    let [L, C, h] = rgbToOklch(raw[0], raw[1], raw[2]);
    const bgRef = isLight ? [246, 248, 252] : [20, 22, 28];

    // Preserve crisp silver / champagne / high-value tinted highlights for secondary (e.g. #e2e8f0, #f1cdd6)
    if (isLight) {
        if (C < 0.042) {
            if (!allowNeutral) return '#2563eb';
            if (L >= 0.29 && L <= 0.49 && contrastRatio(raw, bgRef) >= minCr) return rgbToHex(raw);
            return rgbToHex(oklchToRgb(Math.max(0.30, Math.min(0.45, L)), Math.min(0.03, C), h));
        }
        if (L >= 0.35 && L <= 0.57 && C >= 0.102 && C <= 0.228 && contrastRatio(raw, bgRef) >= minCr) {
            return rgbToHex(raw);
        }
        L = Math.max(0.38, Math.min(0.55, L));
        C = Math.max(0.115, Math.min(0.20, C));
        for (let i = 0; i < 24; i++) {
            const cand = oklchToRgb(L, C, h);
            if (contrastRatio(cand, bgRef) >= minCr) return rgbToHex(cand);
            L = Math.max(0.26, L - 0.02);
        }
        return rgbToHex(oklchToRgb(L, C, h));
    }

    if (allowNeutral && C <= 0.085 && L >= 0.79 && L <= 0.95 && contrastRatio(raw, bgRef) >= minCr) {
        return rgbToHex(raw);
    }
    if (C < 0.018) {
        if (allowNeutral) {
            if (L >= 0.82 && L <= 0.95 && contrastRatio(raw, bgRef) >= minCr) return rgbToHex(raw);
            return rgbToHex(oklchToRgb(Math.max(0.85, Math.min(0.91, L)), Math.min(0.035, C), h));
        }
        return '#7dd3fc';
    }
    if (allowNeutral && C < 0.042) {
        return rgbToHex(oklchToRgb(Math.max(0.85, Math.min(0.91, L)), Math.min(0.035, C), h));
    }

    // Dark mode OKLCH normalization — strictly idempotent with 8-bit sRGB quantization margin
    const isWarmGold = h >= 68 && h <= 108;
    const minL = 0.68;
    const maxL = isWarmGold ? 0.87 : 0.85;
    const minC = allowNeutral ? 0.05 : 0.105;
    const maxC = isWarmGold ? 0.195 : 0.215;
    if (L >= minL - 0.01 && L <= maxL + 0.01 && C >= minC - 0.008 && C <= maxC + 0.008 && contrastRatio(raw, bgRef) >= minCr) {
        return rgbToHex(raw);
    }

    L = Math.max(0.72, Math.min(isWarmGold ? 0.84 : 0.80, L));
    C = Math.max(allowNeutral ? 0.06 : 0.115, Math.min(0.185, C));
    for (let i = 0; i < 24; i++) {
        const cand = oklchToRgb(L, C, h);
        if (contrastRatio(cand, bgRef) >= minCr) return rgbToHex(cand);
        if (L < 0.90) L = Math.min(0.90, L + 0.02);
        else C = Math.max(0.06, C - 0.015);
    }
    return rgbToHex(oklchToRgb(L, C, h));
}

function buildSafeObsidianRgb(targetL, targetC, hDeg) {
    let c = Math.max(0, targetC);
    let rgb = oklchToRgb(targetL, c, hDeg);
    for (let i = 0; i < 10; i++) {
        const minCh = Math.min(rgb[0], rgb[1], rgb[2]);
        const maxCh = Math.max(rgb[0], rgb[1], rgb[2]);
        if (minCh <= 22 && maxCh >= 72 && maxCh <= 145) break;
        c = maxCh > 145 ? Math.max(0.025, c * 0.90) : Math.min(0.18, c * 1.12);
        rgb = oklchToRgb(targetL, c, hDeg);
    }
    return rgb;
}

function sanitizeOverlayRgb(rawOv, primaryHex, isLight = false) {
    const [pR, pG, pB] = hexToRgbTuple(primaryHex, [125, 211, 252]);
    const [, pC, pH] = rgbToOklch(pR, pG, pB);
    if (isLight) {
        const rgb = oklchToRgb(0.97, pC < 0.04 ? 0.005 : 0.012, pH);
        return rgb.map((c) => Math.max(236, Math.min(252, c))).join(', ');
    }
    if (typeof rawOv === 'string') {
        const parts = rawOv.split(',').map((x) => parseInt(x.trim(), 10));
        if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
            const [bL, bC, bH] = rgbToOklch(parts[0], parts[1], parts[2]);
            const cap = obsidianChromaCap(bC >= 0.012 ? bH : pH);
            const maxCh = Math.max(...parts);
            const minCh = Math.min(...parts);
            // Strictly idempotent fast path when already inside Pure Zero-Chalk Crystal envelope
            if (bL >= 0.24 && bL <= 0.44 && minCh >= 4 && minCh <= 26 && maxCh >= 72 && maxCh <= 145) {
                return parts.join(', ');
            }
            const useH = bC >= 0.012 ? bH : (pC >= 0.035 ? pH : 250);
            const useCap = obsidianChromaCap(useH);
            const targetL = 0.33;
            const targetC = bC < 0.012
                ? 0.020
                : Math.min(useCap.maxC, Math.max(useCap.targetC, bC));
            return buildSafeObsidianRgb(targetL, targetC, useH).join(', ');
        }
    }
    if (pC < 0.035) {
        return buildSafeObsidianRgb(0.36, 0.020, 250).join(', ');
    }
    const cap = obsidianChromaCap(pH);
    return buildSafeObsidianRgb(0.33, cap.targetC, pH).join(', ');
}

function buildFrameBgGradient(pRgb, sRgb, isLight = false) {
    const [, pC, pH] = rgbToOklch(pRgb[0], pRgb[1], pRgb[2]);
    const [, sC, sH] = rgbToOklch(sRgb[0], sRgb[1], sRgb[2]);
    const dh = hueDistDeg(pH, sH);
    const pStr = `${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}`;
    const sStr = `${sRgb[0]}, ${sRgb[1]}, ${sRgb[2]}`;
    // Avoid muddy gray/olive sRGB midpoints across >85deg complementary hue gaps
    if (sC >= 0.055 && dh > 85) {
        const bridge = oklchToRgb(isLight ? 0.92 : 0.90, Math.min(0.045, pC * 0.28), pH);
        const bStr = `${bridge[0]}, ${bridge[1]}, ${bridge[2]}`;
        return `linear-gradient(135deg, rgba(${pStr}, 0.64) 0%, rgba(${bStr}, 0.46) 50%, rgba(${sStr}, 0.54) 100%)`;
    }
    return `linear-gradient(135deg, rgba(${pStr}, 0.62) 0%, rgba(${sStr}, 0.44) 50%, rgba(${pStr}, 0.56) 100%)`;
}

function buildSurfaceTokens(primaryHex, secondaryHex, overlayRgb, isLight = false, opts = {}) {
    const ov = sanitizeOverlayRgb(overlayRgb, primaryHex, isLight);
    const ovNums = ov.split(',').map((x) => Math.max(0, Math.min(255, parseInt(x.trim(), 10) || 0)));
    const [oR, oG, oB] = ovNums.length === 3 ? ovNums : (isLight ? [244, 247, 252] : [14, 44, 106]);
    const pRgb = hexToRgbTuple(primaryHex, isLight ? [37, 99, 235] : [125, 211, 252]);
    const sRgb = hexToRgbTuple(secondaryHex, isLight ? [99, 102, 241] : [226, 232, 240]);
    const [pR, pG, pB] = pRgb;
    const [sR, sG, sB] = sRgb;
    const frameBg = buildFrameBgGradient(pRgb, sRgb, isLight);
    const brightBoost = (opts && opts.brightBackdrop) ? 0.06 : 0;

    if (isLight) {
        const ovSoft = `${Math.max(230, oR - 6)}, ${Math.max(232, oG - 5)}, ${Math.max(238, oB - 3)}`;
        return {
            glow: `rgba(${pR}, ${pG}, ${pB}, 0.22)`,
            secondaryGlow: `rgba(${sR}, ${sG}, ${sB}, 0.16)`,
            bg: `linear-gradient(145deg, rgba(${ov}, 0.90) 0%, rgba(${ovSoft}, 0.94) 100%)`,
            frameBg,
            borderColor: `rgba(${pR}, ${pG}, ${pB}, 0.30)`,
            innerBorder: `1px solid rgba(${pR}, ${pG}, ${pB}, 0.18)`,
            overlayRgb: ov,
            sidebarBg: `rgba(${ov}, 0.74)`,
            sidebarHoverBg: `rgba(${pR}, ${pG}, ${pB}, 0.12)`,
            aiCardBg: `rgba(${ov}, 0.88)`,
            aiCardBorder: `rgba(${pR}, ${pG}, ${pB}, 0.20)`,
            headerBg: `rgba(${ov}, 0.78)`,
            headerBorder: `rgba(${pR}, ${pG}, ${pB}, 0.16)`,
            btnBg: `rgba(${ovSoft}, 0.85)`,
            inputGlassBg: `rgba(${ov}, 0.88)`,
            inputCardBg: `linear-gradient(145deg, rgba(${ov}, 0.94) 0%, rgba(${ovSoft}, 0.96) 100%)`,
            modalBg: `rgba(${ov}, 0.97)`,
            modalHeaderBg: `rgba(${ovSoft}, 0.92)`,
            cardBg: `rgba(${ov}, 0.86)`,
            cardSelectedBg: `rgba(${pR}, ${pG}, ${pB}, 0.16)`,
        pillBg: `rgba(${ov}, 0.88)`,
            pillHoverBg: `rgba(${pR}, ${pG}, ${pB}, 0.14)`,
            pillBorder: `rgba(${pR}, ${pG}, ${pB}, 0.28)`,
            textColor: '#0f172a',
            uiTextColor: '#0f172a',
            uiMutedColor: '#475569',
            headingColor: '#1e293b',
            pillTextColor: '#0f172a',
            textShadowRgb: '255, 255, 255',
        };
    }

    // 5-plane OKLCH Pure Crystal Liquid Glass hierarchy with diagonal white specular glare
    const [oL, oC, oH] = rgbToOklch(oR, oG, oB);
    const [, , pH] = rgbToOklch(pR, pG, pB);
    const ovDeep = oklchToRgb(Math.max(0.22, oL - 0.07), oC * 0.95, oH).join(', ');
    const ovCard = oklchToRgb(Math.min(0.42, oL + 0.045), Math.min(0.17, oC * 1.12), oH).join(', ');
    const ovHeader = oklchToRgb(Math.min(0.43, oL + 0.055), Math.min(0.17, oC * 1.14), oH).join(', ');
    const ovElevated = oklchToRgb(Math.min(0.46, oL + 0.080), Math.min(0.18, oC * 1.18), oH).join(', ');

    const bodyInkHex = rgbToHex(oklchToRgb(0.975, 0.014, pH));
    const mutedInkHex = rgbToHex(oklchToRgb(0.915, 0.030, pH));
    const headingInkHex = rgbToHex(oklchToRgb(0.89, 0.115, pH));
    const shadowRgbStr = oklchToRgb(0.11, Math.min(0.04, oC * 0.45), oH).join(', ');

    const aSideHi = Number(Math.min(0.18, 0.09 + brightBoost).toFixed(2));
    const aSideLo = Number(Math.min(0.24, 0.16 + brightBoost).toFixed(2));
    const aCardHi = Number(Math.min(0.24, 0.14 + brightBoost).toFixed(2));
    const aCardLo = Number(Math.min(0.32, 0.22 + brightBoost).toFixed(2));

    return {
        glow: `rgba(${pR}, ${pG}, ${pB}, 0.22)`,
        secondaryGlow: `rgba(${sR}, ${sG}, ${sB}, 0.16)`,
        bg: `linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, rgba(${ovElevated}, 0.22) 30%, rgba(${ov}, 0.32) 100%)`,
        frameBg,
        borderColor: 'rgba(255, 255, 255, 0.36)',
        innerBorder: '1px solid rgba(255, 255, 255, 0.30)',
        overlayRgb: ov,
        sidebarBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(${ovElevated}, ${aSideHi}) 34%, rgba(${ov}, ${aSideLo}) 82%, rgba(${pR}, ${pG}, ${pB}, 0.14) 100%)`,
        sidebarHoverBg: `rgba(${pR}, ${pG}, ${pB}, 0.22)`,
        aiCardBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.03) 14%, rgba(${ovCard}, ${aCardHi}) 32%, rgba(${ov}, ${aCardLo}) 84%, rgba(${pR}, ${pG}, ${pB}, 0.14) 100%)`,
        aiCardBorder: 'rgba(255, 255, 255, 0.30)',
        headerBg: `linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(${ovElevated}, 0.14) 36%, rgba(${ov}, 0.20) 100%)`,
        headerBorder: 'rgba(255, 255, 255, 0.28)',
        btnBg: `rgba(${ovElevated}, 0.26)`,
        inputGlassBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(${ovElevated}, 0.14) 35%, rgba(${ov}, 0.22) 100%)`,
        inputCardBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(${ovCard}, 0.20) 32%, rgba(${ovDeep}, 0.34) 86%, rgba(${pR}, ${pG}, ${pB}, 0.16) 100%)`,
        modalBg: `rgba(${ovDeep}, 0.78)`,
        modalHeaderBg: `rgba(${ovHeader}, 0.68)`,
        cardBg: `rgba(${ovCard}, 0.22)`,
        cardSelectedBg: `rgba(${pR}, ${pG}, ${pB}, 0.28)`,
        pillBg: `rgba(${ovElevated}, 0.32)`,
        pillHoverBg: `rgba(${pR}, ${pG}, ${pB}, 0.28)`,
        pillBorder: `rgba(${pR}, ${pG}, ${pB}, 0.44)`,
        textColor: bodyInkHex,
        uiTextColor: bodyInkHex,
        uiMutedColor: mutedInkHex,
        headingColor: headingInkHex,
        pillTextColor: bodyInkHex,
        textShadowRgb: shadowRgbStr,
    };
}

function inferThemeFontVibe(theme) {
    const s = String(
        `${theme?.name || ''} ${theme?.concept || ''} ${theme?.dynamicPack?.archetype || ''}`
    ).toLowerCase();
    if (/pixel|kaiju|arcade|8-?bit|retro/.test(s)) return 'pixel';
    if (/cyber|miku|phantom|voltage|neon|synth|mecha|hud/.test(s)) return 'cyber';
    if (/codex|mono|terminal|code/.test(s)) return 'mono';
    if (/claude|obsidian|warm|literary|editorial|scroll/.test(s)) return 'literary';
    if (/gemini|grotto|pastel|anime|chibi|dreamy|cozy/.test(s)) return 'rounded';
    if (/wlop|furina|celestial|concerto|fontaine|eclipse|arcane|fantasy/.test(s)) return 'serif';
    return 'sans';
}

function harmonizeThemeColors(theme, imagePath) {
    if (!theme || typeof theme !== 'object') return theme;
    const pal = imagePath ? extractPaletteViaPillow(imagePath) : null;
    // Default to Dark Smoked Glass (isLight: false) for Antigravity Dark Mode unless explicitly requested
    const isLight = typeof theme.isLight === 'boolean' ? theme.isLight : false;
    const brightBackdrop = Boolean(theme.brightBackdrop || (pal && pal.brightBackdrop));
    const rawPri = isSafeCssColor(theme.primary) && /^#[0-9a-f]{3,6}$/i.test(theme.primary.trim())
        ? theme.primary.trim()
        : (pal ? pal.primary : (isLight ? '#2563eb' : '#7dd3fc'));
    const rawSec = isSafeCssColor(theme.secondary) && /^#[0-9a-f]{3,6}$/i.test(theme.secondary.trim())
        ? theme.secondary.trim()
        : (pal ? pal.secondary : (isLight ? '#6366f1' : '#e2e8f0'));
    const primary = tuneAccentHex(rawPri, isLight, isLight ? 4.5 : 5.5, { allowNeutral: false });
    const secondary = tuneAccentHex(rawSec, isLight, isLight ? 4.0 : 4.8, { allowNeutral: true });
    const surfaces = buildSurfaceTokens(primary, secondary, theme.overlayRgb || (pal && pal.overlayRgb), isLight, { brightBackdrop });
    theme.primary = primary;
    theme.secondary = secondary;
    theme.isLight = isLight;
    if (brightBackdrop) theme.brightBackdrop = true;
    Object.assign(theme, surfaces);
    if (!theme.fontVibe) theme.fontVibe = inferThemeFontVibe(theme);
    theme.clearBackdrop = true;
    theme.unifiedGlass = true;
    theme.sidebarEnhanceText = !isLight;
    return theme;
}

// Local palette extractor: Pillow + OKLab/OKLCH k-means (k=6) with focal-vs-ambient separation.
// Transparent pixels are composited over dark obsidian (14,17,24); grayscale images receive a
// crisp slate-sky primary + silver highlight; bright/pastel images stay Dark Smoked Glass with
// brightBackdrop=true so Antigravity Dark Mode stays razor-sharp.
function extractPaletteViaPillow(filePath) {
    const py = findPython();
    if (!py) return null;
    const script = [
        'import json, math, sys',
        'from PIL import Image, ImageOps',
        'im = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert("RGBA")',
        'im.thumbnail((64, 64))',
        'w_im, h_im = im.size',
        'px = list(im.get_flattened_data()) if hasattr(im, "get_flattened_data") else list(im.getdata())',
        'def s2l(c):',
        '    x = max(0.0, min(1.0, c / 255.0))',
        '    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4',
        'def l2s(x):',
        '    v = max(0.0, min(1.0, x))',
        '    s = v * 12.92 if v <= 0.0031308 else 1.055 * (v ** (1.0 / 2.4)) - 0.055',
        '    return int(round(max(0.0, min(255.0, s * 255.0))))',
        'def cbrt(x): return math.copysign(abs(x) ** (1.0 / 3.0), x)',
        'def rgb_to_oklab(r, g, b):',
        '    lr, lg, lb = s2l(r), s2l(g), s2l(b)',
        '    l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb',
        '    m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb',
        '    s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb',
        '    l_, m_, s_ = cbrt(l), cbrt(m), cbrt(s)',
        '    return (0.2104542553*l_ + 0.7936177850*m_ - 0.0040720468*s_, 1.9779984951*l_ - 2.4285922050*m_ + 0.4505937099*s_, 0.0259040371*l_ + 0.7827717662*m_ - 0.8086757660*s_)',
        'def oklab_to_lrgb(L, a, b):',
        '    l_ = L + 0.3963377774 * a + 0.2158037573 * b',
        '    m_ = L - 0.1055613458 * a - 0.0638541728 * b',
        '    s_ = L - 0.0894841775 * a - 1.2914855480 * b',
        '    l, m, s = l_**3, m_**3, s_**3',
        '    return (+4.0767416621*l - 3.3077115913*m + 0.2309699292*s, -1.2684380046*l + 2.6097574011*m - 0.3413193965*s, -0.0041960863*l - 0.7034186147*m + 1.7076147010*s)',
        'def oklch_to_rgb(L, C, h_deg):',
        '    Lc = max(0.0, min(1.0, L))',
        '    rad = math.radians(h_deg % 360.0)',
        '    ch, sh = math.cos(rad), math.sin(rad)',
        '    def ok(c):',
        '        lr, lg, lb = oklab_to_lrgb(Lc, c * ch, c * sh)',
        '        return -1e-4 <= lr <= 1.0001 and -1e-4 <= lg <= 1.0001 and -1e-4 <= lb <= 1.0001',
        '    uc = max(0.0, C)',
        '    if not ok(uc):',
        '        lo, hi = 0.0, uc',
        '        for _ in range(14):',
        '            mid = 0.5 * (lo + hi)',
        '            if ok(mid): lo = mid',
        '            else: hi = mid',
        '        uc = lo',
        '    lr, lg, lb = oklab_to_lrgb(Lc, uc * ch, uc * sh)',
        '    return [l2s(lr), l2s(lg), l2s(lb)]',
        'def lab_to_lch(lab):',
        '    L, a, b = lab',
        '    C = math.hypot(a, b)',
        '    h = math.degrees(math.atan2(b, a)) % 360.0',
        '    return (L, C, h)',
        'def rel_lum(rgb): return 0.2126*s2l(rgb[0]) + 0.7152*s2l(rgb[1]) + 0.0722*s2l(rgb[2])',
        'def contrast_ratio(c1, c2):',
        '    l1, l2 = rel_lum(c1), rel_lum(c2)',
        '    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)',
        'def hue_dist(h1, h2):',
        '    d = abs(h1 - h2) % 360.0',
        '    return min(d, 360.0 - d)',
        'def hx(rgb): return "#%02x%02x%02x" % tuple(int(max(0, min(255, round(c)))) for c in rgb)',
        'samples = []',
        'ok_l_sum = 0.0',
        'bright_cnt = 0',
        'n_total = max(1, len(px))',
        'stride = max(1, len(px) // 900)',
        'for idx, (r, g, b, a) in enumerate(px):',
        '    if a < 128:',
        '        ok_l_sum += 0.19',
        '        continue',
        '    if a < 255:',
        '        af = a / 255.0',
        '        r = int(round(r * af + 14.0 * (1.0 - af)))',
        '        g = int(round(g * af + 17.0 * (1.0 - af)))',
        '        b = int(round(b * af + 24.0 * (1.0 - af)))',
        '    L, la, lb = rgb_to_oklab(r, g, b)',
        '    ok_l_sum += L',
        '    if L >= 0.72: bright_cnt += 1',
        '    if idx % stride == 0:',
        '        x = idx % max(1, w_im)',
        '        y = idx // max(1, w_im)',
        '        nx = abs((x + 0.5) / max(1, w_im) - 0.5) * 2.0',
        '        ny = abs((y + 0.5) / max(1, h_im) - 0.5) * 2.0',
        '        in_center = 1.25 if (nx <= 0.62 and ny <= 0.62) else 0.85',
        '        samples.append((L, la, lb, in_center))',
        'avg_ok_l = ok_l_sum / n_total',
        'bright_backdrop = (avg_ok_l >= 0.60) or ((bright_cnt / n_total) >= 0.45)',
        'DARK_REF = (20, 22, 28)',
        'def tune_lch(L, C, h, min_cr=5.5, allow_neutral=False):',
        '    if C < 0.018:',
        '        if allow_neutral:',
        '            return oklch_to_rgb(max(0.85, min(0.91, L)), min(0.035, C), h)',
        '        return [125, 211, 252]',
        '    is_gold = 68.0 <= h <= 108.0',
        '    L = max(0.72, min(0.84 if is_gold else 0.80, L))',
        '    C = max(0.06 if allow_neutral else 0.115, min(0.185, C if C >= 0.06 else 0.12))',
        '    for _ in range(24):',
        '        cand = oklch_to_rgb(L, C, h)',
        '        if contrast_ratio(cand, DARK_REF) >= min_cr: return cand',
        '        if L < 0.90: L = min(0.90, L + 0.02)',
        '        else: C = max(0.06, C - 0.015)',
        '    return oklch_to_rgb(L, C, h)',
        'def obsidian_cap(h):',
        '    h = h % 360.0',
        '    if 82.0 <= h <= 138.0: return (0.090, 0.125)',
        '    if 15.0 <= h < 82.0: return (0.115, 0.155)',
        '    if 138.0 < h <= 265.0: return (0.125, 0.165)',
        '    return (0.130, 0.175)',
        'def safe_obsidian(target_l, target_c, h):',
        '    c = max(0.0, target_c)',
        '    rgb = oklch_to_rgb(target_l, c, h)',
        '    for _ in range(10):',
        '        mn, mx = min(rgb), max(rgb)',
        '        if mn <= 22 and 72 <= mx <= 145: break',
        '        c = max(0.025, c * 0.90) if mx > 145 else min(0.18, c * 1.12)',
        '        rgb = oklch_to_rgb(target_l, c, h)',
        '    return rgb',
        'clusters = []',
        'if samples:',
        '    K = min(6, len(samples))',
        '    # Seed cluster 0 on highest-chroma focal sample so crisp accents are never swallowed by background',
        '    first_i = max(range(len(samples)), key=lambda i: math.hypot(samples[i][1], samples[i][2]) * (1.0 if 0.16 <= samples[i][0] <= 0.985 else 0.3))',
        '    centers = [samples[first_i][:3]]',
        '    for _ in range(1, K):',
        '        best_i = 0; best_d = -1.0',
        '        for i, s in enumerate(samples):',
        '            md = min((s[0]-c[0])**2 + (s[1]-c[1])**2 + (s[2]-c[2])**2 for c in centers)',
        '            if md > best_d: best_d = md; best_i = i',
        '        centers.append(samples[best_i][:3])',
        '    assign = [0] * len(samples)',
        '    for _ in range(12):',
        '        changed = False',
        '        for i, s in enumerate(samples):',
        '            bi = 0; bd = 1e9',
        '            for k, c in enumerate(centers):',
        '                d = (s[0]-c[0])**2 + (s[1]-c[1])**2 + (s[2]-c[2])**2',
        '                if d < bd: bd = d; bi = k',
        '            if assign[i] != bi: assign[i] = bi; changed = True',
        '        acc = [[0.0, 0.0, 0.0, 0] for _ in range(K)]',
        '        for i, s in enumerate(samples):',
        '            a_k = acc[assign[i]]',
        '            a_k[0] += s[0]; a_k[1] += s[1]; a_k[2] += s[2]; a_k[3] += 1',
        '        for k in range(K):',
        '            if acc[k][3] > 0:',
        '                cnt = acc[k][3]',
        '                centers[k] = (acc[k][0]/cnt, acc[k][1]/cnt, acc[k][2]/cnt)',
        '        if not changed: break',
        '    c_stats = [[0.0, 0.0, 0.0, 0, 0.0] for _ in range(K)]',
        '    for i, s in enumerate(samples):',
        '        st = c_stats[assign[i]]',
        '        st[0] += s[0]; st[1] += s[1]; st[2] += s[2]; st[3] += 1; st[4] += s[3]',
        '    tot_s = max(1, len(samples))',
        '    for st in c_stats:',
        '        if st[3] == 0: continue',
        '        L, a, b = st[0]/st[3], st[1]/st[3], st[2]/st[3]',
        '        L_, C_, H_ = lab_to_lch((L, a, b))',
        '        frac = st[3] / tot_s',
        '        cw = st[4] / st[3]',
        '        clusters.append({"L": L_, "C": C_, "H": H_, "frac": frac, "cw": cw})',
        'chrom = [c for c in clusters if c["C"] >= 0.018 and 0.16 <= c["L"] <= 0.985]',
        'def focal_score(c):',
        '    mud_pen = 0.45 if (45.0 <= c["H"] <= 92.0 and c["C"] < 0.085 and c["L"] < 0.56) else 1.0',
        '    l_pref = max(0.45, 1.0 - abs(c["L"] - 0.66) * 0.55)',
        '    return (c["frac"] ** 0.40) * (min(0.24, c["C"]) / 0.14) * l_pref * mud_pen * c["cw"]',
        'chrom.sort(key=focal_score, reverse=True)',
        'if chrom:',
        '    p_cl = chrom[0]',
        '    prim = tune_lch(p_cl["L"], p_cl["C"], p_cl["H"], 5.5, False)',
        '    pL, pC, pH = lab_to_lch(rgb_to_oklab(prim[0], prim[1], prim[2]))',
        '    sec = None',
        '    for c in chrom[1:]:',
        '        hd = hue_dist(pH, c["H"])',
        '        if 22.0 <= hd <= 74.0 and c["frac"] >= 0.015:',
        '            sec = tune_lch(c["L"], c["C"], c["H"], 4.8, False); break',
        '    if sec is None:',
        '        has_light_neutral = any(c["L"] >= 0.72 and c["C"] <= 0.055 and c["frac"] >= 0.08 for c in clusters)',
        '        if has_light_neutral:',
        '            sec = oklch_to_rgb(0.88, 0.042, (pH + 18.0) % 360.0)',
        '        else:',
        '            shift = 34.0 if not (82.0 <= (pH + 34.0) % 360.0 <= 122.0) else -34.0',
        '            sec = tune_lch(max(0.78, pL + 0.04), min(0.15, pC * 0.85), (pH + shift) % 360.0, 4.8, False)',
        '    # Ambient surface hue: prefer largest ambient/background cluster with real hue, else primary hue',
        '    amb_cands = sorted(clusters, key=lambda c: c["frac"] * (1.35 - c["cw"] * 0.4) * (1.15 if c["L"] < 0.65 else 0.75), reverse=True)',
        '    amb_h = pH',
        '    for ac in amb_cands:',
        '        if ac["C"] >= 0.018:',
        '            amb_h = ac["H"]; break',
        '    t_c, _ = obsidian_cap(amb_h)',
        '    ov = safe_obsidian(0.33, t_c, amb_h)',
        'else:',
        '    # Grayscale or pure transparent image: crisp slate-sky + silver highlight + cool crystal graphite',
        '    prim = [125, 211, 252]',
        '    sec = [226, 232, 240]',
        '    ov = safe_obsidian(0.36, 0.020, 250.0)',
        'print(json.dumps({"primary": hx(prim), "secondary": hx(sec), "overlayRgb": ", ".join(str(c) for c in ov), "isLight": False, "brightBackdrop": bright_backdrop}))'
    ].join('\n');
    const res = spawnSync(py, ['-c', script, filePath], { windowsHide: true, encoding: 'utf8' });
    if (res.status !== 0) return null;
    try {
        const p = JSON.parse(String(res.stdout || '').trim());
        if (p && /^#[0-9a-f]{6}$/i.test(p.primary) && /^#[0-9a-f]{6}$/i.test(p.secondary)) return p;
    } catch (_) {}
    return null;
}

function buildLocalTheme(pal) {
    const p = pal || { primary: '#7dd3fc', secondary: '#e2e8f0', overlayRgb: '14, 44, 106', isLight: false, brightBackdrop: false };
    const isLight = Boolean(p.isLight);
    const brightBackdrop = Boolean(p.brightBackdrop);
    const primary = tuneAccentHex(p.primary, isLight, isLight ? 4.5 : 5.5, { allowNeutral: false });
    const secondary = tuneAccentHex(p.secondary, isLight, isLight ? 4.0 : 4.8, { allowNeutral: true });
    const ov = p.overlayRgb || '14, 44, 106';
    const surfaces = buildSurfaceTokens(primary, secondary, ov, isLight, { brightBackdrop });
    const theme = {
        name: 'Auto Palette',
        concept: 'Auto Palette • OKLCH Local Fallback',
        primary,
        secondary,
        ...surfaces,
        clearBackdrop: true,
        bgPosition: 'center center',
        sidebarBlur: '3px',
        sidebarEnhanceText: !isLight,
        headerBlur: '3px',
        unifiedGlass: true,
        isLight,
        brightBackdrop,
        isLocalFallback: true
    };
    theme.dynamicPack = normalizeDynamicPack(theme);
    theme.vfxSpec = normalizeVfxSpec(theme);
    theme.petDirective = normalizePetDirective(theme);
    theme.workIdentity = normalizeWorkIdentity(theme);
    const petFb = buildFallbackResult(theme.petDirective, 'local-fallback');
    theme.petSpriteUrl = petFb.petSpriteUrl;
    theme.petId = petFb.petId;
    theme.petMeta = petFb.petMeta;
    const logoFb = buildLogoFallbackResult(theme.workIdentity, 'local-fallback');
    theme.brandLogoUrl = logoFb.brandLogoUrl;
    theme.brandLogoMeta = logoFb.logoMeta;
    return theme;
}

function readExemplar() {
    try {
        const all = JSON.parse(fs.readFileSync(THEMES_JSON, 'utf8'));
        const keys = Object.keys(all);
        const key = keys.find((k) => all[k] && all[k].wallpaper && all[k].cornerSvg && all[k].sticker) || keys[0];
        const t = { ...all[key] };
        delete t.wallpaper; delete t.wallpaperUrl; delete t.wallpaperVideo; delete t.videoUrl; delete t.posterUrl; delete t.mediaType;
        const readSvg = (rel) => {
            try { return rel ? fs.readFileSync(path.join(ROOT_DIR, 'themes', rel), 'utf8') : ''; } catch (_) { return ''; }
        };
        t.cornerSvgMarkup = readSvg(t.cornerSvg || '');
        t.stickerSvgMarkup = readSvg(t.sticker || '');
        delete t.cornerSvg; delete t.sticker; delete t.isOrnament; delete t.clearBackdrop;
        delete t.unifiedGlass; delete t.sidebarBlur; delete t.headerBlur;
        return { name: key, theme: t };
    } catch (_) {
        return null;
    }
}

function buildPrompt(absImagePath, { srcW, srcH, needsAiPaint, userPrompt, existingThemeName, existingTheme }) {
    const ex = readExemplar();
    let schemaDoc = '';
    try { schemaDoc = fs.readFileSync(path.join(ROOT_DIR, 'references', 'theme-schema.md'), 'utf8'); } catch (_) {}
    const sizeText = (srcW && srcH) ? `${srcW}x${srcH}` : 'unknown dimensions';
    const cleanUserPrompt = typeof userPrompt === 'string' ? userPrompt.trim().slice(0, 600) : '';
    const refineBlock = [];
    if (existingThemeName || cleanUserPrompt) {
        refineBlock.push('[USER REFINEMENT & CUSTOMIZATION DIRECTIVES — HIGHEST PRIORITY]');
        if (existingThemeName) {
            refineBlock.push(`- You are refining/regenerating an existing theme preset named "${existingThemeName}". Improve craft, harmony, contrast, ornaments, dynamicPack, and pet faithfulness.`);
        }
        if (existingTheme && typeof existingTheme === 'object') {
            try {
                const compact = {
                    primary: existingTheme.primary,
                    secondary: existingTheme.secondary,
                    concept: existingTheme.concept,
                    workIdentity: existingTheme.workIdentity ? {
                        brandTitle: existingTheme.workIdentity.brandTitle,
                        franchise: existingTheme.workIdentity.franchise,
                        characterName: existingTheme.workIdentity.characterName
                    } : undefined,
                    petDirective: existingTheme.petDirective ? {
                        petName: existingTheme.petDirective.petName,
                        personifiedConcept: existingTheme.petDirective.personifiedConcept
                    } : undefined
                };
                refineBlock.push(`- Previous theme summary: ${JSON.stringify(compact)}`);
            } catch (_) {}
        }
        if (cleanUserPrompt) {
            refineBlock.push(`- USER REQUEST (MUST FOLLOW CAREFULLY): "${cleanUserPrompt}"`);
        }
        refineBlock.push('');
    }
    const paintInstructions = needsAiPaint ? [
        `1. First, inspect the reference wallpaper image at "${absImagePath}" (${sizeText}) using your file-reading tool (\`read_file\`).`,
        `2. STRICT OUTPAINTING FIDELITY LOCK ("mở rộng khung 16:9 — KHÔNG vẽ sai lệch nội dung gốc"): The reference image is not widescreen 16:9 (${sizeText}). You MUST call \`invoke_subagent\` with \`TypeName: "image-generator"\` and \`Role: "4K 16:9 Outpainting Artist"\` performing **seamless image-to-image outpainting ONLY** on "${absImagePath}" to reach 16:9 (3840x2160).`,
        `   In your prompt to \`image-generator\`, pass "${absImagePath}" as the exact primary reference and enforce EVERY rule below:`,
        '   - STRICTLY PRESERVE THE ORIGINAL IMAGE PIXEL-FAITHFULLY: Keep the exact same subject, face, eyes, expression, hair, pose, outfit, objects, proportions, composition, color palette, lighting, and art medium as the untouched centerpiece.',
        '   - ONLY seamlessly outpaint/extend the missing left/right (or top/bottom) canvas edges to fill 16:9 widescreen so the extension blends imperceptibly into the original scene.',
        '   - STRICTLY FORBIDDEN: DO NOT redraw, re-imagine, stylize, or replace the main subject; DO NOT invent new characters/objects that alter the original meaning; DO NOT change the art style (e.g. anime stays anime, pixel art stays pixel art, photo stays photo).',
        '   - STRICTLY FORBIDDEN: NO blurred sidebars or blurred background padding, NO solid/gradient bars, NO letterbox/pillarbox borders, NO picture frames, NO UI elements, NO text or watermarks.',
        '   - Request crisp 16:9 widescreen 4K output.',
        '3. Wait for `image-generator` to finish, visually compare the output against the original image to verify ZERO content drift, and set `generatedImagePath` in your final JSON output to that exact saved file path.'
    ] : [
        `1. Inspect the reference wallpaper image at "${absImagePath}" (${sizeText}) using your file-reading tool (\`read_file\`).`,
        '2. The source image is already widescreen; keep the original image 100% intact with zero redraw. Set `generatedImagePath` to "".'
    ];

    return [
        'You are a UI theme designer and art director for the Antigravity desktop app (glassmorphic wallpaper themes).',
        ...refineBlock,
        ...paintInstructions,
        'Do not run shell commands (`run_command`), do not edit or create workspace source files. Your ONLY final output is the JSON object matching the provided JSON schema.',
        '',
        'Design one complete, cohesive theme preset for this artwork, with the same quality and care as the hand-made reference preset below:',
        '- ALWAYS USE CLEAR OPTICAL CRYSTAL GLASS (`"isLight": false`) for ALL wallpapers (even bright, daytime, pastel, or colorful images) so Antigravity remains sharp, airy, and readable.',
        '- Design a pure zero-chalk OKLCH 60-30-10 color architecture derived from THIS image for `primary`, `secondary`, and crystal glass surfaces:',
        '  * `overlayRgb`: pure zero-chalk stained-crystal tint (`minCh <= 22`, `maxCh = 72..145`, `L ≈ 0.28–0.40`, NEVER murky gray-black `10,12,14` and NEVER milky chalk `minCh > 26`). Match the artwork hue axis (e.g. `"10, 28, 86"` for cosmic sapphire, `"82, 34, 18"` for warm espresso/amber, `"8, 76, 86"` for jade teal).',
        '  * `primary` & `secondary`: luminous, clean OKLCH accents (`primary` `L ≈ 0.72–0.81, C ≈ 0.11–0.19`; `secondary` analogous `22°..74°` or crisp silver/champagne highlight).',
        '  * `frameBg`: 3-stop translucent rim gradient (`0.44–0.68` alpha) with a champagne/pearl midpoint bridge whenever `primary` and `secondary` are `> 85°` apart.',
        '  * `uiTextColor`, `uiMutedColor`, `headingColor`, `textShadowRgb`: harmonize with `primary`/`overlayRgb` for crisp legibility on clear transparent glass, and pick matching `fontVibe` (`"serif"`, `"literary"`, `"rounded"`, `"cyber"`, `"pixel"`, `"mono"`, or `"sans"`).',
        '- The final wallpaper is 4K 16:9 (3840x2160) fitted cleanly to the workspace window; set bgPosition to "center center".',
        '- Design TWO bespoke SVG ornaments themed on what is actually in the image (subject, motifs, mood), using the palette colors: cornerSvgMarkup (viewBox 0 0 44 44, a corner flourish in the top-left, 1-3 elements) and stickerSvgMarkup (viewBox 0 0 128 38, a small decorative strip that sits above the chat composer). Raw inline SVG markup only: <svg xmlns="http://www.w3.org/2000/svg" ...>. No <script>, no event handlers, no external references, no <image>, no <foreignObject>. Use unique gradient ids.',
        '- stickerW 96, stickerH 30, stickerTop -15, stickerRight 14 unless the design needs otherwise.',
        '- name: a short evocative 2-3 word title for the preset (max 24 chars).',
        '- Colors must be valid CSS (hex or rgba()). overlayRgb is "R, G, B".',
        '- Design an open-ended, image-specific `dynamicPack` tailored to THIS image\'s exact subject, mood, atmosphere, and genre (DO NOT force it into a generic preset if it has a more fitting vibe like "lofi-rainy-cafe", "abyssal-submarine", "gothic-library", "cyberpunk-netrunner", "minimal-desk", etc.):',
        '  * `archetype`: open kebab-case genre/vibe slug (e.g. "lofi-rainy-cafe", "abyssal-submarine", "gothic-library", "cyberpunk-netrunner", "rpg-fantasy", "minimal-desk").',
        '  * `archetypeLabel`: short evocative display label (e.g. "Lofi Rainy Cafe", "Abyssal Submarine", "Gothic Library").',
        '  * `particleStyle`: open descriptive particle motif name (e.g. "raindrops", "bubbles", "dust-motes", "crystals", "petals", "embers", "sparks", "none").',
        '  * `hudRingStyle`: open descriptive HUD/ring motif name (e.g. "sonar-rings", "clockwork-gears", "coffee-steam", "magic-circle", "cyber-radar", "none").',
        '  * `soundProfile`: open descriptive audio profile name (e.g. "lofi-rhodes", "sonar-ping", "crystalline", "warm-bell", "synth-chime").',
        '  * `uiDesign`: full IDE layout & HUD composition tailored to THIS image\'s genre (RPG, anime, office, sci-fi, lofi, etc.):',
        '    - `fontVibe`: `"sans" | "mono" | "serif" | "display"`',
        '    - `cardRadiusPx`: number (`4..22`)',
        '    - `borderStyle`: `"solid" | "double" | "dashed" | "glow-frame" | "chamfered"`',
        '    - `accentGlowIntensity`: number (`0.2..1.0`)',
        '    - `layoutPreset`: open string layout name fitting the image (e.g. `"floating-hud"`, `"orbital-dock"`, `"editorial-glass"`, `"arcade-frame"`, `"minimal-rail"`, `"lofi-desk"`)',
        '    - `sidebarStyle`: `"floating-cards" | "sleek-rail" | "framed-panel"`',
        '    - `composerStyle`: `"floating-dock" | "command-bar" | "hud-console"`',
        '    - `chatCardLayout`: `"hud-panel" | "clean-sheet" | "terminal-block" | "floating-bubble"`',
        '    - `dockPosition`: `"right-vertical" | "bottom-right" | "top-right"`',
        '    - `dockShape`: `"circle" | "hex" | "pill" | "square"`',
        '    - `hudWidget`: `{ badge: string, title: string, subtitle: string, statusText: string }` (e.g. `{ badge: "LVL 99", title: "CARDINAL ONLINE", subtitle: "AINCRAD SECTOR", statusText: "SYNC 100%" }` or `{ badge: "DEEP WORK", title: "FOCUS DESK", subtitle: "AMBIENT OFFICE", statusText: "FLOW READY" }`)',
        '    - `topBarPillText`: short uppercase pill text (e.g. `"CARDINAL // SYSTEM LOG"` or `"LOFI // RAINY SESSION"`)',
        '  * `particleShape`: open shape name (e.g. "raindrop", "bubble", "maple-leaf", "rune-shard").',
        '  * `particleSvgInner`: optional custom inline SVG primitives (`<path>`, `<circle>`, `<ellipse>`, `<rect>`, `<polygon>`, `<polyline>`, `<line>`, `<g>`) designed for a `0 0 24 24` viewBox using `currentColor` (NO `<svg>` wrapper, NO `<script>`, NO `<foreignObject>`, NO `<style>`, NO `on*` attributes, NO `javascript:` URLs).',
        '  * `particleMotion`: one of `"fall"`, `"rise"`, `"float"`, `"orbit"`, `"pulse"`, `"drift"`.',
        '  * `particleCount`: integer between `6` and `18`.',
        '  * `hudSvgInner`: optional custom inline SVG primitives designed for a `0 0 200 200` viewBox tailored to the image (e.g. sonar rings, clockwork gears, coffee steam curves, rune circle, circuit traces; same strict SVG safety rules: primitives only, no `<svg>` wrapper, no `<script>`, no `<foreignObject>`, no `on*` attrs).',
        '  * `soundSynth`: `{ waveform: "sine"|"triangle"|"sawtooth"|"square", notes: [3 to 5 Hz numbers between 150 and 1600], noteStepMs: number (45..160), decayMs: number (120..500) }` — compose a 3–5 note motif fitting the image\'s mood.',
        '  * `voicePitch`: number (`0.8..1.25`).',
        '  * `voiceRate`: number (`0.85..1.15`).',
        '  * `introTitle`: short uppercase boot title matching the image (e.g. "RAINY CAFE // BREWING", "ABYSSAL SUB // SONAR LOCK").',
        '  * `introSubtitle`: short uppercase status line (e.g. "LOFI AMBIENCE 100%", "DEPTH 4200M NOMINAL").',
        '  * `introChecks`: array of 3-4 short uppercase check labels (e.g. ["ESPRESSO", "RAIN", "VINYL", "WARMTH"]).',
        '  * `voiceWelcome`: short 4-8 word English spoken greeting matching the theme (e.g. "Rain on the glass. Welcome back.").',
        '  * `voiceSwitch`: short 2-5 word English spoken confirmation (e.g. "Ambience tuned.").',
        '- Design `vfxSpec` (matching `skills/ui-vfx-director/SKILL.md` — clean 1px hairline borders, NO thick double/dashed clutter, ZERO live backdrop-filter blur, ZERO `:has()`):',
        '  * `leftColumn`: `{ surfaceMode: "smoked-glass"|"matte-tint"|"rail-accent", density: "compact"|"balanced"|"spacious", borderHairline: "subtle"|"accent-left"|"none", showOrnament: boolean }`',
        '  * `centerStage`: `{ cardStyle: "glass-card"|"editorial-sheet"|"hud-hairline", radiusPx: number (8..16), typographyVibe: "sans"|"mono"|"serif", contrastFloor: "wcag-aa-dark"|"wcag-aa-light" }`',
        '  * `rightColumn`: `{ panelMode: "unified-glass"|"clean-slate"|"split-accent", sashGlow: "subtle"|"crisp"|"none", tabIndicator: "underline"|"pill"|"dot" }`',
        '  * `motionRules`: `{ budget: "calm"|"atmospheric"|"kinetic", particleCount: number (0 for calm, 6..8 for atmospheric/kinetic), particleOpacity: [min, max] within [0.22, 0.42] }`',
        '- Design `workIdentity` so the 1-click Boot Intro (`boot.js`) and IDE-wide branding completely replace EVERY "Antigravity" title and logo with one bespoke identity derived from THIS image:',
        '  * `brandTitle`: MANDATORY concise 1–3 word uppercase brand name derived from THIS image\'s IP, subject, or atmosphere (e.g. `"KAIJU CRIMSON"`, `"PHANTOM VOLTAGE"`, `"HYDRO COURT"`, `"STARLIGHT NEXUS"`). Replaces "Antigravity" across the titlebar, document title, modals, and Boot HUD — NEVER output `"ANTIGRAVITY"`.',
        '  * `franchise`: evocative work/world/theme title matching the image (e.g. "SAO // AINCRAD", "KAIJU CRIMSON", "RAINY CAFE") — NEVER "ANTIGRAVITY".',
        '  * `characterName`: main character name or personified object/subject title visible in the image (e.g. "Kaiju Titan", "Furina", "Mocha Spirit").',
        '  * `operator`: short operator callsign/role fitting the image (e.g. "SWORDSMAN", "VANGUARD", "BARISTA", "SENSEI").',
        '  * `bootTagline`: concise evocative 4-10 word boot tagline for this artwork.',
        '  * `secondary`: valid CSS hex color harmonized with the theme\'s `secondary` accent.',
        '  * `sigilSvgInner`: MANDATORY bespoke vector emblem/crest used in BOTH the Boot HUD (Splash, Morph stroke-trace + gradient fill, Welcome) AND the IDE top-left corner logo fallback. Output **6 to 12 distinct, detailed, crisp geometric primitives** (`<path>`, `<circle>`, `<ellipse>`, `<rect>`, `<polygon>`, `<polyline>`, `<line>`, `<g>`) crafted specifically for `viewBox="0 0 24 24"` (coordinates padded within 2..22) that **directly depict the recognizable shape/silhouette of the main object or character in THIS image** (e.g., roaring Kaiju head + jagged dorsal spines; character crown/hairpin/wings; Gengar horns + grin + lightning bolt; mecha visor + V-fin; espresso cup + rising steam). STRICTLY FORBIDDEN: generic 4-point star, plain circle, plain diamond/triangle, or unrelated filler! Use `stroke="currentColor"` `stroke-width="1.35"`–`"1.7"` `stroke-linecap="round"` `stroke-linejoin="round"` `fill="none"` (plus at most 1–2 small focal dots/eyes with `fill="currentColor"` `stroke="none"`), NO `<svg>` wrapper, NO `<script>`, NO `<image>`, NO `<foreignObject>`, NO `<style>`, NO `on*` handlers, NO `javascript:` or external references.',
        '- Design `petDirective` for the synchronized `Neito112/desktop-agent_pet` v2 8x11 companion:',
        '  * If the input image depicts a character or creature: set `hasCharacter: true`, `sourceObject: ""`, and write `spritePrompt` describing that character adapted into a crisp 8x11 pixel/chibi mascot atlas (silhouette, hair/ears/horns, outfit colors, signature prop).',
        '  * If the input image has NO character (scenery, cafe, mecha, architecture, abstract): set `hasCharacter: false`, identify 1 iconic main object (`sourceObject`, e.g. "steaming ceramic espresso cup"), personify it (`personifiedConcept`, e.g. "Tiny Cozy Latte Spirit with a whipped-cream beret and warm amber eyes"), and write `spritePrompt` describing that mascot in a crisp 8x11 pixel/chibi atlas.',
        '  * Include `petName` (1-2 words), `style` ("pixel"|"plush"|"sticker"|"vector"), `palette` (3-4 hex colors), `idleMood`, `prop` (consistent across all 11 rows), `signatureAction`, and `animationMood`.',
        '- Analyze the exact subject(s), pose, clothing/hair, objects, and background environment in THIS image to write `videoMotionPrompt` (2 clear sentences for Image-to-Video AI generation):',
        '  * Describe authentic character/subject motion (e.g., violinist bowing strings smoothly with hair and ribbon fluttering; giant Kaiju exhaling glow & slight breathing heave; Gengar grinning with surging energy mist) plus authentic environment motion (drifting clouds, twinkling city/star lights, crackling arcs, sunlit ripples).',
        '  * Require strict fidelity: locked stable camera, same art style & pixel/brush texture, no face/outfit morphing, seamless loop returning cleanly to the opening frame.',
        '',
        'Theme schema reference:',
        schemaDoc,
        '',
        ex ? `Hand-made reference preset "${ex.name}" (for the same black-sun/orbit wallpaper). Match its level of polish, not its colors:` : '',
        ex ? JSON.stringify(ex.theme, null, 2) : ''
    ].join('\n');
}

function findAgy() {
    if (process.env.AGY_BIN && fs.existsSync(process.env.AGY_BIN)) return process.env.AGY_BIN;
    const candidates = [];
    if (process.platform === 'win32') {
        const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
        candidates.push(path.join(local, 'agy', 'bin', 'agy.exe'));
    } else {
        candidates.push(path.join(os.homedir(), '.local', 'bin', 'agy'), '/usr/local/bin/agy', '/opt/homebrew/bin/agy');
    }
    for (const c of candidates) if (fs.existsSync(c)) return c;
    return 'agy'; // fall back to PATH
}

function cleanCandidatePath(rawPath, jobDir) {
    if (typeof rawPath !== 'string') return '';
    let s = rawPath.trim().replace(/^["']+|["']+$/g, '');
    if (!s) return '';
    if (/^file:\/\//i.test(s)) {
        try {
            const u = new URL(s);
            s = decodeURIComponent(u.pathname || '');
            if (process.platform === 'win32' && /^\/[a-zA-Z]:/.test(s)) s = s.slice(1);
        } catch (_) {
            s = s.replace(/^file:\/\/\/?/i, '');
        }
    }
    if (!path.isAbsolute(s)) s = path.resolve(jobDir, s);
    return s;
}

function resolveGeneratedImagePath(theme, envResponse, jobDir, imageFile) {
    const candidates = [];
    if (theme && typeof theme.generatedImagePath === 'string' && theme.generatedImagePath.trim()) {
        candidates.push(cleanCandidatePath(theme.generatedImagePath, jobDir));
    }
    try {
        const files = fs.readdirSync(jobDir);
        for (const f of files) {
            if (f !== imageFile && /\.(png|webp|jpe?g)$/i.test(f)) {
                candidates.push(path.join(jobDir, f));
            }
        }
    } catch (_) {}
    if (typeof envResponse === 'string') {
        const re = /(?:file:\/\/\/)?(?:[A-Za-z]:[\\/][^\s"'`<>|]+?\.(?:png|webp|jpe?g)|\/[^\s"'`<>|]+?\.(?:png|webp|jpe?g))/gi;
        const matches = envResponse.match(re) || [];
        for (const m of matches) {
            const cleaned = cleanCandidatePath(m, jobDir);
            if (path.basename(cleaned) !== imageFile) candidates.push(cleaned);
        }
    }
    for (const c of candidates) {
        try {
            if (c && fs.existsSync(c) && fs.statSync(c).isFile()) return c;
        } catch (_) {}
    }
    return '';
}

function normalizeTo4k16x9Webp(inputPath, outWebpPath, expectWidescreen) {
    const py = findPython();
    if (py) {
        const script = [
            'import json, sys',
            'from PIL import Image, ImageOps, ImageFilter, ImageEnhance',
            'in_path, out_path, expect_wide = sys.argv[1], sys.argv[2], sys.argv[3] == "1"',
            'im = ImageOps.exif_transpose(Image.open(in_path))',
            'if "A" in im.getbands() or im.mode in ("RGBA", "LA", "PA"):',
            '    rgba = im.convert("RGBA")',
            '    bg_rgba = Image.new("RGBA", rgba.size, (8, 12, 22, 255))',
            '    im = Image.alpha_composite(bg_rgba, rgba).convert("RGB")',
            'elif im.mode != "RGB":',
            '    im = im.convert("RGB")',
            'w, h = im.size',
            'if expect_wide and (w / float(max(1, h))) < 1.45:',
            '    raise RuntimeError(f"Generated image is not widescreen ({w}x{h})")',
            'target_w, target_h = 3840, 2160',
            'target_ar = target_w / float(target_h)',
            'cur_ar = w / float(max(1, h))',
            'resample = getattr(getattr(Image, "Resampling", Image), "LANCZOS")',
            'if (not expect_wide) and (cur_ar < 1.25 or cur_ar > 2.35):',
            '    # Extreme portrait/ultrawide fallback: blurred darkened ambient 4K canvas + crisp centered subject (zero head/body crop)',
            '    amb = im.resize((target_w, target_h), resample).filter(ImageFilter.GaussianBlur(radius=46))',
            '    amb = ImageEnhance.Brightness(amb).enhance(0.45)',
            '    scale = min(target_w / float(max(1, w)), target_h / float(max(1, h)))',
            '    fg_w = max(1, int(round(w * scale)))',
            '    fg_h = max(1, int(round(h * scale)))',
            '    fg = im.resize((fg_w, fg_h), resample)',
            '    amb.paste(fg, ((target_w - fg_w) // 2, (target_h - fg_h) // 2))',
            '    im = amb',
            'else:',
            '    if cur_ar > target_ar:',
            '        crop_w = max(1, int(round(h * target_ar)))',
            '        left = max(0, (w - crop_w) // 2)',
            '        im = im.crop((left, 0, left + crop_w, h))',
            '    elif cur_ar < target_ar:',
            '        crop_h = max(1, int(round(w / target_ar)))',
            '        top = max(0, (h - crop_h) // 2)',
            '        im = im.crop((0, top, w, top + crop_h))',
            '    cw, ch = im.size',
            '    if cw != target_w or ch != target_h:',
            '        im = im.resize((target_w, target_h), resample)',
            '    if cw < target_w or ch < target_h:',
            '        im = im.filter(ImageFilter.UnsharpMask(radius=1.15, percent=68, threshold=3))',
            'im.save(out_path, format="WEBP", quality=90, method=4)',
            'print(json.dumps({"srcW": w, "srcH": h, "width": target_w, "height": target_h}))'
        ].join('\n');
        const res = spawnSync(py, ['-c', script, inputPath, outWebpPath, expectWidescreen ? '1' : '0'], {
            windowsHide: true,
            encoding: 'utf8'
        });
        if (res.status === 0 && fs.existsSync(outWebpPath)) {
            const raw = fs.readFileSync(outWebpPath);
            return `data:image/webp;base64,${raw.toString('base64')}`;
        }
        const errMsg = String(res.stderr || res.stdout || '').trim();
        if (expectWidescreen && errMsg.includes('not widescreen')) {
            throw new Error(errMsg.split(/\r?\n/).pop());
        }
    }

    const ext = path.extname(inputPath).toLowerCase();
    const mime = ext === '.webp' ? 'image/webp' : (ext === '.png' ? 'image/png' : 'image/jpeg');
    return `data:${mime};base64,${fs.readFileSync(inputPath).toString('base64')}`;
}

const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/**
 * @param {string} dataUrl  data:image/...;base64,... (original uncropped reference image)
 * @param {{timeoutMs?: number, log?: Function, width?: number, height?: number}} opts
 * @returns {Promise<{theme: object, wallpaperDataUrl: string, wpMeta: {width: number, height: number, aiOutpainted: boolean}}>}
 */
const ARCHETYPE_KEYWORDS = [
    ['kaiju-mecha', /\b(kaiju|mecha|gundam|evangelion|titan|reactor|mech|armor|pacific)\b/i],
    ['rpg-fantasy', /\b(rpg|fantasy|sword|sao|aincrad|cardinal|dungeon|knight|magic|dragon|blade|guild|wizard)\b/i],
    ['cyberpunk-sci-fi', /\b(cyber|neon|sci-?fi|hud|matrix|neural|synth|blade\s*runner|hacker|city|future|chrome)\b/i],
    ['retro-arcade', /\b(retro|arcade|pixel|8-?bit|16-?bit|vaporwave|crt|gameboy|synthwave|chiptune)\b/i],
    ['nature-zen', /\b(nature|zen|forest|grotto|flora|leaf|leaves|sakura|garden|mountain|ocean|bamboo|botanical)\b/i],
    ['minimal-office', /\b(minimal|office|desk|studio|obsidian|clean|mono|workspace|nord|slate|focus)\b/i],
    ['anime-celestial', /\b(anime|wlop|violin|concerto|manga|celestial|idol|petal|shrine|sky)\b/i],
    ['cosmic-arcane', /\b(cosmic|eclipse|orbit|astral|nebula|galaxy|black\s*sun|starlight|arcane|void|space)\b/i]
];

function sanitizeSvgFragment(raw, maxLen = 2400) {
    if (typeof raw !== 'string') return '';
    let s = raw.trim();
    if (!s) return '';
    s = s.replace(/<!--[\s\S]*?-->/g, '');
    s = s.replace(/<\s*(script|foreignObject|style|iframe|object|embed|image|use)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
    s = s.replace(/<\s*(script|foreignObject|style|iframe|object|embed|image|use)\b[^>]*\/?\s*>/gi, '');
    const ALLOWED_TAGS = new Set(['path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line', 'g']);
    s = s.replace(/<\s*(\/?)\s*([a-zA-Z0-9:-]+)([^>]*)>/g, (_match, slash, tag, attrs) => {
        const lower = tag.toLowerCase();
        if (!ALLOWED_TAGS.has(lower)) return '';
        if (slash) return `</${lower}>`;
        const cleanAttrs = attrs
            .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/\s+(?:xlink:)?href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/\s+src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/\s+style\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/javascript\s*:|data\s*:|url\s*\(/gi, '');
        return `<${lower}${cleanAttrs}>`;
    });
    return s.trim().slice(0, maxLen);
}

function clampNum(val, min, max, fallback, round = false) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.min(max, Math.max(min, n));
    return round ? Math.round(clamped) : Number(clamped.toFixed(3));
}

function titleCaseSlug(slug) {
    return String(slug || '')
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
        .slice(0, 36);
}

function inferArchetype(theme) {
    const raw = theme && theme.dynamicPack && typeof theme.dynamicPack.archetype === 'string'
        ? theme.dynamicPack.archetype.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '')
        : '';
    if (raw) return raw.slice(0, 48);
    const text = `${(theme && theme.name) || ''} ${(theme && theme.concept) || ''}`;
    for (const [arch, re] of ARCHETYPE_KEYWORDS) {
        if (re.test(text)) return arch;
    }
    const primary = String((theme && theme.primary) || '').toLowerCase();
    if (/^#(f9|ef|ea|dc|fb|f5)/.test(primary)) return 'kaiju-mecha';
    if (/^#(10|22|2e|34|4a)/.test(primary)) return 'nature-zen';
    if (/^#(94|64|cb|e2)/.test(primary)) return 'minimal-office';
    return 'cosmic-arcane';
}

function inferMotion(particleStyle, fallbackMotion) {
    const s = String(particleStyle || '').toLowerCase();
    if (/rain|snow|petal|drop|fall/.test(s)) return 'fall';
    if (/ember|spark|bubble|steam|rise/.test(s)) return 'rise';
    if (/star|orbit|planet|ring/.test(s)) return 'orbit';
    if (/pixel|pulse|beat|glow/.test(s)) return 'pulse';
    if (/leaf|leaves|dust|dot|mist|drift/.test(s)) return 'drift';
    return fallbackMotion || 'float';
}

function normalizeDynamicPack(theme) {
    const raw = (theme && theme.dynamicPack && typeof theme.dynamicPack === 'object') ? theme.dynamicPack : {};
    const archetype = inferArchetype(theme);
    const def = ARCHETYPE_DEFAULTS[archetype] || ARCHETYPE_DEFAULTS['cosmic-arcane'];
    const pick = (val, allowed, fallback) => (typeof val === 'string' && allowed.includes(val.trim().toLowerCase()) ? val.trim().toLowerCase() : fallback);
    const str = (val, fallback, maxLen) => {
        const s = typeof val === 'string' ? val.trim() : '';
        return s ? s.slice(0, maxLen) : fallback;
    };
    const checks = Array.isArray(raw.introChecks)
        ? raw.introChecks.map((c) => String(c || '').trim().toUpperCase()).filter(Boolean).slice(0, 4)
        : [];
    const defaultLabel = ARCHETYPE_DEFAULTS[archetype] ? def.archetypeLabel : titleCaseSlug(archetype);
    const particleStyle = str(raw.particleStyle, def.particleStyle, 36);
    const rawUi = (raw.uiDesign && typeof raw.uiDesign === 'object') ? raw.uiDesign : {};
    const rawHud = (rawUi.hudWidget && typeof rawUi.hudWidget === 'object') ? rawUi.hudWidget : {};
    const defUi = def.uiDesign;
    const themeTitleUpper = (theme && typeof theme.name === 'string' && theme.name.trim())
        ? theme.name.trim().toUpperCase().slice(0, 28)
        : '';
    const isUnknownArch = !ARCHETYPE_DEFAULTS[archetype];
    const fallbackTitle = (isUnknownArch && themeTitleUpper) ? themeTitleUpper : defUi.hudWidget.title;
    const fallbackPill = (isUnknownArch && themeTitleUpper) ? `${themeTitleUpper} // LIVE` : defUi.topBarPillText;
    const uiDesign = {
        fontVibe: pick(rawUi.fontVibe, FONT_VIBES, defUi.fontVibe),
        cardRadiusPx: clampNum(rawUi.cardRadiusPx, 4, 22, defUi.cardRadiusPx, true),
        borderStyle: pick(rawUi.borderStyle, BORDER_STYLES, defUi.borderStyle),
        accentGlowIntensity: clampNum(rawUi.accentGlowIntensity, 0.2, 1.0, defUi.accentGlowIntensity),
        layoutPreset: str(rawUi.layoutPreset, defUi.layoutPreset, 36).toLowerCase(),
        sidebarStyle: pick(rawUi.sidebarStyle, SIDEBAR_STYLES, defUi.sidebarStyle),
        composerStyle: pick(rawUi.composerStyle, COMPOSER_STYLES, defUi.composerStyle),
        chatCardLayout: pick(rawUi.chatCardLayout, CHAT_CARD_LAYOUTS, defUi.chatCardLayout),
        dockPosition: pick(rawUi.dockPosition, DOCK_POSITIONS, defUi.dockPosition),
        dockShape: pick(rawUi.dockShape, DOCK_SHAPES, defUi.dockShape),
        hudWidget: {
            badge: str(rawHud.badge, defUi.hudWidget.badge, 20).toUpperCase(),
            title: str(rawHud.title, fallbackTitle, 32).toUpperCase(),
            subtitle: str(rawHud.subtitle, defUi.hudWidget.subtitle, 36).toUpperCase(),
            statusText: str(rawHud.statusText, defUi.hudWidget.statusText, 24).toUpperCase()
        },
        topBarPillText: str(rawUi.topBarPillText, fallbackPill, 40).toUpperCase()
    };
    const rawSynth = (raw.soundSynth && typeof raw.soundSynth === 'object') ? raw.soundSynth : {};
    const rawNotes = Array.isArray(rawSynth.notes)
        ? rawSynth.notes.map((n) => clampNum(n, 150, 1600, NaN)).filter((n) => Number.isFinite(n)).slice(0, 5)
        : [];
    const soundSynth = {
        waveform: pick(rawSynth.waveform, SOUND_WAVEFORMS, def.soundSynth.waveform),
        notes: rawNotes.length >= 3 ? rawNotes : def.soundSynth.notes.slice(),
        noteStepMs: clampNum(rawSynth.noteStepMs, 45, 160, def.soundSynth.noteStepMs, true),
        decayMs: clampNum(rawSynth.decayMs, 120, 500, def.soundSynth.decayMs, true)
    };
    const particleSvgInner = sanitizeSvgFragment(raw.particleSvgInner, 2400);
    const hudSvgInner = sanitizeSvgFragment(raw.hudSvgInner, 4000);

    return {
        archetype,
        archetypeLabel: str(raw.archetypeLabel, defaultLabel || def.archetypeLabel, 36),
        particleStyle,
        hudRingStyle: str(raw.hudRingStyle, def.hudRingStyle, 36),
        soundProfile: str(raw.soundProfile, def.soundProfile, 36),
        introTitle: str(raw.introTitle, def.introTitle, 48).toUpperCase(),
        introSubtitle: str(raw.introSubtitle, def.introSubtitle, 48).toUpperCase(),
        introChecks: checks.length >= 3 ? checks : def.introChecks.slice(),
        voiceWelcome: str(raw.voiceWelcome, def.voiceWelcome, 96),
        voiceSwitch: str(raw.voiceSwitch, def.voiceSwitch, 64),
        uiDesign,
        particleShape: str(raw.particleShape, particleStyle || def.particleShape, 36),
        particleSvgInner,
        particleMotion: pick(raw.particleMotion, PARTICLE_MOTIONS, inferMotion(particleStyle, def.particleMotion)),
        particleCount: clampNum(raw.particleCount, 6, 18, def.particleCount, true),
        hudSvgInner,
        soundSynth,
        voicePitch: clampNum(raw.voicePitch, 0.8, 1.25, def.voicePitch),
        voiceRate: clampNum(raw.voiceRate, 0.85, 1.15, def.voiceRate)
    };
}

function normalizeVfxSpec(theme) {
    const raw = (theme && theme.vfxSpec && typeof theme.vfxSpec === 'object') ? theme.vfxSpec : {};
    const pick = (val, allowed, fallback) => (typeof val === 'string' && allowed.includes(val.trim().toLowerCase()) ? val.trim().toLowerCase() : fallback);
    const lc = (raw.leftColumn && typeof raw.leftColumn === 'object') ? raw.leftColumn : {};
    const cs = (raw.centerStage && typeof raw.centerStage === 'object') ? raw.centerStage : {};
    const rc = (raw.rightColumn && typeof raw.rightColumn === 'object') ? raw.rightColumn : {};
    const mr = (raw.motionRules && typeof raw.motionRules === 'object') ? raw.motionRules : {};

    const budget = pick(mr.budget, VFX_MOTION_BUDGETS, 'atmospheric');
    const defaultCount = budget === 'calm' ? 0 : (budget === 'kinetic' ? 8 : 7);
    const particleCount = budget === 'calm' ? 0 : clampNum(mr.particleCount, 6, 8, defaultCount, true);
    const rawOp = Array.isArray(mr.particleOpacity) && mr.particleOpacity.length >= 2 ? mr.particleOpacity : [0.22, 0.38];
    const opMin = clampNum(rawOp[0], 0.15, 0.35, 0.22);
    const opMax = clampNum(rawOp[1], opMin, 0.45, 0.38);

    const dpUi = theme && theme.dynamicPack && theme.dynamicPack.uiDesign;
    const rawTypo = dpUi && VFX_TYPOGRAPHY_VIBES.includes(dpUi.fontVibe) ? dpUi.fontVibe : 'sans';

    return {
        leftColumn: {
            surfaceMode: pick(lc.surfaceMode, VFX_SURFACE_MODES, 'smoked-glass'),
            density: pick(lc.density, VFX_DENSITIES, 'balanced'),
            borderHairline: pick(lc.borderHairline, VFX_BORDER_HAIRLINES, 'subtle'),
            showOrnament: typeof lc.showOrnament === 'boolean' ? lc.showOrnament : true
        },
        centerStage: {
            cardStyle: pick(cs.cardStyle, VFX_CARD_STYLES, 'glass-card'),
            radiusPx: clampNum(cs.radiusPx, 8, 16, dpUi ? clampNum(dpUi.cardRadiusPx, 8, 16, 12, true) : 12, true),
            typographyVibe: pick(cs.typographyVibe, VFX_TYPOGRAPHY_VIBES, rawTypo),
            contrastFloor: pick(cs.contrastFloor, VFX_CONTRAST_FLOORS, theme && theme.isLight ? 'wcag-aa-light' : 'wcag-aa-dark')
        },
        rightColumn: {
            panelMode: pick(rc.panelMode, VFX_PANEL_MODES, 'unified-glass'),
            sashGlow: pick(rc.sashGlow, VFX_SASH_GLOWS, 'subtle'),
            tabIndicator: pick(rc.tabIndicator, VFX_TAB_INDICATORS, 'underline')
        },
        motionRules: {
            budget,
            particleCount,
            particleOpacity: [opMin, opMax]
        }
    };
}

function normalizePetDirective(theme) {
    const raw = (theme && theme.petDirective && typeof theme.petDirective === 'object') ? theme.petDirective : {};
    const str = (val, fallback, maxLen) => {
        const s = typeof val === 'string' ? val.trim() : '';
        return s ? s.slice(0, maxLen) : fallback;
    };
    const pick = (val, allowed, fallback) => (typeof val === 'string' && allowed.includes(val.trim().toLowerCase()) ? val.trim().toLowerCase() : fallback);
    const hasCharacter = Boolean(raw.hasCharacter);
    const sourceObject = hasCharacter ? '' : str(raw.sourceObject, 'glowing spirit crystal', 64);
    const petName = str(raw.petName, 'Rocky', 24);
    const personifiedConcept = str(
        raw.personifiedConcept,
        hasCharacter
            ? `${petName} chibi companion adapted from the wallpaper character`
            : `Tiny personified ${sourceObject} mascot with expressive eyes`,
        160
    );
    const palette = Array.isArray(raw.palette) && raw.palette.length
        ? raw.palette.filter((c) => typeof c === 'string' && c.trim()).slice(0, 4)
        : [theme && theme.primary ? theme.primary : '#7dd3fc', theme && theme.secondary ? theme.secondary : '#f472b6', '#0f172a'];
    const idleMood = str(raw.idleMood, 'calm-focus', 36);
    const prop = str(raw.prop, hasCharacter ? 'signature charm' : 'tiny halo', 48);
    const signatureAction = str(raw.signatureAction, 'cheerful wave', 64);
    const animationMood = str(raw.animationMood, idleMood, 36);
    const spritePrompt = str(
        raw.spritePrompt,
        `8x11 pixel chibi mascot sprite atlas of ${petName}: ${personifiedConcept}, holding ${prop}, ${animationMood} mood`,
        320
    );

    return {
        hasCharacter,
        sourceObject,
        petName,
        personifiedConcept,
        style: pick(raw.style, PET_STYLES, 'pixel'),
        palette,
        idleMood,
        prop,
        signatureAction,
        spritePrompt,
        animationMood
    };
}

function isSafeCssColor(val) {
    if (typeof val !== 'string') return false;
    const s = val.trim();
    if (!s || s.length > 64 || /url\s*\(|expression|javascript|;/i.test(s)) return false;
    return /^#[0-9a-f]{3,8}$/i.test(s) || /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(s);
}

function normalizeWorkIdentity(theme) {
    const raw = (theme && theme.workIdentity && typeof theme.workIdentity === 'object') ? theme.workIdentity : {};
    const str = (val, fallback, maxLen) => {
        const s = typeof val === 'string' ? val.trim() : '';
        return s ? s.slice(0, maxLen) : fallback;
    };
    const dp = (theme && theme.dynamicPack && typeof theme.dynamicPack === 'object') ? theme.dynamicPack : {};
    const dpUi = (dp.uiDesign && typeof dp.uiDesign === 'object') ? dp.uiDesign : {};
    const dpHud = (dpUi.hudWidget && typeof dpUi.hudWidget === 'object') ? dpUi.hudWidget : {};
    const pd = (theme && theme.petDirective && typeof theme.petDirective === 'object') ? theme.petDirective : {};

    const isAntigravityName = (s) => /^antigravity$/i.test(String(s || '').trim());
    const rawFranchise = str(raw.franchise, '', 40);
    const franchise = (!rawFranchise || isAntigravityName(rawFranchise))
        ? ((theme && theme.name && !isAntigravityName(theme.name)) ? theme.name.trim().slice(0, 40) : (dp.archetypeLabel || 'CUSTOM STUDIO'))
        : rawFranchise;
    const rawBrandTitle = str(raw.brandTitle, '', 28);
    const brandCandidate = (!rawBrandTitle || isAntigravityName(rawBrandTitle))
        ? ((theme && theme.name && !isAntigravityName(theme.name)) ? theme.name.trim() : franchise)
        : rawBrandTitle;
    const brandTitle = brandCandidate.split(/\s+/).filter(Boolean).slice(0, 3).join(' ').slice(0, 28).toUpperCase() || 'CUSTOM STUDIO';
    const characterName = str(raw.characterName || raw.role, pd.petName || (theme && theme.name) || 'Companion', 40);
    const operator = str(raw.operator, 'SENSEI', 32);
    const bootTagline = str(raw.bootTagline || raw.tagline, dp.introSubtitle || (theme && theme.concept) || 'NEURAL INTERFACE SYNCED', 80);
    const secondary = isSafeCssColor(raw.secondary)
        ? raw.secondary.trim()
        : (isSafeCssColor(theme && theme.secondary) ? theme.secondary.trim() : '#f472b6');
    const cleanSigil = sanitizeSvgFragment(raw.sigilSvgInner, 2400);
    const hasSigilShape = /<(path|circle|ellipse|rect|polygon|polyline|line)\b/i.test(cleanSigil);
    const sigilSvgInner = hasSigilShape ? cleanSigil : DEFAULT_SIGIL_SVG_INNER;

    return {
        brandTitle,
        franchise,
        characterName,
        operator,
        bootTagline,
        secondary,
        sigilSvgInner,
        role: str(raw.role, characterName, 48),
        badge: str(raw.badge, dpHud.badge || brandTitle, 28).toUpperCase(),
        tagline: str(raw.tagline, bootTagline, 80),
        focusLabel: str(raw.focusLabel, dpHud.statusText || 'SYNC ACTIVE', 32).toUpperCase()
    };
}

function slugifyMediaName(name, fallback = 'theme') {
    const base = String(name || fallback)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);
    return base || fallback;
}

function persistWallpaperToUserMedia(webpPath, nameHint) {
    if (!webpPath || !fs.existsSync(webpPath)) return '';
    try {
        const stat = fs.statSync(webpPath);
        if (!stat.isFile() || stat.size === 0) return '';
        fs.mkdirSync(USER_MEDIA_DIR, { recursive: true });
        const slug = `${slugifyMediaName(nameHint, 'wallpaper')}-${Date.now().toString(36).slice(-4)}`;
        const filename = `wp_${slug}.webp`;
        const destPath = path.join(USER_MEDIA_DIR, filename);
        fs.copyFileSync(webpPath, destPath);
        return `user_media/${filename}`;
    } catch (_) {
        return '';
    }
}

function resolveLocalWallpaperDiskPath(relOrUrl) {
    if (typeof relOrUrl !== 'string') return '';
    let clean = relOrUrl.trim();
    if (!clean) return '';
    clean = clean.replace(/^https?:\/\/127\.0\.0\.1:\d+\//i, '').replace(/^\/+/, '').split('?')[0];
    const normalized = path.normalize(clean).replace(/^(\.\.[\\/])+/, '');
    const cand = path.join(ROOT_DIR, 'themes', normalized);
    try {
        if (cand.startsWith(path.join(ROOT_DIR, 'themes')) && fs.existsSync(cand) && fs.statSync(cand).isFile()) {
            return cand;
        }
    } catch (_) {}
    return '';
}

function applyUserHintsToLocalTheme(theme, userPrompt) {
    if (!theme || typeof theme !== 'object') return theme;
    const raw = typeof userPrompt === 'string' ? userPrompt.trim() : '';
    if (!raw) return theme;
    const p = raw.toLowerCase();
    const colorMap = [
        [/(?<![\p{L}\p{N}])(tím|purple|violet|lavender|neon\s*tím|cyberpunk)(?![\p{L}\p{N}])/iu, '#c084fc', '#f472b6', '23, 18, 32'],
        [/(?<![\p{L}\p{N}])(hồng|pink|magenta|rose|sakura)(?![\p{L}\p{N}])/iu, '#f472b6', '#c084fc', '28, 18, 26'],
        [/(?<![\p{L}\p{N}])(xanh dương|blue|sapphire|ocean|thủy)(?![\p{L}\p{N}])/iu, '#38bdf8', '#818cf8', '14, 22, 32'],
        [/(?<![\p{L}\p{N}])(ngọc|cyan|teal|aqua|miku|băng)(?![\p{L}\p{N}])/iu, '#2dd4bf', '#38bdf8', '13, 25, 27'],
        [/(?<![\p{L}\p{N}])(vàng|gold|amber|nắng|warm|ấm)(?![\p{L}\p{N}])/iu, '#fbbf24', '#f5e6c8', '25, 21, 16'],
        [/(?<![\p{L}\p{N}])(đỏ|red|crimson|kaiju|lửa)(?![\p{L}\p{N}])/iu, '#fb7185', '#fb923c', '28, 17, 19'],
        [/(?<![\p{L}\p{N}])(xanh lá|emerald|green|forest|grotto)(?![\p{L}\p{N}])/iu, '#34d399', '#2dd4bf', '14, 25, 20'],
    ];
    for (const [re, pri, sec, rgb] of colorMap) {
        if (re.test(p)) {
            theme.primary = pri;
            theme.secondary = sec;
            Object.assign(theme, buildSurfaceTokens(pri, sec, rgb, Boolean(theme.isLight), { brightBackdrop: Boolean(theme.brightBackdrop) }));
            if (theme.workIdentity && typeof theme.workIdentity === 'object') {
                theme.workIdentity.secondary = theme.secondary;
            }
            if (theme.petDirective && typeof theme.petDirective === 'object') {
                theme.petDirective.palette = [theme.primary, theme.secondary, '#0f172a', '#f8fafc'];
            }
            break;
        }
    }
    const cleanConcept = raw.slice(0, 48);
    theme.concept = `Refined • ${cleanConcept}`;
    if (theme.petDirective && typeof theme.petDirective === 'object') {
        theme.petDirective.spritePrompt = `${theme.petDirective.spritePrompt || ''} | User refinement: ${raw.slice(0, 220)}`.trim();
    }
    return theme;
}

function designTheme(dataUrl, opts = {}) {
    const timeoutMs = opts.timeoutMs || 420000;
    const log = opts.log || (() => {});
    return new Promise((resolve, reject) => {
        const jobDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-theme-'));
        const cleanup = () => { try { fs.rmSync(jobDir, { recursive: true, force: true }); } catch (_) {} };
        let imageFile = 'reference.jpg';
        let absImagePath = path.join(jobDir, imageFile);
        const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(String(dataUrl || ''));
        if (m) {
            const ext = MIME_EXT[m[1].toLowerCase()] || 'jpg';
            imageFile = `reference.${ext}`;
            absImagePath = path.join(jobDir, imageFile);
            fs.writeFileSync(absImagePath, Buffer.from(m[2], 'base64'));
        } else {
            const diskSrc = resolveLocalWallpaperDiskPath(opts.existingWallpaperPath || '');
            if (!diskSrc) {
                cleanup();
                return reject(new Error('Invalid reference image or missing wallpaper file'));
            }
            const ext = (path.extname(diskSrc) || '.webp').replace('.', '') || 'webp';
            imageFile = `reference.${ext}`;
            absImagePath = path.join(jobDir, imageFile);
            fs.copyFileSync(diskSrc, absImagePath);
        }
        const schemaFile = path.join(jobDir, 'schema.json');
        const userPrompt = typeof opts.userPrompt === 'string' ? opts.userPrompt.trim().slice(0, 600) : '';
        const existingThemeName = typeof opts.existingThemeName === 'string' ? opts.existingThemeName.trim().slice(0, 48) : '';
        const existingTheme = opts.existingTheme && typeof opts.existingTheme === 'object' ? opts.existingTheme : null;

        const probed = probeImageDimensions(absImagePath);
        const srcW = (probed && probed.width) || Number(opts.width) || 0;
        const srcH = (probed && probed.height) || Number(opts.height) || 0;
        const ar = (srcW > 0 && srcH > 0) ? (srcW / srcH) : 0;
        const isAlreadyWidescreen = ar >= 1.45 && ar <= 2.15 && srcW >= 1200 && srcH >= 675;
        const userAskedRedraw = Boolean(
            userPrompt && /\b(vẽ\s*lại|redraw|repaint|reimagine|biến\s*đổi|đổi\s*phong\s*cách|style\s*transfer)\b/i.test(userPrompt)
        );
        const needsAiPaint = !isAlreadyWidescreen || userAskedRedraw;

        fs.writeFileSync(schemaFile, JSON.stringify(buildSchema(needsAiPaint)));

        const prompt = buildPrompt(absImagePath, { srcW, srcH, needsAiPaint, userPrompt, existingThemeName, existingTheme });
        const promptFile = path.join(jobDir, 'design_prompt.md');
        fs.writeFileSync(promptFile, prompt, 'utf8');
        const shortPrompt = `Read "${promptFile}" with read_file and strictly follow all instructions inside it to design the theme for "${absImagePath}" and return the structured JSON.`;
        const args = ['-p', shortPrompt, '--mode', 'accept-edits', '--output-format', 'json', '--json-schema', schemaFile, '--disable-slash-commands', '--add-dir', jobDir];
        if (process.env.AGY_THEME_MODEL) args.push('--model', process.env.AGY_THEME_MODEL);
        const bin = findAgy();
        log(`Designing theme via ${bin} (job ${jobDir}, src=${srcW}x${srcH}, aiOutpaint=${needsAiPaint}, promptLen=${prompt.length}, refine=${existingThemeName || 'none'})`);
        let settled = false;
        const localFallback = async (reason) => {
            if (settled) return false;
            settled = true;
            clearTimeout(timer);
            try {
                const outWebpPath = path.join(jobDir, 'wallpaper_4k.webp');
                let wallpaperDataUrl = '';
                try { wallpaperDataUrl = normalizeTo4k16x9Webp(absImagePath, outWebpPath, false); }
                catch (_) { wallpaperDataUrl = `data:image/jpeg;base64,${fs.readFileSync(absImagePath).toString('base64')}`; }
                const pal = extractPaletteViaPillow(absImagePath);
                const theme = applyUserHintsToLocalTheme(buildLocalTheme(pal), userPrompt);
                if (existingThemeName && existingTheme) {
                    theme.concept = userPrompt
                        ? `Refined (${existingThemeName}) • ${userPrompt.slice(0, 36)}`
                        : `Regenerated (${existingThemeName})`;
                }
                const petIdEff = (existingTheme && existingTheme.petId) || theme.petId || 'rocky';
                const petNameEff = (existingTheme && existingTheme.petDirective && existingTheme.petDirective.petName)
                    || (theme.petDirective && theme.petDirective.petName)
                    || 'Rocky';
                try {
                    const vRes = await generatePetVoiceClips({
                        petId: petIdEff,
                        petName: petNameEff,
                        themeName: existingThemeName || theme.name || '',
                        workIdentity: theme.workIdentity,
                        petDirective: theme.petDirective,
                        timeoutMs: 9000
                    });
                    if (vRes && Array.isArray(vRes.clips) && vRes.clips.length > 0) {
                        theme.petVoices = vRes.clips;
                        theme.petVoiceStyle = vRes.style || 'auto';
                    }
                } catch (hfErr) {
                    log(`HyperFrames auto-export skipped: ${hfErr && hfErr.message ? hfErr.message : hfErr}`);
                }
                log(`AI design unavailable (${reason}) — local palette fallback applied`);
                // normalizeTo4k16x9Webp writes a real 3840x2160 WebP when
                // Pillow is present; without Pillow it returns the original
                // image, so report the source size in that case.
                const is4k = fs.existsSync(outWebpPath);
                const wallpaperUrl = is4k ? persistWallpaperToUserMedia(outWebpPath, existingThemeName || theme.name || 'local-palette') : '';
                if (wallpaperUrl) theme.wallpaperUrl = wallpaperUrl;
                try {
                    const srcForVideo = is4k ? outWebpPath : absImagePath;
                    const baseSlug = String(existingThemeName || theme.name || 'local_live').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'live';
                    const hash = crypto.createHash('sha1').update(fs.readFileSync(srcForVideo)).digest('hex').slice(0, 8);
                    const hfSlug = `${baseSlug}_${hash}`;
                    const hfDir = path.join(HYPERFRAMES_ASSETS_DIR, hfSlug);
                    const videoOpts = {
                        name: theme.name || (theme.workIdentity && theme.workIdentity.franchise),
                        concept: theme.concept,
                        archetype: theme.dynamicPack && theme.dynamicPack.archetype,
                        particleStyle: theme.dynamicPack && theme.dynamicPack.particleStyle,
                        fontVibe: theme.fontVibe,
                        videoMotionPrompt: theme.videoMotionPrompt || '',
                        primary: theme.primary,
                        secondary: theme.secondary,
                        overlayRgb: theme.overlayRgb || '10, 16, 28',
                        motion: (theme.dynamicPack && theme.dynamicPack.particleMotion) || 'float',
                        slug: hfSlug,
                        autoDecompose: true,
                        width: TARGET_W,
                        height: TARGET_H,
                        runCheck: true,
                        log
                    };
                    const hfExport = exportHyperframesProject(srcForVideo, hfDir, videoOpts);
                    if (hfExport && hfExport.ok && fs.existsSync(hfExport.indexPath)) {
                        theme.mediaType = 'hyperframe';
                        theme.hyperframeUrl = `assets/hyperframes/${hfSlug}/index.html`;
                        theme.hyperframeScene = hfExport.scene || hfSlug;
                        if (wallpaperUrl) theme.posterUrl = wallpaperUrl;
                    } else {
                        const mp4Name = `wp_live_${hfSlug}.mp4`;
                        const mp4Path = path.join(USER_MEDIA_DIR, mp4Name);
                        if (!fs.existsSync(mp4Path)) {
                            const hfRes = generateHyperframesVideo(srcForVideo, mp4Path, videoOpts);
                            if (!hfRes || !hfRes.ok) {
                                generateWallpaperVideo(srcForVideo, mp4Path, videoOpts);
                            }
                        }
                        if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 8192) {
                            theme.wallpaperVideo = `user_media/${mp4Name}`;
                            theme.videoUrl = theme.wallpaperVideo;
                            theme.mediaType = 'video';
                            if (wallpaperUrl) theme.posterUrl = wallpaperUrl;
                        }
                    }
                } catch (hfErr) {
                    log(`HyperFrames auto-export skipped: ${hfErr && hfErr.message ? hfErr.message : hfErr}`);
                }
                theme.isLocalFallback = true;
                resolve({
                    theme,
                    wallpaperDataUrl,
                    wallpaperUrl,
                    wpMeta: {
                        width: is4k ? TARGET_W : (srcW || TARGET_W),
                        height: is4k ? TARGET_H : (srcH || TARGET_H),
                        aiOutpainted: false,
                        isLocalFallback: true,
                        fallbackReason: String(reason || '').slice(0, 140),
                        wallpaperUrl
                    },
                    petSpriteUrl: (existingTheme && existingTheme.petSpriteUrl) || theme.petSpriteUrl || FALLBACK_SPRITE_URL,
                    petId: petIdEff,
                    petMeta: (existingTheme && existingTheme.petMeta) || theme.petMeta || null,
                    brandLogoUrl: (existingTheme && existingTheme.brandLogoUrl) || theme.brandLogoUrl || ''
                });
                return true;
            } catch (fbErr) {
                reject(new Error(`AI design failed (${reason}) and local fallback failed: ${fbErr.message || fbErr}`));
                return true;
            } finally {
                cleanup();
            }
        };
        let child;
        try {
            child = spawn(bin, args, { cwd: jobDir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        } catch (spawnErr) {
            localFallback(`Cannot spawn agy: ${spawnErr.message}`);
            return;
        }
        let out = '', err = '';
        child.stdout.on('data', (d) => { out += d; });
        child.stderr.on('data', (d) => { err += d; });
        const timer = setTimeout(() => { try { child.kill(); } catch (_) {} }, timeoutMs);
        child.on('error', (e) => { localFallback(`Cannot run agy: ${e.message}`); });
        child.on('close', async (code) => {
            clearTimeout(timer);
            try {
                let env;
                try { env = JSON.parse(out.trim().split(/\r?\n/).filter(Boolean).pop()); } catch (_) {}
                if (!env) { await localFallback(`agy gave no result (exit ${code})`); return; }
                if (env.status !== 'SUCCESS') { await localFallback(env.error || `agy status ${env.status}`); return; }
                let theme = env.structured_output;
                if (!theme) { try { theme = JSON.parse(env.response); } catch (_) {} }
                if (!theme || typeof theme !== 'object') { await localFallback('agy returned no structured theme'); return; }

                let chosenImagePath = resolveGeneratedImagePath(theme, env.response, jobDir, imageFile);
                if (needsAiPaint && !chosenImagePath) {
                    await localFallback('AI image-generator did not produce a 16:9 image'); return;
                }
                if (!chosenImagePath) chosenImagePath = absImagePath;

                const outWebpPath = path.join(jobDir, 'wallpaper_4k.webp');
                const wallpaperDataUrl = normalizeTo4k16x9Webp(chosenImagePath, outWebpPath, needsAiPaint);
                delete theme.generatedImagePath;
                harmonizeThemeColors(theme, chosenImagePath);
                theme.dynamicPack = normalizeDynamicPack(theme);
                theme.vfxSpec = normalizeVfxSpec(theme);
                theme.petDirective = normalizePetDirective(theme);
                if (userPrompt) {
                    theme.petDirective.spritePrompt = `${theme.petDirective.spritePrompt} | User request: ${userPrompt.slice(0, 220)}`.trim();
                }
                theme.workIdentity = normalizeWorkIdentity(theme);
                const wallpaperUrl = persistWallpaperToUserMedia(outWebpPath, theme.name || theme.workIdentity.franchise);
                if (wallpaperUrl) theme.wallpaperUrl = wallpaperUrl;
                try {
                    const srcForVideo = fs.existsSync(outWebpPath) ? outWebpPath : chosenImagePath;
                    const baseSlug = String(theme.name || theme.workIdentity.franchise || 'ai_live').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'live';
                    const hash = crypto.createHash('sha1').update(fs.readFileSync(srcForVideo)).digest('hex').slice(0, 8);
                    const hfSlug = `${baseSlug}_${hash}`;
                    const hfDir = path.join(HYPERFRAMES_ASSETS_DIR, hfSlug);
                    const videoOpts = {
                        name: theme.name || (theme.workIdentity && theme.workIdentity.franchise),
                        concept: theme.concept,
                        archetype: theme.dynamicPack && theme.dynamicPack.archetype,
                        particleStyle: theme.dynamicPack && theme.dynamicPack.particleStyle,
                        fontVibe: theme.fontVibe,
                        videoMotionPrompt: theme.videoMotionPrompt || '',
                        primary: theme.primary,
                        secondary: theme.secondary,
                        overlayRgb: theme.overlayRgb || '10, 16, 28',
                        motion: (theme.dynamicPack && theme.dynamicPack.particleMotion) || 'float',
                        slug: hfSlug,
                        autoDecompose: true,
                        width: TARGET_W,
                        height: TARGET_H,
                        runCheck: true,
                        log
                    };
                    const hfExport = exportHyperframesProject(srcForVideo, hfDir, videoOpts);
                    if (hfExport && hfExport.ok && fs.existsSync(hfExport.indexPath)) {
                        theme.mediaType = 'hyperframe';
                        theme.hyperframeUrl = `assets/hyperframes/${hfSlug}/index.html`;
                        theme.hyperframeScene = hfExport.scene || hfSlug;
                        if (wallpaperUrl) theme.posterUrl = wallpaperUrl;
                    } else {
                        const mp4Name = `wp_live_${hfSlug}.mp4`;
                        const mp4Path = path.join(USER_MEDIA_DIR, mp4Name);
                        if (!fs.existsSync(mp4Path)) {
                            const hfRes = generateHyperframesVideo(srcForVideo, mp4Path, videoOpts);
                            if (!hfRes || !hfRes.ok) {
                                generateWallpaperVideo(srcForVideo, mp4Path, videoOpts);
                            }
                        }
                        if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 8192) {
                            theme.wallpaperVideo = `user_media/${mp4Name}`;
                            theme.videoUrl = theme.wallpaperVideo;
                            theme.mediaType = 'video';
                            if (wallpaperUrl) theme.posterUrl = wallpaperUrl;
                        }
                    }
                } catch (hfErr) {
                    log(`HyperFrames auto-export skipped: ${hfErr && hfErr.message ? hfErr.message : hfErr}`);
                }

                const [petRes, logoRes, voiceRes] = await Promise.all([
                    generatePetSprite(theme.petDirective, {
                        log,
                        timeoutMs: opts.petTimeoutMs || 180000,
                        slugHint: theme.petDirective.petName || theme.name,
                        sourceImagePath: absImagePath
                    }).catch((petErr) => buildFallbackResult(theme.petDirective, petErr.message || 'pet-error')),
                    generateBrandLogo(theme.workIdentity, theme.petDirective, {
                        log,
                        timeoutMs: opts.logoTimeoutMs || opts.petTimeoutMs || 180000,
                        slugHint: theme.workIdentity.brandTitle || theme.name,
                        sourceImagePath: absImagePath
                    }).catch((logoErr) => buildLogoFallbackResult(theme.workIdentity, logoErr.message || 'logo-error')),
                    generatePetVoiceClips({
                        petId: theme.petDirective.petName || theme.name || 'companion',
                        petName: theme.petDirective.petName || 'Companion',
                        themeName: theme.name || '',
                        workIdentity: theme.workIdentity,
                        petDirective: theme.petDirective,
                        timeoutMs: 15000
                    }).catch(() => ({ clips: [], style: 'auto' }))
                ]);
                theme.petSpriteUrl = petRes.petSpriteUrl;
                theme.petId = petRes.petId;
                theme.petMeta = petRes.petMeta;
                theme.brandLogoUrl = logoRes.brandLogoUrl || '';
                theme.brandLogoMeta = logoRes.logoMeta || null;
                if (voiceRes && Array.isArray(voiceRes.clips) && voiceRes.clips.length > 0) {
                    theme.petVoices = voiceRes.clips;
                    theme.petVoiceStyle = voiceRes.style || 'auto';
                }

                log(`Theme designed in ${env.duration_seconds}s (4K 16:9, aiOutpainted=${needsAiPaint}, wp=${wallpaperUrl || 'inline'}, pet=${theme.petSpriteUrl}, logo=${theme.brandLogoUrl || 'sigil-fallback'})`);
                settled = true;
                theme.isLocalFallback = false;
                resolve({
                    theme,
                    wallpaperDataUrl,
                    wallpaperUrl,
                    wpMeta: { width: TARGET_W, height: TARGET_H, aiOutpainted: needsAiPaint, isLocalFallback: false, wallpaperUrl },
                    petSpriteUrl: theme.petSpriteUrl,
                    petId: theme.petId,
                    petMeta: theme.petMeta,
                    brandLogoUrl: theme.brandLogoUrl
                });
            } catch (procErr) {
                await localFallback(procErr.message || String(procErr));
            } finally {
                cleanup();
            }
        });
    });
}

module.exports = {
    designTheme,
    normalizeDynamicPack,
    normalizeVfxSpec,
    normalizePetDirective,
    normalizeWorkIdentity,
    sanitizeSvgFragment,
    SCHEMA,
    buildSchema,
    WORK_IDENTITY_SCHEMA,
    ARCHETYPE_DEFAULTS,
    USER_MEDIA_DIR,
    buildLocalTheme,
    extractPaletteViaPillow,
    harmonizeThemeColors,
    buildSurfaceTokens,
    buildFrameBgGradient,
    tuneAccentHex,
    sanitizeOverlayRgb,
    applyUserHintsToLocalTheme,
    rgbToOklch,
    oklchToRgb,
    contrastRatio,
    relLum
};

if (require.main === module) {
    const argv = process.argv.slice(2);
    let file = '';
    let outPath = '';
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--out' && argv[i + 1]) {
            outPath = path.resolve(argv[++i]);
        } else if (!file) {
            file = argv[i];
        }
    }
    if (!file) {
        console.error('Usage: node theme_designer.js <inputImage> [--out <previewOutWebp>]');
        process.exit(1);
    }
    const buf = fs.readFileSync(file);
    const ext = path.extname(file).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
    designTheme(`data:${mime};base64,${buf.toString('base64')}`, { log: console.error })
        .then((res) => {
            if (outPath && res.wallpaperDataUrl) {
                const b64 = res.wallpaperDataUrl.split(',')[1] || '';
                fs.mkdirSync(path.dirname(outPath), { recursive: true });
                fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
                console.error(`Wrote 4K 16:9 wallpaper to ${outPath}`);
            }
            console.log(JSON.stringify({
                name: res.theme && res.theme.name,
                wpMeta: res.wpMeta,
                wallpaperKB: Math.round((res.wallpaperDataUrl || '').length * 0.75 / 1024),
                theme: res.theme
            }, null, 2));
        })
        .catch((e) => { console.error(e.message); process.exit(1); });
}
