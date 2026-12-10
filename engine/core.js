(() => {
  // Live-code version marker: verify_cdp.js reports this, so an install can
  // be proven live inside Antigravity instead of only on disk.
  window.__AGY_ENGINE_VERSION__ = 'oklch-harmony-4';
  const THEMES = /*__THEMES_PLACEHOLDER__*/{};
  const BOOT_ASSETS = /*__BOOT_ASSETS_PLACEHOLDER__*/{};
  const BUILD_VER = /*__BUILD_VER_PLACEHOLDER__*/"dev";
  const MEDIA_BASE = 'http://127.0.0.1:47821';
  const BUILTIN_THEMES = { ...THEMES };
  const BUILTIN_KEYS = new Set(Object.keys(BUILTIN_THEMES));
  const THEME_KEYS = Object.keys(THEMES);
  const DEFAULT_THEME_KEY = THEME_KEYS[0] || 'Default';
  const STORAGE_CUSTOM_THEMES = 'agy_custom_themes_v1';
  const STORAGE_HIDDEN_BUILTINS = 'agy_hidden_builtins_v1';

  const __modCacheKey = `${BUILD_VER}:${window.__AGY_ENGINE_VERSION__}`;
  if (window.__AGY_MOD_VER__ !== __modCacheKey) {
    window.__AGY_MOD_VER__ = __modCacheKey;
    window.__AGY_LOADED_MODS__ = {};
  }

  function loadLazyModule(name, attempt = 0) {
    const mods = window.__AGY_LOADED_MODS__ || (window.__AGY_LOADED_MODS__ = {});
    const globalKey = `__AGY_LAZY_${name.toUpperCase()}__`;
    if (mods[name] === true && typeof window[globalKey] === 'function') {
      return Promise.resolve(window[globalKey]);
    }
    if (attempt === 0 && mods[name] && typeof mods[name].then === 'function') {
      return mods[name];
    }
    const base = (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
      ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
      : MEDIA_BASE;
    const promise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `${base}/engine/${name}.js?v=${encodeURIComponent(BUILD_VER)}&ev=${encodeURIComponent(window.__AGY_ENGINE_VERSION__)}&r=${attempt}`;
      s.async = true;
      s.onload = () => {
        s.remove();
        if (typeof window[globalKey] === 'function') {
          mods[name] = true;
          resolve(window[globalKey]);
        } else {
          delete mods[name];
          reject(new Error(`Lazy module missing export: ${name}`));
        }
      };
      s.onerror = () => {
        s.remove();
        delete mods[name];
        const retryDelays = [350, 800, 1600];
        if (attempt < retryDelays.length) {
          setTimeout(() => {
            loadLazyModule(name, attempt + 1).then(resolve, reject);
          }, retryDelays[attempt]);
          return;
        }
        reject(new Error(`Failed to load lazy module: ${name}`));
      };
      (document.head || document.documentElement).appendChild(s);
    });
    if (attempt === 0) mods[name] = promise;
    return promise;
  }

  const STORAGE_THEME = 'agy_theme_v3';
  const STORAGE_BUBBLE = 'agy_bubble_v3';
  const STORAGE_INPUT = 'agy_input_v3';
  const STORAGE_DIMMING = 'agy_dimming_v3';
  const STORAGE_WP_ENABLED = 'agy_wp_enabled_v3';
  const STORAGE_WP_MODE = 'agy_wp_mode_v3';
  const STORAGE_CUSTOM_WP = 'agy_custom_wp_v3';
  const STORAGE_CUSTOM_VIDEO = 'agy_custom_video_v3';
  const STORAGE_SAVED_IMAGES = 'agy_saved_images_v3';
  const STORAGE_SAVED_VIDEOS = 'agy_saved_videos_v3';
  const STORAGE_TASK_VOICES = 'agy_task_voices_v3';
  const STORAGE_TASK_VOICE_ENABLED = 'agy_task_voice_enabled_v3';
  const STORAGE_TASK_VOICE_VOL = 'agy_task_voice_vol_v3';
  const STORAGE_SYNC_PET_VOICE = 'agy_sync_pet_voice_v1';
  const STORAGE_PET_VOICE_OVERRIDES = 'agy_pet_voice_overrides_v1';
  const STORAGE_CUSTOM_GREETINGS = 'agy_custom_greetings_v3';
  const STORAGE_USER_AVATAR = 'agy_user_avatar_v3';
  const STORAGE_AGENT_AVATAR = 'agy_agent_avatar_v3';
  const STORAGE_GLASS_BLUR = 'agy_glass_blur_v3';
  const STORAGE_AVATAR_SIZE = 'agy_avatar_size_v3';
  const STORAGE_AVATAR_RADIUS = 'agy_avatar_radius_v3';
  const STORAGE_THEME_MODE = 'agy_theme_mode_v1';
  const STORAGE_SOUND_MUTED = 'agy_sound_muted_v1';
  const STORAGE_SOUND_VOLUME = 'agy_sound_volume_v1';
  const STORAGE_VOICE_ENABLED = 'agy_voice_enabled_v1';
  const STORAGE_INTRO_ENABLED = 'agy_intro_enabled_v1';
  const STORAGE_BOOT_INTRO = 'agy_boot_intro_v1';
  const STORAGE_SKETCH_REVEAL = 'agy_sketch_reveal_v1';
  const STORAGE_TAWA_GREETING = 'agy_tawa_greeting_v1';
  const STORAGE_PET_ENABLED = 'agy_pet_enabled_v1';
  const STORAGE_PET_CHAT_DOCK = 'agy_pet_chat_dock_v1';
  const STORAGE_PET_POS = 'agy_pet_pos_v1';
  const STORAGE_PET_COMP_W = 'agy_pet_comp_w_v2';
  const STORAGE_COLLAPSE_LEFT = 'agy_collapse_left_v1';
  const STORAGE_COLLAPSE_RIGHT = 'agy_collapse_right_v1';
  const STORAGE_CHAT_FEED_HIDDEN = 'agy_custom_theme_chat_feed_hidden';
  const GREETING_RX = /^(?:Hey\s+[^,]{1,40},\s+what\s+should\s+we\s+build\s+today\??|Good\s+to\s+see\s+you,\s+[^.]{1,40}\.\s+What'?s\s+next\??|What\s+(?:should|are)\s+we\s+build(?:ing)?\s+today\??|Welcome\s+back[,.!\s]+[^.!?]{0,40}(?:[.!?]\s*(?:Where\s+should\s+we\s+pick\s+up|What'?s\s+next|What\s+should\s+we\s+build)[^.!?]{0,40}[.!?]?)?|Where\s+should\s+we\s+pick\s+up\??|Ready\s+(?:to\s+build|when\s+you\s+are)[,.!\s]*.*)$/i;

  const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  // ── Adaptive Dynamic Pack ─────────────────────────────────────────────────────
  const DYNAMIC_ARCHETYPES = {
    'rpg-fantasy': {
      archetype: 'rpg-fantasy',
      archetypeLabel: 'RPG Fantasy',
      particleStyle: 'crystals',
      hudRingStyle: 'magic-circle',
      soundProfile: 'crystalline',
      introTitle: 'AETHER SYSTEM // LINK START',
      introSubtitle: 'ARCANE MATRIX SYNCHRONIZED',
      introChecks: ['VISUAL', 'AUDIO', 'AETHER', 'SYNC'],
      voiceWelcome: 'System online. Link start.',
      voiceSwitch: 'World synchronized.'
    },
    'anime-celestial': {
      archetype: 'anime-celestial',
      archetypeLabel: 'Anime Celestial',
      particleStyle: 'petals',
      hudRingStyle: 'orbital-halo',
      soundProfile: 'crystalline',
      introTitle: 'CELESTIAL LINK // AWAKENED',
      introSubtitle: 'STARLIGHT HARMONICS 100%',
      introChecks: ['VISUAL', 'STARLIGHT', 'AUDIO', 'SYNC'],
      voiceWelcome: 'Celestial link awakened. Welcome back.',
      voiceSwitch: 'Celestial theme active.'
    },
    'cyberpunk-sci-fi': {
      archetype: 'cyberpunk-sci-fi',
      archetypeLabel: 'Cyberpunk HUD',
      particleStyle: 'sparks',
      hudRingStyle: 'cyber-radar',
      soundProfile: 'synth-chime',
      introTitle: 'NEURAL HUD // ONLINE',
      introSubtitle: 'BIOMETRIC SYNC 100%',
      introChecks: ['OPTICS', 'NEURAL', 'AUDIO', 'UPLINK'],
      voiceWelcome: 'Neural HUD online. Welcome back.',
      voiceSwitch: 'System profile loaded.'
    },
    'kaiju-mecha': {
      archetype: 'kaiju-mecha',
      archetypeLabel: 'Kaiju Mecha',
      particleStyle: 'embers',
      hudRingStyle: 'cyber-radar',
      soundProfile: 'power-chord',
      introTitle: 'CORE REACTOR // IGNITION',
      introSubtitle: 'ARMOR & THRUSTERS NOMINAL',
      introChecks: ['REACTOR', 'RADAR', 'WEAPONS', 'SYNC'],
      voiceWelcome: 'Core reactor online. Standing by.',
      voiceSwitch: 'Combat profile engaged.'
    },
    'minimal-office': {
      archetype: 'minimal-office',
      archetypeLabel: 'Minimal Office',
      particleStyle: 'grid-dots',
      hudRingStyle: 'minimal-arc',
      soundProfile: 'warm-bell',
      introTitle: 'FOCUS WORKSPACE // ONLINE',
      introSubtitle: 'AMBIENT DESK READY',
      introChecks: ['LAYOUT', 'CONTRAST', 'AUDIO', 'READY'],
      voiceWelcome: 'Focus workspace ready. Welcome back.',
      voiceSwitch: 'Workspace updated.'
    },
    'nature-zen': {
      archetype: 'nature-zen',
      archetypeLabel: 'Nature Zen',
      particleStyle: 'leaves',
      hudRingStyle: 'minimal-arc',
      soundProfile: 'warm-bell',
      introTitle: 'SANCTUARY // BREATHE IN',
      introSubtitle: 'AMBIENT HARMONY RESTORED',
      introChecks: ['CANOPY', 'BREEZE', 'CHIME', 'CALM'],
      voiceWelcome: 'Sanctuary ready. Breathe and focus.',
      voiceSwitch: 'Ambient scene active.'
    },
    'retro-arcade': {
      archetype: 'retro-arcade',
      archetypeLabel: 'Retro Arcade',
      particleStyle: 'grid-dots',
      hudRingStyle: 'pixel-frame',
      soundProfile: 'retro-blip',
      introTitle: 'PLAYER 1 // PRESS START',
      introSubtitle: '8-BIT ENGINE READY',
      introChecks: ['SPRITES', 'CHIPTUNE', 'CRT', 'READY'],
      voiceWelcome: 'Player one ready. Press start.',
      voiceSwitch: 'Stage selected.'
    },
    'cosmic-arcane': {
      archetype: 'cosmic-arcane',
      archetypeLabel: 'Cosmic Arcane',
      particleStyle: 'stars',
      hudRingStyle: 'orbital-halo',
      soundProfile: 'synth-chime',
      introTitle: 'ASTRAL OBSERVATORY // SYNC',
      introSubtitle: 'NEBULA TELEMETRY LOCKED',
      introChecks: ['NEBULA', 'ORBIT', 'SONIC', 'LOCK'],
      voiceWelcome: 'Astral observatory online. Welcome back.',
      voiceSwitch: 'Cosmic alignment complete.'
    }
  };

  function inferArchetypeFromTheme(theme) {
    const t = theme || {};
    const hay = `${t.name || ''} ${t.concept || ''} ${t.primary || ''}`.toLowerCase();
    if (/kaiju|mecha|titan|crimson|lava|ember|magma|dragon/.test(hay)) return 'kaiju-mecha';
    if (/cyber|neon|matrix|sci-fi|tech|synth|radar|hud/.test(hay)) return 'cyberpunk-sci-fi';
    if (/office|minimal|obsidian|clean|desk|slate|monochrome/.test(hay)) return 'minimal-office';
    if (/nature|forest|grotto|luminous|zen|garden|leaf|moss|emerald/.test(hay)) return 'nature-zen';
    if (/retro|pixel|arcade|8-bit|8bit|chiptune/.test(hay)) return 'retro-arcade';
    if (/anime|celestial|sakura|eclipse|petal|angel|halo/.test(hay)) return 'anime-celestial';
    if (/rpg|fantasy|sword|knight|dungeon|guild|aether/.test(hay)) return 'rpg-fantasy';
    return 'cosmic-arcane';
  }

  const ALLOWED_SVG_TAGS = new Set(['path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line', 'g']);
  registerCustomThemes();

  function sanitizeSvgFragment(raw) {
    if (!raw || typeof raw !== 'string') return '';
    let s = raw
      .replace(/<(script|foreignObject|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<(script|foreignObject|style)\b[^>]*\/?>/gi, '');
    s = s.replace(/<(\/?)([a-zA-Z0-9:_-]+)([^>]*)>/g, (full, slash, tagName, attrs) => {
      const tag = String(tagName).toLowerCase();
      if (!ALLOWED_SVG_TAGS.has(tag)) return '';
      if (slash === '/') return `</${tag}>`;
      const isSelfClosing = /\/\s*$/.test(attrs);
      let cleanAttrs = isSelfClosing ? attrs.replace(/\/\s*$/, '') : attrs;
      cleanAttrs = cleanAttrs
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/\s(?:href|xlink:href|src)\s*=\s*(?:"[^"]*(?:javascript:|vbscript:|data:text\/html)[^"]*"|'[^']*(?:javascript:|vbscript:|data:text\/html)[^']*'|[^\s>]*javascript:[^\s>]*)/gi, '')
        .replace(/javascript\s*:/gi, '');
      return `<${tag}${cleanAttrs}${isSelfClosing ? ' /' : ''}>`;
    });
    return s.trim();
  }

  function themeFontPairingMap() {
    return {
      serif: {
        heading: '"Cormorant Garamond", "Playfair Display", Georgia, serif',
        body: '"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif',
      },
      literary: {
        heading: '"Lora", Georgia, serif',
        body: '"Lora", "Be Vietnam Pro", Georgia, serif',
      },
      rounded: {
        heading: '"Quicksand", "Nunito", "Segoe UI", sans-serif',
        body: '"Nunito", "Be Vietnam Pro", "Segoe UI", sans-serif',
      },
      cyber: {
        heading: '"Chakra Petch", "Space Grotesk", "Segoe UI", sans-serif',
        body: '"Space Grotesk", "Be Vietnam Pro", "Segoe UI", sans-serif',
      },
      display: {
        heading: '"Chakra Petch", "Space Grotesk", "Segoe UI", sans-serif',
        body: '"Space Grotesk", "Be Vietnam Pro", "Segoe UI", sans-serif',
      },
      pixel: {
        heading: '"Chakra Petch", "JetBrains Mono", Consolas, monospace',
        body: '"Be Vietnam Pro", "Space Grotesk", "Segoe UI", sans-serif',
      },
      mono: {
        heading: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
        body: '"JetBrains Mono", "Be Vietnam Pro", Consolas, monospace',
      },
      sans: {
        heading: '"Plus Jakarta Sans", "Be Vietnam Pro", "Segoe UI", sans-serif',
        body: '"Be Vietnam Pro", "Plus Jakarta Sans", "Segoe UI", sans-serif',
      },
    };
  }

  function getFontVibeStack(fontVibe) {
    const pairings = themeFontPairingMap();
    return (pairings[fontVibe] || pairings.sans).heading;
  }

  function getThemeFontPairing(theme, pack) {
    const pairings = themeFontPairingMap();
    const t = theme || {};
    const uiVibe = pack && pack.uiDesign && pack.uiDesign.fontVibe;
    let vibe = (typeof t.fontVibe === 'string' && pairings[t.fontVibe])
      ? t.fontVibe
      : ((typeof uiVibe === 'string' && pairings[uiVibe]) ? uiVibe : '');
    if (!vibe) {
      const s = `${t.name || ''} ${t.concept || ''} ${pack?.archetype || ''}`.toLowerCase();
      if (/pixel|kaiju|arcade|8-?bit|retro/.test(s)) vibe = 'pixel';
      else if (/cyber|miku|phantom|voltage|neon|synth|mecha|hud/.test(s)) vibe = 'cyber';
      else if (/codex|mono|terminal|code/.test(s)) vibe = 'mono';
      else if (/claude|obsidian|warm|literary|editorial|scroll/.test(s)) vibe = 'literary';
      else if (/gemini|grotto|pastel|anime|chibi|dreamy|cozy/.test(s)) vibe = 'rounded';
      else if (/wlop|furina|celestial|concerto|fontaine|eclipse|arcane|fantasy/.test(s)) vibe = 'serif';
      else vibe = 'sans';
    }
    const pair = pairings[vibe] || pairings.sans;
    return { vibe, heading: pair.heading, body: pair.body };
  }

  function resolveDynamicPack(theme) {
    const t = theme || {};
    const raw = (t.dynamicPack && typeof t.dynamicPack === 'object') ? t.dynamicPack : {};
    const rawArch = typeof raw.archetype === 'string' ? raw.archetype.trim() : '';
    const fallbackArch = inferArchetypeFromTheme(t);
    const archKey = rawArch || fallbackArch;
    const base = DYNAMIC_ARCHETYPES[archKey] || DYNAMIC_ARCHETYPES[fallbackArch] || DYNAMIC_ARCHETYPES['cosmic-arcane'];
    const checks = Array.isArray(raw.introChecks) && raw.introChecks.length
      ? raw.introChecks.slice(0, 4).map(c => String(c).toUpperCase())
      : base.introChecks;

    const rawUi = (raw.uiDesign && typeof raw.uiDesign === 'object') ? raw.uiDesign : {};
    const cardRadiusPx = Number.isFinite(Number(rawUi.cardRadiusPx))
      ? Math.min(28, Math.max(0, Math.round(Number(rawUi.cardRadiusPx))))
      : 14;
    const borderStyle = ['double', 'dashed', 'glow-frame', 'chamfered', 'solid'].includes(rawUi.borderStyle)
      ? rawUi.borderStyle
      : 'solid';
    const validVibes = ['mono', 'serif', 'literary', 'rounded', 'cyber', 'pixel', 'display', 'sans'];
    const fontVibe = validVibes.includes(t.fontVibe)
      ? t.fontVibe
      : (validVibes.includes(rawUi.fontVibe) ? rawUi.fontVibe : 'sans');
    const accentGlowIntensity = Number.isFinite(Number(rawUi.accentGlowIntensity))
      ? Math.min(2, Math.max(0, Number(rawUi.accentGlowIntensity)))
      : 1;

    const layoutFallback = (() => {
      if (archKey === 'cyber-hud' || archKey === 'mecha-tactical' || archKey === 'neon-synth') {
        return {
          layoutPreset: 'tactical-hud',
          sidebarStyle: 'framed-panel',
          composerStyle: 'hud-console',
          chatCardLayout: 'hud-panel',
          dockPosition: 'right-vertical',
          dockShape: 'hex'
        };
      }
      if (archKey === 'crimson-blade' || archKey === 'ember-forge') {
        return {
          layoutPreset: 'blade-terminal',
          sidebarStyle: 'framed-panel',
          composerStyle: 'command-bar',
          chatCardLayout: 'terminal-block',
          dockPosition: 'top-right',
          dockShape: 'square'
        };
      }
      if (archKey === 'nature-zen' || archKey === 'pastel-dream') {
        return {
          layoutPreset: 'floating-atelier',
          sidebarStyle: 'sleek-rail',
          composerStyle: 'floating-dock',
          chatCardLayout: 'floating-bubble',
          dockPosition: 'bottom-right',
          dockShape: 'pill'
        };
      }
      if (archKey === 'cosmic-arcane' || archKey === 'gothic-nocturne') {
        return {
          layoutPreset: 'astral-sanctum',
          sidebarStyle: 'floating-cards',
          composerStyle: 'floating-dock',
          chatCardLayout: 'hud-panel',
          dockPosition: 'right-vertical',
          dockShape: 'circle'
        };
      }
      return {
        layoutPreset: 'adaptive-studio',
        sidebarStyle: 'floating-cards',
        composerStyle: 'floating-dock',
        chatCardLayout: 'clean-sheet',
        dockPosition: 'right-vertical',
        dockShape: 'circle'
      };
    })();

    const layoutPreset = (typeof rawUi.layoutPreset === 'string' && rawUi.layoutPreset.trim())
      ? rawUi.layoutPreset.trim().slice(0, 36)
      : layoutFallback.layoutPreset;
    const sidebarStyle = ['floating-cards', 'sleek-rail', 'framed-panel'].includes(rawUi.sidebarStyle)
      ? rawUi.sidebarStyle
      : layoutFallback.sidebarStyle;
    const composerStyle = ['floating-dock', 'command-bar', 'hud-console'].includes(rawUi.composerStyle)
      ? rawUi.composerStyle
      : layoutFallback.composerStyle;
    const chatCardLayout = ['hud-panel', 'clean-sheet', 'terminal-block', 'floating-bubble'].includes(rawUi.chatCardLayout)
      ? rawUi.chatCardLayout
      : layoutFallback.chatCardLayout;
    const dockPosition = ['right-vertical', 'bottom-right', 'top-right'].includes(rawUi.dockPosition)
      ? rawUi.dockPosition
      : layoutFallback.dockPosition;
    const dockShape = ['circle', 'hex', 'pill', 'square'].includes(rawUi.dockShape)
      ? rawUi.dockShape
      : layoutFallback.dockShape;

    const defaultLabel = rawArch
      ? rawArch.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
      : base.archetypeLabel;
    const resolvedArchetypeLabel = raw.archetypeLabel || (DYNAMIC_ARCHETYPES[archKey] ? DYNAMIC_ARCHETYPES[archKey].archetypeLabel : defaultLabel);
    const rawHudWidget = (rawUi.hudWidget && typeof rawUi.hudWidget === 'object') ? rawUi.hudWidget : {};
    const hudWidget = {
      badge: (typeof rawHudWidget.badge === 'string' && rawHudWidget.badge.trim())
        ? rawHudWidget.badge.trim().slice(0, 18)
        : archKey.toUpperCase().slice(0, 14),
      title: (typeof rawHudWidget.title === 'string' && rawHudWidget.title.trim())
        ? rawHudWidget.title.trim().slice(0, 28)
        : (raw.introTitle || base.introTitle || resolvedArchetypeLabel).toUpperCase().slice(0, 26),
      subtitle: (typeof rawHudWidget.subtitle === 'string' && rawHudWidget.subtitle.trim())
        ? rawHudWidget.subtitle.trim().slice(0, 32)
        : resolvedArchetypeLabel.toUpperCase().slice(0, 28),
      statusText: (typeof rawHudWidget.statusText === 'string' && rawHudWidget.statusText.trim())
        ? rawHudWidget.statusText.trim().slice(0, 24)
        : 'SYNC 100%'
    };
    const topBarPillText = (typeof rawUi.topBarPillText === 'string' && rawUi.topBarPillText.trim())
      ? rawUi.topBarPillText.trim().toUpperCase().slice(0, 36)
      : `${resolvedArchetypeLabel.toUpperCase().slice(0, 16)} // ${layoutPreset.toUpperCase().slice(0, 16)}`;

    const rawSynth = (raw.soundSynth && typeof raw.soundSynth === 'object') ? raw.soundSynth : null;
    const synthNotes = rawSynth && Array.isArray(rawSynth.notes)
      ? rawSynth.notes.map(Number).filter(n => Number.isFinite(n) && n >= 20 && n <= 8000).slice(0, 12)
      : [];
    const soundSynth = synthNotes.length > 0 ? {
      waveform: ['sine', 'triangle', 'square', 'sawtooth'].includes(rawSynth.waveform) ? rawSynth.waveform : 'sine',
      notes: synthNotes,
      noteStepMs: Number.isFinite(Number(rawSynth.noteStepMs)) ? Math.min(600, Math.max(15, Number(rawSynth.noteStepMs))) : 65,
      decayMs: Number.isFinite(Number(rawSynth.decayMs)) ? Math.min(2000, Math.max(20, Number(rawSynth.decayMs))) : 180
    } : null;

    const particleShape = typeof raw.particleShape === 'string' ? raw.particleShape.trim() : '';
    const particleSvgInner = sanitizeSvgFragment(raw.particleSvgInner || '');
    const particleMotion = typeof raw.particleMotion === 'string' ? raw.particleMotion.trim().toLowerCase() : '';
    const particleCount = Number.isFinite(Number(raw.particleCount))
      ? Math.min(36, Math.max(0, Math.round(Number(raw.particleCount))))
      : 11;
    const hudSvgInner = sanitizeSvgFragment(raw.hudSvgInner || '');

    const voicePitch = Number.isFinite(Number(raw.voicePitch))
      ? Math.min(2, Math.max(0.5, Number(raw.voicePitch)))
      : 1;
    const voiceRate = Number.isFinite(Number(raw.voiceRate))
      ? Math.min(2, Math.max(0.5, Number(raw.voiceRate)))
      : 1.03;
    const workIdentity = (t.workIdentity && typeof t.workIdentity === 'object') ? t.workIdentity : {};
    const petArchetype = (typeof raw.petArchetype === 'string' && raw.petArchetype.trim())
      ? raw.petArchetype.trim()
      : (typeof t.petArchetype === 'string' && t.petArchetype.trim() ? t.petArchetype.trim() : '');

    return {
      archetype: archKey,
      archetypeLabel: resolvedArchetypeLabel,
      petArchetype,
      workIdentity,
      particleStyle: raw.particleStyle || base.particleStyle,
      particleShape,
      particleSvgInner,
      particleMotion,
      particleCount,
      hudRingStyle: raw.hudRingStyle || base.hudRingStyle,
      hudSvgInner,
      soundProfile: raw.soundProfile || base.soundProfile,
      soundSynth,
      voicePitch,
      voiceRate,
      uiDesign: {
        fontVibe,
        cardRadiusPx,
        borderStyle,
        accentGlowIntensity,
        layoutPreset,
        sidebarStyle,
        composerStyle,
        chatCardLayout,
        dockPosition,
        dockShape,
        hudWidget,
        topBarPillText
      },
      introTitle: raw.introTitle || base.introTitle,
      introSubtitle: raw.introSubtitle || base.introSubtitle,
      introChecks: checks,
      voiceWelcome: raw.voiceWelcome || base.voiceWelcome,
      voiceSwitch: raw.voiceSwitch || base.voiceSwitch
    };
  }

  // ── Sound & Voice Engine ──────────────────────────────────────────────────────
  // Synthesises genre-tuned UI sounds using Web Audio API & optional Web Speech.
  // All sounds & speech are Dynamic-mode only and respect mute/volume/voice state.
  let _agySoundCtx = null;
  function getAudioCtx() {
    if (!_agySoundCtx || _agySoundCtx.state === 'closed') {
      try { _agySoundCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
    }
    if (_agySoundCtx && _agySoundCtx.state === 'suspended') {
      try { _agySoundCtx.resume(); } catch (_) {}
    }
    return _agySoundCtx;
  }

  function getSoundVolume() {
    const rawMuted = localStorage.getItem(STORAGE_SOUND_MUTED);
    const isMuted = rawMuted === 'true';
    if (isMuted) return 0;
    const rawVol = localStorage.getItem(STORAGE_SOUND_VOLUME);
    return rawVol !== null ? Math.min(1, Math.max(0, parseFloat(rawVol))) : 0.38;
  }

  // Live video wallpaper sound: the <video> element plays the audio track
  // muxed into the video file (Stage 7d), at the user's sound volume.
  // Sound is NOT background music: it is the scene's own sound, looping
  // with the video. Autoplay with sound needs a user gesture; when the
  // browser blocks it, fall back to muted so the wallpaper still moves.
  function syncLiveVideoSound() {
    const videoEl = document.getElementById('agy-live-bg-video');
    if (!videoEl) return;
    const vol = getSoundVolume();
    videoEl.volume = vol;
    videoEl.muted = vol === 0;
  }
  function playLiveBgVideo() {
    syncLiveVideoSound();
    const videoEl = document.getElementById('agy-live-bg-video');
    if (!videoEl) return;
    videoEl.play().catch(() => {
      videoEl.muted = true;
      videoEl.play().catch(() => {});
    });
  }

  function isSoundEnabled() {
    const st = getStateSafe();
    return st.themeMode !== 'static' && getSoundVolume() > 0;
  }

  function getStateSafe() {
    try { return getState(); } catch (_) { return { themeMode: 'dynamic', voiceEnabled: true, introEnabled: true }; }
  }

  function playTone(freq, type, duration, vol, attackT, decayT) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const v = (vol !== undefined ? vol : 1) * getSoundVolume();
    if (v <= 0) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      const att = attackT || 0.01;
      const dec = decayT || duration * 0.7;
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(v, ctx.currentTime + att);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + att + dec);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    } catch (_) {}
  }

  function resolvePackFromArg(themeOrPack) {
    if (themeOrPack && typeof themeOrPack === 'object' && ('soundSynth' in themeOrPack || 'voicePitch' in themeOrPack || 'uiDesign' in themeOrPack)) {
      return themeOrPack;
    }
    const th = (themeOrPack && typeof themeOrPack === 'object')
      ? themeOrPack
      : (THEMES[getStateSafe().themeName] || THEMES[getDefaultThemeKey()] || {});
    return resolveDynamicPack(th);
  }

  function getActiveSoundProfile(themeOrPack) {
    if (themeOrPack && themeOrPack.soundProfile) return themeOrPack.soundProfile;
    return resolvePackFromArg(themeOrPack).soundProfile;
  }

  // Genre-tuned theme selection chime
  function playThemeSelectSound(primaryColor, themeOrPack) {
    if (!isSoundEnabled()) return;
    const pack = resolvePackFromArg(themeOrPack);
    if (pack.soundSynth && Array.isArray(pack.soundSynth.notes) && pack.soundSynth.notes.length > 0) {
      const synth = pack.soundSynth;
      const wave = synth.waveform || 'sine';
      const stepMs = synth.noteStepMs || 65;
      const decaySec = (synth.decayMs || 180) / 1000;
      const durSec = Math.max(0.06, decaySec + 0.04);
      const volScale = wave === 'square' ? 0.28 : (wave === 'sawtooth' ? 0.25 : 0.45);
      synth.notes.forEach((freq, idx) => {
        setTimeout(() => playTone(freq, wave, durSec, volScale, 0.008, decaySec), idx * stepMs);
      });
      return;
    }
    let baseFreq = 440;
    try {
      const hex = (primaryColor || '#38bdf8').replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16) || 0;
      const g = parseInt(hex.substring(2, 4), 16) || 0;
      baseFreq = 300 + (r * 0.4 + g * 0.3) % 220;
    } catch (_) {}
    const profile = getActiveSoundProfile(pack);
    if (profile === 'retro-blip') {
      [1, 1.25, 1.5, 2.0].forEach((mult, idx) => {
        setTimeout(() => playTone(baseFreq * mult, 'square', 0.09, 0.28, 0.004, 0.07), idx * 45);
      });
    } else if (profile === 'power-chord') {
      [0.5, 0.75, 1.0].forEach((mult, idx) => {
        setTimeout(() => playTone(baseFreq * mult, idx === 0 ? 'sawtooth' : 'triangle', 0.24, idx === 0 ? 0.25 : 0.45, 0.01, 0.2), idx * 55);
      });
    } else if (profile === 'synth-chime') {
      [1, 1.333, 1.5, 1.78].forEach((mult, idx) => {
        setTimeout(() => playTone(baseFreq * mult, idx % 2 === 0 ? 'triangle' : 'sine', 0.2, 0.45, 0.008, 0.16), idx * 60);
      });
    } else if (profile === 'warm-bell') {
      [1, 1.125, 1.5].forEach((mult, idx) => {
        setTimeout(() => playTone(baseFreq * mult, 'sine', 0.28, 0.42, 0.018, 0.24), idx * 95);
      });
    } else {
      // crystalline
      [1, 1.26, 1.5, 2.0].forEach((mult, idx) => {
        setTimeout(() => playTone(baseFreq * mult, 'sine', 0.2, 0.48, 0.008, 0.16), idx * 65);
      });
    }
  }

  // Soft click: played on UI toggle interactions (mute, voice, intro)
  function playClickSound(themeOrPack) {
    if (!isSoundEnabled()) return;
    const pack = resolvePackFromArg(themeOrPack);
    if (pack.soundSynth && Array.isArray(pack.soundSynth.notes) && pack.soundSynth.notes.length > 0) {
      const synth = pack.soundSynth;
      const wave = synth.waveform || 'sine';
      const notes = synth.notes;
      const f1 = notes[0];
      const f2 = notes.length > 1 ? notes[notes.length - 1] : Math.min(2400, f1 * 1.25);
      const gain = wave === 'square' ? 0.18 : 0.28;
      playTone(f1, wave, 0.07, gain, 0.004, 0.055);
      setTimeout(() => playTone(f2, wave, 0.06, gain * 0.75, 0.004, 0.045), 34);
      return;
    }
    const profile = getActiveSoundProfile(pack);
    if (profile === 'retro-blip') {
      playTone(960, 'square', 0.06, 0.18, 0.003, 0.05);
      setTimeout(() => playTone(1280, 'square', 0.06, 0.14, 0.003, 0.045), 32);
    } else if (profile === 'power-chord') {
      playTone(330, 'triangle', 0.1, 0.32, 0.005, 0.08);
      setTimeout(() => playTone(495, 'triangle', 0.09, 0.22, 0.005, 0.07), 35);
    } else if (profile === 'warm-bell') {
      playTone(660, 'sine', 0.12, 0.26, 0.01, 0.1);
    } else {
      playTone(880, 'sine', 0.09, 0.3, 0.005, 0.07);
      setTimeout(() => playTone(660, 'triangle', 0.07, 0.18, 0.005, 0.055), 35);
    }
  }

  // Mode switch chime: quick double-tap indicating Dynamic ↔ Static transition
  function playModeToggleSound(isDynamic, themeOrPack) {
    const vol = getSoundVolume();
    if (vol <= 0) return;
    const pack = resolvePackFromArg(themeOrPack);
    if (pack.soundSynth && Array.isArray(pack.soundSynth.notes) && pack.soundSynth.notes.length > 0) {
      const synth = pack.soundSynth;
      const wave = synth.waveform || 'sine';
      const gainScale = wave === 'square' ? 0.3 : 0.58;
      const notes = synth.notes;
      const low = notes[0];
      const high = notes[notes.length - 1] !== low ? notes[notes.length - 1] : Math.min(2400, low * 1.25);
      if (isDynamic) {
        playTone(low, wave, 0.14, vol * gainScale, 0.01, 0.11);
        setTimeout(() => playTone(high, wave, 0.18, vol * (gainScale + 0.08), 0.01, 0.14), 75);
      } else {
        playTone(high, wave, 0.1, vol * (gainScale * 0.85), 0.01, 0.08);
        setTimeout(() => playTone(low, wave, 0.15, vol * (gainScale * 0.75), 0.01, 0.12), 70);
      }
      return;
    }
    const profile = getActiveSoundProfile(pack);
    const wave = profile === 'retro-blip' ? 'square' : (profile === 'synth-chime' || profile === 'power-chord' ? 'triangle' : 'sine');
    const gainScale = wave === 'square' ? 0.3 : 0.6;
    if (isDynamic) {
      playTone(523, wave, 0.15, vol * gainScale, 0.01, 0.12);
      setTimeout(() => playTone(659, wave, 0.18, vol * (gainScale + 0.1), 0.01, 0.14), 80);
    } else {
      playTone(659, wave, 0.1, vol * (gainScale * 0.85), 0.01, 0.08);
      setTimeout(() => playTone(392, wave, 0.15, vol * (gainScale * 0.75), 0.01, 0.12), 70);
    }
  }

  // Optional Web Speech API voice feedback (Dynamic mode + voiceEnabled + unmuted)
  let _agyTechVoiceCache = null;
  let _agyTechVoiceHooked = false;
  let _agySpeechSeqId = 0;

  function pickTechVoice() {
    try {
      if (!window.speechSynthesis || typeof window.speechSynthesis.getVoices !== 'function') return null;
      if (!_agyTechVoiceHooked && 'onvoiceschanged' in window.speechSynthesis) {
        _agyTechVoiceHooked = true;
        window.speechSynthesis.onvoiceschanged = () => { _agyTechVoiceCache = null; };
      }
      if (_agyTechVoiceCache) return _agyTechVoiceCache;
      const voices = window.speechSynthesis.getVoices() || [];
      if (!voices.length) return null;

      const priorities = [
        'aria',
        'jenny',
        'guy',
        'sonya',
        'google us english',
        'microsoft zira',
        'samantha'
      ];
      for (const kw of priorities) {
        const hit = voices.find((v) => (v.name || '').toLowerCase().includes(kw));
        if (hit) {
          _agyTechVoiceCache = hit;
          return hit;
        }
      }
      const naturalEn = voices.find((v) =>
        /^en[-_](us|gb)/i.test(v.lang || '') && /(natural|online)/i.test(v.name || '')
      );
      if (naturalEn) {
        _agyTechVoiceCache = naturalEn;
        return naturalEn;
      }
      const fallbackEn = voices.find((v) => /^en\b/i.test(v.lang || ''));
      _agyTechVoiceCache = fallbackEn || null;
      return _agyTechVoiceCache;
    } catch (_) {
      return null;
    }
  }

  function playVoiceTelemetry(kind) {
    if (!isSoundEnabled()) return;
    if (kind === 'open') {
      playTone(1320, 'sine', 0.045, 0.26, 0.004, 0.036);
      setTimeout(() => playTone(1760, 'triangle', 0.055, 0.28, 0.004, 0.044), 48);
    } else if (kind === 'close') {
      playTone(980, 'sine', 0.05, 0.22, 0.004, 0.04);
    }
  }

  function speakSystemSequence(lines, themeOrPack, opts) {
    const rawList = Array.isArray(lines) ? lines : [lines];
    const segments = [];
    for (const item of rawList) {
      if (!item) continue;
      const parts = String(item).split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
      segments.push(...parts);
    }
    if (!segments.length) return;

    const st = getStateSafe();
    if (st.themeMode === 'static' || st.soundMuted || !st.voiceEnabled) return;
    const vol = getSoundVolume();
    if (vol <= 0) return;

    const pack = resolvePackFromArg(themeOrPack);
    try {
      if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') return;
      const seqId = ++_agySpeechSeqId;
      window.speechSynthesis.cancel();

      const voice = pickTechVoice();
      const basePitch = Number.isFinite(pack.voicePitch) ? pack.voicePitch : 1.02;
      const baseRate = Number.isFinite(pack.voiceRate) ? pack.voiceRate : 1.06;
      const clampedPitch = Math.min(1.10, Math.max(0.95, basePitch));
      const clampedRate = Math.min(1.14, Math.max(1.02, baseRate));
      const volScale = (opts && Number.isFinite(opts.volumeScale)) ? opts.volumeScale : 1;
      const utterVol = Math.min(1, Math.max(0, vol * volScale));

      const speakAt = (idx) => {
        if (seqId !== _agySpeechSeqId) return;
        if (idx >= segments.length) {
          playVoiceTelemetry('close');
          return;
        }
        const utter = new SpeechSynthesisUtterance(segments[idx]);
        utter.volume = utterVol;
        utter.pitch = clampedPitch;
        utter.rate = clampedRate;
        utter.lang = (voice && voice.lang) ? voice.lang : 'en-US';
        if (voice) utter.voice = voice;
        utter.onend = () => {
          if (seqId !== _agySpeechSeqId) return;
          if (idx + 1 < segments.length) {
            setTimeout(() => speakAt(idx + 1), 65);
          } else {
            playVoiceTelemetry('close');
          }
        };
        utter.onerror = () => { /* ignore aborted/error speech */ };
        window.speechSynthesis.speak(utter);
      };

      playVoiceTelemetry('open');
      setTimeout(() => speakAt(0), 95);
    } catch (_) {}
  }

  function speakThemeVoice(text, themeOrPack, opts) {
    const st = getStateSafe();
    if (st.themeMode !== 'dynamic' || st.soundMuted || !st.voiceEnabled) return;
    if (!(opts && opts.forceSpeechSynth) && st.syncPetVoice !== false) {
      const petClips = getActivePetVoices(st);
      if (petClips.length > 0) {
        const choices = petClips.length > 1
          ? petClips.filter((c) => !isSameMediaUrl(c.url, taskVoiceState.lastPlayedUrl))
          : petClips;
        const picked = choices[Math.floor(Math.random() * choices.length)] || petClips[0];
        if (picked && picked.url) {
          taskVoiceState.lastPlayedUrl = picked.url;
          const volScale = (opts && Number.isFinite(opts.volumeScale)) ? opts.volumeScale : 1;
          playOneShotTaskAudio(picked.url, Math.round(Math.min(100, (st.taskVoiceVol || 85) * volScale)));
          return;
        }
      }
    }
    if (!text) return;
    speakSystemSequence([text], themeOrPack, opts);
  }
  // ─────────────────────────────────────────────────────────────────────────────

  const INPUT_STYLES = {
    'sync': {
      label: 'Synced Ornament Frame',
      desc: 'Follows the active theme borders & decorative SVG ornament'
    },
    'double_gold': {
      label: 'Amber Gold Double Border',
      desc: 'Warm metallic double border with corner filigree'
    },
    'glass': {
      label: 'Translucent Crystal Glass',
      desc: 'Lets more of your background artwork shine through'
    },
    'minimal': {
      label: 'Minimal Clean',
      desc: 'Sleek subtle border without top decorative stickers'
    }
  };

  function getDefaultThemeKey() {
    return (THEMES[DEFAULT_THEME_KEY] ? DEFAULT_THEME_KEY : THEME_KEYS[0]) || DEFAULT_THEME_KEY;
  }

  function resolveMediaUrl(relOrAbs) {
    if (!relOrAbs) return '';
    const s = String(relOrAbs).trim();
    if (!s) return '';
    const base = (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
      ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
      : MEDIA_BASE;
    const localMediaMatch = s.match(/^https?:\/\/127\.0\.0\.1:\d+\/((?:assets|user_media)\/.+)$/i);
    if (localMediaMatch) {
      return `${base}/${localMediaMatch[1]}`;
    }
    if (/^(https?:|data:|blob:|file:)/i.test(s)) return s;
    const cleanRel = s.replace(/^\.\//, '').replace(/^\/+/, '');
    return `${base}/${cleanRel}`;
  }

  function sanitizeCssUrl(u) {
    return String(u || '').replace(/["\\()\r\n]/g, (ch) => encodeURIComponent(ch));
  }

  function findActiveShell() {
    const shells = document.querySelectorAll('.agy-shell');
    if (shells.length <= 1) return shells[0] || null;
    for (let i = 0; i < shells.length; i++) {
      const r = shells[i].getBoundingClientRect();
      if (r.width > 120 && r.height > 120) return shells[i];
    }
    return shells[0] || null;
  }

  function canonicalMediaKey(urlStr) {
    if (!urlStr) return '';
    const s = String(urlStr).trim();
    if (!s) return '';
    const match = s.match(/(?:^|\/)(user_media\/[^?#]+)/i);
    if (match) {
      try {
        return 'user_media/' + decodeURIComponent(match[1].slice('user_media/'.length));
      } catch (e) {
        return match[1];
      }
    }
    return s;
  }

  function isSameMediaUrl(a, b) {
    const ka = canonicalMediaKey(a);
    const kb = canonicalMediaKey(b);
    return Boolean(ka && kb && ka === kb);
  }

  function deriveMediaName(urlStr, fallback = 'Media') {
    const s = String(urlStr || '').trim();
    if (!s) return fallback;
    if (s.startsWith('data:')) return fallback;
    const clean = s.split('#')[0].split('?')[0];
    const seg = clean.split('/').pop() || '';
    try {
      return decodeURIComponent(seg) || fallback;
    } catch (e) {
      return seg || fallback;
    }
  }

  function normalizeSavedMediaList(rawList, fallbackLabel) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
      const url = typeof item === 'string' ? item : (item && item.url ? String(item.url) : '');
      const key = canonicalMediaKey(url);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({
        url,
        name: (item && item.name && String(item.name).trim()) || deriveMediaName(url, fallbackLabel),
        addedAt: (item && Number.isFinite(Number(item.addedAt))) ? Number(item.addedAt) : 0
      });
    }
    return out;
  }

  function readStoredMediaList(storageKey, initList, fallbackLabel) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw !== null) {
        return normalizeSavedMediaList(JSON.parse(raw), fallbackLabel);
      }
    } catch (e) {}
    return normalizeSavedMediaList(initList, fallbackLabel);
  }

  function mediaKindMeta(kind) {
    if (kind === 'video') {
      return {
        bucket: 'videos',
        storageKey: STORAGE_SAVED_VIDEOS,
        initListKey: 'savedVideos',
        activeStorageKey: STORAGE_CUSTOM_VIDEO,
        activeInitKey: 'customVideo',
        fallbackLabel: 'Custom Video'
      };
    }
    if (kind === 'audio') {
      return {
        bucket: 'audios',
        storageKey: STORAGE_TASK_VOICES,
        initListKey: 'taskVoices',
        activeStorageKey: '',
        activeInitKey: '',
        fallbackLabel: 'Task Voice'
      };
    }
    return {
      bucket: 'images',
      storageKey: STORAGE_SAVED_IMAGES,
      initListKey: 'savedImages',
      activeStorageKey: STORAGE_CUSTOM_WP,
      activeInitKey: 'customWp',
      fallbackLabel: 'Custom Image'
    };
  }

  function getMediaLibrary(kind, initOverride, activeCustomOverride) {
    const meta = mediaKindMeta(kind);
    const init = initOverride || window.__AGY_INITIAL_CONFIG__ || {};
    const stored = readStoredMediaList(meta.storageKey, init[meta.initListKey], meta.fallbackLabel);
    const serverMedia = window.__AGY_USER_MEDIA__;
    const hasServerList = Boolean(serverMedia && Array.isArray(serverMedia[meta.bucket]));
    const diskList = hasServerList ? normalizeSavedMediaList(serverMedia[meta.bucket], meta.fallbackLabel) : [];
    const byKey = new Map();
    if (hasServerList) {
      const diskByKey = new Map();
      diskList.forEach((it) => diskByKey.set(canonicalMediaKey(it.url), it));
      stored.forEach((it) => {
        const key = canonicalMediaKey(it.url);
        if (key.startsWith('user_media/')) {
          const diskMatch = diskByKey.get(key);
          if (diskMatch) {
            byKey.set(key, {
              url: diskMatch.url,
              name: it.name || diskMatch.name,
              addedAt: Math.max(it.addedAt || 0, diskMatch.addedAt || 0)
            });
          }
        } else {
          byKey.set(key, it);
        }
      });
      diskList.forEach((it) => {
        const key = canonicalMediaKey(it.url);
        if (!byKey.has(key)) byKey.set(key, it);
      });
    } else {
      stored.forEach((it) => byKey.set(canonicalMediaKey(it.url), it));
    }
    const activeUrl = activeCustomOverride !== undefined
      ? activeCustomOverride
      : (meta.activeStorageKey ? (localStorage.getItem(meta.activeStorageKey) ?? init[meta.activeInitKey] ?? '') : '');
    if (activeUrl) {
      const activeKey = canonicalMediaKey(activeUrl);
      if (activeKey && !byKey.has(activeKey)) {
        if (!hasServerList || !activeKey.startsWith('user_media/')) {
          byKey.set(activeKey, {
            url: activeUrl,
            name: deriveMediaName(activeUrl, meta.fallbackLabel),
            addedAt: Date.now()
          });
        }
      }
    }
    return Array.from(byKey.values()).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  }

  function upsertSavedMedia(kind, item) {
    if (!item || !item.url) return getMediaLibrary(kind);
    const meta = mediaKindMeta(kind);
    const current = getMediaLibrary(kind);
    const key = canonicalMediaKey(item.url);
    const filtered = current.filter((it) => canonicalMediaKey(it.url) !== key);
    const nextItem = {
      url: item.url,
      name: (item.name && String(item.name).trim()) || deriveMediaName(item.url, meta.fallbackLabel),
      addedAt: item.addedAt || Date.now()
    };
    const next = [nextItem, ...filtered];
    try {
      localStorage.setItem(meta.storageKey, JSON.stringify(next));
    } catch (e) {}
    if (window.__AGY_USER_MEDIA__ && key.startsWith('user_media/')) {
      const arr = Array.isArray(window.__AGY_USER_MEDIA__[meta.bucket]) ? window.__AGY_USER_MEDIA__[meta.bucket] : [];
      window.__AGY_USER_MEDIA__[meta.bucket] = [nextItem, ...arr.filter((it) => canonicalMediaKey(it.url) !== key)];
    }
    return next;
  }

  function removeSavedMediaFromStore(kind, url) {
    const meta = mediaKindMeta(kind);
    const key = canonicalMediaKey(url);
    const next = getMediaLibrary(kind).filter((it) => canonicalMediaKey(it.url) !== key);
    try {
      localStorage.setItem(meta.storageKey, JSON.stringify(next));
    } catch (e) {}
    if (window.__AGY_USER_MEDIA__ && Array.isArray(window.__AGY_USER_MEDIA__[meta.bucket])) {
      window.__AGY_USER_MEDIA__[meta.bucket] = window.__AGY_USER_MEDIA__[meta.bucket].filter((it) => canonicalMediaKey(it.url) !== key);
    }
    return next;
  }

  function normalizeGreetingLines(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const s = String(item || '').trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      out.push(s);
    }
    return out;
  }

  function readCustomGreetings(initOverride) {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_GREETINGS);
      if (raw !== null) {
        return normalizeGreetingLines(JSON.parse(raw));
      }
    } catch (e) {}
    const init = initOverride || window.__AGY_INITIAL_CONFIG__ || {};
    return normalizeGreetingLines(init.customGreetings);
  }

  function getState() {
    const init = window.__AGY_INITIAL_CONFIG__ || {};
    const defKey = getDefaultThemeKey();
    const rawTheme = localStorage.getItem(STORAGE_THEME) || init.themeName || defKey;
    const themeName = THEMES[rawTheme] ? rawTheme : defKey;
    const rawBubble = localStorage.getItem(STORAGE_BUBBLE) || init.bubbleName || themeName;
    const bubbleName = THEMES[rawBubble] ? rawBubble : themeName;
    const inputStyle = localStorage.getItem(STORAGE_INPUT) || init.inputStyle || 'sync';
    const dimming = parseInt(localStorage.getItem(STORAGE_DIMMING) || (init.dimming !== undefined ? init.dimming : '69'), 10);
    const wpEnabled = localStorage.getItem(STORAGE_WP_ENABLED) !== null
      ? localStorage.getItem(STORAGE_WP_ENABLED) !== 'false'
      : (init.wpEnabled !== undefined ? init.wpEnabled : true);
    const activeThObj = THEMES[themeName] || THEMES[defKey] || {};
    const storedMode = localStorage.getItem(STORAGE_WP_MODE);
    const wpMode = (storedMode === 'video' || storedMode === 'image')
      ? storedMode
      : ((init.wpMode === 'video' || init.wpMode === 'image') ? init.wpMode : (activeThObj.wallpaperVideo ? 'video' : 'image'));
    const rawCustomWp = localStorage.getItem(STORAGE_CUSTOM_WP);
    const customWp = rawCustomWp !== null ? rawCustomWp : (init.customWp || '');
    const rawCustomVid = localStorage.getItem(STORAGE_CUSTOM_VIDEO);
    const customVideo = rawCustomVid !== null ? rawCustomVid : (init.customVideo || '');
    const savedImages = getMediaLibrary('image', init, customWp);
    const savedVideos = getMediaLibrary('video', init, customVideo);
    const taskVoices = getMediaLibrary('audio', init, '');
    const taskVoiceEnabled = localStorage.getItem(STORAGE_TASK_VOICE_ENABLED) !== null
      ? localStorage.getItem(STORAGE_TASK_VOICE_ENABLED) !== 'false'
      : (init.taskVoiceEnabled !== undefined ? init.taskVoiceEnabled : true);
    const rawTaskVol = localStorage.getItem(STORAGE_TASK_VOICE_VOL) ?? init.taskVoiceVol;
    const taskVoiceVol = rawTaskVol !== undefined && rawTaskVol !== null && rawTaskVol !== ''
      ? Math.max(0, Math.min(100, parseInt(rawTaskVol, 10)))
      : 85;
    const syncPetVoice = localStorage.getItem(STORAGE_SYNC_PET_VOICE) !== null
      ? localStorage.getItem(STORAGE_SYNC_PET_VOICE) !== 'false'
      : (init.syncPetVoice !== undefined ? init.syncPetVoice !== false : true);
    let petVoiceOverrides = (init.petVoiceOverrides && typeof init.petVoiceOverrides === 'object') ? init.petVoiceOverrides : {};
    try {
      const rawPvo = localStorage.getItem(STORAGE_PET_VOICE_OVERRIDES);
      if (rawPvo) {
        const parsedPvo = JSON.parse(rawPvo);
        if (parsedPvo && typeof parsedPvo === 'object') petVoiceOverrides = parsedPvo;
      }
    } catch (_) {}
    const customGreetings = readCustomGreetings(init);
    const userAvatar = localStorage.getItem(STORAGE_USER_AVATAR) ?? init.userAvatar ?? '';
    const agentAvatar = localStorage.getItem(STORAGE_AGENT_AVATAR) ?? init.agentAvatar ?? '';
    const rawBlur = localStorage.getItem(STORAGE_GLASS_BLUR) ?? init.glassBlur;
    const glassBlur = rawBlur !== undefined && rawBlur !== null && rawBlur !== '' ? parseInt(rawBlur, 10) : 3;
    const rawAvSize = localStorage.getItem(STORAGE_AVATAR_SIZE) ?? init.avatarSize;
    const avatarSize = rawAvSize !== undefined && rawAvSize !== null && rawAvSize !== '' ? parseInt(rawAvSize, 10) : 32;
    const rawAvRad = localStorage.getItem(STORAGE_AVATAR_RADIUS) ?? init.avatarRadius;
    const avatarRadius = rawAvRad !== undefined && rawAvRad !== null && rawAvRad !== '' ? parseInt(rawAvRad, 10) : 50;
    const rawMode = localStorage.getItem(STORAGE_THEME_MODE) || localStorage.getItem('agy_theme_mode_v3') || init.themeMode || 'dynamic';
    const themeMode = rawMode === 'static' ? 'static' : 'dynamic';
    const soundMuted = localStorage.getItem(STORAGE_SOUND_MUTED) === 'true';
    const rawVol = localStorage.getItem(STORAGE_SOUND_VOLUME);
    const soundVolume = rawVol !== null ? Math.min(1, Math.max(0, parseFloat(rawVol))) : 0.38;
    const rawVoice = localStorage.getItem(STORAGE_VOICE_ENABLED);
    const voiceEnabled = rawVoice !== null
      ? rawVoice !== 'false'
      : (init.voiceEnabled !== undefined ? init.voiceEnabled : true);
    const rawIntro = localStorage.getItem(STORAGE_INTRO_ENABLED);
    const introEnabled = rawIntro !== null
      ? rawIntro !== 'false'
      : (init.introEnabled !== undefined ? init.introEnabled : true);
    const bootIntro = localStorage.getItem(STORAGE_BOOT_INTRO) !== null
      ? localStorage.getItem(STORAGE_BOOT_INTRO) !== 'false'
      : (init.bootIntro !== undefined ? Boolean(init.bootIntro) : false);
    const sketchReveal = localStorage.getItem(STORAGE_SKETCH_REVEAL) !== null
      ? localStorage.getItem(STORAGE_SKETCH_REVEAL) !== 'false'
      : (init.sketchReveal !== undefined ? init.sketchReveal : true);
    const tawaGreeting = localStorage.getItem(STORAGE_TAWA_GREETING) !== null
      ? localStorage.getItem(STORAGE_TAWA_GREETING) !== 'false'
      : (init.tawaGreeting !== undefined ? init.tawaGreeting : true);
    const rawPet = localStorage.getItem(STORAGE_PET_ENABLED);
    const petEnabled = rawPet !== null
      ? rawPet !== 'false'
      : (init.petEnabled !== undefined ? init.petEnabled : true);
    const rawPetChatDock = localStorage.getItem(STORAGE_PET_CHAT_DOCK);
    const petChatDocked = rawPetChatDock !== null
      ? rawPetChatDock !== 'false'
      : (init.petChatDocked !== undefined ? Boolean(init.petChatDocked) : true);
    return {
      themeName, bubbleName, inputStyle, dimming, wpEnabled, wpMode,
      customWp, customVideo, savedImages, savedVideos,
      taskVoices, taskVoiceEnabled, taskVoiceVol, syncPetVoice, petVoiceOverrides, customGreetings,
      userAvatar, agentAvatar, glassBlur, avatarSize, avatarRadius,
      themeMode, soundMuted, soundVolume, voiceEnabled, introEnabled,
      bootIntro, sketchReveal, tawaGreeting, petEnabled, petChatDocked
    };
  }

  // Downscale user/agent avatar uploads to 192x192 WebP once so theme_config.json stays tiny
  function compressAvatarFile(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const size = 192;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const natW = img.naturalWidth || size;
          const natH = img.naturalHeight || size;
          const side = Math.min(natW, natH);
          const sx = Math.max(0, Math.floor((natW - side) / 2));
          const sy = Math.max(0, Math.floor((natH - side) / 2));
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          const out = canvas.toDataURL('image/webp', 0.88);
          callback(out && out.startsWith('data:image/webp') ? out : canvas.toDataURL('image/png'));
        } catch (e) {
          callback(String(reader.result || ''));
        }
      };
      img.onerror = () => callback(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  // Retained as lightweight no-op: modern multi-zone glass uses pure OKLCH translucent layers (zero live blur, zero unused canvas encode)
  function syncPrebakedGlass() {
    const shell = document.querySelector('.agy-shell');
    if (shell) shell.style.removeProperty('--agy-l-glass-bg');
  }

  function buildHudRingSvg(packOrStyle, primary, secondary, size = 340) {
    const c1 = primary || '#38bdf8';
    const c2 = secondary || c1;
    const isPack = packOrStyle && typeof packOrStyle === 'object';
    const hudSvgInner = isPack ? (packOrStyle.hudSvgInner || '') : '';
    const hudRingStyle = isPack ? (packOrStyle.hudRingStyle || 'magic-circle') : packOrStyle;

    if (hudSvgInner) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:${c1};--agy-c1:${c1};--agy-c2:${c2};">${hudSvgInner}</svg>`;
    }
    if (hudRingStyle === 'none') return '';
    if (hudRingStyle === 'cyber-radar') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="100" cy="100" r="90" stroke="${c1}" stroke-width="1" stroke-dasharray="10 6" opacity="0.8"/>
        <circle cx="100" cy="100" r="70" stroke="${c2}" stroke-width="1.2" stroke-dasharray="28 12 4 12" opacity="0.85"/>
        <circle cx="100" cy="100" r="46" stroke="${c1}" stroke-width="0.9" opacity="0.6"/>
        <path d="M100 6 V24 M100 176 V194 M6 100 H24 M176 100 H194" stroke="${c1}" stroke-width="1.4"/>
        <path d="M100 100 L166 56" stroke="${c2}" stroke-width="1" opacity="0.75"/>
      </svg>`;
    }
    if (hudRingStyle === 'pixel-frame') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
        <rect x="18" y="18" width="164" height="164" stroke="${c1}" stroke-width="2" stroke-dasharray="12 8"/>
        <rect x="38" y="38" width="124" height="124" stroke="${c2}" stroke-width="1.5" stroke-dasharray="6 6"/>
        <rect x="76" y="76" width="48" height="48" stroke="${c1}" stroke-width="1.5"/>
        <rect x="96" y="10" width="8" height="8" fill="${c2}"/>
        <rect x="96" y="182" width="8" height="8" fill="${c2}"/>
      </svg>`;
    }
    if (hudRingStyle === 'minimal-arc') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="100" cy="100" r="88" stroke="${c1}" stroke-width="0.9" stroke-dasharray="90 190" stroke-linecap="round" opacity="0.85"/>
        <circle cx="100" cy="100" r="68" stroke="${c2}" stroke-width="0.8" stroke-dasharray="55 160" stroke-linecap="round" opacity="0.65"/>
      </svg>`;
    }
    if (hudRingStyle === 'orbital-halo') {
      return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="100" cy="100" r="88" stroke="${c1}" stroke-width="1" opacity="0.75"/>
        <ellipse cx="100" cy="100" rx="92" ry="38" transform="rotate(-24 100 100)" stroke="${c2}" stroke-width="1.1" stroke-dasharray="14 6" opacity="0.85"/>
        <ellipse cx="100" cy="100" rx="92" ry="38" transform="rotate(24 100 100)" stroke="${c1}" stroke-width="0.9" opacity="0.55"/>
        <circle cx="164" cy="38" r="3.5" fill="${c2}"/>
        <circle cx="36" cy="162" r="2.5" fill="${c1}"/>
      </svg>`;
    }
    // magic-circle (default)
    return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="100" cy="100" r="90" stroke="${c1}" stroke-width="1.2" opacity="0.85"/>
      <circle cx="100" cy="100" r="78" stroke="${c2}" stroke-width="0.9" stroke-dasharray="4 4" opacity="0.75"/>
      <polygon points="100,16 172,142 28,142" stroke="${c1}" stroke-width="1" opacity="0.7"/>
      <polygon points="100,184 172,58 28,58" stroke="${c2}" stroke-width="1" opacity="0.7"/>
      <circle cx="100" cy="100" r="36" stroke="${c1}" stroke-width="1" opacity="0.65"/>
    </svg>`;
  }

  function resolveParticleMotionAnim(motion, fallbackStyle) {
    if (motion === 'fall') return 'agyParticleFall';
    if (motion === 'rise') return 'agyParticleRise';
    if (motion === 'float') return 'agyParticleFloat';
    if (motion === 'orbit') return 'agyParticleOrbit';
    if (motion === 'pulse') return 'agyParticlePulse';
    if (motion === 'drift') return 'agyParticleDrift';
    if (fallbackStyle === 'embers' || fallbackStyle === 'sparks') return 'agyParticleRise';
    if (fallbackStyle === 'petals' || fallbackStyle === 'leaves') return 'agyParticleDrift';
    if (fallbackStyle === 'stars' || fallbackStyle === 'grid-dots') return 'agyParticleTwinkle';
    return 'agyParticleFloat';
  }

  function getBuiltinParticleSvgInner(shapeKey) {
    const s = String(shapeKey || '').toLowerCase();
    if (s === 'diamond' || s === 'crystal' || s === 'crystals') {
      return '<polygon points="12,2 21,12 12,22 3,12"/>';
    }
    if (s === 'petal' || s === 'petals') {
      return '<path d="M12 2 C17 6 19 13 12 22 C5 13 7 6 12 2 Z"/>';
    }
    if (s === 'leaf' || s === 'leaves') {
      return '<path d="M4 20 C4 10 10 4 20 4 C20 14 14 20 4 20 Z"/>';
    }
    if (s === 'spark' || s === 'sparks') {
      return '<polygon points="12,1 14.2,9.8 23,12 14.2,14.2 12,23 9.8,14.2 1,12 9.8,9.8"/>';
    }
    if (s === 'hex' || s === 'hexagon') {
      return '<polygon points="12,2 20.6,7 20.6,17 12,22 3.4,17 3.4,7"/>';
    }
    if (s === 'ring' || s === 'rings') {
      return '<circle cx="12" cy="12" r="7" fill="none" stroke-width="2.2"/>';
    }
    if (s === 'grid-dots' || s === 'square' || s === 'pixel') {
      return '<rect x="6" y="6" width="12" height="12" rx="1"/>';
    }
    if (s === 'feather') {
      return '<path d="M19 3 C12 4 7 9 5 19 C9 17 14 14 19 3 Z"/>';
    }
    if (s === 'snowflake') {
      return '<path d="M12 2 V22 M2 12 H22 M5 5 L19 19 M19 5 L5 19" fill="none" stroke-width="1.8" stroke-linecap="round"/>';
    }
    if (s === 'ember' || s === 'embers' || s === 'orb' || s === 'orbs') {
      return '<circle cx="12" cy="12" r="5"/>';
    }
    // stars / default
    return '<polygon points="12,2 14.6,8.8 22,9.3 16.3,14 18,21 12,17.3 6,21 7.7,14 2,9.3 9.4,8.8"/>';
  }

  function resolveVfxMotionRule(theme, pack) {
    const vfx = (theme && theme.vfxSpec && typeof theme.vfxSpec === 'object') ? theme.vfxSpec : {};
    const mr = vfx.motionRules;
    const raw = (mr && typeof mr === 'object')
      ? String(mr.budget || mr.mode || '').toLowerCase().trim()
      : String(mr || vfx.motion || '').toLowerCase().trim();
    if (raw === 'calm' || raw === 'atmospheric' || raw === 'kinetic') return raw;
    if (pack && pack.particleCount === 0) return 'calm';
    return 'atmospheric';
  }

  function buildParticlesHtml(pack, primary, secondary, motionRule, theme) {
    if (motionRule === 'calm') return '';
    const pStyle = pack.particleStyle || 'stars';
    const pShape = pack.particleShape || pStyle;
    if (pStyle === 'none' || pShape === 'none') return '';
    const mr = (theme && theme.vfxSpec && typeof theme.vfxSpec.motionRules === 'object') ? theme.vfxSpec.motionRules : {};
    const defaultCount = motionRule === 'kinetic' ? 8 : 6;
    const count = Number.isFinite(Number(mr.particleCount)) ? Math.min(10, Math.max(0, Math.round(Number(mr.particleCount)))) : defaultCount;
    if (count <= 0) return '';
    const opacity = Number.isFinite(Number(mr.particleOpacity)) ? Math.min(0.45, Math.max(0.12, Number(mr.particleOpacity))) : 0.28;
    const c1 = primary || '#38bdf8';
    const c2 = secondary || c1;
    const animName = resolveParticleMotionAnim(pack.particleMotion, pStyle);
    const svgInner = pack.particleSvgInner || getBuiltinParticleSvgInner(pShape);
    let out = '';
    for (let i = 0; i < count; i++) {
      const left = ((i * 19 + 9) % 88) + 6;
      const top = ((i * 29 + 13) % 82) + 8;
      const dur = 10.5 + (i % 4) * 2.4;
      const delay = -((i * 1.7) % 9).toFixed(1);
      const color = i % 2 === 0 ? c1 : c2;
      const sz = 6 + (i % 5);
      out += `<span class="agy-fx-particle" style="position:absolute;left:${left}%;top:${top}%;width:${sz}px;height:${sz}px;color:${color};opacity:${opacity};will-change:transform,opacity;animation:${animName} ${dur}s ease-in-out ${delay}s infinite;"><svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="currentColor" stroke="currentColor" stroke-width="1" style="display:block;overflow:visible;">${svgInner}</svg></span>`;
    }
    return out;
  }

  function syncDynamicFxLayer(isDynamic, theme) {
    const existing = document.getElementById('agy-dynamic-fx-layer');
    if (!isDynamic) {
      if (existing) existing.remove();
      return;
    }
    const pack = resolveDynamicPack(theme);
    const motionRule = resolveVfxMotionRule(theme, pack);
    if (motionRule === 'calm') {
      if (existing) existing.remove();
      return;
    }
    const primary = (theme && theme.primary) || '#38bdf8';
    const secondary = (theme && theme.secondary) || primary;
    const packKey = `${pack.archetype}|${motionRule}|${pack.particleStyle}|${pack.particleShape}|${pack.particleMotion}|${pack.particleSvgInner.length}|${primary}|${secondary}`;
    let layer = existing;
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'agy-dynamic-fx-layer';
      layer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(layer);
    }
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden;';
    if (layer.dataset.packKey !== packKey) {
      layer.dataset.packKey = packKey;
      layer.innerHTML = buildParticlesHtml(pack, primary, secondary, motionRule, theme);
    }
  }

  function detectAntigravityPetState() {
    const shell = findActiveShell();
    const root = shell || document;
    if (root.querySelector('[data-testid="status-task-running"], [data-testid="input-cancel-button"], [data-testid="status-loading-spinner"], button[aria-label="Stop execution"], button[aria-label="Cancel Task"]')) {
      return 'running';
    }
    if (root.querySelector('[data-testid="approve-button"], [data-testid="confirm-button"], button[aria-label*="Approve" i], button[aria-label*="Allow" i]')) {
      return 'waiting';
    }
    if (root.querySelector('[data-testid="error-message"], [data-status="error"], .text-destructive[role="alert"]')) {
      return 'failed';
    }
    return 'idle';
  }

  function getPetPillStatusMeta(statusState) {
    if (statusState === 'running') return { label: 'Thinking', tone: 'running' };
    if (statusState === 'waiting') return { label: 'Needs input', tone: 'waiting' };
    if (statusState === 'failed') return { label: 'Error', tone: 'failed' };
    const shell = findActiveShell() || document;
    const hasReply = Boolean(shell.querySelector('[data-testid="agent-response"]'));
    return hasReply ? { label: 'Ready', tone: 'ready' } : { label: 'Idle', tone: 'idle' };
  }

  function isAiTaskRunning() {
    return detectAntigravityPetState() === 'running';
  }

  function getActiveThemeRecord(stOverride) {
    const st = stOverride || getStateSafe();
    const customMap = loadCustomThemes();
    const rawCustom = customMap && customMap[st.themeName];
    const base = THEMES[st.themeName] || BUILTIN_THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
    return (rawCustom && typeof rawCustom === 'object') ? { ...base, ...rawCustom } : base;
  }

  function getActiveBrandTitle(stOverride, thOverride) {
    const st = stOverride || getStateSafe();
    const th = thOverride || getActiveThemeRecord(st);
    const workId = (th.workIdentity && typeof th.workIdentity === 'object') ? th.workIdentity : {};
    return String(
      th.brandTitle ||
      workId.brandTitle ||
      workId.franchise ||
      st.themeName ||
      th.name ||
      ''
    ).trim();
  }

  function resolveThemeBrandSvg(theme) {
    const t = theme || {};
    const pack = resolveDynamicPack(t);
    const ui = (pack && pack.uiDesign) || t.uiDesign || {};
    const workId = (t.workIdentity && typeof t.workIdentity === 'object') ? t.workIdentity : (pack.workIdentity || {});
    const packWorkId = (pack && pack.workIdentity && typeof pack.workIdentity === 'object') ? pack.workIdentity : {};
    const candidates = [
      workId.sigilSvgInner,
      packWorkId.sigilSvgInner,
      ui.emblemSvgInner,
      t.emblemSvgInner,
      pack.hudSvgInner
    ];
    for (let i = 0; i < candidates.length; i++) {
      const raw = candidates[i];
      if (typeof raw !== 'string' || !raw.trim()) continue;
      let viewBox = '0 0 24 24';
      let body = raw.trim();
      const svgMatch = body.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>$/i);
      if (svgMatch) {
        const vbMatch = svgMatch[1].match(/\bviewBox\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
        if (vbMatch) {
          const cand = (vbMatch[1] || vbMatch[2] || '').trim();
          if (/^-?\d+(?:\.\d+)?(?:\s+|,)+-?\d+(?:\.\d+)?(?:\s+|,)+\d+(?:\.\d+)?(?:\s+|,)+\d+(?:\.\d+)?$/.test(cand)) {
            viewBox = cand.replace(/,/g, ' ');
          }
        }
        body = svgMatch[2];
      }
      const cleaned = sanitizeSvgFragment(body);
      if (/<(path|circle|ellipse|rect|polygon|polyline|line)\b/i.test(cleaned)) {
        return { viewBox, inner: cleaned };
      }
    }
    return {
      viewBox: '0 0 24 24',
      inner: DEFAULT_BRAND_SIGIL_INNER
    };
  }

  function replaceBrandAttr(el, attrName, datasetKey, brandTitle) {
    if (!el) return;
    const origSaved = el.dataset[datasetKey];
    const current = el.getAttribute(attrName) || '';
    if (!origSaved && !/antigravity/i.test(current)) return;
    const orig = origSaved || current;
    if (!origSaved) el.dataset[datasetKey] = orig;
    const nextVal = brandTitle ? orig.replace(/antigravity/gi, brandTitle) : orig;
    if (current !== nextVal) el.setAttribute(attrName, nextVal);
  }

  function replaceBrandTextNodes(root, brandTitle) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      if (parent.closest('script, style, svg, code, pre')) continue;
      const saved = parent.dataset.agyOrigBrand;
      const curVal = node.nodeValue || '';
      if (!saved && !/antigravity/i.test(curVal)) continue;
      const orig = saved || curVal;
      if (!saved) parent.dataset.agyOrigBrand = orig;
      const nextVal = brandTitle ? orig.replace(/antigravity/gi, brandTitle) : orig;
      if (curVal !== nextVal) node.nodeValue = nextVal;
    }
  }

  function syncBrandIdentityText(stOverride) {
    const st = stOverride || getStateSafe();
    const th = getActiveThemeRecord(st);
    const brandTitle = getActiveBrandTitle(st, th);
    if (!brandTitle) return;
    const shell = findActiveShell() || document.querySelector('.agy-shell') || document;

    const menuItems = shell.querySelectorAll('[data-testid="title-menu-bar-item"]');
    menuItems.forEach((btn) => {
      replaceBrandTextNodes(btn, brandTitle);
      replaceBrandAttr(btn, 'title', 'agyOrigBrandTitle', brandTitle);
      replaceBrandAttr(btn, 'aria-label', 'agyOrigBrandAria', brandTitle);
    });

    const brandEls = document.querySelectorAll('[data-testid="brand"]');
    brandEls.forEach((el) => {
      replaceBrandTextNodes(el, brandTitle);
      replaceBrandAttr(el, 'title', 'agyOrigBrandTitle', brandTitle);
      replaceBrandAttr(el, 'aria-label', 'agyOrigBrandAria', brandTitle);
    });

    const appBtn = shell.querySelector('[data-testid="app-icon-new-conversation-button"]')
      || document.querySelector('[data-testid="app-icon-new-conversation-button"]');
    if (appBtn) {
      replaceBrandAttr(appBtn, 'title', 'agyOrigBrandTitle', brandTitle);
      replaceBrandAttr(appBtn, 'aria-label', 'agyOrigBrandAria', brandTitle);
    }

    const modalHeader = document.getElementById('agy-custom-theme-modal-header');
    if (modalHeader) {
      const titleSpan = document.getElementById('agy-studio-modal-title') || modalHeader.querySelector('span');
      if (titleSpan) {
        if (!titleSpan.dataset.agyOrigBrand) {
          titleSpan.dataset.agyOrigBrand = titleSpan.textContent || 'Theme Studio';
        }
        const desired = `${brandTitle} · Theme Studio`;
        if (titleSpan.textContent !== desired) titleSpan.textContent = desired;
      }
    }

    document.querySelectorAll('[data-base-ui-portal] [role="tooltip"], .agy-shell [role="tooltip"], [role="dialog"] header, .settings-modal-container header').forEach((el) => {
      replaceBrandTextNodes(el, brandTitle);
    });

    const curDocTitle = String(document.title || '');
    const prevBrand = window.__AGY_LAST_BRAND_TITLE__ || '';
    if (/^\s*antigravity\s*$/i.test(curDocTitle)) {
      document.title = brandTitle;
      window.__AGY_LAST_BRAND_TITLE__ = brandTitle;
    } else if (/\s-\sAntigravity$/i.test(curDocTitle)) {
      document.title = curDocTitle.replace(/\s-\sAntigravity$/i, ` - ${brandTitle}`);
      window.__AGY_LAST_BRAND_TITLE__ = brandTitle;
    } else if (prevBrand && prevBrand !== brandTitle && curDocTitle.endsWith(` - ${prevBrand}`)) {
      document.title = curDocTitle.slice(0, curDocTitle.length - prevBrand.length) + brandTitle;
      window.__AGY_LAST_BRAND_TITLE__ = brandTitle;
    }
  }

  function syncCustomBrandLogo(stOverride) {
    const st = stOverride || getStateSafe();
    const shell = findActiveShell() || document.querySelector('.agy-shell') || document;
    const th = getActiveThemeRecord(st);
    const primary = th.primary || '#38bdf8';
    const secondary = th.secondary || primary;
    const brandLogoUrl = (typeof th.brandLogoUrl === 'string' && th.brandLogoUrl.trim())
      ? resolveMediaUrl(th.brandLogoUrl.trim())
      : '';
    const svgSpec = resolveThemeBrandSvg(th);
    const brandKey = `${st.themeName}|${primary}|${secondary}|${brandLogoUrl}|${svgSpec.viewBox}|${svgSpec.inner.length}`;

    const appBtn = shell.querySelector('[data-testid="app-icon-new-conversation-button"]')
      || document.querySelector('[data-testid="app-icon-new-conversation-button"]');
    if (appBtn) {
      let logoSpan = appBtn.querySelector('#agy-custom-brand-logo');
      if (!logoSpan) {
        logoSpan = document.createElement('span');
        logoSpan.id = 'agy-custom-brand-logo';
        logoSpan.setAttribute('aria-hidden', 'true');
        appBtn.appendChild(logoSpan);
      }
      if (logoSpan.dataset.agyBrandKey !== brandKey) {
        logoSpan.dataset.agyBrandKey = brandKey;
        const svgMarkup = `<svg id="agy-custom-brand-svg" viewBox="${escHtml(svgSpec.viewBox)}" width="20" height="20" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:${escHtml(primary)};--agy-c1:${escHtml(primary)};--agy-c2:${escHtml(secondary)};"><defs><linearGradient id="agyBrandGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escHtml(primary)}"/><stop offset="100%" stop-color="${escHtml(secondary)}"/></linearGradient></defs>${svgSpec.inner}</svg>`;
        if (brandLogoUrl) {
          logoSpan.innerHTML = `<img id="agy-custom-brand-img" src="${escHtml(brandLogoUrl)}" alt="" style="width:20px;height:20px;object-fit:contain;border-radius:4px;display:block;pointer-events:none;" />`;
          const imgEl = logoSpan.querySelector('#agy-custom-brand-img');
          if (imgEl) {
            imgEl.addEventListener('error', () => {
              if (logoSpan.isConnected) logoSpan.innerHTML = svgMarkup;
            }, { once: true });
          }
        } else {
          logoSpan.innerHTML = svgMarkup;
        }
      }
    }

    syncBrandIdentityText(st);
    syncDynamicAppIcon(st, th, brandKey, primary, secondary, brandLogoUrl, svgSpec);

    const activeShell = findActiveShell();
    const existingWatermark = document.getElementById('agy-bg-emblem-watermark');
    const hasHole = document.body.getAttribute('data-has-browser-hole') === 'true';
    if (!activeShell || st.themeMode !== 'dynamic' || !st.wpEnabled || hasHole) {
      if (existingWatermark) existingWatermark.remove();
      return;
    }
    let wm = existingWatermark;
    if (!wm || wm.parentElement !== activeShell) {
      if (wm) wm.remove();
      wm = document.createElement('div');
      wm.id = 'agy-bg-emblem-watermark';
      wm.setAttribute('aria-hidden', 'true');
      activeShell.appendChild(wm);
    }
    wm.style.position = 'absolute';
    wm.style.flex = 'none';
    wm.style.pointerEvents = 'none';
    if (wm.dataset.agyBrandKey !== brandKey) {
      wm.dataset.agyBrandKey = brandKey;
      const wmSvg = `<svg viewBox="${escHtml(svgSpec.viewBox)}" width="220" height="220" fill="none" xmlns="http://www.w3.org/2000/svg" style="color:${escHtml(primary)};--agy-c1:${escHtml(primary)};--agy-c2:${escHtml(secondary)};"><defs><linearGradient id="agyWatermarkGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escHtml(primary)}"/><stop offset="100%" stop-color="${escHtml(secondary)}"/></linearGradient></defs>${svgSpec.inner}</svg>`;
      if (brandLogoUrl) {
        wm.innerHTML = `<img src="${escHtml(brandLogoUrl)}" alt="" style="width:200px;height:200px;object-fit:contain;display:block;pointer-events:none;" />`;
        const wmImg = wm.querySelector('img');
        if (wmImg) {
          wmImg.addEventListener('error', () => {
            if (wm.isConnected) wm.innerHTML = wmSvg;
          }, { once: true });
        }
      } else {
        wm.innerHTML = wmSvg;
      }
    }
  }

  let __agyLastFaviconBrandKey = '';
  let __agyLastSentAppIconKey = '';
  let __agyFaviconRenderToken = 0;

  function setDynamicFaviconHref(href) {
    if (!href || !document.head) return;
    const links = Array.from(document.querySelectorAll('link[rel*="icon"]'));
    let customLink = document.getElementById('agy-dynamic-favicon');
    for (const el of links) {
      if (el.id === 'agy-dynamic-favicon') continue;
      if (el.dataset.agyOrigHref === undefined) {
        el.dataset.agyOrigHref = el.getAttribute('href') || '';
        el.dataset.agyOrigType = el.getAttribute('type') || '';
      }
      el.setAttribute('href', href);
      el.setAttribute('type', href.startsWith('data:image/png') ? 'image/png' : 'image/svg+xml');
    }
    if (!customLink) {
      customLink = document.createElement('link');
      customLink.id = 'agy-dynamic-favicon';
      customLink.rel = 'icon';
      document.head.appendChild(customLink);
    }
    customLink.type = href.startsWith('data:image/png') ? 'image/png' : 'image/svg+xml';
    customLink.href = href;
  }

  function restoreDynamicFavicon() {
    __agyLastFaviconBrandKey = '';
    __agyLastSentAppIconKey = '';
    __agyFaviconRenderToken += 1;
    const customLink = document.getElementById('agy-dynamic-favicon');
    if (customLink) customLink.remove();
    document.querySelectorAll('link[rel*="icon"]').forEach((el) => {
      if (el.dataset.agyOrigHref !== undefined) {
        if (el.dataset.agyOrigHref) el.setAttribute('href', el.dataset.agyOrigHref);
        else el.removeAttribute('href');
        if (el.dataset.agyOrigType) el.setAttribute('type', el.dataset.agyOrigType);
        else el.removeAttribute('type');
        delete el.dataset.agyOrigHref;
        delete el.dataset.agyOrigType;
      }
    });
  }

  function buildStandaloneBrandSvgMarkup(svgSpec, primary, secondary, bgHex, includeBadgeFrame) {
    const resolvedInner = String(svgSpec && svgSpec.inner ? svgSpec.inner : '')
      .replace(/var\(--agy-c1(?:\s*,[^)]+)?\)/g, primary)
      .replace(/var\(--agy-c2(?:\s*,[^)]+)?\)/g, secondary);
    const vbParts = String((svgSpec && svgSpec.viewBox) || '0 0 24 24').trim().split(/\s+/).map(Number);
    const vx = Number.isFinite(vbParts[0]) ? vbParts[0] : 0;
    const vy = Number.isFinite(vbParts[1]) ? vbParts[1] : 0;
    const vw = Number.isFinite(vbParts[2]) && vbParts[2] > 0 ? vbParts[2] : 24;
    const vh = Number.isFinite(vbParts[3]) && vbParts[3] > 0 ? vbParts[3] : 24;
    const defs = `<defs><linearGradient id="agyBrandGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escHtml(primary)}"/><stop offset="100%" stop-color="${escHtml(secondary)}"/></linearGradient><linearGradient id="agyIconBg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0a0e17"/><stop offset="100%" stop-color="${escHtml(bgHex || '#111827')}"/></linearGradient></defs>`;
    if (!includeBadgeFrame) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="96" height="96" fill="none" color="${escHtml(primary)}">${defs}${resolvedInner}</svg>`;
    }
    const targetSize = 76;
    const scale = targetSize / Math.max(vw, vh);
    const tx = 64 - (vx + vw / 2) * scale;
    const ty = 64 - (vy + vh / 2) * scale;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" fill="none" color="${escHtml(primary)}">${defs}<rect x="4" y="4" width="120" height="120" rx="28" fill="url(#agyIconBg)" stroke="url(#agyBrandGrad)" stroke-width="5"/><circle cx="34" cy="30" r="34" fill="${escHtml(primary)}" opacity="0.16"/><g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(4)})">${resolvedInner}</g></svg>`;
  }

  function syncDynamicAppIcon(st, th, brandKey, primary, secondary, brandLogoUrl, svgSpec) {
    if (!st) {
      restoreDynamicFavicon();
      return;
    }
    let bgHex = (th && typeof th.bg === 'string' && /^#[0-9a-fA-F]{6}$/.test(th.bg.trim())) ? th.bg.trim() : '';
    if (!bgHex && th && typeof th.overlayRgb === 'string') {
      const pts = th.overlayRgb.split(',').map((n) => parseInt(n.trim(), 10));
      if (pts.length === 3 && pts.every((n) => Number.isFinite(n))) {
        bgHex = '#' + pts.map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('');
      }
    }
    if (!bgHex) bgHex = '#0a1c56';
    const iconKey = `${brandKey}|${bgHex}|${st.themeMode || 'dynamic'}`;
    if (__agyLastFaviconBrandKey === iconKey && __agyLastSentAppIconKey === iconKey) {
      return;
    }
    __agyLastFaviconBrandKey = iconKey;
    const renderToken = ++__agyFaviconRenderToken;

    const badgeSvg = buildStandaloneBrandSvgMarkup(svgSpec, primary, secondary, bgHex, true);
    const fallbackSvgHref = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(badgeSvg)}`;
    setDynamicFaviconHref(fallbackSvgHref);

    const drawCanvasIcon = (imgEl, isCustomLogo) => {
      if (renderToken !== __agyFaviconRenderToken) return;
      try {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const r = 28;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(4 + r, 4);
        ctx.arcTo(124, 4, 124, 124, r);
        ctx.arcTo(124, 124, 4, 124, r);
        ctx.arcTo(4, 124, 4, 4, r);
        ctx.arcTo(4, 4, 124, 4, r);
        ctx.closePath();
        const bgGrad = ctx.createLinearGradient(0, 0, size, size);
        bgGrad.addColorStop(0, '#070a12');
        bgGrad.addColorStop(1, bgHex);
        ctx.fillStyle = bgGrad;
        ctx.fill();

        const toCanvasRgba = (hex, a) => {
          const clean = String(hex || '').replace('#', '');
          const norm = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
          const rv = parseInt(norm.slice(0, 2), 16) || 56;
          const gv = parseInt(norm.slice(2, 4), 16) || 189;
          const bv = parseInt(norm.slice(4, 6), 16) || 248;
          return `rgba(${rv},${gv},${bv},${a})`;
        };

        const glow = ctx.createRadialGradient(34, 30, 4, 34, 30, 74);
        glow.addColorStop(0, toCanvasRgba(primary, 0.36));
        glow.addColorStop(1, toCanvasRgba(primary, 0));
        ctx.fillStyle = glow;
        ctx.fill();
        ctx.clip();

        if (imgEl && imgEl.naturalWidth > 0) {
          const pad = isCustomLogo ? 18 : 20;
          const maxBox = size - pad * 2;
          const ratio = Math.min(maxBox / imgEl.naturalWidth, maxBox / imgEl.naturalHeight);
          const dw = imgEl.naturalWidth * ratio;
          const dh = imgEl.naturalHeight * ratio;
          const dx = (size - dw) / 2;
          const dy = (size - dh) / 2;
          ctx.drawImage(imgEl, dx, dy, dw, dh);
        }
        ctx.restore();

        ctx.beginPath();
        ctx.moveTo(4 + r, 4);
        ctx.arcTo(124, 4, 124, 124, r);
        ctx.arcTo(124, 124, 4, 124, r);
        ctx.arcTo(4, 124, 4, 4, r);
        ctx.arcTo(4, 4, 124, 4, r);
        ctx.closePath();
        const rimGrad = ctx.createLinearGradient(0, 0, size, size);
        rimGrad.addColorStop(0, primary);
        rimGrad.addColorStop(1, secondary);
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 5;
        ctx.stroke();

        const pngDataUrl = canvas.toDataURL('image/png');
        if (pngDataUrl && pngDataUrl.startsWith('data:image/png;base64,')) {
          if (isCustomLogo) setDynamicFaviconHref(pngDataUrl);
          if (__agyLastSentAppIconKey !== iconKey && typeof window.agyUpdateAppIcon === 'function') {
            __agyLastSentAppIconKey = iconKey;
            try {
              window.agyUpdateAppIcon(JSON.stringify({ key: iconKey, themeName: st.themeName || '', pngDataUrl }));
            } catch (_) {}
          }
        }
      } catch (_) {}
    };

    const renderSvgToCanvas = () => {
      const iconSvg = buildStandaloneBrandSvgMarkup(svgSpec, primary, secondary, bgHex, false);
      const svgImg = new Image();
      svgImg.onload = () => drawCanvasIcon(svgImg, false);
      svgImg.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg)}`;
    };

    if (brandLogoUrl) {
      const logoImg = new Image();
      logoImg.crossOrigin = 'anonymous';
      logoImg.onload = () => {
        try {
          drawCanvasIcon(logoImg, true);
        } catch (_) {
          renderSvgToCanvas();
        }
      };
      logoImg.onerror = () => renderSvgToCanvas();
      logoImg.src = brandLogoUrl;
    } else {
      renderSvgToCanvas();
    }
  }

  function findVisibleConversationView(shell) {
    if (!shell) return null;
    const views = shell.querySelectorAll('[data-testid="conversation-view"]');
    for (let i = 0; i < views.length; i++) {
      const cv = views[i];
      if (cv.closest('[data-side-panel-open]')) continue;
      const cs = getComputedStyle(cv);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = cv.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) return cv;
    }
    for (let i = 0; i < views.length; i++) {
      const cv = views[i];
      const r = cv.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) return cv;
    }
    return views[0] || null;
  }

  function syncComposerHost(stOverride) {
    const shell = findActiveShell() || document.querySelector('.agy-shell');
    if (!shell) return;
    const st = stOverride || getStateSafe();
    const shouldDock = st.themeMode === 'dynamic' && st.petEnabled !== false && st.petChatDocked !== false;
    shell.classList.toggle('agy-pet-chat-docked', shouldDock);
    shell.dataset.agyAgentRunning = isAiTaskRunning() ? '1' : '0';

    const visibleConv = findVisibleConversationView(shell);
    const activeComposers = new Set();
    const activeWraps = new Set();

    const targetRoot = visibleConv || shell;
    const composers = targetRoot.querySelectorAll('.surface-composer');
    composers.forEach((comp) => {
      const compConv = comp.closest('[data-testid="conversation-view"]');
      if (visibleConv && compConv !== visibleConv) return;
      if (comp.closest('[data-side-panel-open]')) return;
      activeComposers.add(comp);
      if (comp.getAttribute('data-agy-composer-host') !== '1') {
        comp.setAttribute('data-agy-composer-host', '1');
      }
      const convView = compConv;
      let wrap = null;
      let cur = comp.parentElement;
      while (cur && cur !== shell) {
        if (cur.classList && cur.classList.contains('px-4') && cur.classList.contains('pb-4')) {
          wrap = cur;
          break;
        }
        cur = cur.parentElement;
      }
      if (!wrap && convView) {
        cur = comp;
        while (cur && cur.parentElement && cur.parentElement !== convView) {
          cur = cur.parentElement;
        }
        if (cur && cur.parentElement === convView) {
          wrap = cur;
        }
      }
      if (!wrap) {
        const box = comp.closest('[data-testid="agent-input-box"]');
        wrap = (box && box.parentElement && box.parentElement !== shell) ? box.parentElement : (box || comp.parentElement);
      }
      if (wrap) {
        activeWraps.add(wrap);
        if (wrap.getAttribute('data-agy-composer-wrap') !== '1') {
          wrap.setAttribute('data-agy-composer-wrap', '1');
        }
      }
    });

    shell.querySelectorAll('.surface-composer[data-agy-composer-host="1"]').forEach((el) => {
      if (!activeComposers.has(el)) el.removeAttribute('data-agy-composer-host');
    });
    shell.querySelectorAll('[data-agy-composer-wrap="1"]').forEach((el) => {
      if (!activeWraps.has(el)) el.removeAttribute('data-agy-composer-wrap');
    });

    if (!shouldDock) {
      delete shell.dataset.agyPetChatOpen;
      delete document.body.dataset.agyPetChatOpen;
      shell.style.removeProperty('--agy-pet-comp-left');
      shell.style.removeProperty('--agy-pet-comp-top');
      shell.style.removeProperty('--agy-pet-comp-w');
      const oldClose = document.getElementById('agy-pet-composer-close');
      if (oldClose) oldClose.remove();
    } else if (window.__AGY_BETTER_PET_CTRL__ && typeof window.__AGY_BETTER_PET_CTRL__.syncComposerAnchor === 'function') {
      window.__AGY_BETTER_PET_CTRL__.syncComposerAnchor();
    }
  }

  function readCollapseFlag(key) {
    try { return localStorage.getItem(key) === '1'; } catch (_) { return false; }
  }

  function writeCollapseFlag(key, val) {
    try { localStorage.setItem(key, val ? '1' : '0'); } catch (_) {}
  }

  function syncLayoutCollapsers(stOverride) {
    const st = stOverride || getStateSafe();
    const shell = findActiveShell() || document.querySelector('.agy-shell');
    if (!shell) {
      ['agy-collapse-left-btn', 'agy-collapse-right-btn', 'agy-collapse-topbar-btn'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.remove();
      });
      return;
    }

    // 1. Tag real outer wrappers
    const sidebarSplit = shell.querySelector('[data-testid="sidebar-split"]');
    const sidebarNav = shell.querySelector('[role="navigation"][aria-label="Sidebar"]');
    let leftCol = null;
    if (sidebarSplit && sidebarNav) {
      let cur = sidebarNav;
      while (cur && cur.parentElement && cur.parentElement !== sidebarSplit) {
        cur = cur.parentElement;
      }
      if (cur && cur.parentElement === sidebarSplit) leftCol = cur;
    }
    shell.querySelectorAll('[data-agy-left-col="1"]').forEach((el) => {
      if (el !== leftCol) el.removeAttribute('data-agy-left-col');
    });
    if (leftCol && leftCol.getAttribute('data-agy-left-col') !== '1') {
      leftCol.setAttribute('data-agy-left-col', '1');
    }

    const auxSplit = shell.querySelector('[data-testid="aux-pane-split"]');
    const sideOpenEl = shell.querySelector('[data-side-panel-open="true"]') || shell.querySelector('[data-side-panel-body]');
    let rightCol = null;
    if (auxSplit && sideOpenEl) {
      let cur = sideOpenEl;
      while (cur && cur.parentElement && cur.parentElement !== auxSplit) {
        cur = cur.parentElement;
      }
      if (cur && cur.parentElement === auxSplit) rightCol = cur;
    } else if (!auxSplit) {
      rightCol = sideOpenEl || shell.querySelector('[data-side-panel-docked]');
    }
    shell.querySelectorAll('[data-agy-right-col="1"]').forEach((el) => {
      if (el !== rightCol) el.removeAttribute('data-agy-right-col');
    });
    if (rightCol && rightCol.getAttribute('data-agy-right-col') !== '1') {
      rightCol.setAttribute('data-agy-right-col', '1');
    }

    const menuBar = shell.querySelector('[data-testid="title-menu-bar"]');
    let topBarRow = null;
    if (menuBar) {
      let cur = menuBar;
      while (cur && cur.parentElement && cur.parentElement !== shell) {
        cur = cur.parentElement;
      }
      if (cur && cur.parentElement === shell) topBarRow = cur;
    }
    shell.querySelectorAll('[data-agy-top-menubar="1"]').forEach((el) => {
      if (el !== topBarRow) el.removeAttribute('data-agy-top-menubar');
    });
    if (topBarRow && topBarRow.getAttribute('data-agy-top-menubar') !== '1') {
      topBarRow.setAttribute('data-agy-top-menubar', '1');
    }

    const leftCollapsed = Boolean(leftCol && readCollapseFlag(STORAGE_COLLAPSE_LEFT));
    const rightCollapsed = Boolean(rightCol && readCollapseFlag(STORAGE_COLLAPSE_RIGHT));
    try { localStorage.removeItem('agy_collapse_topbar_v1'); } catch (_) {}
    delete shell.dataset.agyTopbarCollapsed;
    delete shell.dataset.agyTopbarAnim;
    const oldTopBtn = document.getElementById('agy-collapse-topbar-btn');
    if (oldTopBtn) oldTopBtn.remove();

    if (leftCollapsed) {
      shell.dataset.agyLeftCollapsed = '1';
      const appIconBtn = shell.querySelector('[data-testid="app-icon-new-conversation-button"]');
      const clusterEl = appIconBtn ? (appIconBtn.closest('.absolute.left-0.top-0') || appIconBtn.parentElement) : null;
      const clusterRect = clusterEl ? clusterEl.getBoundingClientRect() : null;
      const padPx = (clusterRect && clusterRect.width > 20)
        ? Math.max(140, Math.round(clusterRect.right - shell.getBoundingClientRect().left + 8))
        : 178;
      shell.style.setProperty('--agy-topleft-pad', `${padPx}px`);
    } else {
      delete shell.dataset.agyLeftCollapsed;
      shell.style.removeProperty('--agy-topleft-pad');
    }
    if (rightCollapsed) shell.dataset.agyRightCollapsed = '1';
    else delete shell.dataset.agyRightCollapsed;

    const th = getActiveThemeRecord(st);

    const runRollToggle = (kind, storageKey) => {
      const nextCollapsed = !readCollapseFlag(storageKey);
      const attrAnim = kind === 'left' ? 'agyLeftAnim' : 'agyRightAnim';
      window.__AGY_COLLAPSE_PAUSE_UNTIL__ = Date.now() + 360;

      const finishSync = () => {
        window.__AGY_COLLAPSE_PAUSE_UNTIL__ = 0;
        if (typeof syncShellMetrics === 'function') syncShellMetrics();
        syncScrollControls();
        if (window.__AGY_BETTER_PET_CTRL__ && typeof window.__AGY_BETTER_PET_CTRL__.syncComposerAnchor === 'function') {
          window.__AGY_BETTER_PET_CTRL__.syncComposerAnchor();
        }
      };

      if (nextCollapsed) {
        shell.dataset[attrAnim] = 'closing';
        setTimeout(() => {
          delete shell.dataset[attrAnim];
          writeCollapseFlag(storageKey, true);
          syncLayoutCollapsers();
          finishSync();
        }, 320);
      } else {
        writeCollapseFlag(storageKey, false);
        shell.dataset[attrAnim] = 'opening';
        syncLayoutCollapsers();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            delete shell.dataset[attrAnim];
            setTimeout(finishSync, 350);
          });
        });
      }
    };

    const hasRightOpen = Boolean(rightCol && (rightCol.hasAttribute('data-side-panel-open') || rightCol.querySelector('[data-side-panel-open="true"]')));
    if (rightCol) {
      rightCol.setAttribute('data-agy-right-open', hasRightOpen ? '1' : '0');
    }

    // Xóa bỏ toàn bộ nút cuộn tự chế
    document.querySelectorAll('#agy-collapse-left-btn, #agy-collapse-right-btn, #agy-collapse-topbar-btn, .agy-collapse-edge-btn').forEach((el) => el.remove());

    // Dùng chính 2 nút tròn Toggle ở 2 bên Topbar để thả xuống / thu gọn mượt 60fps từ Topbar
    if (!window.__AGY_NATIVE_TOGGLE_BOUND__) {
      window.__AGY_NATIVE_TOGGLE_BOUND__ = true;
      document.addEventListener('click', (e) => {
        const t = e.target && typeof e.target.closest === 'function' ? e.target : null;
        if (!t) return;
        const leftToggle = t.closest('[data-testid="sidebar-toggle"]');
        if (leftToggle) {
          const curShell = findActiveShell() || document.querySelector('.agy-shell');
          const lCol = curShell ? curShell.querySelector('[data-agy-left-col="1"]') : null;
          if (curShell && lCol && lCol.getBoundingClientRect().width > 12) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
            playClickSound(getActiveThemeRecord());
            runRollToggle('left', STORAGE_COLLAPSE_LEFT);
          } else if (curShell) {
            writeCollapseFlag(STORAGE_COLLAPSE_LEFT, false);
            curShell.dataset.agyLeftAnim = 'opening';
            setTimeout(() => {
              delete curShell.dataset.agyLeftAnim;
              syncLayoutCollapsers();
            }, 340);
          }
          return;
        }
        const rightToggle = t.closest('[data-testid="toggle-aux-sidebar"]');
        if (rightToggle) {
          const curShell = findActiveShell() || document.querySelector('.agy-shell');
          const rCol = curShell ? curShell.querySelector('[data-agy-right-col="1"][data-agy-right-open="1"]') : null;
          if (curShell && rCol && rCol.getBoundingClientRect().width > 12) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
            playClickSound(getActiveThemeRecord());
            runRollToggle('right', STORAGE_COLLAPSE_RIGHT);
          } else if (curShell) {
            writeCollapseFlag(STORAGE_COLLAPSE_RIGHT, false);
            curShell.dataset.agyRightAnim = 'opening';
            setTimeout(() => {
              delete curShell.dataset.agyRightAnim;
              syncLayoutCollapsers();
            }, 340);
          }
        }
      }, true);
    }
  }

  function findConversationScroller(convView) {
    if (!convView) return null;
    const viewport = convView.querySelector('[data-testid="autoscroll-viewport"]');
    if (viewport) return viewport;
    const candidates = convView.querySelectorAll('.overflow-y-auto');
    let best = null;
    let bestH = 0;
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.closest('.surface-composer, [data-agy-composer-wrap="1"]')) continue;
      if (el.scrollHeight > bestH) {
        bestH = el.scrollHeight;
        best = el;
      }
    }
    return best || convView;
  }

  function syncScrollControls(stOverride) {
    const st = stOverride || getStateSafe();
    const shell = findActiveShell() || document.querySelector('.agy-shell');
    const convView = shell ? shell.querySelector('[data-testid="conversation-view"]') : null;
    let box = document.getElementById('agy-scroll-controls');
    if (!shell || !convView || st.themeMode === 'static') {
      if (box) box.dataset.visible = 'false';
      return;
    }
    const scroller = findConversationScroller(convView);
    if (!scroller) {
      if (box) box.dataset.visible = 'false';
      return;
    }
    const convRect = convView.getBoundingClientRect();
    const isVisiblePane = convRect.width > 160 && convRect.height > 160;
    if (!isVisiblePane) {
      if (box) box.dataset.visible = 'false';
      return;
    }

    if (!box) {
      box = document.createElement('div');
      box.id = 'agy-scroll-controls';
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Conversation Scroll Controls');
      box.dataset.visible = 'false';
      box.innerHTML = `
        <button id="agy-scroll-top-btn" type="button" class="agy-scroll-hud-btn" data-scroll-dir="top" title="Cuộn lên đầu cuộc trò chuyện" aria-label="Scroll to top">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
        </button>
        <button id="agy-scroll-bottom-btn" type="button" class="agy-scroll-hud-btn" data-scroll-dir="bottom" title="Cuộn xuống tin nhắn mới nhất" aria-label="Scroll to bottom">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
      `;
      document.body.appendChild(box);

      box.addEventListener('click', (e) => {
        const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('.agy-scroll-hud-btn') : null;
        if (!btn) return;
        const curShell = findActiveShell() || document.querySelector('.agy-shell');
        const curConv = curShell ? curShell.querySelector('[data-testid="conversation-view"]') : null;
        const curScroller = findConversationScroller(curConv);
        if (!curScroller) return;
        const dir = btn.dataset.scrollDir;
        btn.classList.remove('is-rippling');
        void btn.offsetWidth;
        btn.classList.add('is-rippling');
        setTimeout(() => btn.classList.remove('is-rippling'), 450);
        const curTh = THEMES[getStateSafe().themeName] || {};
        playClickSound(curTh);
        curScroller.scrollTo({
          top: dir === 'top' ? 0 : curScroller.scrollHeight,
          behavior: 'smooth'
        });
      });
    }

    const syncEdgeState = () => {
      const topBtn = box.querySelector('#agy-scroll-top-btn');
      const botBtn = box.querySelector('#agy-scroll-bottom-btn');
      const atTop = scroller.scrollTop <= 20;
      const atBottom = (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight) <= 24;
      if (topBtn) topBtn.dataset.atEdge = atTop ? 'true' : 'false';
      if (botBtn) botBtn.dataset.atEdge = atBottom ? 'true' : 'false';
    };

    if (scroller.dataset.agyScrollHudBound !== '1' && window.__AGY_SCROLL_AC__) {
      scroller.dataset.agyScrollHudBound = '1';
      scroller.addEventListener('scroll', () => {
        syncEdgeState();
      }, { passive: true, signal: window.__AGY_SCROLL_AC__.signal });
    }
    syncEdgeState();

    const th = THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
    box.style.setProperty('--scroll-accent', th.primary || '#38bdf8');
    box.style.setProperty('--scroll-secondary', th.secondary || th.primary || '#38bdf8');
    box.style.setProperty('--scroll-glow', th.glow || 'rgba(56, 189, 248, 0.28)');
    box.style.setProperty('--scroll-surface', th.modalBg || 'rgba(10, 14, 24, 0.78)');

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let bottomPx = Math.max(14, Math.round(vh - convRect.bottom + 18));
    const rightPx = Math.max(12, Math.round(vw - convRect.right + 16));
    const petEl = document.getElementById('agy-better-pet');
    if (petEl) {
      const pr = petEl.getBoundingClientRect();
      const nearHoriz = pr.right > convRect.right - 135 && pr.left < convRect.right + 20;
      const nearVert = pr.bottom > convRect.bottom - 140;
      if (nearHoriz && nearVert) {
        bottomPx = Math.max(bottomPx, Math.round(vh - pr.top + 14));
      }
    } else if (shell.classList.contains('agy-pet-chat-docked') === false) {
      bottomPx = Math.max(bottomPx, Math.round(vh - convRect.bottom + 98));
    }
    box.style.right = `${rightPx}px`;
    box.style.bottom = `${Math.min(vh - 84, bottomPx)}px`;
    box.dataset.visible = 'true';
  }

  // ── Authentic desktop-agent_pet Renderer (#agy-better-pet) ────────────────────
  const PET_SHEET = { columns: 8, rows: 11, cellWidth: 192, cellHeight: 208 };
  const petRowFrames = (rowIndex, count, ms, lastMs) =>
    Array.from({ length: count }, (_u, columnIndex) => ({
      rowIndex,
      columnIndex,
      frameDurationMs: columnIndex === count - 1 ? lastMs : ms
    }));
  const PET_IDLE_FRAMES = [
    { rowIndex: 0, columnIndex: 0, frameDurationMs: 280 },
    { rowIndex: 0, columnIndex: 1, frameDurationMs: 110 },
    { rowIndex: 0, columnIndex: 2, frameDurationMs: 110 },
    { rowIndex: 0, columnIndex: 3, frameDurationMs: 140 },
    { rowIndex: 0, columnIndex: 4, frameDurationMs: 140 },
    { rowIndex: 0, columnIndex: 5, frameDurationMs: 320 }
  ];
  const PET_IDLE_MULTIPLIER = 2;
  const PET_IDLE_SLOW = PET_IDLE_FRAMES.map((f) => ({
    ...f,
    frameDurationMs: f.frameDurationMs * PET_IDLE_MULTIPLIER
  }));
  const PET_STATES = {
    idle: PET_IDLE_FRAMES,
    'running-right': petRowFrames(1, 8, 95, 160),
    'running-left': petRowFrames(2, 8, 95, 160),
    waving: petRowFrames(3, 4, 120, 220),
    jumping: petRowFrames(4, 5, 110, 200),
    failed: petRowFrames(5, 8, 120, 200),
    waiting: petRowFrames(6, 6, 120, 210),
    running: petRowFrames(7, 6, 95, 160),
    review: petRowFrames(8, 6, 120, 220)
  };
  const PET_LOOKING_STATES = new Set(['idle', 'running', 'waving']);
  const PET_LOOK_SECTOR_DEGREES = 22.5;
  const PET_LOOK_DIRECTIONS = 16;
  const PET_LOOK_FIRST_ROW = 9;
  const PET_LOOK_DEAD_ZONE_PX = 1;
  const PET_WIDTH_PX = 96;
  const PET_HEIGHT_PX = Math.round((PET_WIDTH_PX * PET_SHEET.cellHeight) / PET_SHEET.cellWidth);

  function buildPetSequence(state, reducedMotion) {
    const frames = PET_STATES[state] || PET_STATES.idle;
    if (reducedMotion) return { frames: [frames[0]], loopStartIndex: null };
    if (state === 'idle') return { frames: PET_IDLE_SLOW, loopStartIndex: 0 };
    if (state === 'running') return { frames, loopStartIndex: 0 };
    const burst = [...frames, ...frames, ...frames];
    return { frames: [...burst, ...PET_IDLE_SLOW], loopStartIndex: burst.length };
  }

  function petBgPosFor(frame) {
    return `${(frame.columnIndex / (PET_SHEET.columns - 1)) * 100}% ${(frame.rowIndex / (PET_SHEET.rows - 1)) * 100}%`;
  }

  function petLookFrameFor(rect, pointer) {
    const dx = pointer.x - (rect.left + rect.width / 2);
    const dy = pointer.y - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) <= PET_LOOK_DEAD_ZONE_PX) return null;
    const degrees = (Math.atan2(dx, -dy) * (180 / Math.PI) + 360) % 360;
    const sector = Math.round(degrees / PET_LOOK_SECTOR_DEGREES) % PET_LOOK_DIRECTIONS;
    return {
      rowIndex: PET_LOOK_FIRST_ROW + Math.floor(sector / PET_SHEET.columns),
      columnIndex: sector % PET_SHEET.columns,
      frameDurationMs: 0
    };
  }

  function petCaretPointOf(el) {
    if (!el) return null;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return null;
      return {
        x: rect.left + Math.min(rect.width * 0.5, 160),
        y: rect.top + rect.height / 2
      };
    }
    if (el.isContentEditable) {
      try {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const r = sel.getRangeAt(0).getBoundingClientRect();
          if (r && (r.left !== 0 || r.top !== 0)) {
            return { x: r.left, y: r.top + (r.height || 14) / 2 };
          }
        }
      } catch (e) {}
    }
    return null;
  }

  function removeBetterPet() {
    const ctrl = window.__AGY_BETTER_PET_CTRL__;
    if (ctrl && typeof ctrl.destroy === 'function') {
      ctrl.destroy();
    }
    window.__AGY_BETTER_PET_CTRL__ = null;
    ['agy-better-pet', 'agy-better-pet-chat', 'agy-better-pet-menu', 'agy-pet-composer-close', 'agy-pet-comp-resize-l', 'agy-pet-comp-resize-r', 'agy-ide-pet'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    const shell = document.querySelector('.agy-shell');
    if (shell) {
      delete shell.dataset.agyPetChatOpen;
      shell.classList.remove('agy-pet-active');
      shell.style.removeProperty('--agy-pet-comp-left');
      shell.style.removeProperty('--agy-pet-comp-top');
      shell.style.removeProperty('--agy-pet-comp-w');
    }
    delete document.body.dataset.agyPetChatOpen;
  }

  function readSavedPetPos() {
    try {
      const raw = localStorage.getItem(STORAGE_PET_POS);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Number.isFinite(Number(parsed.x)) && Number.isFinite(Number(parsed.y))) {
        return { x: Number(parsed.x), y: Number(parsed.y) };
      }
    } catch (_) {}
    return null;
  }

  function savePetPos(nx, ny) {
    try {
      localStorage.setItem(STORAGE_PET_POS, JSON.stringify({ x: Math.round(nx), y: Math.round(ny) }));
    } catch (_) {}
  }

  function mountBetterPet(theme) {
    const th = theme || {};
    const existingCtrl = window.__AGY_BETTER_PET_CTRL__;
    if (existingCtrl && document.getElementById('agy-better-pet')) {
      existingCtrl.updateTheme(th);
      return existingCtrl;
    }
    removeBetterPet();

    const pet = document.createElement('div');
    pet.id = 'agy-better-pet';
    pet.setAttribute('role', 'group');
    pet.setAttribute('aria-label', 'Companion Pet');
    pet.dataset.petState = 'idle';
    pet.dataset.petDragging = 'false';
    pet.dataset.petChatOpen = 'false';

    const body = document.createElement('div');
    body.className = 'agy-better-pet__body';
    body.setAttribute('aria-hidden', 'true');
    pet.appendChild(body);

    const badge = document.createElement('span');
    badge.className = 'agy-better-pet__badge';
    badge.setAttribute('aria-hidden', 'true');
    pet.appendChild(badge);

    const tooltip = document.createElement('div');
    tooltip.className = 'agy-better-pet__tooltip';
    pet.appendChild(tooltip);

    // Compact status pill right under Pet (matching desktop-agent_pet)
    const pill = document.createElement('button');
    pill.id = 'agy-better-pet-pill';
    pill.type = 'button';
    pill.setAttribute('aria-expanded', 'false');
    pill.setAttribute('title', 'Bấm để mở/đóng khung chat ngay dưới Pet (Chuột phải để tùy chọn)');
    pill.innerHTML = `
      <span class="agy-better-pet-pill__dot" aria-hidden="true"></span>
      <span class="agy-better-pet-pill__label">Companion · Idle</span>
      <span id="agy-better-pet-pill-chevron" class="agy-better-pet-pill__chevron" aria-hidden="true">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
      </span>
      <span id="agy-pet-win-overlay-btn" role="button" tabindex="0" title="Thu gọn Antigravity thành Pet Overlay trên màn hình" style="margin-left:4px;padding:0 4px;border-radius:6px;cursor:pointer;font-size:11px;line-height:1;opacity:0.86;">📌</span>
    `;
    pet.appendChild(pill);
    const winOverlayBtn = pill.querySelector('#agy-pet-win-overlay-btn');

    // 2 tay cầm kéo dãn chiều rộng khung chat (mép trái & mép phải)
    const resizeL = document.createElement('div');
    resizeL.id = 'agy-pet-comp-resize-l';
    resizeL.className = 'agy-pet-comp-resizer';
    resizeL.hidden = true;
    resizeL.title = 'Kéo để co / dãn chiều rộng khung chat';

    const resizeR = document.createElement('div');
    resizeR.id = 'agy-pet-comp-resize-r';
    resizeR.className = 'agy-pet-comp-resizer';
    resizeR.hidden = true;
    resizeR.title = 'Kéo để co / dãn chiều rộng khung chat';

    const readSavedCompW = () => {
      try {
        const v = parseInt(localStorage.getItem(STORAGE_PET_COMP_W) || '', 10);
        if (Number.isFinite(v) && v >= 280) return v;
      } catch (_) {}
      return 340;
    };
    let desiredCompW = readSavedCompW();

    const menu = document.createElement('div');
    menu.id = 'agy-better-pet-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;

    const pillLabelEl = pill.querySelector('.agy-better-pet-pill__label');

    let activePetName = 'Companion';
    let chatOpen = false;
    const savedPos = readSavedPetPos();
    let x = savedPos ? savedPos.x : Math.max(8, window.innerWidth - PET_WIDTH_PX - 28);
    let y = savedPos ? savedPos.y : Math.max(8, window.innerHeight - PET_HEIGHT_PX - 46);
    let preLiftY = null;
    let statusState = detectAntigravityPetState();
    let transient = null;
    let reactionState = null;
    let reactionTimer = null;
    let pointerAt = null;
    let pointerAtTime = 0;
    let pointerResumeTimer = null;
    let caretAt = null;
    let caretAtTime = 0;
    let playing = 'idle';
    let reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let sequence = buildPetSequence('idle', reducedMotion);
    let frameIndex = 0;
    let frameTimer = null;
    let looking = false;
    let drag = null;
    let disposed = false;

    const ac = new AbortController();
    const sig = ac.signal;

    const clampPos = (nx, ny) => {
      const mx = Math.max(8, window.innerWidth - PET_WIDTH_PX - 8);
      const my = Math.max(8, window.innerHeight - PET_HEIGHT_PX - 38);
      return [
        Math.min(Math.max(Math.round(nx), 8), mx),
        Math.min(Math.max(Math.round(ny), 8), my)
      ];
    };

    const getRealComposer = () => {
      const shell = findActiveShell() || document.querySelector('.agy-shell') || document;
      const visConv = findVisibleConversationView(shell);
      if (visConv) {
        const hosted = visConv.querySelector('.surface-composer[data-agy-composer-host="1"]')
          || visConv.querySelector('.surface-composer');
        if (hosted) return hosted;
      }
      return shell.querySelector('.surface-composer[data-agy-composer-host="1"]')
        || shell.querySelector('.surface-composer');
    };

    let petWinOverlay = false;
    let winRegionTimer = null;
    let winRegionObs = null;
    const getWinRegionBase = () => (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
      ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
      : '';

    const collectOverlayRects = () => {
      const rects = [];
      const pushEl = (el, padX = 6, padY = 6, padTopExtra = 0, radius = 16) => {
        if (!el || el.hidden) return;
        const r = el.getBoundingClientRect();
        if (!r || r.width < 4 || r.height < 4) return;
        rects.push({
          x: Math.max(0, Math.floor(r.left - padX)),
          y: Math.max(0, Math.floor(r.top - padY - padTopExtra)),
          w: Math.ceil(r.width + padX * 2),
          h: Math.ceil(r.height + padY * 2 + padTopExtra),
          r: radius,
        });
      };
      pushEl(pet, 12, 10, 4, 24);
      pushEl(pill, 8, 6, 0, 16);
      if (!menu.hidden) pushEl(menu, 6, 6, 0, 14);
      if (chatOpen) {
        const compEl = getRealComposer();
        const wrapEl = compEl ? (compEl.closest('[data-agy-composer-wrap="1"]') || compEl) : null;
        if (wrapEl) pushEl(wrapEl, 12, 10, 22, 18);
        if (!resizeL.hidden) pushEl(resizeL, 4, 4, 0, 6);
        if (!resizeR.hidden) pushEl(resizeR, 4, 4, 0, 6);
      }
      document.querySelectorAll('[data-base-ui-portal] > *, [role="listbox"], [role="menu"], [role="dialog"], [data-radix-popper-content-wrapper]').forEach((node) => {
        if (node === menu) return;
        const stStyle = window.getComputedStyle(node);
        if (stStyle.display === 'none' || stStyle.visibility === 'hidden' || Number(stStyle.opacity) === 0) return;
        pushEl(node, 6, 6, 0, 12);
      });
      return rects;
    };

    const sendWinRegionNow = () => {
      const base = getWinRegionBase();
      if (!base) return;
      if (!petWinOverlay) {
        fetch(base + '/api/win-region', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active: false }),
        }).catch(() => {});
        return;
      }
      const rects = collectOverlayRects();
      if (!rects.length) return;
      fetch(base + '/api/win-region', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true, rects, dpr: window.devicePixelRatio || 1 }),
      }).then((r) => r.json()).then((data) => {
        if (data && data.ok === false && petWinOverlay) {
          petWinOverlay = false;
          document.body.dataset.agyPetWinOverlay = '0';
          if (winOverlayBtn) {
            winOverlayBtn.textContent = '📌';
            winOverlayBtn.title = 'Cần chạy install-win.ps1 trong PowerShell ngoài Windows để bật Pet Overlay';
          }
          if (winRegionObs) { winRegionObs.disconnect(); winRegionObs = null; }
        }
      }).catch(() => {});
    };

    const scheduleWinRegionSync = (delay = 28) => {
      if (!petWinOverlay) return;
      clearTimeout(winRegionTimer);
      winRegionTimer = setTimeout(sendWinRegionNow, delay);
    };

    const setPetWinOverlay = (nextActive) => {
      petWinOverlay = Boolean(nextActive);
      document.body.dataset.agyPetWinOverlay = petWinOverlay ? '1' : '0';
      if (winOverlayBtn) {
        winOverlayBtn.textContent = petWinOverlay ? '🖥️' : '📌';
        winOverlayBtn.title = petWinOverlay
          ? 'Bung lại toàn bộ cửa sổ Antigravity'
          : 'Thu gọn Antigravity thành Pet Overlay trên màn hình';
      }
      if (petWinOverlay) {
        if (!winRegionObs && typeof MutationObserver === 'function') {
          winRegionObs = new MutationObserver(() => scheduleWinRegionSync(35));
          winRegionObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'data-agy-pet-chat-open'] });
        }
        sendWinRegionNow();
      } else {
        if (winRegionObs) {
          winRegionObs.disconnect();
          winRegionObs = null;
        }
        clearTimeout(winRegionTimer);
        sendWinRegionNow();
      }
    };

    if (winOverlayBtn) {
      winOverlayBtn.addEventListener('pointerdown', (e) => e.stopPropagation(), { signal: sig });
      winOverlayBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
        setPetWinOverlay(!petWinOverlay);
      }, { signal: sig });
    }

    const overlayMode = false;
    let externalAnchor = null;

    const getAnchorCoords = () => {
      if (overlayMode && externalAnchor) {
        return externalAnchor;
      }
      const pillRect = pill.getBoundingClientRect();
      const pillHeightOffset = (pillRect && pillRect.height > 0 && pillRect.bottom >= y)
        ? Math.round(pillRect.bottom - y)
        : (PET_HEIGHT_PX + 28);
      return { x, y, pillBottom: y + pillHeightOffset };
    };

    const syncComposerAnchor = () => {
      const shell = findActiveShell() || document.querySelector('.agy-shell');
      if (!shell) return;
      const docked = getStateSafe().petChatDocked !== false && shell.classList.contains('agy-pet-chat-docked');
      if (!chatOpen || !docked) {
        delete shell.dataset.agyPetChatOpen;
        delete document.body.dataset.agyPetChatOpen;
        resizeL.hidden = true;
        resizeR.hidden = true;
        scheduleWinRegionSync(20);
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const minLeft = 12;
      const maxRight = vw - 12;
      const availW = Math.max(280, maxRight - minLeft);
      const cw = Math.min(Math.max(280, desiredCompW), Math.min(1100, availW));
      const anchor = getAnchorCoords();
      const petCenterX = anchor.x + PET_WIDTH_PX / 2;
      const left = Math.min(Math.max(minLeft, Math.round(petCenterX - cw / 2)), Math.max(minLeft, maxRight - cw));
      const pillBottom = anchor.pillBottom;
      const compEl = getRealComposer();
      const wrapEl = compEl ? (compEl.closest('[data-agy-composer-wrap="1"]') || compEl) : null;
      const ytBarEl = document.getElementById('agy-yt-bar');
      const ytReserved = (ytBarEl && ytBarEl.dataset.collapsed !== '1') ? 52 : 12;
      const neededBelow = Math.max(195, (wrapEl && wrapEl.scrollHeight > 95 ? Math.min(280, wrapEl.scrollHeight + 18) : 195)) + ytReserved;
      const top = Math.min(Math.max(8, Math.round(pillBottom + 16)), Math.max(8, vh - neededBelow));
      const compH = wrapEl ? Math.max(76, Math.round(wrapEl.getBoundingClientRect().height || 86)) : 86;

      shell.dataset.agyPetChatOpen = '1';
      document.body.dataset.agyPetChatOpen = '1';
      shell.style.setProperty('--agy-pet-comp-left', `${left}px`);
      shell.style.setProperty('--agy-pet-comp-top', `${top}px`);
      shell.style.setProperty('--agy-pet-comp-w', `${cw}px`);

      resizeL.hidden = false;
      resizeL.style.left = `${Math.max(2, left - 5)}px`;
      resizeL.style.top = `${top + 8}px`;
      resizeL.style.height = `${Math.max(44, compH - 16)}px`;

      resizeR.hidden = false;
      resizeR.style.left = `${Math.min(vw - 12, left + cw - 5)}px`;
      resizeR.style.top = `${top + 8}px`;
      resizeR.style.height = `${Math.max(44, compH - 16)}px`;
      scheduleWinRegionSync(20);
    };

    const place = (nx, ny, shouldPersist = false) => {
      [x, y] = clampPos(nx, ny);
      pet.style.left = `${x}px`;
      pet.style.top = `${y}px`;
      if (shouldPersist) savePetPos(x, y);
      syncComposerAnchor();
      scheduleWinRegionSync(24);
    };

    const syncChatControls = () => {
      const meta = getPetPillStatusMeta(statusState);
      pet.dataset.petTone = meta.tone;
      if (pillLabelEl) pillLabelEl.textContent = `${activePetName} · ${meta.label}`;
    };

    const setChatOpen = (nextOpen, focusInput = true) => {
      const stNow = getStateSafe();
      if (nextOpen && stNow.petChatDocked === false) {
        applyTheme({ petChatDocked: true });
        syncExtraToggleBtns((THEMES[stNow.themeName] || th).primary);
      }
      chatOpen = Boolean(nextOpen);
      pet.dataset.petChatOpen = chatOpen ? 'true' : 'false';
      pill.setAttribute('aria-expanded', chatOpen ? 'true' : 'false');
      if (chatOpen) {
        const pillRect = pill.getBoundingClientRect();
        const pillHeightOffset = (pillRect && pillRect.height > 0 && pillRect.bottom >= y)
          ? Math.round(pillRect.bottom - y)
          : (PET_HEIGHT_PX + 28);
        const pillBottom = y + pillHeightOffset;
        const spaceBelow = window.innerHeight - pillBottom;
        const requiredBelow = 183;
        if (spaceBelow < requiredBelow) {
          if (preLiftY === null) preLiftY = y;
          const liftedY = Math.max(8, Math.round(window.innerHeight - requiredBelow - pillHeightOffset));
          place(x, liftedY, false);
        }
        syncComposerAnchor();
        if (focusInput) {
          requestAnimationFrame(() => {
            const comp = getRealComposer();
            const ed = comp && comp.querySelector('[data-lexical-editor="true"], [contenteditable="true"], textarea');
            if (ed) {
              try { ed.focus({ preventScroll: true }); } catch (_) { try { ed.focus(); } catch (__) {} }
            }
          });
        }
      } else {
        if (preLiftY !== null) {
          const restoreY = preLiftY;
          preLiftY = null;
          place(x, restoreY, false);
        } else {
          syncComposerAnchor();
        }
      }
    };

    const closeMenu = () => {
      menu.hidden = true;
      menu.innerHTML = '';
      scheduleWinRegionSync(20);
    };

    const openMenu = (clientX, clientY) => {
      const stNow = getStateSafe();
      const docked = stNow.petChatDocked !== false;
      menu.innerHTML = `
        <button type="button" class="agy-better-pet-menu__item" data-act="toggle-win-overlay">${petWinOverlay ? '🖥️ Bung lại Antigravity' : '📌 Thu gọn ra Pet Overlay'}</button>
        <button type="button" class="agy-better-pet-menu__item" data-act="speak">🔊 Nghe ${escHtml(activePetName)} nói</button>
        <button type="button" class="agy-better-pet-menu__item" data-act="toggle-chat">${chatOpen ? '🔽 Đóng Pet Chat' : '💬 Mở Pet Chat'}</button>
        <button type="button" class="agy-better-pet-menu__item" data-act="toggle-dock">${docked ? '👁️ Hiện lại thanh chat gốc' : '🧲 Thu gọn vào dưới chân Pet'}</button>
        <button type="button" class="agy-better-pet-menu__item" data-act="gen-voice">🎙️ Tạo Voice cho ${escHtml(activePetName)}</button>
        <button type="button" class="agy-better-pet-menu__item" data-act="studio">🎨 Mở Custom Theme Studio</button>
        <button type="button" class="agy-better-pet-menu__item" data-act="hide-pet">🐾 Ẩn Pet</button>
      `;
      menu.hidden = false;
      const mw = 248;
      const mh = 248;
      const ml = Math.min(Math.max(8, Math.round(clientX)), Math.max(8, window.innerWidth - mw - 8));
      const mt = Math.min(Math.max(8, Math.round(clientY - mh)), Math.max(8, window.innerHeight - mh - 8));
      menu.style.left = `${ml}px`;
      menu.style.top = `${mt}px`;
      scheduleWinRegionSync(20);
    };

    const effectiveState = () => {
      if (transient) return transient;
      if (reactionState) return reactionState;
      return statusState;
    };

    const currentLookFrame = () => {
      if (drag) return null;
      if (!PET_LOOKING_STATES.has(playing)) return null;
      const now = Date.now();
      if (caretAt && (now - caretAtTime < 1800)) {
        return petLookFrameFor({ left: x, top: y, width: PET_WIDTH_PX, height: PET_HEIGHT_PX }, caretAt);
      }
      if (pointerAt && (now - pointerAtTime < 1200)) {
        const cx = x + PET_WIDTH_PX / 2;
        const cy = y + PET_HEIGHT_PX / 2;
        if (Math.hypot(pointerAt.x - cx, pointerAt.y - cy) <= 220) {
          return petLookFrameFor({ left: x, top: y, width: PET_WIDTH_PX, height: PET_HEIGHT_PX }, pointerAt);
        }
      }
      return null;
    };

    const paint = () => {
      if (disposed) return;
      const look = currentLookFrame();
      if (look !== null) {
        looking = true;
        clearTimeout(frameTimer);
        frameTimer = null;
        body.style.backgroundPosition = petBgPosFor(look);
        return;
      }
      if (looking) {
        looking = false;
        rebuild();
        return;
      }
      const frame = sequence.frames[frameIndex];
      if (frame) body.style.backgroundPosition = petBgPosFor(frame);
    };

    const scheduleFrame = () => {
      clearTimeout(frameTimer);
      frameTimer = null;
      if (disposed || looking) return;
      const frame = sequence.frames[frameIndex];
      if (!frame || sequence.frames.length < 2) return;
      frameTimer = setTimeout(() => {
        if (disposed) return;
        const next = frameIndex + 1;
        if (next < sequence.frames.length) frameIndex = next;
        else if (sequence.loopStartIndex !== null) frameIndex = sequence.loopStartIndex;
        else return;
        paint();
        scheduleFrame();
      }, frame.frameDurationMs);
    };

    const rebuild = () => {
      sequence = buildPetSequence(playing, reducedMotion);
      frameIndex = 0;
      paint();
      scheduleFrame();
    };

    const refresh = () => {
      const next = effectiveState();
      if (next !== playing) {
        playing = next;
        pet.dataset.petState = next;
        rebuild();
      } else {
        paint();
      }
      syncChatControls();
    };

    const updateTheme = (nextTheme) => {
      const t = nextTheme || {};
      const sheetRaw = t.petSpriteUrl || 'assets/pets/rocky.webp';
      const sheetUrl = resolveMediaUrl(sheetRaw);
      const primary = t.primary || '#38bdf8';
      const secondary = t.secondary || primary;
      const glow = t.glow || 'rgba(56, 189, 248, 0.28)';
      const surface = t.modalBg || t.aiCardBg || 'rgba(12, 16, 28, 0.90)';
      const border = t.aiCardBorder || t.borderColor || 'rgba(255, 255, 255, 0.16)';
      const ink = t.uiTextColor || '#f8fafc';
      const muted = t.uiMutedColor || '#cbd5e1';
      const pack = typeof resolveDynamicPack === 'function' ? resolveDynamicPack(t) : {};
      const radius = Math.min(18, Math.max(10, Number(pack.uiDesign && pack.uiDesign.cardRadiusPx) || 14));

      [pet, menu, resizeL, resizeR].forEach((node) => {
        node.style.setProperty('--pet-sheet', `url(${JSON.stringify(sheetUrl)})`);
        node.style.setProperty('--pet-accent', primary);
        node.style.setProperty('--pet-secondary', secondary);
        node.style.setProperty('--pet-glow', glow);
        node.style.setProperty('--pet-surface', surface);
        node.style.setProperty('--pet-border', border);
        node.style.setProperty('--pet-ink', ink);
        node.style.setProperty('--pet-muted', muted);
        node.style.setProperty('--pet-radius', `${radius}px`);
      });

      const meta = (t.petMeta && typeof t.petMeta === 'object') ? t.petMeta : {};
      const dir = (t.petDirective && typeof t.petDirective === 'object') ? t.petDirective : {};
      const stCur = getStateSafe();
      activePetName = meta.petName || dir.petName || stCur.themeName || t.name || 'Companion';
      const petConcept = meta.personifiedConcept || dir.personifiedConcept || t.concept || '';
      tooltip.textContent = petConcept ? `${activePetName} · ${petConcept}` : activePetName;
      syncChatControls();
      syncComposerAnchor();
    };

    pill.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    }, { signal: sig });

    pill.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
      const curTh = THEMES[getStateSafe().themeName] || th;
      playClickSound(curTh);
      setChatOpen(!chatOpen, true);
    }, { signal: sig });

    // Kéo dãn chiều rộng khung chat bằng tay cầm trái/phải
    const bindResizer = (el, dir) => {
      let rDrag = null;
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        rDrag = { pointerId: e.pointerId, startX: e.clientX, startW: desiredCompW };
        el.dataset.dragging = '1';
      }, { signal: sig });
      el.addEventListener('pointermove', (e) => {
        if (!rDrag || rDrag.pointerId !== e.pointerId) return;
        const dx = (e.clientX - rDrag.startX) * dir;
        const maxW = Math.min(1100, Math.max(340, window.innerWidth - 24));
        desiredCompW = Math.min(maxW, Math.max(280, Math.round(rDrag.startW + dx * 2)));
        syncComposerAnchor();
      }, { signal: sig });
      const endR = (e) => {
        if (!rDrag || rDrag.pointerId !== e.pointerId) return;
        rDrag = null;
        delete el.dataset.dragging;
        try { localStorage.setItem(STORAGE_PET_COMP_W, String(desiredCompW)); } catch (_) {}
      };
      el.addEventListener('pointerup', endR, { signal: sig });
      el.addEventListener('pointercancel', endR, { signal: sig });
    };
    bindResizer(resizeL, -1);
    bindResizer(resizeR, 1);

    pet.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('#agy-better-pet-pill')) return;
      if (e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        applyTheme({ petEnabled: false });
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
      try { pet.setPointerCapture(e.pointerId); } catch (_) {}
      drag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false
      };
      pet.dataset.petDragging = 'true';
    }, { signal: sig });

    pet.addEventListener('pointermove', (e) => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      const totalDx = e.clientX - drag.startX;
      const totalDy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(totalDx, totalDy) < 4) return;
      drag.moved = true;
      preLiftY = null;
      const stepDx = e.clientX - drag.lastX;
      const stepDy = e.clientY - drag.lastY;
      if (Math.abs(stepDx) >= 4) {
        transient = stepDx > 0 ? 'running-right' : 'running-left';
      }
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      place(x + stepDx, y + stepDy, false);
      refresh();
    }, { signal: sig });

    const endDrag = (e) => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      const wasMoved = drag.moved;
      drag = null;
      pet.dataset.petDragging = 'false';
      transient = null;
      if (wasMoved) {
        savePetPos(x, y);
      } else {
        const curTh = THEMES[getStateSafe().themeName] || th;
        playClickSound(curTh);
        reactionState = reactionState === 'waving' ? 'jumping' : 'waving';
        clearTimeout(reactionTimer);
        reactionTimer = setTimeout(() => {
          reactionState = null;
          refresh();
        }, 1600);
        setChatOpen(!chatOpen, true);
      }
      refresh();
    };
    pet.addEventListener('pointerup', endDrag, { signal: sig });
    pet.addEventListener('pointercancel', endDrag, { signal: sig });

    pet.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenu(e.clientX, e.clientY);
    }, { signal: sig });

    menu.addEventListener('click', (e) => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      const act = btn.dataset.act;
      closeMenu();
      if (act === 'toggle-win-overlay') {
        setPetWinOverlay(!petWinOverlay);
      } else if (act === 'speak') {
        reactionState = 'jumping';
        clearTimeout(reactionTimer);
        reactionTimer = setTimeout(() => { reactionState = null; refresh(); }, 1800);
        refresh();
        playRandomTaskVoice(true);
      } else if (act === 'gen-voice') {
        window.__AGY_STUDIO_TAB__ = 'companion';
        openCustomThemeModal();
      } else if (act === 'toggle-chat') {
        setChatOpen(!chatOpen, true);
      } else if (act === 'toggle-dock') {
        const nextDock = getStateSafe().petChatDocked === false;
        if (!nextDock) setChatOpen(false, false);
        applyTheme({ petChatDocked: nextDock });
        syncExtraToggleBtns((THEMES[getStateSafe().themeName] || th).primary);
        syncChatControls();
        if (!nextDock) {
          const compInput = document.querySelector('.surface-composer [data-lexical-editor="true"], .surface-composer [contenteditable="true"], .surface-composer textarea');
          if (compInput) {
            setTimeout(() => { try { compInput.focus(); } catch (_) {} }, 50);
          }
        }
      } else if (act === 'studio') {
        openCustomThemeModal();
      } else if (act === 'hide-pet') {
        setChatOpen(false, false);
        applyTheme({ petEnabled: false });
      }
    }, { signal: sig });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !chatOpen) return;
      if (document.querySelector('[data-base-ui-portal] [role="listbox"], [data-base-ui-portal] [role="menu"], [data-base-ui-portal] [role="dialog"]')) return;
      if (document.getElementById('agy-custom-theme-modal-backdrop')?.style.display === 'flex') return;
      setChatOpen(false, false);
    }, { signal: sig });

    document.addEventListener('pointerdown', (e) => {
      if (!menu.hidden && !menu.contains(e.target)) {
        closeMenu();
      }
      const sidebarHit = e.target && typeof e.target.closest === 'function'
        ? e.target.closest('[role="navigation"][aria-label="Sidebar"], [data-testid="conversation-list-sidebar"], [data-testid="conversation-row-sidebar"]')
        : null;
      if (sidebarHit) {
        const activeEl = document.activeElement;
        if (activeEl && typeof activeEl.closest === 'function' && activeEl.closest('.surface-composer[data-agy-composer-host="1"]')) {
          try { activeEl.blur(); } catch (_) {}
        }
        setTimeout(() => { try { syncComposerHost(); } catch (_) {} }, 80);
      }
    }, { passive: true, signal: sig });

    window.addEventListener('mousemove', (e) => {
      pointerAt = { x: e.clientX, y: e.clientY };
      pointerAtTime = Date.now();
      clearTimeout(pointerResumeTimer);
      pointerResumeTimer = setTimeout(() => {
        if (!disposed && !drag) paint();
      }, 1250);
      if (!drag) paint();
    }, { passive: true, signal: sig });

    const onCaret = (e) => {
      const target = e.target && e.target.nodeType === 1 ? e.target : document.activeElement;
      const pt = petCaretPointOf(target);
      if (pt) {
        caretAt = pt;
        caretAtTime = Date.now();
        if (!drag) paint();
      }
    };
    document.addEventListener('input', onCaret, { passive: true, signal: sig });
    document.addEventListener('keyup', onCaret, { passive: true, signal: sig });
    window.addEventListener('resize', () => place(x, y, false), { passive: true, signal: sig });

    let lastThemeSnap = th || {};
    let statePushTimer = null;
    const pushOverlayStateNow = () => {
      const base = (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
        ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
        : '';
      if (!base) return;
      const stCur = getStateSafe();
      const t = lastThemeSnap || THEMES[stCur.themeName] || {};
      const pack = typeof resolveDynamicPack === 'function' ? resolveDynamicPack(t) : {};
      const pillMeta = getPetPillStatusMeta(statusState);
      const comp = getRealComposer();
      let modelName = '';
      let permissionMode = '';
      if (comp) {
        const btns = comp.querySelectorAll('button, [role="button"]');
        btns.forEach((b) => {
          const txt = String(b.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt || txt.length > 36) return;
          if (!modelName && /(gemini|claude|gpt|o1|o3|o4|sonnet|opus|flash|pro)/i.test(txt)) {
            modelName = txt;
          } else if (!permissionMode && /(planning|fast|auto|ask|manual|turbo)/i.test(txt)) {
            permissionMode = txt;
          }
        });
      }
      const meta = (t.petMeta && typeof t.petMeta === 'object') ? t.petMeta : {};
      const dir = (t.petDirective && typeof t.petDirective === 'object') ? t.petDirective : {};
      const petConcept = meta.personifiedConcept || dir.personifiedConcept || t.concept || '';
      const radius = Math.min(18, Math.max(10, Number(pack.uiDesign && pack.uiDesign.cardRadiusPx) || 14));
      let activeChatId = '';
      let activeProjectId = '';
      try {
        const m = String(window.location.pathname || '').match(/\/c\/([^/?#]+)/);
        if (m) activeChatId = decodeURIComponent(m[1]);
        activeProjectId = String(new URLSearchParams(window.location.search).get('project') || '');
      } catch (_) {}
      const activeChatTitle = String(document.title || '').replace(/\s+-\s+[^-]+$/, '').trim();
      const payload = {
        antigravityOpen: true,
        activeChatId,
        activeProjectId,
        activeChatTitle,
        petSpriteUrl: t.petSpriteUrl || 'assets/pets/rocky.webp',
        activePetName,
        petConcept,
        compW: desiredCompW,
        statusState,
        pillTone: pillMeta.tone,
        pillLabel: `${activePetName} · ${pillMeta.label}`,
        primary: t.primary || '#38bdf8',
        secondary: t.secondary || t.primary || '#a855f7',
        glow: t.glow || 'rgba(56, 189, 248, 0.28)',
        surface: t.modalBg || t.aiCardBg || 'rgba(12, 16, 28, 0.90)',
        borderColor: t.aiCardBorder || t.borderColor || 'rgba(255, 255, 255, 0.16)',
        ink: t.uiTextColor || '#f8fafc',
        muted: t.uiMutedColor || '#cbd5e1',
        isLight: Boolean(t.isLight),
        radius,
        frameBg: t.frameBg || t.inputFrameBg || t.primary || '#38bdf8',
        inputStyle: stCur.inputStyle || 'framed',
        inputCardBg: t.inputCardBg || '',
        inputGlassBg: t.inputGlassBg || '',
        sticker: t.inputSticker || pack.sticker || t.sticker || '',
        isOrnament: Boolean(t.inputStickerIsOrnament || pack.isOrnament),
        stickerW: Number(t.stickerW || pack.stickerW) || 72,
        stickerH: Number(t.stickerH || pack.stickerH) || 28,
        stickerTop: Number(t.stickerTop ?? pack.stickerTop ?? -14),
        stickerRight: Number(t.stickerRight ?? pack.stickerRight ?? 16),
        modelName,
        permissionMode,
        petChatDocked: stCur.petChatDocked !== false,
        voiceUrls: Array.isArray(t.petVoiceClips) ? t.petVoiceClips : (Array.isArray(stCur.petVoiceClips) ? stCur.petVoiceClips : []),
      };
      try {
        fetch(base + '/api/pet-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {});
      } catch (_) {}
    };
    const scheduleOverlayStatePush = () => {
      if (!overlayMode) return;
      clearTimeout(statePushTimer);
      statePushTimer = setTimeout(pushOverlayStateNow, 120);
    };

    if (!overlayMode) {
      place(x, y, false);
    }
    updateTheme(th);
    if (!overlayMode) {
      document.body.appendChild(pet);
      document.body.appendChild(menu);
      rebuild();
    }
    document.body.appendChild(resizeL);
    document.body.appendChild(resizeR);
    syncComposerAnchor();
    scheduleOverlayStatePush();
    /* Marquer le shell comme pet-active pour masquer le sticker .surface-composer::before */
    const shellForPet = findActiveShell() || document.querySelector('.agy-shell');
    if (shellForPet) shellForPet.classList.add('agy-pet-active');

    const ctrl = {
      updateTheme: (nt) => {
        lastThemeSnap = nt || lastThemeSnap;
        updateTheme(nt);
        scheduleOverlayStatePush();
      },
      place,
      syncComposerAnchor,
      setChatOpen,
      setExternalAnchor: (info) => {
        if (!info || typeof info !== 'object') return;
        const winSX = Number(window.screenX ?? window.screenLeft ?? 0) || 0;
        const winSY = Number(window.screenY ?? window.screenTop ?? 0) || 0;
        externalAnchor = {
          x: Math.round((Number(info.screenX) || 0) - winSX),
          y: Math.round((Number(info.screenY) || 0) - winSY),
          pillBottom: Math.round((Number(info.pillBottomScreenY) || 0) - winSY),
        };
        syncComposerAnchor();
      },
      toggleExternalChat: (info) => {
        if (info && typeof info === 'object') {
          if (Number.isFinite(Number(info.compW)) && Number(info.compW) >= 280) {
            desiredCompW = Number(info.compW);
          }
          const winSX = Number(window.screenX ?? window.screenLeft ?? 0) || 0;
          const winSY = Number(window.screenY ?? window.screenTop ?? 0) || 0;
          externalAnchor = {
            x: Math.round((Number(info.screenX) || 0) - winSX),
            y: Math.round((Number(info.screenY) || 0) - winSY),
            pillBottom: Math.round((Number(info.pillBottomScreenY) || 0) - winSY),
          };
        }
        setChatOpen(!chatOpen, true);
        return chatOpen;
      },
      setExternalCompW: (w) => {
        const nw = Math.max(280, Math.min(1100, Math.round(Number(w) || 340)));
        desiredCompW = nw;
        try { localStorage.setItem(STORAGE_PET_COMP_W, String(nw)); } catch (_) {}
        syncComposerAnchor();
      },
      toggleExternalDock: () => {
        const nextDock = getStateSafe().petChatDocked === false;
        if (!nextDock) setChatOpen(false, false);
        applyTheme({ petChatDocked: nextDock });
        syncExtraToggleBtns((THEMES[getStateSafe().themeName] || th).primary);
        syncChatControls();
        scheduleOverlayStatePush();
        return nextDock;
      },
      openVoiceGenerator: () => {
        window.__AGY_STUDIO_TAB__ = 'companion';
        openCustomThemeModal();
      },
      syncState: () => {
        statusState = detectAntigravityPetState();
        refresh();
        const shell = findActiveShell() || document.querySelector('.agy-shell');
        if (shell) shell.dataset.agyAgentRunning = statusState === 'running' ? '1' : '0';
        scheduleOverlayStatePush();
      },
      destroy: () => {
        disposed = true;
        if (petWinOverlay) setPetWinOverlay(false);
        clearTimeout(frameTimer);
        clearTimeout(reactionTimer);
        clearTimeout(statePushTimer);
        clearTimeout(winRegionTimer);
        if (winRegionObs) { winRegionObs.disconnect(); winRegionObs = null; }
        ac.abort();
        pet.remove();
        resizeL.remove();
        resizeR.remove();
        menu.remove();
      }
    };
    window.__AGY_BETTER_PET_CTRL__ = ctrl;
    return ctrl;
  }

  function syncBetterPet(isDynamic, theme, petEnabled) {
    if (!isDynamic || !petEnabled) {
      removeBetterPet();
      return;
    }
    mountBetterPet(theme);
  }

  window.__AGY_SET_OVERLAY_PET_ACTIVE__ = (active) => {
    window.__AGY_OVERLAY_PET_ACTIVE__ = Boolean(active);
    try {
      const st = getStateSafe();
      const th = THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
      removeBetterPet();
      syncBetterPet(st.themeMode !== 'static', th, st.petEnabled !== false);
    } catch (_) {}
  };

  function syncBetterPetState() {
    const ctrl = window.__AGY_BETTER_PET_CTRL__;
    if (ctrl && typeof ctrl.syncState === 'function') {
      ctrl.syncState();
    }
  }

  function removeDynamicHudWidgets() {
    ['agy-hud-top-pill', 'agy-hud-status-widget', 'agy-hud-quick-dock', 'agy-ide-pet'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  function syncTelemetryState() {
    const st = getStateSafe();
    if (st.themeMode === 'static') return;
    syncBetterPetState();
  }

  function dismissThemeIntro() {
    if (window.__AGY_INTRO_TIMERS__) {
      window.__AGY_INTRO_TIMERS__.forEach(id => clearTimeout(id));
    }
    window.__AGY_INTRO_TIMERS__ = [];
    if (window.__AGY_INTRO_ESC__) {
      window.removeEventListener('keydown', window.__AGY_INTRO_ESC__, true);
      window.__AGY_INTRO_ESC__ = null;
    }
    const old = document.getElementById('agy-intro-overlay');
    if (old) old.remove();
  }

  function showThemeIntro(theme, force = false) {
    const st = getStateSafe();
    if (st.themeMode === 'static') return;
    if (!force && !st.introEnabled) return;
    dismissThemeIntro();

    const th = theme || THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
    const pack = resolveDynamicPack(th);
    const primary = th.primary || '#38bdf8';
    const secondary = th.secondary || primary;
    const ringArg = pack.hudSvgInner ? pack : (pack.hudRingStyle === 'none' ? 'orbital-halo' : pack.hudRingStyle);
    const ringSvg = buildHudRingSvg(ringArg, primary, secondary, 210);
    const introFont = getFontVibeStack(pack.uiDesign && pack.uiDesign.fontVibe);

    const overlay = document.createElement('div');
    overlay.id = 'agy-intro-overlay';
    overlay.style.cssText = `position:fixed;inset:0;z-index:100001;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(7,9,15,0.82);cursor:pointer;opacity:1;transition:opacity 0.35s ease;font-family:${introFont};`;
    overlay.innerHTML = `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:220px;height:220px;margin-bottom:18px;">
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;will-change:transform;animation:agyHudSpin 14s linear infinite;">${ringSvg}</div>
        <div style="font-size:11px;font-weight:700;letter-spacing:2px;color:${primary};text-transform:uppercase;text-align:center;">${escHtml(pack.archetypeLabel)}</div>
      </div>
      <div style="font-size:20px;font-weight:800;letter-spacing:2.4px;color:#f8fafc;text-align:center;text-shadow:0 0 18px ${primary}66;">${escHtml(pack.introTitle)}</div>
      <div style="font-size:12px;font-weight:600;letter-spacing:1.6px;color:${secondary};margin-top:6px;margin-bottom:18px;text-align:center;">${escHtml(pack.introSubtitle)}</div>
      <div style="display:flex;flex-direction:column;gap:6px;min-width:220px;">
        ${pack.introChecks.map((lbl, idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;font-family:monospace;font-size:12px;color:#e2e8f0;opacity:0;animation:agyIntroCheckIn 0.28s ease forwards;animation-delay:${160 + idx * 170}ms;">
            <span style="color:#94a3b8;">${escHtml(lbl)}</span>
            <span style="color:${primary};font-weight:700;">[ OK ]</span>
          </div>
        `).join('')}
      </div>
      <div style="margin-top:20px;font-size:11px;color:#64748b;letter-spacing:0.6px;">Click or press Esc to skip</div>
    `;

    document.body.appendChild(overlay);
    speakSystemSequence([pack.introSubtitle, pack.voiceWelcome].filter(Boolean), pack);

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        dismissThemeIntro();
      }
    };
    window.__AGY_INTRO_ESC__ = onEsc;
    window.addEventListener('keydown', onEsc, true);
    overlay.addEventListener('click', () => dismissThemeIntro());

    const t1 = setTimeout(() => {
      if (overlay.parentNode) overlay.style.opacity = '0';
    }, 1850);
    const t2 = setTimeout(() => dismissThemeIntro(), 2220);
    window.__AGY_INTRO_TIMERS__ = [t1, t2];
  }

  function syncDynamicAuraElement(isDynamic, wpEnabled) {
    const existing = document.getElementById('agy-dynamic-ambient-aura');
    if (!isDynamic || !wpEnabled) {
      if (existing) existing.remove();
      return;
    }
    const shell = document.querySelector('.agy-shell');
    if (!shell) return;
    if (!existing) {
      const aura = document.createElement('span');
      aura.id = 'agy-dynamic-ambient-aura';
      aura.setAttribute('aria-hidden', 'true');
      shell.appendChild(aura);
    } else if (existing.parentElement !== shell) {
      shell.appendChild(existing);
    }
  }

  function clearRevealRaf() {
    if (window.__AGY_REVEAL_RAF__) {
      cancelAnimationFrame(window.__AGY_REVEAL_RAF__);
      window.__AGY_REVEAL_RAF__ = 0;
    }
  }

  function triggerSketchBloomReveal(instant = false) {
    const st = getState();
    if (st.themeMode === 'static') {
      clearRevealRaf();
      return;
    }
    const shouldInstant = instant || !st.sketchReveal;
    loadLazyModule('reveal')
      .then((fn) => { if (typeof fn === 'function') fn(window.__AGY_INTERNAL__, shouldInstant); })
      .catch(() => {
        clearRevealRaf();
        const layer = document.getElementById('agy-live-bg-layer');
        const mediaWrap = document.getElementById('agy-live-media-wrap');
        if (mediaWrap) {
          mediaWrap.style.webkitMaskImage = 'none';
          mediaWrap.style.maskImage = 'none';
        }
        if (layer && st.wpMode !== 'video') {
          layer.classList.add('agy-bg-hidden');
        }
      });
  }
  window.__ANTIGRAVITY_REPLAY_REVEAL__ = () => triggerSketchBloomReveal(false);

  function scheduleRevealWhenReady(allowInstant = false) {
    window.__AGY_BOOT_FINISHED__ = true;
    const st = getState();
    if (st.themeMode === 'static') {
      clearRevealRaf();
      return;
    }
    const shouldInstant = allowInstant || !st.sketchReveal;
    if (shouldInstant) {
      window.__AGY_REVEAL_DONE_ONCE__ = true;
      triggerSketchBloomReveal(true);
      return;
    }
    const vidEl = document.getElementById('agy-live-bg-video');
    const imgEl = document.getElementById('agy-live-bg-img');
    const isVideoMode = st.wpMode === 'video' && Boolean(vidEl && vidEl.getAttribute('data-src'));
    if (isVideoMode && vidEl && vidEl.readyState < 2) {
      let fired = false;
      const fire = () => {
        if (fired) return;
        fired = true;
        window.__AGY_REVEAL_DONE_ONCE__ = true;
        triggerSketchBloomReveal(false);
      };
      vidEl.addEventListener('loadeddata', fire, { once: true });
      setTimeout(fire, 650);
    } else if (!isVideoMode && imgEl && imgEl.getAttribute('data-src') && !imgEl.complete) {
      let fired = false;
      const fire = () => {
        if (fired) return;
        fired = true;
        window.__AGY_REVEAL_DONE_ONCE__ = true;
        triggerSketchBloomReveal(false);
      };
      imgEl.addEventListener('load', fire, { once: true });
      setTimeout(fire, 500);
    } else {
      window.__AGY_REVEAL_DONE_ONCE__ = true;
      triggerSketchBloomReveal(false);
    }
  }

  function stopHyperframeFrame() {
    if (window.__AGY_HF_FRAME_RAF__) {
      cancelAnimationFrame(window.__AGY_HF_FRAME_RAF__);
      window.__AGY_HF_FRAME_RAF__ = null;
    }
    if (window.__AGY_HF_FRAME_MSG__) {
      window.removeEventListener('message', window.__AGY_HF_FRAME_MSG__);
      window.__AGY_HF_FRAME_MSG__ = null;
    }
    if (window.__AGY_HF_FRAME_FALLBACK__) {
      clearTimeout(window.__AGY_HF_FRAME_FALLBACK__);
      window.__AGY_HF_FRAME_FALLBACK__ = null;
    }
    const f = document.getElementById('agy-hyperframe-frame');
    if (f) {
      f.onload = null;
      f.style.opacity = '0';
      f.style.display = 'none';
      if (f.getAttribute('data-src')) {
        f.removeAttribute('data-src');
        try { f.src = 'about:blank'; } catch (_) {}
      }
    }
  }

  function syncHyperframeFrame(hfFrame, mainTheme, active) {
    const hfUrl = active && mainTheme && mainTheme.hyperframeUrl
      ? resolveMediaUrl(mainTheme.hyperframeUrl)
      : '';
    if (!hfFrame || !active || !hfUrl) {
      stopHyperframeFrame();
      return false;
    }
    if (hfFrame.getAttribute('data-src') === hfUrl && window.__AGY_HF_FRAME_RAF__) {
      hfFrame.style.display = 'block';
      return true;
    }
    stopHyperframeFrame();
    hfFrame.style.display = 'block';
    hfFrame.style.opacity = '0';
    hfFrame.setAttribute('data-src', hfUrl);

    let duration = 6.0;
    const onMsg = (e) => {
      if (!hfFrame.contentWindow || e.source !== hfFrame.contentWindow) return;
      if (e.data && e.data.type === 'hf-ready') {
        if (window.__AGY_HF_FRAME_FALLBACK__) {
          clearTimeout(window.__AGY_HF_FRAME_FALLBACK__);
          window.__AGY_HF_FRAME_FALLBACK__ = null;
        }
        if (Number(e.data.duration) > 0) duration = Number(e.data.duration);
        hfFrame.style.opacity = '1';
      }
    };
    window.__AGY_HF_FRAME_MSG__ = onMsg;
    window.addEventListener('message', onMsg);
    hfFrame.onload = () => {
      if (hfFrame.getAttribute('data-src') === hfUrl && hfFrame.style.opacity !== '1') {
        window.__AGY_HF_FRAME_FALLBACK__ = setTimeout(() => {
          if (hfFrame.getAttribute('data-src') === hfUrl) {
            hfFrame.style.opacity = '1';
          }
        }, 1200);
      }
    };
    hfFrame.src = hfUrl;

    const t0 = performance.now();
    const tick = (now) => {
      if (!document.body.contains(hfFrame) || hfFrame.style.display === 'none') {
        window.__AGY_HF_FRAME_RAF__ = null;
        return;
      }
      window.__AGY_HF_FRAME_RAF__ = requestAnimationFrame(tick);
      if (document.hidden || !hfFrame.contentWindow) return;
      const t = ((now - t0) * 0.001) % duration;
      try {
        hfFrame.contentWindow.postMessage({ type: 'hf-seek', time: t }, '*');
      } catch (_) {}
    };
    window.__AGY_HF_FRAME_RAF__ = requestAnimationFrame(tick);
    return true;
  }

  function stopHyperframeCanvas() {
    if (window.__AGY_HF_RAF__) {
      cancelAnimationFrame(window.__AGY_HF_RAF__);
      window.__AGY_HF_RAF__ = null;
    }
    const c = document.getElementById('agy-hyperframe-canvas');
    if (c) {
      c.style.display = 'none';
      const ctx = c.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, c.width, c.height);
    }
    window.__AGY_HF_KEY__ = '';
  }

  function syncHyperframeCanvas(canvas, mainTheme, active) {
    if (!canvas || !active || !mainTheme) {
      stopHyperframeCanvas();
      return;
    }
    const scene = String(mainTheme.hyperframeScene || (mainTheme.dynamicPack && mainTheme.dynamicPack.archetype) || 'default').toLowerCase();
    const primary = mainTheme.primary || '#38bdf8';
    const secondary = mainTheme.secondary || '#f472b6';
    const key = `${scene}|${primary}|${secondary}`;
    if (window.__AGY_HF_KEY__ === key && window.__AGY_HF_RAF__) {
      canvas.style.display = 'block';
      return;
    }
    stopHyperframeCanvas();
    window.__AGY_HF_KEY__ = key;
    canvas.style.display = 'block';

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deterministic seeded particles
    const particles = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const count = scene === 'pixel_kaiju' ? 56 : 72;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: rand(),
        y: rand(),
        vx: (rand() - 0.5) * 0.04,
        vy: -(0.02 + rand() * 0.06),
        r: 1.2 + rand() * 3.4,
        phase: rand() * Math.PI * 2,
        alt: rand() > 0.5,
      });
    }

    const drawBolt = (x1, y1, x2, y2, jitter, depth, color, alpha) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = depth;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const segs = 7;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const nx = x1 + (x2 - x1) * t + (Math.sin(t * 17 + alpha * 31 + i * 3.1) * jitter);
        const ny = y1 + (y2 - y1) * t + (Math.cos(t * 13 + alpha * 19 + i * 2.7) * jitter * 0.65);
        ctx.lineTo(nx, ny);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    const t0 = performance.now();
    const render = (now) => {
      if (!document.body.contains(canvas) || canvas.style.display === 'none') {
        window.__AGY_HF_RAF__ = null;
        return;
      }
      window.__AGY_HF_RAF__ = requestAnimationFrame(render);
      if (document.hidden) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(320, Math.round(rect.width * dpr));
      const ch = Math.max(180, Math.round(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const t = (now - t0) * 0.001;
      ctx.clearRect(0, 0, cw, ch);
      ctx.globalCompositeOperation = 'lighter';

      if (scene === 'kaiju_crimson') {
        // 6.5s dramatic cycle: charge dorsal spines -> roar & crimson atomic breath -> ember aftermath
        const cyc = (t % 6.5) / 6.5;
        const charge = Math.max(0, Math.sin(Math.min(1, cyc / 0.42) * Math.PI));
        const blast = cyc > 0.25 && cyc < 0.72 ? Math.sin(((cyc - 0.25) / 0.47) * Math.PI) : 0;

        // Dorsal spines crimson energy pulses
        const spines = [
          [0.57, 0.46], [0.56, 0.39], [0.55, 0.32], [0.53, 0.26], [0.50, 0.21]
        ];
        spines.forEach(([sx, sy], idx) => {
          const wave = Math.max(0, Math.sin(cyc * Math.PI * 2 - idx * 0.55));
          const rad = (0.04 + 0.03 * wave) * ch;
          const g = ctx.createRadialGradient(sx * cw, sy * ch, 0, sx * cw, sy * ch, rad);
          g.addColorStop(0, `rgba(255, 110, 60, ${0.42 * (0.3 + 0.7 * charge)})`);
          g.addColorStop(0.5, `rgba(239, 68, 68, ${0.22 * (0.3 + 0.7 * charge)})`);
          g.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(sx * cw - rad, sy * ch - rad, rad * 2, rad * 2);
        });

        // Atomic breath beam from jaws (0.43, 0.16) upward-left into storm clouds
        if (blast > 0.02) {
          ctx.save();
          ctx.translate(0.43 * cw, 0.16 * ch);
          ctx.rotate(-2.45);
          const len = cw * 0.65 * (0.5 + 0.5 * blast);
          const bw = ch * (0.045 + 0.055 * blast);
          const bg = ctx.createLinearGradient(0, 0, len, 0);
          bg.addColorStop(0, `rgba(255, 240, 210, ${0.82 * blast})`);
          bg.addColorStop(0.18, `rgba(255, 90, 40, ${0.65 * blast})`);
          bg.addColorStop(0.6, `rgba(220, 38, 38, ${0.28 * blast})`);
          bg.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(0, -bw * 0.22);
          ctx.lineTo(len, -bw);
          ctx.lineTo(len, bw);
          ctx.lineTo(0, bw * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Sky shockwave ring
          const ringR = (0.06 + 0.26 * (1 - blast * 0.35)) * cw;
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.32 * blast})`;
          ctx.lineWidth = 3 * dpr;
          ctx.beginPath();
          ctx.arc(0.32 * cw, 0.08 * ch, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Wet street crimson firelight reflection pulse + neon flicker
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
        const sg = ctx.createRadialGradient(0.54 * cw, 0.96 * ch, 0, 0.54 * cw, 0.96 * ch, 0.28 * cw);
        sg.addColorStop(0, `rgba(249, 115, 22, ${0.18 + 0.14 * blast + 0.06 * pulse})`);
        sg.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0.24 * cw, 0.68 * ch, 0.6 * cw, 0.32 * ch);

        // Rising embers
        particles.forEach((p) => {
          const px = ((p.x + t * (0.03 + p.vx * 0.5)) % 1 + 1) % 1;
          const py = ((p.y + t * p.vy * 1.4) % 1 + 1) % 1;
          const a = (0.35 + 0.45 * Math.sin(t * 4 + p.phase)) * (0.7 + 0.3 * blast);
          ctx.fillStyle = p.alt ? `rgba(251, 146, 60, ${a})` : `rgba(239, 68, 68, ${a})`;
          ctx.beginPath();
          ctx.arc(px * cw, py * ch, p.r * 0.85 * dpr, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (scene === 'wlop_cosmic') {
        // Earth horizon warm-cyan orbital glow sweep
        const sweep = 0.5 + 0.5 * Math.sin(t * 0.7);
        const hg = ctx.createRadialGradient(0.35 * cw, 0.44 * ch, 0, 0.35 * cw, 0.44 * ch, 0.42 * cw);
        hg.addColorStop(0, `rgba(251, 191, 36, ${0.10 + 0.08 * sweep})`);
        hg.addColorStop(0.5, `rgba(56, 189, 248, ${0.08 + 0.05 * sweep})`);
        hg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = hg;
        ctx.fillRect(0, 0, cw, ch);

        // Violin resonance aura around (0.48, 0.46)
        const aura = 0.5 + 0.5 * Math.sin(t * 2.1);
        const ag = ctx.createRadialGradient(0.48 * cw, 0.46 * ch, 0, 0.48 * cw, 0.46 * ch, (0.09 + 0.04 * aura) * cw);
        ag.addColorStop(0, `rgba(251, 191, 36, ${0.22 * aura})`);
        ag.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = ag;
        ctx.fillRect(0.3 * cw, 0.25 * ch, 0.36 * cw, 0.42 * ch);

        // Drifting cosmic stardust & golden bokeh
        particles.forEach((p) => {
          const px = ((p.x + t * (0.015 + p.vx * 0.4)) % 1 + 1) % 1;
          const py = ((p.y + t * (p.vy * 0.55)) % 1 + 1) % 1;
          const tw = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.6 + p.phase));
          ctx.fillStyle = p.alt ? `rgba(253, 224, 71, ${tw})` : `rgba(125, 211, 252, ${tw})`;
          ctx.beginPath();
          ctx.arc(px * cw, py * ch, p.r * dpr, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (scene === 'pixel_kaiju') {
        // Atomic shockwave pulse rings at (0.43, 0.72)
        for (let k = 0; k < 2; k++) {
          const ph = ((t * 0.32 + k * 0.5) % 1);
          const rr = (0.05 + ph * 0.38) * cw;
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.42 * (1 - ph)})`;
          ctx.lineWidth = (3.5 - ph * 2) * dpr;
          ctx.beginPath();
          ctx.arc(0.43 * cw, 0.72 * ch, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Crisp square pixel embers
        particles.forEach((p) => {
          const px = ((p.x + t * p.vx * 0.9) % 1 + 1) % 1;
          const py = ((p.y + t * p.vy * 1.5) % 1 + 1) % 1;
          const sz = Math.round(p.r * 1.6 * dpr);
          ctx.fillStyle = p.alt ? 'rgba(251, 146, 60, 0.72)' : 'rgba(56, 189, 248, 0.65)';
          ctx.fillRect(Math.round(px * cw), Math.round(py * ch), sz, sz);
        });
      } else if (scene === 'phantom_voltage') {
        // Crackling electric lightning arcs around Gengar (0.48, 0.36)
        const step = Math.floor(t * 7);
        if (step % 2 === 0 || (t * 7) % 1 < 0.65) {
          const ox = 0.48 * cw;
          const oy = 0.36 * ch;
          const ang1 = (step * 1.9) % (Math.PI * 2);
          const ang2 = (step * 3.1 + 2.1) % (Math.PI * 2);
          drawBolt(ox, oy, ox + Math.cos(ang1) * 0.24 * cw, oy + Math.sin(ang1) * 0.22 * ch, 24 * dpr, 2.6 * dpr, '#facc15', 0.78);
          drawBolt(ox, oy, ox + Math.cos(ang2) * 0.22 * cw, oy + Math.sin(ang2) * 0.20 * ch, 20 * dpr, 2.2 * dpr, '#f43f5e', 0.68);
        }
        // Neon smoke & stars
        particles.forEach((p) => {
          const px = ((p.x + t * p.vx * 0.7) % 1 + 1) % 1;
          const py = ((p.y + t * p.vy * 0.9) % 1 + 1) % 1;
          const tw = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * 5 + p.phase));
          ctx.fillStyle = p.alt ? `rgba(250, 204, 21, ${tw})` : `rgba(45, 212, 191, ${tw})`;
          ctx.beginPath();
          ctx.arc(px * cw, py * ch, p.r * 0.9 * dpr, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (scene === 'luminous_grotto') {
        // Swaying volumetric cyan sunbeams
        for (let b = 0; b < 3; b++) {
          const shift = Math.sin(t * 0.55 + b * 1.4) * 0.04 * cw;
          const xTop = (0.36 + b * 0.14) * cw + shift;
          const bg = ctx.createLinearGradient(xTop, 0, xTop + 0.18 * cw, ch);
          bg.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
          bg.addColorStop(0.7, 'rgba(45, 212, 191, 0.06)');
          bg.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(xTop - 0.04 * cw, 0);
          ctx.lineTo(xTop + 0.05 * cw, 0);
          ctx.lineTo(xTop + 0.26 * cw, ch);
          ctx.lineTo(xTop + 0.08 * cw, ch);
          ctx.closePath();
          ctx.fill();
        }
        // Bioluminescent spores
        particles.forEach((p) => {
          const px = ((p.x + Math.sin(t + p.phase) * 0.015) % 1 + 1) % 1;
          const py = ((p.y + t * p.vy * 0.7) % 1 + 1) % 1;
          const tw = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + p.phase));
          ctx.fillStyle = p.alt ? `rgba(34, 211, 238, ${tw})` : `rgba(232, 121, 249, ${tw})`;
          ctx.beginPath();
          ctx.arc(px * cw, py * ch, p.r * dpr, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        // celestial_eclipse & generic hyperframe
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.2);
        const cg = ctx.createRadialGradient(0.5 * cw, 0.46 * ch, 0.06 * cw, 0.5 * cw, 0.46 * ch, (0.28 + 0.06 * pulse) * cw);
        cg.addColorStop(0, `rgba(251, 191, 36, ${0.22 * pulse})`);
        cg.addColorStop(0.5, `rgba(245, 158, 11, ${0.10 * pulse})`);
        cg.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = cg;
        ctx.fillRect(0, 0, cw, ch);
        particles.forEach((p) => {
          const px = ((p.x + t * p.vx * 0.6) % 1 + 1) % 1;
          const py = ((p.y + t * p.vy * 0.6) % 1 + 1) % 1;
          const tw = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2 + p.phase));
          ctx.fillStyle = p.alt ? `rgba(253, 224, 71, ${tw})` : `rgba(255, 255, 255, ${tw * 0.8})`;
          ctx.beginPath();
          ctx.arc(px * cw, py * ch, p.r * 0.85 * dpr, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    };
    window.__AGY_HF_RAF__ = requestAnimationFrame(render);
  }

  function releaseVideoDecoder(videoEl) {
    if (!videoEl) return;
    try { videoEl.pause(); } catch (e) {}
    videoEl.style.opacity = '0';
    videoEl.style.display = 'none';
    if (videoEl.getAttribute('src') || videoEl.getAttribute('data-src')) {
      videoEl.removeAttribute('src');
      videoEl.removeAttribute('data-src');
      videoEl.removeAttribute('poster');
      try { videoEl.load(); } catch (e) {}
    }
  }

  function syncVideoAndRevealLayer(st, mainTheme, wpImageUrl, wpVideoUrl, isVideoMode, overlayRgb, overlayAlpha, bgPosition, blurStr) {
    const shell = findActiveShell();
    if (!shell) return;

    let layer = document.getElementById('agy-live-bg-layer');
    if (layer && (layer.tagName !== 'AGY-LIVE-BG' || layer.parentElement !== shell)) {
      layer.remove();
      layer = null;
    }
    if (!st.wpEnabled || st.themeMode === 'static') {
      clearRevealRaf();
      stopHyperframeFrame();
      stopHyperframeCanvas();
      releaseVideoDecoder(document.getElementById('agy-live-bg-video'));
      if (layer) layer.remove();
      return;
    }

    if (!layer) {
      layer = document.createElement('agy-live-bg');
      layer.id = 'agy-live-bg-layer';
      layer.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;overflow:hidden;background:transparent;';
      layer.innerHTML = `
        <div id="agy-live-media-wrap" style="position:absolute;inset:0;overflow:hidden;">
          <video id="agy-live-bg-video" autoplay loop playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;opacity:0;transition:opacity 0.3s ease;transform:translateZ(0);backface-visibility:hidden;contain:strict;"></video>
          <img id="agy-live-bg-img" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;" />
          <iframe id="agy-hyperframe-frame" aria-hidden="true" tabindex="-1" style="position:absolute;inset:0;width:100%;height:100%;border:0;z-index:1;pointer-events:none;display:none;opacity:0;"></iframe>
          <canvas id="agy-hyperframe-canvas" style="position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;display:none;"></canvas>
          <div id="agy-live-scrim" style="position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;transition:opacity 0.25s ease;"></div>
        </div>
        <canvas id="agy-sketch-reveal-canvas" style="position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;display:none;"></canvas>
      `;
      shell.insertBefore(layer, shell.firstChild);
    }

    const mediaWrap = document.getElementById('agy-live-media-wrap');
    const videoEl = document.getElementById('agy-live-bg-video');
    const imgEl = document.getElementById('agy-live-bg-img');
    const scrimEl = document.getElementById('agy-live-scrim');
    let hfFrame = document.getElementById('agy-hyperframe-frame');
    if (!hfFrame && mediaWrap) {
      hfFrame = document.createElement('iframe');
      hfFrame.id = 'agy-hyperframe-frame';
      hfFrame.setAttribute('aria-hidden', 'true');
      hfFrame.setAttribute('tabindex', '-1');
      hfFrame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:1;pointer-events:none;display:none;opacity:0;';
      mediaWrap.insertBefore(hfFrame, scrimEl || null);
    }
    let hfCanvas = document.getElementById('agy-hyperframe-canvas');
    if (!hfCanvas && mediaWrap) {
      hfCanvas = document.createElement('canvas');
      hfCanvas.id = 'agy-hyperframe-canvas';
      hfCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;display:none;';
      mediaWrap.insertBefore(hfCanvas, scrimEl || null);
    }

    const secondaryGlowStop = mainTheme.secondaryGlow
      ? `, radial-gradient(circle at 22% 72%, ${mainTheme.secondaryGlow} 0%, transparent 55%)`
      : '';
    if (scrimEl) {
      scrimEl.style.background = 'transparent';
    }

    if (videoEl) videoEl.style.objectPosition = bgPosition || 'center center';
    if (imgEl) imgEl.style.objectPosition = bgPosition || 'center center';

    if (isVideoMode && wpVideoUrl) {
      stopHyperframeFrame();
      stopHyperframeCanvas();
      layer.classList.remove('agy-bg-hidden');
      if (imgEl) {
        imgEl.classList.remove('agy-live-img-motion');
        imgEl.style.display = 'none';
      }
      if (scrimEl) scrimEl.classList.remove('agy-live-caustic-sweep');
      if (videoEl) {
        videoEl.style.display = 'block';
        if (!/^(?:data|blob|file):/i.test(wpVideoUrl)) {
          videoEl.crossOrigin = 'anonymous';
        } else {
          videoEl.removeAttribute('crossorigin');
        }
        if (!st.customVideo && wpImageUrl) {
          videoEl.poster = wpImageUrl;
        } else {
          videoEl.removeAttribute('poster');
        }
        const markVideoReady = () => {
          videoEl.style.opacity = '1';
          if (scrimEl) scrimEl.style.opacity = '1';
        };
        if (videoEl.readyState >= 2) markVideoReady();
        if (videoEl.getAttribute('data-src') !== wpVideoUrl) {
          videoEl.removeAttribute('data-fallback-tried');
          videoEl.style.opacity = '0';
          if (scrimEl) scrimEl.style.opacity = '0';
          videoEl.setAttribute('data-src', wpVideoUrl);
          videoEl.onloadeddata = () => {
            markVideoReady();
            if ((!wpImageUrl || Boolean(st.customVideo)) && mainTheme.unifiedGlass) {
              try {
                const c = document.createElement('canvas');
                c.width = 480;
                c.height = Math.max(240, Math.round(480 * ((videoEl.videoHeight || 1080) / Math.max(1, videoEl.videoWidth || 1920))));
                const gctx = c.getContext('2d');
                if (gctx) {
                  gctx.drawImage(videoEl, 0, 0, c.width, c.height);
                  const frameUrl = c.toDataURL('image/webp', 0.82);
                  c.width = 0; c.height = 0;
                  syncPrebakedGlass(frameUrl, overlayRgb, overlayAlpha, mainTheme.headerBg || '', blurStr);
                } else {
                  c.width = 0; c.height = 0;
                }
              } catch (e) {}
            }
          };
          videoEl.onplaying = markVideoReady;
          videoEl.onerror = () => {
            const fallbackVid = resolveMediaUrl(mainTheme.wallpaperVideo || mainTheme.videoUrl || '');
            if (fallbackVid && wpVideoUrl !== fallbackVid && !videoEl.getAttribute('data-fallback-tried')) {
              videoEl.setAttribute('data-fallback-tried', '1');
              videoEl.removeAttribute('crossorigin');
              videoEl.setAttribute('data-src', fallbackVid);
              videoEl.src = fallbackVid;
              videoEl.load();
              if (!document.hidden) {
                delete videoEl.dataset.agyPausedByHidden;
                playLiveBgVideo();
              } else {
                videoEl.dataset.agyPausedByHidden = '1';
              }
              return;
            }
            videoEl.style.opacity = '0';
            if (scrimEl) scrimEl.style.opacity = '0';
          };
          videoEl.src = wpVideoUrl;
          videoEl.load();
          if (!document.hidden) {
            delete videoEl.dataset.agyPausedByHidden;
            playLiveBgVideo();
          } else {
            videoEl.dataset.agyPausedByHidden = '1';
          }
        } else if (videoEl.paused) {
          if (!document.hidden) {
            delete videoEl.dataset.agyPausedByHidden;
            playLiveBgVideo();
          } else {
            videoEl.dataset.agyPausedByHidden = '1';
          }
        }
      }
      if (!window.__AGY_REVEAL_DONE_ONCE__ && (!st.bootIntro || window.__AGY_BOOT_FINISHED__)) {
        scheduleRevealWhenReady(false);
      } else if (!window.__AGY_REVEAL_RAF__ && mediaWrap) {
        mediaWrap.style.webkitMaskImage = 'none';
        mediaWrap.style.maskImage = 'none';
      }
    } else {
      releaseVideoDecoder(videoEl);
      layer.classList.remove('agy-bg-hidden');
      const isHyperframe = mainTheme.mediaType === 'hyperframe' && st.themeMode === 'dynamic' && !st.customWp;
      if (imgEl && wpImageUrl) {
        if (!/^(?:data|blob|file):/i.test(wpImageUrl)) {
          imgEl.crossOrigin = 'anonymous';
        } else {
          imgEl.removeAttribute('crossorigin');
        }
        imgEl.style.display = 'block';
        imgEl.classList.toggle('agy-live-img-motion', st.themeMode === 'dynamic' && !isHyperframe);
        if (imgEl.getAttribute('data-src') !== wpImageUrl) {
          imgEl.setAttribute('data-src', wpImageUrl);
          imgEl.src = wpImageUrl;
        }
      }
      if (isHyperframe) {
        if (mainTheme.hyperframeUrl && syncHyperframeFrame(hfFrame, mainTheme, true)) {
          stopHyperframeCanvas();
        } else {
          stopHyperframeFrame();
          syncHyperframeCanvas(hfCanvas, mainTheme, true);
        }
      } else {
        stopHyperframeFrame();
        stopHyperframeCanvas();
      }
      if (scrimEl) {
        scrimEl.classList.toggle('agy-live-caustic-sweep', st.themeMode === 'dynamic' && !isHyperframe);
        scrimEl.style.opacity = st.themeMode === 'dynamic' && !isHyperframe ? '1' : '0';
      }
      if (!window.__AGY_REVEAL_DONE_ONCE__ && (!st.bootIntro || window.__AGY_BOOT_FINISHED__)) {
        scheduleRevealWhenReady(false);
      } else if (!window.__AGY_REVEAL_RAF__ && mediaWrap) {
        mediaWrap.style.webkitMaskImage = 'none';
        mediaWrap.style.maskImage = 'none';
      }
    }
  }

  function clearBootTimers() {
    if (Array.isArray(window.__AGY_BOOT_TIMERS__)) {
      window.__AGY_BOOT_TIMERS__.forEach((id) => clearTimeout(id));
    }
    window.__AGY_BOOT_TIMERS__ = [];
    if (window.__AGY_BOOT_CLOCK__) {
      clearInterval(window.__AGY_BOOT_CLOCK__);
      window.__AGY_BOOT_CLOCK__ = null;
    }
    if (window.__AGY_BOOT_HEX__) {
      clearInterval(window.__AGY_BOOT_HEX__);
      window.__AGY_BOOT_HEX__ = null;
    }
    if (window.__AGY_BOOT_KEYDOWN__) {
      window.removeEventListener('keydown', window.__AGY_BOOT_KEYDOWN__, true);
      window.__AGY_BOOT_KEYDOWN__ = null;
    }
  }

  function stopBootAudio() {
    if (window.__AGY_BOOT_AUDIO__) {
      try {
        window.__AGY_BOOT_AUDIO__.pause();
        window.__AGY_BOOT_AUDIO__.currentTime = 0;
      } catch (e) {}
      window.__AGY_BOOT_AUDIO__ = null;
    }
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (e) {}
  }

  function teardownBootOverlay() {
    clearBootTimers();
    stopBootAudio();
    const ov = document.getElementById('agy-boot-overlay');
    if (ov) ov.remove();
    const fl = document.getElementById('agy-flash-curtain');
    if (fl) fl.remove();
    const st = document.getElementById('agy-boot-styles');
    if (st) st.remove();
  }

  function mountBootSequence(forceReplay = false) {
    const st = getState();
    if (!forceReplay && (st.themeMode === 'static' || !st.bootIntro || window.__AGY_BOOT_PLAYED__)) {
      return;
    }
    if (st.themeMode === 'static' && forceReplay) {
      applyTheme({ themeMode: 'dynamic' });
    }
    window.__AGY_BOOT_PLAYED__ = true;
    window.__AGY_BOOT_FINISHED__ = false;
    const activeThemeName = st.themeName || getDefaultThemeKey();
    const mainTheme = THEMES[activeThemeName] || THEMES[getDefaultThemeKey()] || {};
    const pack = resolveDynamicPack(mainTheme);
    const ui = pack.uiDesign || mainTheme.uiDesign || {};
    const wpUrl = resolveMediaUrl(st.customWp || mainTheme.wallpaper || mainTheme.posterUrl || '');
    const bootCtx = {
      ...window.__AGY_INTERNAL__,
      themeName: activeThemeName,
      mainTheme,
      pack,
      primary: mainTheme.primary || '#60a5fa',
      secondary: mainTheme.secondary || mainTheme.primary || '#38bdf8',
      glow: mainTheme.glow || 'rgba(96, 165, 250, 0.35)',
      secondaryGlow: mainTheme.secondaryGlow || mainTheme.glow || 'rgba(59, 130, 246, 0.25)',
      wallpaper: wpUrl,
      petSpriteUrl: mainTheme.petSpriteUrl ? resolveMediaUrl(mainTheme.petSpriteUrl) : '',
      agentAvatar: (st.agentAvatar && st.agentAvatar !== 'none')
        ? st.agentAvatar
        : (mainTheme.agentAvatar ? resolveMediaUrl(mainTheme.agentAvatar) : ''),
      workIdentity: pack.workIdentity || mainTheme.workIdentity || {},
      emblemSvgInner: ui.emblemSvgInner || '',
      hudWidget: ui.hudWidget || {},
      voiceWelcome: pack.voiceWelcome || mainTheme.voiceWelcome || ''
    };
    const fallbackAfterBootFail = () => {
      teardownBootOverlay();
      window.__AGY_BOOT_FINISHED__ = true;
      showThemeIntro(mainTheme, forceReplay);
      scheduleRevealWhenReady(true);
      syncDynamicFxLayer(true, mainTheme);
      removeDynamicHudWidgets();
      syncBetterPet(true, mainTheme, st.petEnabled !== false);
    };
    if (typeof window.__AGY_LAZY_BOOT__ === 'function') {
      try {
        window.__AGY_LAZY_BOOT__(bootCtx, forceReplay);
      } catch (_) {
        fallbackAfterBootFail();
      }
      return;
    }
    loadLazyModule('boot')
      .then((fn) => {
        if (typeof fn === 'function') fn(bootCtx, forceReplay);
        else fallbackAfterBootFail();
      })
      .catch(fallbackAfterBootFail);
  }
  window.__ANTIGRAVITY_REPLAY_BOOT__ = () => mountBootSequence(true);

  function ensureGreetingFonts() {
    if (document.getElementById('agy-greeting-font-style')) return;
    const host = document.head || document.documentElement;
    if (!host) return;
    const subsets = [
      {
        src: resolveMediaUrl(BOOT_ASSETS.greetingFontVi || 'assets/fonts/mali-500-vi.woff2'),
        range: 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB'
      },
      {
        src: resolveMediaUrl(BOOT_ASSETS.greetingFontLatinExt || 'assets/fonts/mali-500-latin-ext.woff2'),
        range: 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF'
      },
      {
        src: resolveMediaUrl(BOOT_ASSETS.greetingFontLatin || 'assets/fonts/mali-500-latin.woff2'),
        range: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'
      }
    ];
    const fontEl = document.createElement('style');
    fontEl.id = 'agy-greeting-font-style';
    fontEl.textContent = subsets.map((s) => `
      @font-face {
        font-family: 'AgyTawaMali';
        font-style: normal;
        font-weight: 500;
        font-display: swap;
        src: url("${sanitizeCssUrl(s.src)}") format('woff2');
        unicode-range: ${s.range};
      }`).join('\n');
    host.appendChild(fontEl);
  }

  function ensureThemeFonts() {
    if (document.getElementById('agy-new-themes-fonts')) return;
    const host = document.head || document.documentElement;
    if (!host) return;
    const link = document.createElement('link');
    link.id = 'agy-new-themes-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Chakra+Petch:wght@500;600;700&family=Cormorant+Garamond:wght@600;700&family=JetBrains+Mono:wght@400;500;600&family=Lora:wght@400;500;600;700&family=Nunito:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Quicksand:wght@500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap';
    host.appendChild(link);
  }

  function applyTheme(overrides = {}) {
    const st = { ...getState(), ...overrides };
    st.themeMode = st.themeMode === 'static' ? 'static' : 'dynamic';
    const mainTheme = THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
    if (overrides.themeName !== undefined && overrides.wpMode === undefined && st.themeMode === 'dynamic' && (mainTheme.wallpaperVideo || mainTheme.videoUrl)) {
      st.wpMode = 'video';
    }
    ensureThemeFonts();
    if (st.tawaGreeting) ensureGreetingFonts();
    try {
      localStorage.setItem(STORAGE_THEME, st.themeName);
      localStorage.setItem(STORAGE_BUBBLE, st.bubbleName);
      localStorage.setItem(STORAGE_INPUT, st.inputStyle);
      localStorage.setItem(STORAGE_DIMMING, String(st.dimming));
      localStorage.setItem(STORAGE_WP_ENABLED, String(st.wpEnabled));
      localStorage.setItem(STORAGE_WP_MODE, st.wpMode);
      localStorage.setItem(STORAGE_THEME_MODE, st.themeMode);
      if (overrides.customWp !== undefined) {
        localStorage.setItem(STORAGE_CUSTOM_WP, overrides.customWp);
      }
      if (overrides.customVideo !== undefined) {
        localStorage.setItem(STORAGE_CUSTOM_VIDEO, overrides.customVideo);
      }
      if (overrides.savedImages !== undefined) {
        localStorage.setItem(STORAGE_SAVED_IMAGES, JSON.stringify(st.savedImages));
      }
      if (overrides.savedVideos !== undefined) {
        localStorage.setItem(STORAGE_SAVED_VIDEOS, JSON.stringify(st.savedVideos));
      }
      if (overrides.taskVoices !== undefined) {
        localStorage.setItem(STORAGE_TASK_VOICES, JSON.stringify(st.taskVoices));
      }
      if (overrides.taskVoiceEnabled !== undefined) {
        localStorage.setItem(STORAGE_TASK_VOICE_ENABLED, String(st.taskVoiceEnabled));
      }
      if (overrides.taskVoiceVol !== undefined) {
        localStorage.setItem(STORAGE_TASK_VOICE_VOL, String(st.taskVoiceVol));
      }
      if (overrides.syncPetVoice !== undefined) {
        localStorage.setItem(STORAGE_SYNC_PET_VOICE, String(st.syncPetVoice !== false));
      }
      if (overrides.petVoiceOverrides !== undefined) {
        localStorage.setItem(STORAGE_PET_VOICE_OVERRIDES, JSON.stringify(st.petVoiceOverrides || {}));
      }
      if (overrides.customGreetings !== undefined) {
        localStorage.setItem(STORAGE_CUSTOM_GREETINGS, JSON.stringify(st.customGreetings));
      }
      if (overrides.bootIntro !== undefined) {
        localStorage.setItem(STORAGE_BOOT_INTRO, String(st.bootIntro));
      }
      if (overrides.sketchReveal !== undefined) {
        localStorage.setItem(STORAGE_SKETCH_REVEAL, String(st.sketchReveal));
      }
      if (overrides.tawaGreeting !== undefined) {
        localStorage.setItem(STORAGE_TAWA_GREETING, String(st.tawaGreeting));
      }
      if (overrides.userAvatar !== undefined) {
        localStorage.setItem(STORAGE_USER_AVATAR, overrides.userAvatar);
      }
      if (overrides.agentAvatar !== undefined) {
        localStorage.setItem(STORAGE_AGENT_AVATAR, overrides.agentAvatar);
      }
      if (overrides.glassBlur !== undefined) {
        localStorage.setItem(STORAGE_GLASS_BLUR, String(st.glassBlur));
      }
      if (overrides.avatarSize !== undefined) {
        localStorage.setItem(STORAGE_AVATAR_SIZE, String(st.avatarSize));
      }
      if (overrides.avatarRadius !== undefined) {
        localStorage.setItem(STORAGE_AVATAR_RADIUS, String(st.avatarRadius));
      }
      // Persist sound settings; auto-mute when switching to Static mode
      if (overrides.soundMuted !== undefined) {
        localStorage.setItem(STORAGE_SOUND_MUTED, String(overrides.soundMuted));
      } else if (overrides.themeMode === 'static') {
        // Don't auto-mute, but mark mode so isSoundEnabled() returns false
      }
      if (overrides.soundVolume !== undefined) {
        localStorage.setItem(STORAGE_SOUND_VOLUME, String(overrides.soundVolume));
      }
      localStorage.setItem(STORAGE_VOICE_ENABLED, String(st.voiceEnabled));
      localStorage.setItem(STORAGE_INTRO_ENABLED, String(st.introEnabled));
      localStorage.setItem(STORAGE_PET_ENABLED, String(st.petEnabled));
      localStorage.setItem(STORAGE_PET_CHAT_DOCK, String(st.petChatDocked !== false));
    } catch (e) {}

    if (typeof window !== 'undefined' && !window.__AGY_SYNC_CONFIG_FROM_DAEMON__) {
      window.__AGY_SYNC_CONFIG_FROM_DAEMON__ = (partial) => {
        if (!partial || typeof partial !== 'object') return;
        try {
          if (typeof partial.petEnabled === 'boolean') {
            localStorage.setItem(STORAGE_PET_ENABLED, String(partial.petEnabled));
            const cur = getState();
            syncBetterPet(cur.themeMode !== 'static', THEMES[cur.themeName] || {}, partial.petEnabled);
          }
        } catch (_) {}
      };
    }

    if (window.agySaveThemeConfig) {
      try {
        window.agySaveThemeConfig(JSON.stringify(st));
      } catch (e) {}
    }

    if (
      overrides.themeName !== undefined ||
      overrides.customWp !== undefined ||
      overrides.customVideo !== undefined ||
      overrides.wpMode !== undefined
    ) {
      window.__AGY_REVEAL_DONE_ONCE__ = false;
    }

    const bubbleTheme = THEMES[st.bubbleName] || mainTheme;
    const wpUrl = resolveMediaUrl(st.customWp || mainTheme.wallpaper || mainTheme.posterUrl || '');
    const wpVideoUrl = resolveMediaUrl(st.customVideo || mainTheme.wallpaperVideo || mainTheme.videoUrl || '');
    const isVideoMode = st.themeMode === 'dynamic' && Boolean(wpVideoUrl) && st.wpMode !== 'image';

    const oldLegacy = document.getElementById('antigravity-ho-ly-chibi-theme');
    if (oldLegacy) oldLegacy.remove();

    let styleEl = document.getElementById('antigravity-custom-theme-active');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'antigravity-custom-theme-active';
      document.head.appendChild(styleEl);
    }

    // Full-screen wallpaper stays sharp and unobstructed everywhere outside text panels;
    // `dimming` controls localized text-card scrim opacity instead of veiling the artwork.
    const textScrimAlpha = Math.min(0.84, Math.max(0.28, (Number.isFinite(st.dimming) ? st.dimming : 52) / 100));
    const overlayAlpha = 0;
    const overlayRgb = mainTheme.overlayRgb || (mainTheme.isLight ? '245, 248, 252' : '8, 11, 18');
    const bgPosition = mainTheme.bgPosition || 'center center';
    const secondaryGlowStop = mainTheme.secondaryGlow
      ? `, radial-gradient(circle at 22% 72%, ${mainTheme.secondaryGlow} 0%, transparent 55%)`
      : '';

    const toFastBgUrl = (raw) => {
      if (!raw || typeof raw !== 'string') return '';
      if (!raw.startsWith('data:image/')) return raw;
      const cache = window.__AGY_WP_BLOB_CACHE__ || (window.__AGY_WP_BLOB_CACHE__ = new Map());
      const key = `${raw.length}:${raw.slice(0, 64)}:${raw.slice(-24)}`;
      if (cache.has(key)) return cache.get(key);
      try {
        const comma = raw.indexOf(',');
        if (comma === -1) return raw;
        const meta = raw.slice(5, comma);
        const isB64 = /;base64$/i.test(meta);
        const mime = meta.replace(/;base64$/i, '') || 'image/webp';
        const dataPart = raw.slice(comma + 1);
        const binStr = isB64 ? atob(dataPart) : decodeURIComponent(dataPart);
        const len = binStr.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
        const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
        if (cache.size > 6) {
          const oldest = cache.keys().next().value;
          try { URL.revokeObjectURL(cache.get(oldest)); } catch (_) {}
          cache.delete(oldest);
        }
        cache.set(key, blobUrl);
        return blobUrl;
      } catch (_) {
        return raw;
      }
    };

    const fastWpUrl = toFastBgUrl(wpUrl);
    let bgLayers = '';
    if (fastWpUrl) {
      bgLayers = `url("${fastWpUrl}")`;
    } else {
      bgLayers = mainTheme.pureBg || `radial-gradient(circle at 75% 30%, ${mainTheme.glow} 0%, transparent 60%), linear-gradient(160deg, rgba(${overlayRgb}, 0.96) 0%, #070910 100%)`;
    }
    document.documentElement.style.setProperty('--agy-wp-bg', bgLayers);

    const wpCss = st.wpEnabled ? `
      .agy-shell {
        background-image: var(--agy-wp-bg) !important;
        background-size: cover !important;
        background-position: ${bgPosition} !important;
        background-repeat: no-repeat !important;
        image-rendering: auto !important;
      }
      /* Keep transparent scrollers on GPU composited-scrolling layers */
      .agy-shell .overflow-y-auto {
        will-change: scroll-position;
      }
      .agy-sheet,
      .agy-inset-shell,
      .browser-hole-opaque,
      [data-main-content-body="true"],
      [data-side-panel-body="true"],
      [class*="agy-inset-shell"],
      [class*="--shell-canvas"],
      .agy-shell div.absolute.bottom-0.pointer-events-none,
      .agy-shell [class*="z-50"] .pointer-events-none.right-full,
      .agy-shell .bg-background:not(.settings-modal-container):not(.settings-modal-container *):not(#agy-custom-theme-modal-backdrop *) {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
      }
      /* Browser split-pane hole cutout: keep wallpaper & L-glass visible outside [data-browser-hole] without covering live BrowserView */
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"]::after {
        content: "";
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        background-image: var(--agy-wp-bg);
        background-size: cover;
        background-position: ${bgPosition};
        background-repeat: no-repeat;
        clip-path: var(--agy-hole-clip, none);
        will-change: transform;
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] > :not([data-has-browser-hole="true"]):not([data-browser-hole]:not([data-browser-hole="false"])):not(.settings-modal-container),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] .browser-hole-opaque:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-pane-id]:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-tiling-pane]:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-main-content-header]:not([data-has-browser-hole="true"]),
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-side-panel-strip]:not([data-has-browser-hole="true"]) {
        background: transparent !important;
        background-color: transparent !important;
        background-image: none !important;
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] :is([data-main-content-body], [data-side-panel-body]):not([data-has-browser-hole="true"]) {
        box-shadow: none !important;
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] [data-split-sash] {
        background: ${mainTheme.headerBorder || mainTheme.borderColor || 'rgba(56, 189, 248, 0.18)'} !important;
        background-image: none !important;
      }
    ` : `
      .agy-shell {
        background: #111113 !important;
      }
    `;

    const defaultCornerSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Cpath d='M2 20 L2 6 Q2 2 6 2 L20 2' stroke='%23fbbf24' stroke-width='1.5' fill='none' opacity='0.65'/%3E%3Ccircle cx='6' cy='6' r='2' fill='%23fbbf24' opacity='0.75'/%3E%3C/svg%3E";
    const cornerFiligreeUrl = bubbleTheme.cornerSvg || defaultCornerSvg;

    const bubbleStickerCss = bubbleTheme.sticker ? (bubbleTheme.isOrnament ? `
      .group\\/user-input-step {
        padding-top: 18px !important;
      }
      .agy-user-bubble-frame::before {
        content: "";
        position: absolute;
        top: ${bubbleTheme.stickerTop}px;
        right: ${bubbleTheme.stickerRight}px;
        width: ${bubbleTheme.stickerW}px;
        height: ${bubbleTheme.stickerH}px;
        background-image: url("${bubbleTheme.sticker}");
        background-size: contain;
        background-position: center;
        background-repeat: no-repeat;
        z-index: 25;
        pointer-events: none;
      }
    ` : `
      .group\\/user-input-step {
        padding-top: ${Math.max(36, Math.abs(bubbleTheme.stickerTop) + 8)}px !important;
      }
      .agy-user-bubble-frame::before {
        content: "";
        position: absolute;
        top: ${bubbleTheme.stickerTop}px;
        right: ${bubbleTheme.stickerRight}px;
        width: ${bubbleTheme.stickerW}px;
        height: ${bubbleTheme.stickerH}px;
        background-image: url("${bubbleTheme.sticker}");
        background-size: contain;
        background-position: bottom center;
        background-repeat: no-repeat;
        z-index: 25;
        pointer-events: none;
        ${st.themeMode === 'dynamic' ? 'transition: transform 0.2s ease;' : 'transition: none;'}
      }
    `) : `
      .agy-user-bubble-frame::before { display: none !important; }
    `;

    const showInputSticker = st.inputStyle !== 'minimal' && bubbleTheme.sticker;
    const inputStickerCss = showInputSticker ? (bubbleTheme.isOrnament ? `
      .surface-composer {
        margin-top: 14px !important;
        overflow: visible !important;
      }
      .surface-composer::before {
        content: "";
        position: absolute;
        top: ${bubbleTheme.stickerTop}px;
        right: 16px;
        width: ${bubbleTheme.stickerW + 8}px;
        height: ${bubbleTheme.stickerH + 2}px;
        background-image: url("${bubbleTheme.sticker}");
        background-size: contain;
        background-position: center;
        background-repeat: no-repeat;
        z-index: 30;
        pointer-events: none;
      }
      .surface-composer::after { display: none !important; content: none !important; }
    ` : `
      .surface-composer {
        margin-top: 24px !important;
        overflow: visible !important;
      }
      .surface-composer::before {
        content: "";
        position: absolute;
        top: ${bubbleTheme.stickerTop - 4}px;
        right: 16px;
        width: ${bubbleTheme.stickerW + 6}px;
        height: ${bubbleTheme.stickerH + 6}px;
        background-image: url("${bubbleTheme.sticker}");
        background-size: contain;
        background-position: bottom center;
        background-repeat: no-repeat;
        z-index: 30;
        pointer-events: none;
      }
      .surface-composer::after { display: none !important; content: none !important; }
    `) : `
      .surface-composer::before,
      .surface-composer::after { display: none !important; content: none !important; }
    `;

    const isLightTheme = Boolean(mainTheme.isLight);
    const ovPartsRaw = String(overlayRgb || '').split(',').map((x) => parseInt(x.trim(), 10));
    const ovNums = (ovPartsRaw.length === 3 && ovPartsRaw.every((n) => Number.isFinite(n)))
      ? ovPartsRaw
      : (isLightTheme ? [244, 247, 252] : [14, 44, 106]);
    const [oL, oC, oH] = rgbToOklch(ovNums[0], ovNums[1], ovNums[2]);
    const ovDeepStr = isLightTheme
      ? `${Math.max(226, ovNums[0] - 10)}, ${Math.max(228, ovNums[1] - 8)}, ${Math.max(234, ovNums[2] - 6)}`
      : oklchToRgb(Math.max(0.22, oL - 0.07), oC * 0.95, oH).join(', ');
    const ovCardStr = isLightTheme
      ? ovNums.join(', ')
      : oklchToRgb(Math.min(0.42, oL + 0.045), Math.min(0.17, oC * 1.12), oH).join(', ');
    const ovHeaderStr = isLightTheme
      ? ovNums.join(', ')
      : oklchToRgb(Math.min(0.43, oL + 0.055), Math.min(0.17, oC * 1.14), oH).join(', ');
    const ovElevatedStr = isLightTheme
      ? `${Math.min(255, ovNums[0] + 4)}, ${Math.min(255, ovNums[1] + 4)}, ${Math.min(255, ovNums[2] + 3)}`
      : oklchToRgb(Math.min(0.46, oL + 0.080), Math.min(0.18, oC * 1.18), oH).join(', ');

    const parsedPri = parseCssColor(mainTheme.primary) || (isLightTheme ? { r: 37, g: 99, b: 235, a: 1 } : { r: 125, g: 211, b: 252, a: 1 });
    const parsedSec = parseCssColor(mainTheme.secondary) || (isLightTheme ? { r: 99, g: 102, b: 241, a: 1 } : { r: 226, g: 232, b: 240, a: 1 });
    const priRgbStr = `${Math.round(parsedPri.r)}, ${Math.round(parsedPri.g)}, ${Math.round(parsedPri.b)}`;
    const secRgbStr = `${Math.round(parsedSec.r)}, ${Math.round(parsedSec.g)}, ${Math.round(parsedSec.b)}`;
    const primaryFg = contrastRatio(parsedPri, { r: 9, g: 13, b: 22, a: 1 }) >= contrastRatio(parsedPri, { r: 255, g: 255, b: 255, a: 1 })
      ? '#090d16'
      : '#ffffff';

    const themeAiCardBorder = mainTheme.aiCardBorder || mainTheme.borderColor || (isLightTheme ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.30)');
    const themeHeaderBorder = mainTheme.headerBorder || themeAiCardBorder;
    const glassRimBorder = isLightTheme ? themeAiCardBorder : 'rgba(255, 255, 255, 0.34)';
    const glassInnerSheen = isLightTheme ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.56)';
    const glassRimShadow = isLightTheme
      ? `inset 0 1px 0 ${glassInnerSheen}, 0 2px 10px rgba(0, 0, 0, 0.08)`
      : `inset 0 1px 1px rgba(255, 255, 255, 0.56), inset 1px 0 1px rgba(255, 255, 255, 0.26), inset 0 -1px 2px rgba(${priRgbStr}, 0.36), inset -1px 0 1px rgba(${secRgbStr}, 0.22), 0 10px 30px rgba(0, 0, 0, 0.24)`;
    const crystalGlassBlur = 'none';
    const causticStyle = resolveCausticStyle(mainTheme);
    try { document.documentElement.dataset.agyCausticStyle = causticStyle; } catch (_) {}
    const causticBgUrl = isLightTheme ? '' : buildCausticDataUri(mainTheme.primary || '#38bdf8', mainTheme.secondary || '#e2e8f0', causticStyle);
    const brightBoostAlpha = mainTheme.brightBackdrop ? 0.04 : 0;

    const topbarGlassBg = mainTheme.headerBg
      || (isLightTheme
        ? `rgba(${ovHeaderStr}, 0.80)`
        : `linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(${ovElevatedStr}, 0.14) 36%, rgba(${ovNums.join(', ')}, 0.20) 100%)`);
    const sidebarGlassBg = mainTheme.sidebarBg
      || (isLightTheme
        ? `rgba(${overlayRgb}, 0.74)`
        : `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(${ovElevatedStr}, ${Math.min(0.18, 0.09 + brightBoostAlpha).toFixed(2)}) 34%, rgba(${ovNums.join(', ')}, ${Math.min(0.24, 0.16 + brightBoostAlpha).toFixed(2)}) 82%, rgba(${priRgbStr}, 0.14) 100%)`);
    const rightPanelGlassBg = mainTheme.sidebarBg
      || (isLightTheme
        ? `rgba(${overlayRgb}, 0.76)`
        : `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(${ovElevatedStr}, ${Math.min(0.18, 0.09 + brightBoostAlpha).toFixed(2)}) 34%, rgba(${ovNums.join(', ')}, ${Math.min(0.24, 0.16 + brightBoostAlpha).toFixed(2)}) 82%, rgba(${priRgbStr}, 0.14) 100%)`);
    const sidebarSolidVar = (!String(sidebarGlassBg).includes('gradient') && parseCssColor(sidebarGlassBg))
      ? sidebarGlassBg
      : `rgba(${ovNums.join(', ')}, ${isLightTheme ? '0.76' : Math.min(0.24, 0.18 + brightBoostAlpha).toFixed(2)})`;

    const aiParsed = extractFirstColor(mainTheme.aiCardBg) || extractFirstColor(mainTheme.cardBg);
    const aiRgbStr = aiParsed ? `${Math.round(aiParsed.r)}, ${Math.round(aiParsed.g)}, ${Math.round(aiParsed.b)}` : ovCardStr;
    const aiAlphaHi = Math.min(0.22, Math.max(0.12, textScrimAlpha * 0.18 + brightBoostAlpha)).toFixed(2);
    const aiAlphaLo = Math.min(0.30, Math.max(0.18, textScrimAlpha * 0.26 + brightBoostAlpha)).toFixed(2);
    const aiCardResolvedBg = st.wpEnabled
      ? (isLightTheme
        ? `rgba(${aiRgbStr}, 0.78)`
        : `linear-gradient(128deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.03) 14%, rgba(${ovCardStr}, ${aiAlphaHi}) 32%, rgba(${ovNums.join(', ')}, ${aiAlphaLo}) 84%, rgba(${priRgbStr}, 0.14) 100%)`)
      : (mainTheme.aiCardBg || (isLightTheme ? 'rgba(248, 250, 252, 0.88)' : `linear-gradient(128deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.03) 14%, rgba(${ovCardStr}, 0.14) 32%, rgba(${ovNums.join(', ')}, 0.22) 84%, rgba(${priRgbStr}, 0.14) 100%)`));
    const cardSolidVar = (mainTheme.cardBg && !String(mainTheme.cardBg).includes('gradient') && parseCssColor(mainTheme.cardBg))
      ? mainTheme.cardBg
      : `rgba(${ovCardStr}, ${isLightTheme ? '0.86' : '0.22'})`;

    const codeBlockBg = isLightTheme ? `rgba(${ovDeepStr}, 0.78)` : `rgba(${ovDeepStr}, 0.42)`;
    const inlineCodeBg = isLightTheme ? `rgba(${ovDeepStr}, 0.70)` : `rgba(${ovDeepStr}, 0.38)`;

    const cleanComposerBg = isLightTheme
      ? `rgba(${ovElevatedStr}, 0.90)`
      : `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(${ovCardStr}, ${st.inputStyle === 'glass' ? '0.16' : '0.20'}) 32%, rgba(${ovDeepStr}, ${st.inputStyle === 'glass' ? '0.28' : '0.34'}) 86%, rgba(${priRgbStr}, 0.16) 100%)`;
    const cleanComposerBorder = themeAiCardBorder;
    const cleanComposerFocusBorder = mainTheme.primary || 'rgba(56, 189, 248, 0.65)';
    const cleanSoftHairline = themeHeaderBorder;
    const cleanBubbleBg = isLightTheme
      ? `rgba(${ovElevatedStr}, 0.86)`
      : `linear-gradient(128deg, rgba(255, 255, 255, 0.18) 0%, rgba(${ovElevatedStr}, 0.24) 100%)`;
    const cleanBubbleBorder = themeAiCardBorder;

    const sidebarBg = sidebarGlassBg;
    const sidebarHoverBg = mainTheme.sidebarHoverBg || (isLightTheme ? `rgba(${priRgbStr}, 0.12)` : `rgba(${priRgbStr}, 0.22)`);
    const btnBg = mainTheme.btnBg || (isLightTheme ? `rgba(${ovDeepStr}, 0.85)` : `rgba(${ovElevatedStr}, 0.26)`);
    const modalBg = mainTheme.modalBg || (isLightTheme ? `rgba(${overlayRgb}, 0.97)` : `rgba(${ovDeepStr}, 0.78)`);
    const modalHeaderBg = mainTheme.modalHeaderBg || (isLightTheme ? `rgba(${ovDeepStr}, 0.92)` : `rgba(${ovHeaderStr}, 0.68)`);
    const innerBubbleBorder = bubbleTheme.isScroll
      ? '2px solid #78350f'
      : (bubbleTheme.innerBorder || `1px solid ${themeAiCardBorder}`);

    const isLight = isLightTheme;
    const uiInk = mainTheme.uiTextColor || (isLight ? '#0f172a' : '#ffffff');
    const uiMutedInk = mainTheme.uiMutedColor || (isLight ? '#334155' : 'rgba(241, 245, 249, 0.95)');
    const headingInk = mainTheme.headingColor || mainTheme.primary || uiInk;
    const shadowRgb = mainTheme.textShadowRgb || '0, 0, 0';
    const uiShadow = isLight
      ? '0 1px 2px rgba(255, 255, 255, 0.92), 0 0 6px rgba(255, 255, 255, 0.72)'
      : `0 1px 2px rgba(${shadowRgb}, 0.98), 0 0 4px rgba(${shadowRgb}, 0.90), 0 0 10px rgba(${shadowRgb}, 0.56)`;
    const pillBg = mainTheme.pillBg || (isLight ? `rgba(${ovHeaderStr}, 0.88)` : `rgba(${ovElevatedStr}, 0.32)`);
    const pillHoverBg = mainTheme.pillHoverBg || (isLight ? `rgba(${priRgbStr}, 0.14)` : `rgba(${priRgbStr}, 0.28)`);
    const pillText = mainTheme.pillTextColor || uiInk;
    const pillBorder = mainTheme.pillBorder || (isLight ? `rgba(${priRgbStr}, 0.28)` : `rgba(${priRgbStr}, 0.44)`);
    const preCodeBg = isLight ? `rgba(${ovDeepStr}, 0.76)` : `rgba(${ovDeepStr}, 0.42)`;

    const mainPack = resolveDynamicPack(mainTheme);
    const uiDesign = mainPack.uiDesign || { fontVibe: 'sans', cardRadiusPx: 14, borderStyle: 'solid', accentGlowIntensity: 1 };
    const cardRadiusPx = Number.isFinite(uiDesign.cardRadiusPx) ? uiDesign.cardRadiusPx : 14;
    const borderStyle = uiDesign.borderStyle || 'solid';
    const fontPair = getThemeFontPairing(mainTheme, mainPack);
    const fontVibeStack = fontPair.heading;
    const fontBodyStack = fontPair.body;
    const glowIntensity = Number.isFinite(uiDesign.accentGlowIntensity) ? uiDesign.accentGlowIntensity : 1;

    function applyVfxBlueprint(themeObj, stateObj) {
      const th = themeObj || {};
      const stCur = stateObj || {};
      const vfx = (th.vfxSpec && typeof th.vfxSpec === 'object') ? th.vfxSpec : {};
      const isDyn = stCur.themeMode === 'dynamic';
      const lightMode = Boolean(th.isLight);
      const pColor = th.primary || '#38bdf8';
      const sColor = th.secondary || pColor;
      const hairline = lightMode ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.08)';

      // 1. Left Column (Sidebar — clean outer floating panel, borderless inner rows, safe virtual-list hitboxes)
      const lc = (vfx.leftColumn && typeof vfx.leftColumn === 'object') ? vfx.leftColumn : {};
      const surfaceMode = lc.surfaceMode || 'smoked-glass';
      const density = lc.density === 'compact' ? 'compact' : (lc.density === 'spacious' ? 'spacious' : 'balanced');
      const sidebarNavSel = '.agy-shell [role="navigation"][aria-label="Sidebar"]';
      const sidebarStaticItemSel = `${sidebarNavSel} :is([data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="settings-button"], a.agy-sidebar-nav-link, [class*="group/headerbtn"], #agy-custom-theme-sidebar-btn)`;
      const sidebarRowSel = `${sidebarNavSel} :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)`;
      const sidebarHoverSel = `${sidebarNavSel} :is([data-testid="new-conversation-button"], [data-testid="automations-button"], [data-testid="settings-button"], [data-testid="conversation-row-sidebar"], .agy-sidebar-row, [class*="group/headerbtn"], a.agy-sidebar-nav-link, #agy-custom-theme-sidebar-btn)`;
      const sidebarSubtleHoverBg = th.sidebarHoverBg || sidebarHoverBg;
      const sidebarActiveBg = th.cardSelectedBg || th.sidebarHoverBg || sidebarHoverBg;
      const itemPad = density === 'compact' ? '4px 8px' : (density === 'spacious' ? '8px 12px' : '6px 10px');
      const itemMargin = density === 'compact' ? '1px 4px' : (density === 'spacious' ? '3px 8px' : '2px 6px');
      const lcRadius = Math.min(16, Math.max(4, Number(lc.radiusPx) || 12));
      const lcBorder = themeHeaderBorder;

      let leftColumnCss = `
        ${sidebarNavSel} {
          margin: 0 !important;
          width: 100% !important;
          height: 100% !important;
          border-radius: 0 !important;
          border: none !important;
          border-right: 1px solid ${lcBorder} !important;
          box-shadow: none !important;
          overflow: hidden !important;
          backdrop-filter: none !important;
          position: relative !important;
          z-index: 5 !important;
          -webkit-app-region: no-drag !important;
          pointer-events: auto !important;
          background: ${sidebarGlassBg} !important;
          background-image: none !important;
        }
        .agy-shell [data-testid="conversation-list-sidebar"],
        .agy-shell [data-testid="conversation-row-sidebar"] {
          -webkit-app-region: no-drag !important;
          pointer-events: auto !important;
        }
        ${sidebarStaticItemSel} {
          background: transparent !important;
          background-image: none !important;
          border-radius: ${Math.max(4, lcRadius - 2)}px !important;
          border: none !important;
          box-shadow: none !important;
          margin: ${itemMargin} !important;
          padding: ${itemPad} !important;
          position: relative !important;
          ${isDyn ? 'transition: background-color 0.16s ease, color 0.16s ease !important;' : 'transition: none !important;'}
        }
        ${sidebarRowSel} {
          background: transparent !important;
          background-image: none !important;
          border-radius: ${Math.max(4, lcRadius - 2)}px !important;
          border: none !important;
          box-shadow: none !important;
          ${isDyn ? 'transition: background-color 0.16s ease, color 0.16s ease !important;' : 'transition: none !important;'}
        }
        ${sidebarNavSel} :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row) :is(a, button, span, div):not(.rounded-full):not([data-unread]):not([data-testid*="unread"]):not([aria-label*="unread" i]) {
          background: transparent !important;
          background-image: none !important;
        }
        ${sidebarHoverSel}:hover {
          border: none !important;
          box-shadow: none !important;
          background: ${sidebarSubtleHoverBg} !important;
          background-image: none !important;
          animation: none !important;
        }
        ${sidebarNavSel} :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row) button:hover {
          background: ${sidebarSubtleHoverBg} !important;
        }
        ${sidebarNavSel} :is([aria-current="page"], [aria-selected="true"], [data-active="true"], [data-selected="true"]) {
          border: none !important;
          background: ${sidebarActiveBg} !important;
          background-image: none !important;
          box-shadow: inset 2px 0 0 ${pColor} !important;
        }
      `;

      // 2. Center Stage (Airy nearly-transparent AI response, clean smoked user bubble & clean composer without neon border)
      const cs = (vfx.centerStage && typeof vfx.centerStage === 'object') ? vfx.centerStage : {};
      const surfaceStyle = cs.cardStyle || cs.surfaceStyle || 'glass-card';
      const csRadius = Math.min(20, Math.max(4, Number(cs.radiusPx) || cardRadiusPx || 12));
      const transitionCss = isDyn
        ? 'transition: background-color 0.16s ease, border-color 0.16s ease, opacity 0.16s ease !important;'
        : 'transition: none !important;';

      let centerStageCss = `
        .agy-shell [data-testid="agent-response"] {
          margin-block: 6px !important;
          border: 1px solid ${glassRimBorder} !important;
          border-radius: ${csRadius}px !important;
          box-shadow: ${glassRimShadow} !important;
          backdrop-filter: none !important;
          ${transitionCss}
        }
        .agy-shell [data-testid="agent-response"]::after {
          display: none !important;
          content: none !important;
        }
        .agy-shell .agy-user-bubble-frame {
          margin-block: 6px !important;
          padding: 1.2px !important;
          border: 0 !important;
          border-radius: ${csRadius}px !important;
          background: ${bubbleTheme.frameBg || hairline} !important;
          box-shadow: 0 2px 12px rgba(0, 0, 0, ${lightMode ? '0.08' : '0.28'}), 0 0 10px ${bubbleTheme.glow || 'transparent'} !important;
          ${transitionCss}
        }
        .agy-shell .agy-user-bubble {
          background: ${bubbleTheme.bg || cleanBubbleBg} !important;
          border: ${innerBubbleBorder} !important;
          border-radius: ${Math.max(3, csRadius - 1)}px !important;
          color: ${bubbleTheme.textColor || uiInk} !important;
        }
        .agy-shell .surface-composer {
          padding: 1.2px !important;
          border-radius: ${csRadius + 1}px !important;
          background: ${st.inputStyle === 'double_gold' ? 'linear-gradient(135deg, #f59e0b, #fbbf24)' : (bubbleTheme.frameBg || hairline)} !important;
          border: 0 !important;
          box-shadow: 0 6px 22px rgba(0, 0, 0, ${lightMode ? '0.10' : '0.32'}), 0 0 12px ${bubbleTheme.glow || 'transparent'} !important;
          backdrop-filter: none !important;
          ${transitionCss}
        }
        .agy-shell .surface-composer:focus-within {
          background: ${st.inputStyle === 'double_gold' ? 'linear-gradient(135deg, #f59e0b, #fbbf24)' : (bubbleTheme.frameBg || hairline)} !important;
          box-shadow: 0 6px 22px rgba(0, 0, 0, ${lightMode ? '0.10' : '0.32'}), 0 0 12px ${bubbleTheme.glow || 'transparent'} !important;
          animation: none !important;
        }
        .agy-shell .surface-composer-card {
          background: ${causticBgUrl ? causticBgUrl + ', ' : ''}${st.inputStyle === 'glass' ? (bubbleTheme.inputGlassBg || cleanComposerBg) : (bubbleTheme.inputCardBg || cleanComposerBg)} !important;
          background-size: 100% 100% !important;
          border-radius: ${csRadius}px !important;
          border: 1px solid ${glassRimBorder} !important;
          box-shadow: ${glassRimShadow} !important;
          backdrop-filter: ${crystalGlassBlur} !important;
          -webkit-backdrop-filter: ${crystalGlassBlur} !important;
        }
        .agy-shell [data-step-index] {
          margin-block: 4px !important;
          border: none !important;
          box-shadow: none !important;
          border-radius: ${Math.max(4, csRadius - 2)}px !important;
        }
      `;

      // 3. Right Column (Side Panel — keep [data-side-panel-docked] transparent, subtle hairline borders)
      const rc = (vfx.rightColumn && typeof vfx.rightColumn === 'object') ? vfx.rightColumn : {};
      const tabIndicator = rc.tabIndicator || 'underline';
      const rightBg = rc.panelMode === 'transparent' ? 'transparent' : rightPanelGlassBg;
      const rightHairline = lightMode ? 'rgba(15, 23, 42, 0.09)' : 'rgba(255, 255, 255, 0.07)';
      const sashBg = rightHairline;
      const tabIndicatorCss = `
        .agy-shell [data-side-panel-strip] :is(button[aria-selected="true"], [role="tab"][aria-selected="true"]) {
          position: relative !important;
          border: none !important;
          box-shadow: none !important;
        }
        .agy-shell [data-side-panel-strip] :is(button[aria-selected="true"], [role="tab"][aria-selected="true"])::after {
          content: "";
          position: absolute;
          left: 6px;
          right: 6px;
          bottom: 0;
          height: 2px;
          border-radius: 9999px;
          background: linear-gradient(90deg, ${pColor}, ${sColor}, ${pColor});
          background-size: 200% 100%;
          ${isDyn ? 'animation: agyShimmerSweep 2.6s linear infinite;' : ''}
          pointer-events: none;
        }
      `;
      const rightColumnCss = `
        .agy-shell [data-side-panel-docked],
        body:not([data-has-browser-hole="true"]) .agy-shell [data-side-panel-open="true"],
        body:not([data-has-browser-hole="true"]) .agy-shell [data-side-panel-strip] {
          background: transparent !important;
          background-color: transparent !important;
          border: none !important;
          box-shadow: none !important;
          backdrop-filter: none !important;
        }
        .agy-shell [data-side-panel-sash] {
          background: transparent !important;
          width: 1px !important;
        }
        ${tabIndicatorCss}
      `;

      // 4. Motion Rules
      const motionRule = isDyn ? resolveVfxMotionRule(th, mainPack) : 'none';
      const motionCss = motionRule === 'none'
        ? `
          .agy-shell [data-testid="agent-response"],
          .agy-shell .agy-user-bubble-frame,
          .agy-shell .surface-composer {
            transition: none !important;
            animation: none !important;
          }
        `
        : '';

      return `
        /* Clean Floating 4-Block Blueprint (${surfaceMode} / ${surfaceStyle} / ${tabIndicator} / ${motionRule}) */
        ${leftColumnCss}
        ${centerStageCss}
        ${rightColumnCss}
        ${motionCss}
      `;
    }

    const uiDesignVarsCss = `
      .agy-shell,
      #agy-custom-theme-modal-dialog {
        --agy-card-radius: ${cardRadiusPx}px;
        --agy-font-vibe: ${fontVibeStack};
        --agy-font-body: ${fontBodyStack};
        --agy-glow-intensity: ${glowIntensity};
      }
      :root,
      .agy-shell {
        --agy-font-vibe: ${fontVibeStack};
        --agy-font-body: ${fontBodyStack};
        --primary: ${mainTheme.primary || '#38bdf8'} !important;
        --color-primary: ${mainTheme.primary || '#38bdf8'} !important;
        --primary-foreground: ${primaryFg} !important;
        --color-primary-foreground: ${primaryFg} !important;
        --foreground: ${uiInk} !important;
        --card-foreground: ${uiInk} !important;
        --popover-foreground: ${uiInk} !important;
        --sidebar-foreground: ${uiInk} !important;
        --muted-foreground: ${uiMutedInk} !important;
        --color-muted-foreground: ${uiMutedInk} !important;
        --secondary-foreground: ${uiInk} !important;
        --focus-ring-color: ${mainTheme.primary || '#38bdf8'} !important;
        --link: ${mainTheme.primary || '#38bdf8'} !important;
        --color-link: ${mainTheme.primary || '#38bdf8'} !important;
        --border: ${themeHeaderBorder} !important;
        --card-border: ${themeAiCardBorder} !important;
        --glass-border: ${themeAiCardBorder} !important;
        --card: ${cardSolidVar} !important;
        --sidebar: ${sidebarSolidVar} !important;
        --sidebar-muted: ${sidebarHoverBg} !important;
        --muted: ${isLightTheme ? `rgba(${ovDeepStr}, 0.52)` : `rgba(${ovElevatedStr}, 0.56)`} !important;
        --editor-selection-background: rgba(${priRgbStr}, 0.28) !important;
        --code-foreground: ${mainTheme.isLight ? '#0f172a' : uiInk} !important;
      }
      .agy-shell,
      .agy-shell :is([role="navigation"][aria-label="Sidebar"], [data-main-content-body="true"], [data-testid="agent-response"], .surface-composer-card) {
        font-family: var(--agy-font-body, ${fontBodyStack}) !important;
      }
      .agy-shell :is(pre, code, kbd, samp) {
        font-family: ui-monospace, "JetBrains Mono", "Cascadia Code", Consolas, monospace !important;
      }
      .agy-shell [data-step-index] {
        content-visibility: auto;
        contain-intrinsic-size: auto 120px;
      }
      .agy-shell [data-markdown-root] :is(p, li) {
        text-wrap: pretty;
        line-height: 1.62;
      }
      .agy-shell [data-markdown-root] :is(h1, h2, h3, h4, h5, h6),
      .agy-shell [data-testid="agent-response"] :is(h1, h2, h3, h4, h5, h6) {
        text-wrap: balance;
      }
      .agy-card-radius {
        border-radius: var(--agy-card-radius, ${cardRadiusPx}px) !important;
      }
      #agy-custom-theme-badge,
      #agy-custom-theme-modal-header,
      #agy-live-preview-strip,
      .agy-shell [class*="@container/titlebar"] [data-testid="breadcrumb-segment"],
      .agy-shell [data-testid="agent-response"] :is(h1, h2, h3, h4) {
        font-family: var(--agy-font-vibe, ${fontVibeStack}) !important;
      }
    `;

    const layoutCss = applyVfxBlueprint(mainTheme, st);

    const effectiveUserAvatar = st.userAvatar === 'none' ? '' : (st.userAvatar || mainTheme.userAvatar || '');
    const effectiveAgentAvatar = st.agentAvatar === 'none' ? '' : (st.agentAvatar || mainTheme.agentAvatar || '');
    const avSize = Math.min(52, Math.max(22, Number(st.avatarSize) || 32));
    const avAgentSize = Math.max(22, avSize - 2);
    const avRadius = Math.min(50, Math.max(0, Number.isFinite(Number(st.avatarRadius)) ? Number(st.avatarRadius) : 50));

    const avatarCss = `
      ${effectiveUserAvatar ? `
      .agy-shell [data-testid="user-message"] {
        position: relative !important;
        padding-right: ${avSize + 10}px !important;
      }
      .agy-shell [data-testid="user-message"]::after {
        content: "";
        position: absolute;
        right: 0;
        bottom: 6px;
        width: ${avSize}px;
        height: ${avSize}px;
        border-radius: ${avRadius}%;
        background-image: url("${effectiveUserAvatar}");
        background-size: cover;
        background-position: center;
        border: 1.5px solid ${mainTheme.primary};
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.4), 0 0 8px ${mainTheme.glow};
        pointer-events: none;
      }
      ` : ''}
      ${effectiveAgentAvatar ? `
      .agy-shell [data-testid="agent-response"] {
        position: relative !important;
        padding-left: ${avAgentSize + 22}px !important;
        min-height: ${avAgentSize + 20}px !important;
      }
      .agy-shell [data-testid="agent-response"]::before {
        content: "";
        position: absolute;
        top: 12px;
        left: 12px;
        width: ${avAgentSize}px;
        height: ${avAgentSize}px;
        border-radius: ${avRadius}%;
        background-image: url("${effectiveAgentAvatar}");
        background-size: cover;
        background-position: center;
        border: 1.5px solid ${mainTheme.secondary || mainTheme.primary};
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.4), 0 0 8px ${mainTheme.secondaryGlow || mainTheme.glow};
        pointer-events: none;
      }
      ` : ''}
    `;

    const crispDarkContour = isLight
      ? '0 1px 2px rgba(255, 255, 255, 0.90)'
      : (mainTheme.brightBackdrop
        ? `0 1px 2px rgba(0, 0, 0, 0.99), 0 0 5px rgba(0, 0, 0, 0.94), 0 0 11px rgba(${shadowRgb}, 0.76)`
        : `0 1px 2px rgba(${shadowRgb}, 0.98), 0 0 4px rgba(${shadowRgb}, 0.90), 0 0 9px rgba(${shadowRgb}, 0.64)`);

    const sidebarEnhanceCss = (mainTheme.sidebarEnhanceText || isLight) ? `
      .agy-shell :is(aside, [data-sidebar="true"], .bg-sidebar, [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"]) :is(a, span, button, div, p, time) {
        color: ${uiInk};
        text-shadow: ${crispDarkContour};
      }
      .agy-shell :is(aside, [data-sidebar="true"], .bg-sidebar, [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"]) :is(.text-muted-foreground, .text-secondary-foreground, .opacity-25, .opacity-30, .opacity-40, .opacity-50, .opacity-60, .opacity-70, .opacity-75, [class*="text-zinc"], [class*="text-slate"], [class*="text-gray"], [class*="text-neutral"], time) {
        color: ${uiMutedInk} !important;
        opacity: 0.94 !important;
        text-shadow: ${crispDarkContour} !important;
      }
    ` : '';

    const aiTextShadow = crispDarkContour;
    const aiCardTransparentBg = aiCardResolvedBg;

    const aiCardCss = `
      /* Universal crisp text contour + compacted 720px center report stage */
      .agy-shell [data-main-content-body="true"] {
        color: ${uiInk} !important;
        text-shadow: ${isLight ? 'none' : crispDarkContour};
      }
      .agy-shell [data-main-content-body="true"] :is(.text-muted-foreground, .text-secondary-foreground, .opacity-50, .opacity-60, .opacity-70, [class*="text-zinc"], [class*="text-slate"], [class*="text-gray"], [class*="text-neutral"], time),
      .agy-shell [data-main-content-body="true"] :is(button, summary):not(.bg-primary) {
        color: ${uiMutedInk} !important;
        opacity: 1 !important;
        text-shadow: ${crispDarkContour} !important;
      }
      .agy-shell [data-main-content-body="true"] [data-step-index] {
        max-width: 720px !important;
        width: 100% !important;
        margin-inline: auto !important;
      }
      .agy-shell .agy-user-bubble {
        text-shadow: ${crispDarkContour} !important;
      }
      .agy-shell .surface-composer-card :is(textarea, input, [contenteditable="true"], [contenteditable="true"] *, button, [role="button"], span, div, p) {
        color: ${uiInk} !important;
        opacity: 1 !important;
        text-shadow: ${crispDarkContour} !important;
      }
      .agy-shell .surface-composer-card ::placeholder {
        color: ${isLight ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.88)'} !important;
        opacity: 1 !important;
      }
      .agy-shell .surface-composer-card svg:not(.bg-primary svg) {
        color: ${uiInk} !important;
        opacity: 1 !important;
        filter: ${isLight ? 'none' : 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.92))'} !important;
      }
      .agy-shell .surface-composer-card :is(button, [role="button"]):not(.bg-primary) {
        background: ${isLight ? 'rgba(255, 255, 255, 0.72)' : `rgba(${ovDeepStr}, 0.48)`} !important;
        border: 1px solid ${isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.24)'} !important;
        border-radius: 9999px !important;
        opacity: 0.95 !important;
      }
      .agy-shell .surface-composer-card :is(.opacity-30, .opacity-40, .opacity-50, .opacity-60, .opacity-70) {
        opacity: 0.94 !important;
      }
      .agy-shell :is([data-agy-right-col="1"], [data-side-panel-body]) :is(h1, h2, h3, h4, p, span, a, button, div, label, li) {
        color: ${uiInk} !important;
        text-shadow: ${crispDarkContour} !important;
      }
      .agy-shell :is([data-agy-right-col="1"], [data-side-panel-body]) :is(.text-muted-foreground, .text-secondary-foreground, .text-zinc-400, .text-slate-400, .text-gray-400, .text-neutral-400, [class*="text-zinc"], [class*="text-slate"], [class*="text-gray"], [class*="text-neutral"], .opacity-50, .opacity-60, .opacity-70) {
        color: ${uiMutedInk} !important;
        opacity: 1 !important;
        text-shadow: ${crispDarkContour} !important;
      }
      .agy-shell [data-side-panel-body] [class*="rounded-"]:not(img):not(button):not([role="progressbar"]) {
        background-color: ${isLight ? 'rgba(255, 255, 255, 0.64)' : `rgba(${ovDeepStr}, 0.42)`} !important;
        border-color: ${isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.20)'} !important;
      }
      .agy-shell [data-side-panel-body] [class*="rounded-"]:not(img):not(button):not([role="progressbar"]):hover {
        background-color: ${isLight ? 'rgba(255, 255, 255, 0.78)' : `rgba(${ovDeepStr}, 0.50)`} !important;
      }
      .agy-shell [data-testid="agent-response"] {
        max-width: 720px !important;
        width: 100% !important;
        margin-inline: auto !important;
        background: ${causticBgUrl ? causticBgUrl + ', ' : ''}${aiCardTransparentBg} !important;
        background-size: 100% 100% !important;
        color: ${uiInk} !important;
        font-size: 13.5px !important;
        line-height: 1.54 !important;
        text-shadow: ${aiTextShadow} !important;
        backdrop-filter: ${crystalGlassBlur} !important;
        -webkit-backdrop-filter: ${crystalGlassBlur} !important;
        border: 1px solid ${glassRimBorder} !important;
        border-radius: var(--agy-card-radius, ${cardRadiusPx}px) !important;
        padding: 10px 14px !important;
        box-shadow: ${glassRimShadow} !important;
        box-sizing: border-box !important;
        contain: layout style;
      }
      .agy-shell [data-testid="agent-response"]:hover {
        border: 1px solid ${mainTheme.borderColor || themeAiCardBorder} !important;
        box-shadow: ${glassRimShadow} !important;
        transform: none !important;
      }
      .agy-shell [data-testid="agent-response"] :is(p, li, ul, ol, em, td, th, blockquote) {
        color: ${uiInk} !important;
      }
      .agy-shell [data-testid="agent-response"] :is(h1, h2, h3, h4, h5, h6) {
        font-family: var(--agy-font-vibe, ${fontVibeStack}) !important;
        color: ${headingInk} !important;
      }
      .agy-shell [data-testid="agent-response"] :is(strong, b) {
        color: ${headingInk} !important;
      }
      .agy-shell [data-testid="agent-response"] :is(.text-muted-foreground, .text-secondary-foreground),
      .agy-shell [data-testid="agent-response"] button:not(.bg-primary) {
        color: ${uiMutedInk} !important;
      }
      .agy-shell [data-testid="agent-response"] :is(a, .text-link),
      .agy-shell [data-testid="agent-response"] button.inline-flex.items-baseline {
        color: ${mainTheme.primary || '#7dd3fc'} !important;
      }
      .agy-shell [data-testid="agent-response"] pre {
        background: ${codeBlockBg} !important;
        color: ${isLight ? uiInk : '#ffffff'} !important;
        text-shadow: ${isLight ? 'none' : '0 1px 2px rgba(0, 0, 0, 0.75)'} !important;
        border: 1px solid ${themeAiCardBorder} !important;
        border-radius: 10px !important;
      }
      .agy-shell [data-testid="agent-response"] :not(pre) > code {
        background: ${inlineCodeBg} !important;
        color: ${isLight ? uiInk : '#ffffff'} !important;
        text-shadow: ${isLight ? 'none' : '0 1px 2px rgba(0, 0, 0, 0.75)'} !important;
        border: 1px solid ${themeAiCardBorder} !important;
        border-radius: 5px !important;
        padding: 1px 5px !important;
      }
      .agy-shell [data-testid="agent-response"] .md-table-bleed,
      .agy-shell [data-testid="agent-response"] .md-table-host {
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        margin-left: 0 !important;
        margin-right: 0 !important;
        margin-inline: 0 !important;
        left: auto !important;
        right: auto !important;
        transform: none !important;
        box-sizing: border-box !important;
      }
      .agy-shell [data-testid="agent-response"] .md-table-scroll,
      .agy-shell [data-testid="agent-response"] :has(> table):not(.md-table-frame) {
        display: block !important;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
        padding-left: 0 !important;
        padding-right: 0 !important;
        padding-bottom: 2px !important;
        box-sizing: border-box !important;
        /* Keep standard scrollbar-width: auto so Chromium does not disable ::-webkit-scrollbar */
        scrollbar-width: auto !important;
        scrollbar-color: auto !important;
      }
      .agy-shell [data-testid="agent-response"] .md-table-frame {
        /* .md-table-frame sits INSIDE .md-table-scroll; forcing width:100% + overflow:hidden hid overflow from .md-table-scroll */
        width: fit-content !important;
        min-width: 100% !important;
        max-width: none !important;
        margin: 0 !important;
        transform: none !important;
        box-sizing: border-box !important;
      }
      .agy-shell [data-testid="agent-response"] :is(.md-math-display, .katex-display) {
        display: block !important;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
        padding-bottom: 4px !important;
        box-sizing: border-box !important;
        scrollbar-width: auto !important;
        scrollbar-color: auto !important;
      }
      .agy-shell [data-testid="agent-response"] :not(.md-math-display):not(.katex-display) > .katex {
        display: inline-block !important;
        max-width: 100% !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
        vertical-align: middle !important;
        box-sizing: border-box !important;
        scrollbar-width: auto !important;
        scrollbar-color: auto !important;
      }
      .agy-shell [data-testid="agent-response"] :is(.md-table-scroll, :has(> table):not(.md-table-frame), .md-math-display, .katex-display, :not(.md-math-display):not(.katex-display) > .katex)::-webkit-scrollbar {
        height: 8px !important;
        display: block !important;
      }
      .agy-shell [data-testid="agent-response"] :is(.md-table-scroll, :has(> table):not(.md-table-frame), .md-math-display, .katex-display, :not(.md-math-display):not(.katex-display) > .katex)::-webkit-scrollbar-track {
        background: ${isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.06)'} !important;
        border-radius: 9999px !important;
      }
      .agy-shell [data-testid="agent-response"] :is(.md-table-scroll, :has(> table):not(.md-table-frame), .md-math-display, .katex-display, :not(.md-math-display):not(.katex-display) > .katex)::-webkit-scrollbar-thumb {
        background: ${isLight ? 'rgba(15, 23, 42, 0.34)' : 'rgba(148, 163, 184, 0.48)'} !important;
        border-radius: 9999px !important;
      }
      .agy-shell [data-testid="agent-response"] :is(.md-table-scroll, :has(> table):not(.md-table-frame), .md-math-display, .katex-display, :not(.md-math-display):not(.katex-display) > .katex)::-webkit-scrollbar-thumb:hover {
        background: ${isLight ? 'rgba(15, 23, 42, 0.54)' : 'rgba(148, 163, 184, 0.72)'} !important;
      }
      .agy-shell [data-testid="agent-response"] table {
        width: 100% !important;
        min-width: 100% !important;
        max-width: none !important;
        margin: 0 !important;
        table-layout: auto !important;
        box-sizing: border-box !important;
      }
      .agy-shell [data-testid="agent-response"] :is(th, td) {
        max-width: none !important;
        white-space: normal !important;
        word-break: normal !important;
        overflow-wrap: break-word !important;
        padding: 8px 12px !important;
      }
      .agy-shell [data-testid="agent-response"] :is(td, th) .inline-pill-wrap {
        min-width: 0 !important;
      }
      ${isLight ? `
      .agy-shell [data-main-content-body="true"],
      .agy-shell [data-testid="agent-response"] :is(p, li, span, code, h1, h2, h3, h4, strong, td, th) {
        color: ${uiInk};
      }
      ` : ''}
      .agy-shell [data-main-content-body="true"] h1,
      .agy-shell [data-main-content-body="true"] h2 {
        text-shadow: ${isLight ? 'none' : '0 2px 10px rgba(0, 0, 0, 0.85)'};
      }
    `;

    const useUnifiedGlass = Boolean(st.wpEnabled && wpUrl && mainTheme.unifiedGlass && Number(st.glassBlur) > 0);
    if (useUnifiedGlass && typeof syncShellMetrics === 'function') {
      syncShellMetrics();
    }
    if (useUnifiedGlass) {
      const effectiveBlur = `${st.glassBlur}px`;
      syncPrebakedGlass(wpUrl, overlayRgb, overlayAlpha, mainTheme.headerBg || '', effectiveBlur);
    } else {
      syncPrebakedGlass(null);
    }

    const sidePanelCss = st.wpEnabled ? `
      /* Frosted pre-baked glass + dark/light reading scrim for right-side Artifact / Text / Diff split panels */
      ${useUnifiedGlass ? `
      .agy-shell[data-agy-side-glass="1"]::before {
        clip-path: polygon(
          evenodd,
          0 0,
          100% 0,
          100% var(--agy-hdr-h, 75px),
          var(--agy-sidebar-w, 256px) var(--agy-hdr-h, 75px),
          var(--agy-sidebar-w, 256px) 100%,
          0 100%,
          0 0,
          var(--agy-side-l, 100%) var(--agy-side-t, 75px),
          var(--agy-side-r, 100%) var(--agy-side-t, 75px),
          var(--agy-side-r, 100%) var(--agy-side-b, 100%),
          var(--agy-side-l, 100%) var(--agy-side-b, 100%),
          var(--agy-side-l, 100%) var(--agy-side-t, 75px)
        ) !important;
      }
      ` : ''}
      body:not([data-has-browser-hole="true"]) .agy-shell [data-side-panel-body="true"]:not([data-has-browser-hole="true"]):not(:has([data-browser-hole]:not([data-browser-hole="false"]))) {
        ${isLight ? `color: ${uiInk} !important;` : ''}
        backdrop-filter: none !important;
      }
      .agy-shell [data-side-panel-body] :is(iframe, webview, [data-testid="sidecar-iframe"], div),
      .agy-shell [data-testid="sidecar-iframe-slot"],
      .agy-shell [data-testid="sidecar-iframe"] {
        background: transparent !important;
        background-color: transparent !important;
      }
      .agy-shell [data-testid="sidecar-iframe-slot"] {
        border: 0 !important;
        box-shadow: none !important;
        border-radius: 16px !important;
        transform-origin: top center !important;
        transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease !important;
      }
      .agy-shell:is([data-agy-right-anim="closing"], [data-agy-right-anim="opening"], [data-agy-right-collapsed="1"]) [data-testid="sidecar-iframe-slot"] {
        transform: scaleY(0) !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      body:not([data-has-browser-hole="true"]) .agy-shell [data-side-panel-body="true"]:not([data-has-browser-hole="true"]):not(:has([data-browser-hole]:not([data-browser-hole="false"]))) pre {
        background: ${preCodeBg} !important;
        border: 1px solid ${cleanSoftHairline} !important;
        border-radius: 10px !important;
      }
      .agy-shell [data-side-panel-body="true"] :is(h1, h2, h3, h4) {
        ${isLight ? `color: ${uiInk} !important;` : ''}
        text-shadow: ${isLight ? 'none' : '0 1px 6px rgba(0, 0, 0, 0.85)'};
      }
    ` : '';

    const headerCss = mainTheme.headerBg ? `
      /* Floating top titlebar & unified pre-baked glass (zero live backdrop-filter, clear gaps between panels) */
      .agy-shell {
        position: relative !important;
      }
      .agy-shell > div:first-of-type {
        position: relative !important;
        z-index: 3 !important;
        background: transparent !important;
      }
      .agy-shell > div:not(:first-of-type):not(#agy-bg-emblem-watermark) {
        position: relative !important;
        z-index: 2 !important;
      }
      .agy-shell > .agy-inset-shell {
        flex: 1 1 0% !important;
        min-height: 0 !important;
      }
      .agy-shell::before {
        content: none !important;
        display: none !important;
      }
      .agy-shell [data-agy-top-menubar="1"] {
        background: ${causticBgUrl ? causticBgUrl + ', ' : ''}${topbarGlassBg} !important;
        background-size: 100% 100% !important;
        border-bottom: 1px solid ${glassRimBorder} !important;
        box-shadow: inset 0 -1px 1px rgba(255, 255, 255, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.36) !important;
        backdrop-filter: ${crystalGlassBlur} !important;
        -webkit-backdrop-filter: ${crystalGlassBlur} !important;
      }
      .agy-shell [data-testid="title-menu-bar"] {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
      }
      .agy-shell [class*="@container/titlebar"] {
        background: transparent !important;
        backdrop-filter: none !important;
        border-bottom: none !important;
      }
      .agy-shell [class*="@container/titlebar"] :is(button, span, a):not(#agy-custom-theme-badge),
      .agy-shell [class*="@container/titlebar"] [data-testid="breadcrumb-segment"] {
        color: ${uiInk} !important;
        text-shadow: ${uiShadow} !important;
      }
      .agy-shell [class*="@container/titlebar"] [data-testid="pane-titlebar-toolbar"] button.border {
        background: ${isLight ? 'rgba(255, 255, 255, 0.56)' : `rgba(${ovElevatedStr}, 0.52)`} !important;
        border-color: ${themeHeaderBorder} !important;
      }
    ` : '';

    const sidebarOuterCss = useUnifiedGlass ? `
      .agy-shell aside,
      .agy-shell [data-sidebar="true"],
      .agy-shell .bg-sidebar:not(.surface-opaque):not([role="navigation"]) {
        background: transparent !important;
        backdrop-filter: none !important;
      }
    ` : `
      .agy-shell aside,
      .agy-shell [data-sidebar="true"],
      .agy-shell .bg-sidebar:not(.surface-opaque):not([role="navigation"]) {
        background: transparent !important;
        backdrop-filter: none !important;
      }
    `;

    const pSync = mainTheme.primary || '#38bdf8';
    const sSync = mainTheme.secondary || pSync;
    const gSync = mainTheme.glow || 'rgba(56, 189, 248, 0.24)';
    const sgSync = mainTheme.secondaryGlow || gSync;
    const smokedSurface = aiCardResolvedBg;
    const smokedElevated = isLight ? 'rgba(248, 250, 252, 0.94)' : `rgba(${ovElevatedStr}, 0.92)`;
    const smokedBorder = themeAiCardBorder;
    const compactRadius = borderStyle === 'chamfered' ? 4 : Math.max(6, cardRadiusPx - 4);
    const subCardRadius = borderStyle === 'chamfered' ? 4 : Math.max(8, cardRadiusPx - 2);
    const stepBorderAccent = borderStyle === 'dashed' ? `1px dashed ${pSync}` : `1px solid ${smokedBorder}`;
    const isDynamicMode = st.themeMode === 'dynamic';

    const globalIdeSyncCss = `
      /* 1. Floating Top Titlebar, Menu Bar & Brand Replacement */
      .agy-shell [data-testid="app-icon-new-conversation-button"] {
        position: relative !important;
      }
      .agy-shell [data-testid="app-icon-new-conversation-button"] > svg:not(#agy-custom-brand-svg) {
        display: none !important;
      }
      .agy-shell #agy-custom-brand-logo {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 22px !important;
        height: 22px !important;
        pointer-events: none !important;
        color: ${pSync} !important;
        transition: ${isDynamicMode ? 'transform 0.2s ease' : 'none'} !important;
      }
      .agy-shell [data-testid="app-icon-new-conversation-button"]:hover #agy-custom-brand-logo {
        transform: ${isDynamicMode ? 'scale(1.08)' : 'none'} !important;
      }
      .agy-shell [data-testid="brand"] svg {
        display: none !important;
      }
      .agy-shell [data-testid="title-menu-bar"] {
        margin: 0 !important;
        width: 100% !important;
        height: 100% !important;
        padding-right: 142px !important;
        border-radius: 0 !important;
        border: none !important;
        box-shadow: none !important;
        background: transparent !important;
      }
      .agy-shell [data-main-content-header] {
        margin: 0 !important;
        width: 100% !important;
        border-radius: 0 !important;
        border: none !important;
        border-bottom: 1px solid ${cleanSoftHairline} !important;
        box-shadow: none !important;
        overflow: hidden !important;
      }
      .agy-shell [data-testid="title-menu-bar-item"] {
        border-radius: 6px !important;
        border: none !important;
        box-shadow: none !important;
        color: ${uiInk} !important;
        transition: ${isDynamicMode ? 'background-color 0.16s ease, color 0.16s ease' : 'none'} !important;
      }
      .agy-shell [data-testid="title-menu-bar-item"]:hover {
        background: ${sidebarHoverBg} !important;
        color: ${pSync} !important;
        border: none !important;
        box-shadow: none !important;
      }
      .agy-shell nav[aria-label="Breadcrumb"] [data-testid="breadcrumb-segment"] {
        border-radius: 6px !important;
        padding: 2px 7px !important;
        border: none !important;
        box-shadow: none !important;
        background: transparent !important;
        transition: ${isDynamicMode ? 'background-color 0.16s ease, color 0.16s ease' : 'none'} !important;
      }
      .agy-shell nav[aria-label="Breadcrumb"] [data-testid="breadcrumb-segment"]:last-child {
        background: ${sidebarHoverBg} !important;
      }
      .agy-shell nav[aria-label="Breadcrumb"] [data-testid="breadcrumb-segment"]:hover {
        background: ${sidebarHoverBg} !important;
        color: ${pSync} !important;
      }
      .agy-shell [data-testid="pane-titlebar-toolbar"] :is(button, [role="button"]):not(#agy-custom-theme-topbar-btn),
      .agy-shell :is([data-testid="sidebar-toggle"], [data-testid="sidebar-search-button"], [data-testid="toggle-overview-panel"], [data-overview-panel-toggle], [data-testid="toggle-aux-sidebar"], [data-testid="toggle-maximize-pane"], [data-testid="open-editor-single"], [data-testid="titlebar-more-actions"]) {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        border-radius: ${Math.min(10, compactRadius)}px !important;
        color: ${uiInk} !important;
        transition: ${isDynamicMode ? 'background-color 0.16s ease, color 0.16s ease' : 'none'} !important;
      }
      .agy-shell :is([data-testid="toggle-overview-panel"], [data-overview-panel-toggle], [data-testid="toggle-aux-sidebar"], [data-testid="toggle-maximize-pane"]):is([aria-expanded="true"], [aria-pressed="true"], [data-state="open"]) {
        background: transparent !important;
        color: ${pSync} !important;
        box-shadow: none !important;
      }
      .agy-shell [data-testid="pane-titlebar-toolbar"] :is(button, [role="button"]):not(#agy-custom-theme-topbar-btn):hover,
      .agy-shell :is([data-testid="sidebar-toggle"], [data-testid="sidebar-search-button"], [data-testid="toggle-overview-panel"], [data-overview-panel-toggle], [data-testid="toggle-aux-sidebar"], [data-testid="toggle-maximize-pane"], [data-testid="open-editor-single"], [data-testid="titlebar-more-actions"]):hover {
        background: ${isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.07)'} !important;
        color: ${pSync} !important;
      }

      /* 2. Conversation Task, Step, Thinking & Overview — Clean Borderless Inner Rows */
      .agy-shell [data-testid="turn-cards-container"],
      .agy-shell [data-step-list] {
        border-radius: ${subCardRadius}px !important;
      }
      .agy-shell [data-step-index] {
        margin-block: 4px !important;
        background: ${st.wpEnabled ? `rgba(${overlayRgb}, ${isLight ? '0.06' : '0.08'})` : 'transparent'} !important;
        border: none !important;
        border-radius: ${subCardRadius}px !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
      }
      .agy-shell [data-step-index]:hover,
      .agy-shell .agy-hover-row:hover {
        background: ${st.wpEnabled ? `rgba(${overlayRgb}, ${isLight ? '0.08' : '0.11'})` : sidebarHoverBg} !important;
        border: none !important;
        box-shadow: none !important;
        transform: none !important;
      }
      .agy-shell [data-testid="worked-for-collapsible"],
      .agy-shell [data-testid="agent-response"] button[aria-expanded] {
        margin: 4px 0 !important;
        background: ${isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(255, 255, 255, 0.04)'} !important;
        border: none !important;
        border-radius: ${compactRadius}px !important;
        color: ${uiInk} !important;
        padding: 4px 10px !important;
        box-shadow: none !important;
        transition: ${isDynamicMode ? 'background-color 0.16s ease, color 0.16s ease' : 'none'} !important;
      }
      .agy-shell [data-testid="worked-for-collapsible"]:hover,
      .agy-shell [data-testid="agent-response"] button[aria-expanded]:hover {
        background: ${isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.07)'} !important;
        color: ${pSync} !important;
        border: none !important;
        box-shadow: none !important;
      }
      .agy-shell [data-markdown-root] pre,
      .agy-shell [data-step-index] pre {
        background: ${codeBlockBg} !important;
        border: 1px solid ${themeAiCardBorder} !important;
        border-radius: ${subCardRadius}px !important;
        box-shadow: none !important;
      }
      .agy-shell [data-markdown-root] :not(pre) > code,
      .agy-shell [data-step-index] :not(pre) > code {
        background: ${inlineCodeBg} !important;
        color: ${isLight ? uiInk : '#f8fafc'} !important;
        border: 1px solid ${themeAiCardBorder} !important;
        border-radius: 5px !important;
        padding: 1px 5px !important;
      }
      .agy-shell [data-markdown-root] button.inline-pill,
      .agy-shell [data-testid="agent-response"] :is(span.rounded-full, div.rounded-full),
      .agy-shell [data-testid="load-older-messages-button"] {
        background: ${isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.07)'} !important;
        color: ${uiInk} !important;
        border: 1px solid ${isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.08)'} !important;
        box-shadow: none !important;
      }
      .agy-shell [data-markdown-root] button.inline-pill:hover,
      .agy-shell [data-testid="load-older-messages-button"]:hover {
        background: ${sidebarHoverBg} !important;
        color: ${pSync} !important;
      }
      .agy-shell [data-testid="cascade-system-message-toolbar"] button,
      .agy-shell [data-testid="user-message-actions"] button,
      .agy-shell [data-testid="revert-button"] {
        border: none !important;
        border-radius: 6px !important;
        transition: ${isDynamicMode ? 'background-color 0.15s ease, color 0.15s ease' : 'none'} !important;
      }
      .agy-shell [data-testid="cascade-system-message-toolbar"] button:hover,
      .agy-shell [data-testid="user-message-actions"] button:hover,
      .agy-shell [data-testid="revert-button"]:hover {
        background: ${sidebarHoverBg} !important;
        color: ${pSync} !important;
      }
      .agy-shell nav[data-testid="conversation-navigator"] [data-testid="conversation-navigator-turn"] {
        background: ${smokedBorder} !important;
        transition: ${isDynamicMode ? 'background-color 0.15s ease, transform 0.15s ease' : 'none'} !important;
      }
      .agy-shell nav[data-testid="conversation-navigator"] [data-testid="conversation-navigator-turn"]:hover,
      .agy-shell nav[data-testid="conversation-navigator"] [data-testid="conversation-navigator-turn"][aria-current="true"] {
        background: ${pSync} !important;
      }
      /* Overview Panel -> Pop-up Glass nổi lên trên vùng trung tâm, không làm biến dạng bố cục trung tâm */
      .agy-shell [data-testid="overview-panel-host"] > :not([data-testid="overview-panel-host-sibling"]) {
        flex: 1 1 100% !important;
        max-width: 100% !important;
        margin-right: 0 !important;
      }
      .agy-shell [data-testid="conversation-view"] {
        padding-right: 0 !important;
      }
      .agy-shell [data-testid="conversation-view"] > * {
        margin-right: 0 !important;
      }
      .agy-shell [data-testid="conversation-view"] :is([data-testid="autoscroll-viewport"], .overflow-y-auto.isolate) {
        padding-left: 16px !important;
        padding-right: 16px !important;
      }
      body[data-agy-chat-feed-hidden="1"] .agy-shell [data-testid="conversation-view"] > :not([data-agy-composer-wrap="1"]):not(:has(.surface-composer)),
      body[data-agy-chat-feed-hidden="1"] .agy-shell [data-testid="conversation-view"] :is([data-testid="autoscroll-viewport"], .overflow-y-auto.isolate, [data-testid="turn-cards-container"]),
      body[data-agy-chat-feed-hidden="1"] #agy-scroll-controls {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      .agy-shell #agy-toggle-chat-feed-btn[aria-pressed="true"] {
        color: ${pSync} !important;
        background: ${sidebarHoverBg} !important;
      }
      .agy-shell [data-testid="overview-panel-host-sibling"] {
        position: absolute !important;
        top: 10px !important;
        right: 12px !important;
        left: auto !important;
        transform: none !important;
        transform-origin: top right !important;
        z-index: 60 !important;
        width: min(340px, calc(100% - 24px)) !important;
        max-height: min(560px, calc(100% - 76px)) !important;
        background: ${isLight ? 'rgba(255, 255, 255, 0.92)' : `rgba(${overlayRgb}, 0.88)`} !important;
        border: 1px solid ${glassRimBorder} !important;
        border-radius: 16px !important;
        box-shadow: ${glassRimShadow}, 0 18px 48px rgba(0, 0, 0, ${isLight ? '0.20' : '0.58'}) !important;
        backdrop-filter: none !important;
        overflow: hidden !important;
        animation: agyOverviewPopIn 0.2s cubic-bezier(0.22, 1, 0.36, 1) !important;
      }
      @keyframes agyOverviewPopIn {
        from { opacity: 0; transform: translateY(-8px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .agy-shell [data-testid="overview-panel"] {
        background: transparent !important;
        background-color: transparent !important;
        border: 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
      }
      .agy-shell :is([data-testid="overview-panel-row-review"], [data-testid="overview-panel-row-files"], [data-testid="overview-panel-row-terminal"], [data-testid="overview-panel-row-plugins"], [data-testid="subagent-node"], [data-testid="background-task-row"]) {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        border-radius: ${compactRadius}px !important;
        transition: ${isDynamicMode ? 'background-color 0.15s ease, color 0.15s ease' : 'none'} !important;
      }
      .agy-shell :is([data-testid="overview-panel-row-review"], [data-testid="overview-panel-row-files"], [data-testid="overview-panel-row-terminal"], [data-testid="overview-panel-row-plugins"], [data-testid="subagent-node"], [data-testid="background-task-row"]):hover {
        background: ${sidebarHoverBg} !important;
        border: none !important;
        box-shadow: none !important;
        ${isDynamicMode ? `background-image: linear-gradient(90deg, transparent, ${gSync}, transparent) !important; background-size: 200% 100% !important; animation: agyShimmerSweep 2.4s linear infinite !important;` : ''}
      }
      .agy-shell :is([data-testid="status-loading-spinner"], [data-testid="status-task-running"], [data-agent-state-dot], [data-agent-state-caret]) {
        color: ${pSync} !important;
      }
      .agy-shell [data-testid="idle-status-text"] {
        color: ${uiMutedInk} !important;
      }
      .agy-shell :is([data-testid="subagent-stop"], button[aria-label="Stop execution"], button[aria-label="Cancel Task"]) {
        background: ${pillBg} !important;
        border: 1px solid ${pSync}66 !important;
        color: ${pSync} !important;
        border-radius: ${compactRadius}px !important;
      }
      .agy-shell :is([data-testid="subagent-stop"], button[aria-label="Stop execution"], button[aria-label="Cancel Task"]):hover {
        background: ${pillHoverBg} !important;
      }

      /* 3. Right-Side Artifact / Preview / Aux Panels (giữ container trong suốt, chỉ [data-side-panel-body] có khung glass) */
      .agy-shell [data-side-panel-docked],
      body:not([data-has-browser-hole="true"]) .agy-shell [data-side-panel-open],
      .agy-shell [data-side-panel-strip] {
        background: transparent !important;
        background-color: transparent !important;
        border: none !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
      }
      .agy-shell :is([data-side-panel-sash], [data-testid="side-panel-sash"]) {
        background: transparent !important;
      }
      .agy-shell [data-side-panel-strip] {
        border-bottom: 1px solid ${themeHeaderBorder} !important;
        backdrop-filter: none !important;
      }
      .agy-shell .agy-aux-tab,
      .agy-shell [data-side-panel-strip] button[data-tab-id] {
        border-radius: ${Math.min(10, compactRadius)}px !important;
        border: none !important;
        box-shadow: none !important;
        color: ${uiMutedInk} !important;
        position: relative !important;
        transition: ${isDynamicMode ? 'background-color 0.15s ease, color 0.15s ease' : 'none'} !important;
      }
      .agy-shell .agy-aux-tab-title {
        font-family: var(--agy-font-vibe, ${fontVibeStack}) !important;
      }
      .agy-shell .agy-aux-tab:hover,
      .agy-shell [data-side-panel-strip] button[data-tab-id]:hover {
        background: ${sidebarHoverBg} !important;
        color: ${uiInk} !important;
      }
      .agy-shell .agy-aux-tab:is([aria-selected="true"], [data-active="true"]),
      .agy-shell [data-side-panel-strip] button[data-tab-id]:is([aria-selected="true"], [data-active="true"]) {
        background: ${sidebarHoverBg} !important;
        color: ${pSync} !important;
      }
      .agy-shell [data-testid="side-panel-new-tab-button"],
      .agy-shell .agy-aux-tab .agy-hover-actions button {
        border-radius: 6px !important;
        color: ${uiMutedInk} !important;
      }
      .agy-shell [data-testid="side-panel-new-tab-button"]:hover,
      .agy-shell .agy-aux-tab .agy-hover-actions button:hover {
        background: ${sidebarHoverBg} !important;
        color: ${pSync} !important;
      }

      /* 4. Menus, Popups, Dropdowns & Dialogs */
      [data-base-ui-portal] :is([role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], .surface-opaque),
      .agy-shell :is([role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], .surface-opaque) {
        background: ${modalBg} !important;
        color: ${uiInk} !important;
        border: 1px solid ${cleanSoftHairline} !important;
        border-radius: var(--agy-card-radius, ${cardRadiusPx}px) !important;
        box-shadow: 0 14px 40px rgba(0, 0, 0, ${isLight ? '0.20' : '0.66'}) !important;
        backdrop-filter: none !important;
      }
      [data-base-ui-portal] [role="dialog"] [role="listbox"] {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
      }
      [data-base-ui-portal] [data-testid="fast-pick-viewport"] {
        position: fixed !important;
        inset: 0 !important;
        z-index: 4800 !important;
      }
      body[data-agy-pet-chat-open="1"] [data-base-ui-portal] > * {
        z-index: 2147483006 !important;
      }
      body[data-agy-pet-chat-open="1"] [data-base-ui-portal] > :is([data-testid="fast-pick-viewport"], [role="presentation"]:not([aria-hidden="true"]):not(:empty), [data-base-ui-focusable], :has([role="dialog"])) {
        z-index: 2147483007 !important;
      }
      [data-base-ui-portal] [role="tooltip"],
      .agy-shell [role="tooltip"] {
        background: ${modalBg} !important;
        color: ${uiInk} !important;
        border: 1px solid ${cleanSoftHairline} !important;
        border-radius: 8px !important;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.40) !important;
        backdrop-filter: none !important;
      }
      :is([role="menu"], [role="listbox"]) :is([role="menuitem"], [role="option"], [role="menuitemcheckbox"], [role="menuitemradio"], button) {
        border-radius: ${Math.max(5, compactRadius - 2)}px !important;
        transition: ${isDynamicMode ? 'background-color 0.14s ease, color 0.14s ease' : 'none'} !important;
      }
      :is([role="menu"], [role="listbox"]) :is([role="menuitem"], [role="option"], [role="menuitemcheckbox"], [role="menuitemradio"], button):is(:hover, [data-highlighted], [aria-selected="true"]) {
        background: ${pillHoverBg} !important;
        color: ${pSync} !important;
        box-shadow: inset 2px 0 0 ${pSync} !important;
      }

      /* 5. Global Micro-Sync: selection, caret, focus-visible & animated gradient scrollbars */
      .agy-shell ::selection,
      [data-base-ui-portal] ::selection {
        background: ${pSync} !important;
        color: ${isLight ? '#ffffff' : '#060a14'} !important;
      }
      .agy-shell :is(input, textarea, [contenteditable="true"], [data-lexical-editor="true"]) {
        caret-color: ${pSync} !important;
      }
      .agy-shell :focus-visible:not(.surface-composer):not(.surface-composer *),
      [data-base-ui-portal] :focus-visible {
        outline: 1.5px solid ${pSync} !important;
        outline-offset: 2px !important;
      }
      .agy-shell .surface-composer,
      .agy-shell .surface-composer :is(*, :focus, :focus-visible, :focus-within) {
        outline: none !important;
        outline-width: 0 !important;
        outline-offset: 0 !important;
      }
      .agy-shell [data-testid="overlay-scrollbar-thumb"] {
        background: linear-gradient(180deg, ${pSync}, ${sSync}, ${pSync}) !important;
        background-size: 100% 220% !important;
        ${isDynamicMode ? 'animation: agyScrollFlow 5s ease infinite !important;' : ''}
        opacity: 0.68 !important;
        border-radius: 9999px !important;
      }
      .agy-shell [data-testid="overlay-scrollbar-thumb"]:hover {
        opacity: 0.95 !important;
        ${isDynamicMode ? `box-shadow: 0 0 8px ${gSync} !important;` : ''}
      }
      .agy-shell [data-overlay-scrollbar-track] {
        background: transparent !important;
      }
      .agy-shell ::-webkit-scrollbar {
        width: 6px;
        height: 6px;
      }
      .agy-shell ::-webkit-scrollbar-track,
      .agy-shell ::-webkit-scrollbar-corner {
        background: transparent !important;
      }
      .agy-shell [data-testid="conversation-view"] .absolute.z-10,
      .agy-shell [data-split-sash="true"],
      .agy-shell [data-split-sash="true"] > * {
        background: transparent !important;
        background-color: transparent !important;
      }
      .agy-shell ::-webkit-scrollbar-thumb {
        background: linear-gradient(180deg, ${pSync}, ${sSync}, ${pSync});
        background-size: 100% 220%;
        ${isDynamicMode ? 'animation: agyScrollFlow 5s ease infinite;' : ''}
        border-radius: 9999px;
      }
      .agy-shell ::-webkit-scrollbar-thumb:horizontal {
        background: linear-gradient(90deg, ${pSync}, ${sSync}, ${pSync});
        background-size: 220% 100%;
      }
      .agy-shell ::-webkit-scrollbar-thumb:hover {
        background: linear-gradient(180deg, ${sSync}, ${pSync}, ${sSync});
      }
    `;

    styleEl.textContent = `
      ${wpCss}

      /* Translucent themed glass sidebar (unified via ::before when unifiedGlass is active) */
      ${sidebarOuterCss}
      .agy-shell .bg-sidebar:not(.surface-opaque) .bg-sidebar:not(.surface-opaque),
      .agy-shell [data-sidebar="true"] .bg-sidebar:not(.surface-opaque),
      .agy-shell .bg-sidebar:not(.surface-opaque) [class*="group/headerbtn"],
      .agy-shell .bg-sidebar:not(.surface-opaque) [class*="group/section-header"] {
        background: transparent !important;
        backdrop-filter: none !important;
      }
      /* Keep floating menubar dropdowns & opaque popovers readable (never inherit transparent sidebar bg) */
      .agy-shell .surface-opaque.bg-sidebar,
      .agy-shell .surface-opaque.border-menu-border {
        background: ${modalBg} !important;
        border-color: ${cleanSoftHairline} !important;
        box-shadow: 0 12px 32px rgba(0, 0, 0, ${isLight ? '0.16' : '0.58'}) !important;
        backdrop-filter: none !important;
      }
      /* Preserve virtual list positioning; hide sticky headers only while scrolled */
      .agy-shell .bg-sidebar .agy-scrolled > .w-full.relative > .bg-sidebar[style*="position: sticky"] {
        opacity: 0 !important;
        pointer-events: none !important;
        transition: opacity 0.14s ease !important;
      }
      .agy-shell .bg-sidebar [class*="group/headerbtn"]:hover,
      .agy-shell .bg-sidebar a.agy-sidebar-nav-link:hover {
        background: ${sidebarHoverBg} !important;
      }
      ${sidebarEnhanceCss}
      ${aiCardCss}
      ${sidePanelCss}
      ${avatarCss}
      ${headerCss}

      /* "+ New Conversation" & custom buttons — transparent at rest with subtle hairline */
      .agy-button-custom.border.border-border {
        background: transparent !important;
        border-color: ${cleanSoftHairline} !important;
        box-shadow: none !important;
      }
      .agy-button-custom.border.border-border:hover {
        background: ${isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)'} !important;
      }

      /* User Chat Bubble Double-Border Frame & Ornament (nguyên bản Theme Studio) */
      .agy-user-bubble-frame {
        background: ${bubbleTheme.frameBg} !important;
        border-radius: ${bubbleTheme.isScroll ? '6px' : `var(--agy-card-radius, ${cardRadiusPx}px)`} !important;
        box-shadow: 0 4px 18px rgba(0, 0, 0, 0.45), 0 0 12px ${bubbleTheme.glow} !important;
        position: relative !important;
        overflow: visible !important;
        padding: 1.2px !important;
        border: 0 !important;
        outline: none !important;
      }
      .agy-user-bubble-frame::after {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: ${bubbleTheme.isOrnament ? '16px' : '14px'};
        height: ${bubbleTheme.isOrnament ? '16px' : '14px'};
        background-image: url("${cornerFiligreeUrl}");
        background-size: contain;
        background-repeat: no-repeat;
        pointer-events: none;
        opacity: ${bubbleTheme.isOrnament ? '0.85' : '0.65'};
      }
      .agy-shell .agy-user-bubble,
      .agy-user-bubble {
        background: ${bubbleTheme.bg} !important;
        border-radius: ${bubbleTheme.isScroll ? '5px' : `calc(var(--agy-card-radius, ${cardRadiusPx}px) - 1px)`} !important;
        padding: 8px 16px !important;
        color: ${bubbleTheme.textColor} !important;
        border: ${innerBubbleBorder} !important;
        box-shadow: none !important;
        outline: none !important;
        overflow: visible !important;
        max-height: none !important;
        height: auto !important;
        font-weight: 450 !important;
      }
      .agy-shell .agy-user-bubble *,
      .agy-user-bubble * {
        max-height: none !important;
        overflow: visible !important;
      }
      .agy-shell .agy-user-bubble ::-webkit-scrollbar,
      .agy-shell .surface-composer ::-webkit-scrollbar {
        display: none !important;
        width: 0 !important;
        height: 0 !important;
      }
      .agy-shell .surface-composer :is([data-lexical-editor="true"], [contenteditable="true"], textarea) {
        height: auto !important;
        max-height: min(46vh, 360px) !important;
        overflow-x: hidden !important;
        overflow-y: auto !important;
        scrollbar-width: none !important;
      }
      .agy-user-bubble * {
        color: ${bubbleTheme.textColor} !important;
      }

      /* Composer — đúng bộ vỏ gradient frameBg + ruột inputCardBg + sticker của Theme Studio cũ */
      .surface-composer {
        background: ${st.inputStyle === 'double_gold' ? 'linear-gradient(135deg, #f59e0b, #fbbf24)' : (bubbleTheme.frameBg || cleanComposerBorder)} !important;
        border: 0 !important;
        border-radius: var(--agy-card-radius, ${cardRadiusPx}px) !important;
        padding: 1.2px !important;
        box-shadow: 0 8px 26px rgba(0, 0, 0, ${isLight ? '0.09' : '0.28'}), 0 0 12px ${bubbleTheme.glow || 'transparent'} !important;
        position: relative !important;
      }
      .surface-composer:focus-within {
        background: ${st.inputStyle === 'double_gold' ? 'linear-gradient(135deg, #f59e0b, #fbbf24)' : (bubbleTheme.frameBg || cleanComposerBorder)} !important;
        box-shadow: 0 8px 26px rgba(0, 0, 0, ${isLight ? '0.09' : '0.28'}), 0 0 12px ${bubbleTheme.glow || 'transparent'} !important;
        animation: none !important;
      }

      .surface-composer-card {
        background: ${st.inputStyle === 'glass' ? (bubbleTheme.inputGlassBg || cleanComposerBg) : (bubbleTheme.inputCardBg || cleanComposerBg)} !important;
        backdrop-filter: none !important;
        border-radius: calc(var(--agy-card-radius, ${cardRadiusPx}px) - 1px) !important;
        border: none !important;
        box-shadow: none !important;
      }
      ${uiDesignVarsCss}
      ${layoutCss}
      .surface-composer-card :is(textarea, [contenteditable="true"], [contenteditable="true"] p, [contenteditable="true"] span) {
        color: ${isLight ? '#0f172a' : '#f8fafc'} !important;
      }

      /* High-contrast pill badges for top composer bar (adaptive light/dark theme) */
      .surface-composer [data-testid="project-selector-trigger"],
      .surface-composer [data-testid="branch-pill-trigger"],
      .surface-composer [aria-label="Select Environment"],
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] button,
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] [role="button"] {
        background: ${pillBg} !important;
        color: ${pillText} !important;
        border: 1px solid ${pillBorder} !important;
        border-radius: 9999px !important;
        font-weight: 500 !important;
        box-shadow: none !important;
        margin: 1px 2px !important;
        transition: background-color 0.15s ease, border-color 0.15s ease !important;
      }
      .surface-composer [data-testid="branch-pill-trigger"],
      .surface-composer [aria-label="Select Environment"],
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] button:not([data-testid="project-selector-trigger"]),
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] [role="button"]:not([data-testid="project-selector-trigger"]) {
        padding-left: 8px !important;
        padding-right: 7px !important;
        gap: 4px !important;
      }
      .surface-composer [data-testid="project-selector-trigger"]:hover,
      .surface-composer [data-testid="branch-pill-trigger"]:hover,
      .surface-composer [aria-label="Select Environment"]:hover,
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] button:hover,
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] [role="button"]:hover {
        background: ${pillHoverBg} !important;
        border-color: ${cleanComposerFocusBorder} !important;
        color: ${pillText} !important;
      }
      .surface-composer [data-testid="project-selector-trigger"] *,
      .surface-composer [data-testid="branch-pill-trigger"] *,
      .surface-composer [aria-label="Select Environment"] *,
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] button *,
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] [role="button"] * {
        color: ${pillText} !important;
      }
      .surface-composer > :not(.surface-composer-card) [data-testid="input-box-bottom-toolbar"] .ml-auto > * {
        background: ${pillBg} !important;
        color: ${pillText} !important;
        border-radius: 9999px !important;
        padding: 2px 8px !important;
      }

      ${bubbleStickerCss}
      ${inputStickerCss}

      @media (max-width: 640px) {
        .agy-user-bubble-frame::before,
        .surface-composer::before {
          transform: scale(0.78);
          transform-origin: bottom right;
        }
      }

      .settings-modal-container {
        background: ${modalBg} !important;
        border: 1px solid ${mainTheme.borderColor} !important;
        box-shadow: 0 12px 48px rgba(0, 0, 0, 0.75), 0 0 24px ${mainTheme.glow} !important;
        backdrop-filter: none !important;
      }

      #agy-custom-theme-modal-backdrop {
        --agy-st-accent: ${mainTheme.primary || '#38bdf8'};
        --agy-st-accent-2: ${mainTheme.secondary || mainTheme.primary || '#38bdf8'};
        --agy-st-glow: ${mainTheme.glow || 'rgba(56, 189, 248, 0.22)'};
        --agy-st-border: ${themeAiCardBorder};
        --agy-st-border-strong: ${mainTheme.borderColor || themeAiCardBorder};
        --agy-st-surface: ${modalBg};
        --agy-st-rail: rgba(${overlayRgb}, 0.45);
        --agy-st-card: rgba(${ovElevatedStr}, 0.56);
        --agy-st-card-hover: ${sidebarHoverBg};
        --agy-st-ink: ${uiInk};
        --agy-st-muted: ${uiMutedInk};
        background: rgba(${ovDeepStr}, 0.66) !important;
        backdrop-filter: none !important;
      }
      #agy-custom-theme-modal-dialog {
        background:
          radial-gradient(640px 260px at 86% -4%, ${mainTheme.glow ? mainTheme.glow.replace(/[\d.]+\)$/, '0.18)') : 'rgba(56, 189, 248, 0.16)'}, transparent 72%),
          radial-gradient(520px 280px at 10% 106%, ${(mainTheme.secondaryGlow || mainTheme.glow || 'rgba(56, 189, 248, 0.14)').replace(/[\d.]+\)$/, '0.13)')}, transparent 70%),
          linear-gradient(162deg, rgba(${ovElevatedStr}, 0.94), rgba(${ovDeepStr}, 0.96)) !important;
        border: 1px solid ${mainTheme.borderColor || themeAiCardBorder} !important;
        border-radius: 20px !important;
        box-shadow: inset 0 1px 0 ${glassInnerSheen}, 0 30px 84px rgba(0, 0, 0, 0.78), 0 0 38px ${mainTheme.glow || 'rgba(56, 189, 248, 0.18)'} !important;
        color: var(--agy-st-ink) !important;
      }
      #agy-custom-theme-modal-header {
        background: ${modalHeaderBg} !important;
        border-bottom: 1px solid ${themeHeaderBorder} !important;
        box-shadow: inset 0 -1px 0 rgba(255, 255, 255, 0.03) !important;
      }
      #agy-studio-brand-mark {
        background: linear-gradient(135deg, ${mainTheme.primary || '#38bdf8'}26, ${mainTheme.secondary || mainTheme.primary || '#38bdf8'}18) !important;
        border: 1px solid ${mainTheme.borderColor || 'rgba(255, 255, 255, 0.22)'} !important;
        color: var(--agy-st-accent) !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 0 16px ${mainTheme.glow || 'rgba(56, 189, 248, 0.20)'} !important;
      }
      #agy-custom-theme-badge {
        color: var(--agy-st-accent) !important;
        border: 1px solid ${mainTheme.borderColor || 'rgba(255, 255, 255, 0.24)'} !important;
        background: rgba(255, 255, 255, 0.05) !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
      }
      #agy-studio-nav-rail {
        background: rgba(255, 255, 255, 0.022) !important;
        border-right: 1px solid rgba(255, 255, 255, 0.08) !important;
      }
      #agy-theme-modal-body {
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
      }
      #agy-theme-scroll-container {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        scrollbar-width: thin !important;
        scrollbar-color: rgba(255, 255, 255, 0.18) transparent !important;
      }
      #agy-theme-scroll-container::-webkit-scrollbar {
        width: 5px !important;
      }
      #agy-theme-scroll-container::-webkit-scrollbar-track {
        background: transparent !important;
      }
      #agy-theme-scroll-container::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.16) !important;
        border-radius: 9999px !important;
      }
      #agy-theme-scroll-container::-webkit-scrollbar-thumb:hover {
        background: var(--agy-st-accent) !important;
      }
      #agy-custom-theme-modal-backdrop input[type="range"] {
        accent-color: var(--agy-st-accent) !important;
      }
      #agy-custom-theme-modal-backdrop input[type="checkbox"] {
        accent-color: var(--agy-st-accent) !important;
      }
      .agy-studio-tab-btn {
        position: relative;
        width: 100%;
        text-align: left;
        padding: 9px 12px;
        border-radius: 11px;
        border: 1px solid transparent;
        background: transparent;
        color: #94a3b8;
        font-size: 13px;
        font-weight: 550;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 10px;
        transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
      }
      .agy-studio-tab-btn:hover {
        background: rgba(255, 255, 255, 0.055);
        color: #f8fafc;
      }
      .agy-studio-tab-btn.is-active {
        background: rgba(255, 255, 255, 0.085);
        border-color: rgba(255, 255, 255, 0.16);
        color: #f8fafc;
        font-weight: 650;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 16px rgba(0, 0, 0, 0.25);
      }
      .agy-studio-tab-btn.is-active::before {
        content: '';
        position: absolute;
        left: 0;
        top: 7px;
        bottom: 7px;
        width: 3px;
        border-radius: 0 3px 3px 0;
        background: var(--agy-st-accent);
        box-shadow: 0 0 8px var(--agy-st-glow);
      }
      .agy-studio-tab-btn.is-active .agy-st-tab-ico {
        color: var(--agy-st-accent);
      }
      .agy-st-switch-row {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 9px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        background: rgba(255, 255, 255, 0.03);
        color: #cbd5e1;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .agy-st-switch-row:hover {
        background: rgba(255, 255, 255, 0.065);
        border-color: rgba(255, 255, 255, 0.16);
      }
      .agy-st-switch-row[aria-pressed="true"] {
        color: #f8fafc;
        border-color: rgba(255, 255, 255, 0.14);
        background: rgba(255, 255, 255, 0.055);
      }
      .agy-st-pill-track {
        position: relative;
        width: 30px;
        height: 17px;
        border-radius: 9999px;
        background: rgba(255, 255, 255, 0.14);
        border: 1px solid rgba(255, 255, 255, 0.14);
        flex-shrink: 0;
        transition: background-color 0.18s ease, border-color 0.18s ease;
      }
      .agy-st-pill-knob {
        position: absolute;
        top: 1.5px;
        left: 2px;
        width: 12px;
        height: 12px;
        border-radius: 9999px;
        background: #cbd5e1;
        transition: transform 0.18s ease, background-color 0.18s ease;
      }
      .agy-st-switch-row[aria-pressed="true"] .agy-st-pill-track,
      .agy-st-pill-track.is-on {
        background: var(--agy-st-accent);
        border-color: var(--agy-st-accent);
        box-shadow: 0 0 10px var(--agy-st-glow);
      }
      .agy-st-switch-row[aria-pressed="true"] .agy-st-pill-knob,
      .agy-st-pill-track.is-on .agy-st-pill-knob {
        transform: translateX(12px);
        background: #090d16;
      }
      .agy-st-glass-card {
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: rgba(255, 255, 255, 0.032);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 24px rgba(0, 0, 0, 0.28);
        border-radius: 15px;
        padding: 18px 20px;
        margin-bottom: 16px;
      }
      .agy-st-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 6px 12px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
        color: #f1f5f9;
        font-size: 12px;
        font-weight: 550;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
      }
      .agy-st-btn:hover {
        background: rgba(255, 255, 255, 0.11);
        border-color: var(--agy-st-accent);
      }
      .agy-st-btn-primary {
        background: var(--agy-st-accent);
        border-color: var(--agy-st-accent);
        color: #090d16;
        font-weight: 700;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 4px 14px var(--agy-st-glow);
      }
      .agy-st-btn-primary:hover {
        filter: brightness(1.08);
        border-color: var(--agy-st-accent);
      }
      .agy-st-btn-danger {
        background: rgba(239, 68, 68, 0.12);
        border-color: rgba(239, 68, 68, 0.30);
        color: #fca5a5;
      }
      .agy-st-btn-danger:hover {
        background: rgba(239, 68, 68, 0.22);
        border-color: rgba(248, 113, 113, 0.60);
        color: #fecaca;
      }
      .agy-preset-card,
      .agy-bubble-card,
      .agy-input-card {
        position: relative;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: rgba(255, 255, 255, 0.032);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 6px 20px rgba(0, 0, 0, 0.25);
        cursor: pointer;
        transition: border-color 0.16s ease, background-color 0.16s ease, transform 0.14s ease, box-shadow 0.16s ease;
      }
      .agy-preset-card:hover,
      .agy-bubble-card:hover,
      .agy-input-card:hover {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.26);
        transform: translateY(-1px);
      }
      .agy-preset-card.is-selected,
      .agy-bubble-card.is-selected,
      .agy-input-card.is-selected {
        background: rgba(255, 255, 255, 0.075);
        border: 1.5px solid var(--agy-st-accent) !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 0 0 1px rgba(255, 255, 255, 0.06), 0 8px 24px var(--agy-st-glow);
      }
      .agy-card-check-slot {
        width: 20px;
        height: 20px;
        border-radius: 9999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.04);
        color: transparent;
      }
      .is-selected .agy-card-check-slot {
        background: var(--agy-st-accent);
        border-color: var(--agy-st-accent);
        color: #090d16;
        box-shadow: 0 0 10px var(--agy-st-glow);
      }
      .agy-delete-preset-btn,
      .agy-perm-delete-preset-btn {
        opacity: 0.55;
        transition: opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
      }
      .agy-preset-card:hover .agy-delete-preset-btn,
      .agy-delete-preset-btn:hover,
      .agy-preset-card:hover .agy-perm-delete-preset-btn,
      .agy-perm-delete-preset-btn:hover,
      .agy-perm-delete-preset-btn[data-confirm="1"] {
        opacity: 1;
      }
      .agy-delete-preset-btn:hover {
        background: rgba(239, 68, 68, 0.85) !important;
        border-color: rgba(254, 202, 202, 0.75) !important;
        color: #ffffff !important;
      }
      .agy-perm-delete-preset-btn:hover,
      .agy-perm-delete-preset-btn[data-confirm="1"] {
        background: rgba(185, 28, 28, 0.94) !important;
        border-color: rgba(252, 165, 165, 0.9) !important;
        color: #ffffff !important;
      }
      #agy-custom-theme-sidebar-btn svg {
        color: ${mainTheme.primary} !important;
      }
      ${globalIdeSyncCss}
      ${st.themeMode === 'dynamic' ? `
      @keyframes agyWorkingPulse {
        0%, 100% {
          opacity: 0.58;
          transform: scale(0.96);
        }
        50% {
          opacity: 1;
          transform: scale(1.06);
        }
      }
      @keyframes agyAmbientAura {
        0%, 100% {
          opacity: 0.42;
          transform: translate3d(0, 0, 0) scale(1);
        }
        50% {
          opacity: 0.72;
          transform: translate3d(-1.5%, 1%, 0) scale(1.04);
        }
      }
      @keyframes agyBorderFlow {
        0%, 100% {
          background-position: 0% 50%;
        }
        50% {
          background-position: 100% 50%;
        }
      }
      @keyframes agyOrnamentFloat {
        0%, 100% {
          transform: translate3d(0, 0, 0);
        }
        50% {
          transform: translate3d(0, -3px, 0);
        }
      }
      @keyframes agyFiligreeShimmer {
        0%, 100% {
          opacity: 0.58;
        }
        50% {
          opacity: 0.96;
        }
      }
      @keyframes agyStudioBreath {
        0%, 100% {
          opacity: 0.32;
          transform: scale(0.95);
        }
        50% {
          opacity: 0.88;
          transform: scale(1.06);
        }
      }
      @keyframes agyPreviewCardShimmer {
        0% {
          background-position: -200% 0;
        }
        100% {
          background-position: 200% 0;
        }
      }
      @keyframes agyPreviewCardPulse {
        0%, 100% {
          box-shadow: 0 0 0 0 transparent;
        }
        50% {
          box-shadow: 0 0 0 2px ${mainTheme.glow}, 0 0 12px 2px ${mainTheme.glow}44;
        }
      }
      @keyframes agyPreviewStripFlow {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      @keyframes agyLiveStripScan {
        0% { transform: translateX(-100%); opacity: 0; }
        20% { opacity: 1; }
        80% { opacity: 1; }
        100% { transform: translateX(400%); opacity: 0; }
      }
      @keyframes agyHudSpin {
        0% { transform: rotate(0deg) scale(1); }
        50% { transform: rotate(180deg) scale(1.03); }
        100% { transform: rotate(360deg) scale(1); }
      }
      @keyframes agOrbitSpin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      @keyframes agyTelemetryPulse {
        0%, 100% { opacity: 0.65; transform: scale(0.92); }
        50% { opacity: 1; transform: scale(1.18); }
      }
      @keyframes agyPetBreath {
        0%, 100% { transform: translateY(0) scale(1); }
        50% { transform: translateY(-2.5px) scale(1.04); }
      }
      @keyframes agyPetBounce {
        0%, 100% { transform: translateY(0) scale(1); }
        40% { transform: translateY(-6px) scale(1.07); }
        70% { transform: translateY(-2px) scale(0.98); }
      }
      @keyframes agyPetCheer {
        0% { transform: translateY(0) scale(1); }
        35% { transform: translateY(-10px) scale(1.16) rotate(-4deg); }
        70% { transform: translateY(-4px) scale(1.08) rotate(4deg); }
        100% { transform: translateY(0) scale(1); }
      }
      @keyframes agyShimmerSweep {
        0% { background-position: -180% 0; }
        100% { background-position: 180% 0; }
      }
      @keyframes agyScrollFlow {
        0%, 100% { background-position: 50% 0%; }
        50% { background-position: 50% 100%; }
      }
      @keyframes agyScrollRipple {
        0% { box-shadow: 0 0 0 0 var(--scroll-glow, rgba(56, 189, 248, 0.45)); }
        100% { box-shadow: 0 0 0 12px rgba(56, 189, 248, 0); }
      }
      @keyframes agyPetIdleBreathe {
        0%, 100% { transform: translateY(0) scaleX(1.015) scaleY(0.985); }
        50% { transform: translateY(-2.5px) scaleX(0.985) scaleY(1.03); }
      }
      @keyframes agyPetWorkBob {
        0%, 100% { transform: translateY(0) rotate(-1.5deg) scale(1); }
        25% { transform: translateY(-3.5px) rotate(1.2deg) scale(1.02, 0.98); }
        50% { transform: translateY(-1px) rotate(1.8deg) scale(0.99, 1.02); }
        75% { transform: translateY(-4px) rotate(-1.2deg) scale(1.02, 0.99); }
      }
      @keyframes agyPetWaitBounce {
        0%, 100% { transform: translateY(0) scaleY(1); }
        35% { transform: translateY(-6px) scaleX(0.96) scaleY(1.05); }
        65% { transform: translateY(0) scaleX(1.04) scaleY(0.95); }
      }
      @keyframes agyPetWaveTilt {
        0%, 100% { transform: translateY(0) rotate(0deg); }
        30% { transform: translateY(-5px) rotate(-6deg) scale(1.04); }
        65% { transform: translateY(-3px) rotate(5deg) scale(1.03); }
      }
      @keyframes agyPetJumpArc {
        0%, 100% { transform: translateY(0) scaleX(1.05) scaleY(0.93); }
        45% { transform: translateY(-16px) scaleX(0.94) scaleY(1.07); }
      }
      @keyframes agyPetFailDroop {
        0%, 100% { transform: translateY(2px) rotate(-3deg) scaleY(0.97); }
        50% { transform: translateY(3px) rotate(3deg) scaleY(0.95); }
      }
      @keyframes agyWatermarkFloat {
        0%, 100% { transform: translate3d(-50%, -50%, 0) scale(1) rotate(0deg); opacity: 0.045; }
        50% { transform: translate3d(-50%, -52%, 0) scale(1.03) rotate(4deg); opacity: 0.068; }
      }
      #agy-bg-emblem-watermark {
        position: absolute !important;
        flex: none !important;
        left: 58%;
        top: 52%;
        transform: translate3d(-50%, -50%, 0);
        z-index: 0 !important;
        pointer-events: none !important;
        opacity: 0.045;
      }
      #agy-scroll-controls {
        position: fixed;
        z-index: 9505;
        display: flex;
        flex-direction: column;
        gap: 6px;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transform: translateY(6px) scale(0.95);
        transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s;
        -webkit-app-region: no-drag;
      }
      #agy-scroll-controls[data-visible="true"] {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: translateY(0) scale(1);
      }
      .agy-scroll-hud-btn {
        width: 32px;
        height: 32px;
        border-radius: 9999px;
        border: 1px solid ${glassRimBorder};
        background: ${st.wpEnabled ? `rgba(${overlayRgb}, 0.62)` : 'var(--scroll-surface, rgba(10, 14, 24, 0.82))'};
        color: var(--scroll-accent, #38bdf8);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        backdrop-filter: none !important;
        box-shadow: ${glassRimShadow};
        transition: transform 0.14s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;
      }
      .agy-scroll-hud-btn[data-at-edge="true"] {
        opacity: 0.45;
      }
      .agy-scroll-hud-btn:hover {
        opacity: 1;
        border-color: var(--scroll-accent, #38bdf8);
        color: #ffffff;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.28), 0 0 14px var(--scroll-glow, rgba(56, 189, 248, 0.45));
      }
      .agy-scroll-hud-btn:active {
        transform: scale(0.92);
      }
      .agy-scroll-hud-btn.is-rippling {
        animation: agyScrollRipple 0.42s ease-out;
      }
      #agy-better-pet {
        position: fixed;
        z-index: 2147483003;
        width: 96px;
        aspect-ratio: 192 / 208;
        cursor: grab;
        touch-action: none;
        user-select: none;
        -webkit-user-drag: none;
        -webkit-app-region: no-drag;
        outline: none;
        filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.42));
        transition: top 0.24s cubic-bezier(0.22, 1, 0.36, 1), left 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #agy-better-pet[data-pet-dragging="true"] {
        cursor: grabbing;
        transition: none;
      }
      .agy-better-pet__body {
        width: 100%;
        height: 100%;
        background-image: var(--pet-sheet);
        background-repeat: no-repeat;
        background-size: 800% 1100%;
        image-rendering: auto;
        --pet-launch-shift: 0px;
        transform: translateY(var(--pet-launch-shift));
        transform-origin: 50% 88%;
        will-change: transform;
        animation: agyPetIdleBreathe 2.4s ease-in-out infinite;
      }
      #agy-better-pet[data-pet-state="running"] .agy-better-pet__body {
        animation: agyPetWorkBob 0.56s ease-in-out infinite;
      }
      #agy-better-pet[data-pet-state="waiting"] .agy-better-pet__body {
        animation: agyPetWaitBounce 0.95s ease-in-out infinite;
      }
      #agy-better-pet[data-pet-state="waving"] .agy-better-pet__body {
        animation: agyPetWaveTilt 0.72s ease-in-out infinite;
      }
      #agy-better-pet[data-pet-state="jumping"] .agy-better-pet__body {
        animation: agyPetJumpArc 0.62s cubic-bezier(0.3, 0.9, 0.3, 1) infinite;
      }
      #agy-better-pet[data-pet-state="failed"] .agy-better-pet__body {
        animation: agyPetFailDroop 1.1s ease-in-out infinite;
      }
      #agy-better-pet[data-pet-state="review"] .agy-better-pet__body {
        animation: agyPetIdleBreathe 1.4s ease-in-out infinite;
      }
      #agy-better-pet[data-pet-dragging="true"] .agy-better-pet__body {
        --pet-launch-shift: -16px;
        animation: none;
        transform: translateY(-16px) scale(1.06);
        transition: transform 0.25s cubic-bezier(0.34, 1.3, 0.64, 1);
      }
      .agy-better-pet__badge {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 10px;
        height: 10px;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.28);
        background: var(--pet-accent, #38bdf8);
        box-shadow: 0 0 8px var(--pet-glow, rgba(56, 189, 248, 0.45));
        pointer-events: none;
      }
      #agy-better-pet[data-pet-state="running"] .agy-better-pet__badge {
        background: #22d3ee;
        box-shadow: 0 0 10px #22d3ee;
        animation: agyTelemetryPulse 1.1s ease-in-out infinite;
      }
      #agy-better-pet[data-pet-state="waiting"] .agy-better-pet__badge {
        background: #ff8549;
        box-shadow: 0 0 8px #ff8549;
      }
      #agy-better-pet[data-pet-state="failed"] .agy-better-pet__badge {
        background: #ff6764;
        box-shadow: 0 0 8px #ff6764;
      }
      .agy-better-pet__tooltip {
        position: absolute;
        bottom: calc(100% + 4px);
        right: 0;
        padding: 3px 8px;
        border-radius: 6px;
        background: rgba(12, 14, 22, 0.92);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #f8fafc;
        font-size: 10px;
        font-weight: 500;
        white-space: nowrap;
        max-width: 220px;
        overflow: hidden;
        text-overflow: ellipsis;
        opacity: 0;
        transform: translateY(3px);
        transition: opacity 0.15s ease, transform 0.15s ease;
        pointer-events: none;
      }
      #agy-better-pet:hover .agy-better-pet__tooltip {
        opacity: 1;
        transform: translateY(0);
      }
      #agy-better-pet-pill {
        position: absolute;
        top: calc(100% + 2px);
        left: 50%;
        transform: translateX(-50%);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        max-width: 196px;
        height: 24px;
        padding: 0 8px 0 9px;
        border-radius: 9999px;
        background: var(--pet-surface, rgba(12, 16, 28, 0.84));
        border: 1px solid ${glassRimBorder};
        box-shadow: inset 0 1px 0 ${glassInnerSheen}, 0 6px 16px rgba(0, 0, 0, 0.44), 0 0 10px var(--pet-glow, rgba(56, 189, 248, 0.22));
        color: var(--pet-ink, #f8fafc);
        font: 600 11px/1 system-ui, -apple-system, sans-serif;
        white-space: nowrap;
        cursor: pointer;
        user-select: none;
        -webkit-app-region: no-drag;
        backdrop-filter: none !important;
        overflow: hidden;
        transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
      }
      #agy-better-pet[data-pet-tone="running"] #agy-better-pet-pill {
        background-image: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.08) 45%, var(--pet-glow, rgba(56, 189, 248, 0.26)) 50%, rgba(255, 255, 255, 0.08) 55%, transparent 100%);
        background-size: 200% 100%;
        animation: agyShimmerSweep 2.2s linear infinite;
      }
      #agy-better-pet-pill:hover {
        border-color: var(--pet-accent, #38bdf8);
        transform: translateX(-50%) translateY(-1px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.48), 0 0 12px var(--pet-glow, rgba(56, 189, 248, 0.32));
      }
      #agy-better-pet-pill:active {
        transform: translateX(-50%) scale(0.985);
      }
      .agy-better-pet-pill__dot {
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        flex-shrink: 0;
        background: #40c977;
        box-shadow: 0 0 6px rgba(64, 201, 119, 0.65);
      }
      [data-pet-tone="running"] .agy-better-pet-pill__dot {
        background: var(--pet-accent, #38bdf8);
        box-shadow: 0 0 8px var(--pet-accent, #38bdf8);
        animation: agyTelemetryPulse 1.1s ease-in-out infinite;
      }
      [data-pet-tone="waiting"] .agy-better-pet-pill__dot {
        background: #ff8549;
        box-shadow: 0 0 8px #ff8549;
      }
      [data-pet-tone="failed"] .agy-better-pet-pill__dot {
        background: #ff6764;
        box-shadow: 0 0 8px #ff6764;
      }
      [data-pet-tone="idle"] .agy-better-pet-pill__dot {
        background: var(--pet-muted, #94a3b8);
        box-shadow: none;
      }
      .agy-better-pet-pill__label {
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 138px;
      }
      .agy-better-pet-pill__chevron {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--pet-muted, #cbd5e1);
        transition: transform 0.16s ease;
      }
      #agy-better-pet[data-pet-chat-open="true"] .agy-better-pet-pill__chevron {
        transform: rotate(180deg);
        color: var(--pet-accent, #38bdf8);
      }
      .agy-pet-comp-resizer {
        position: fixed;
        z-index: 2147483004;
        width: 10px;
        cursor: ew-resize;
        display: flex;
        align-items: center;
        justify-content: center;
        -webkit-app-region: no-drag;
      }
      .agy-pet-comp-resizer[hidden] {
        display: none !important;
      }
      .agy-pet-comp-resizer::after {
        content: "";
        width: 3px;
        height: 22px;
        border-radius: 9999px;
        background: var(--pet-accent, #38bdf8);
        opacity: 0;
        transition: opacity 0.14s ease, transform 0.14s ease;
      }
      .agy-pet-comp-resizer:hover::after,
      .agy-pet-comp-resizer[data-dragging="1"]::after {
        opacity: 0.88;
        transform: scaleY(1.15);
      }
      .agy-shell.agy-pet-chat-docked [data-agy-composer-host="1"] [data-testid="input-box-bottom-toolbar"] {
        flex-wrap: wrap !important;
        gap: 4px !important;
      }
      #agy-better-pet-menu {
        position: fixed;
        z-index: 2147483005;
        min-width: 210px;
        padding: 5px;
        border-radius: 12px;
        background: var(--pet-surface, rgba(14, 16, 28, 0.96));
        border: 1px solid var(--pet-border, rgba(255, 255, 255, 0.18));
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
        color: var(--pet-ink, #f8fafc);
        font: 500 12px/1.35 system-ui, -apple-system, sans-serif;
        display: flex;
        flex-direction: column;
        gap: 2px;
        -webkit-app-region: no-drag;
        backdrop-filter: none !important;
      }
      #agy-better-pet-menu[hidden] {
        display: none;
      }
      .agy-better-pet-menu__item {
        width: 100%;
        text-align: left;
        padding: 6px 9px;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
      }
      .agy-better-pet-menu__item:hover {
        background: rgba(255, 255, 255, 0.10);
        color: var(--pet-accent, #38bdf8);
      }
      @keyframes agyParticleFloat {
        0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.22; }
        50% { transform: translate3d(12px, -22px, 0) scale(1.1); opacity: 0.38; }
      }
      @keyframes agyParticleFall {
        0% { transform: translate3d(0, -24px, 0) rotate(0deg); opacity: 0.22; }
        50% { transform: translate3d(10px, 12px, 0) rotate(90deg); opacity: 0.38; }
        100% { transform: translate3d(-6px, 42px, 0) rotate(180deg); opacity: 0.22; }
      }
      @keyframes agyParticleRise {
        0% { transform: translate3d(0, 14px, 0) scale(0.92); opacity: 0.22; }
        50% { transform: translate3d(-8px, -18px, 0) scale(1.08); opacity: 0.38; }
        100% { transform: translate3d(6px, -42px, 0) scale(0.9); opacity: 0.22; }
      }
      @keyframes agyParticleOrbit {
        0% { transform: rotate(0deg) translate3d(14px, 0, 0) rotate(0deg); opacity: 0.22; }
        50% { transform: rotate(180deg) translate3d(14px, 0, 0) rotate(-180deg) scale(1.08); opacity: 0.38; }
        100% { transform: rotate(360deg) translate3d(14px, 0, 0) rotate(-360deg); opacity: 0.22; }
      }
      @keyframes agyParticlePulse {
        0%, 100% { transform: scale(0.86); opacity: 0.22; }
        50% { transform: scale(1.18); opacity: 0.38; }
      }
      @keyframes agyParticleDrift {
        0%, 100% { transform: translate3d(0, -8px, 0) rotate(0deg); opacity: 0.22; }
        50% { transform: translate3d(18px, 18px, 0) rotate(20deg); opacity: 0.38; }
      }
      @keyframes agyParticleTwinkle {
        0%, 100% { transform: scale(0.85); opacity: 0.22; }
        50% { transform: scale(1.18); opacity: 0.38; }
      }
      @keyframes agyIntroCheckIn {
        from { opacity: 0; transform: translate3d(-8px, 0, 0); }
        to { opacity: 1; transform: translate3d(0, 0, 0); }
      }
      @keyframes agyLiveImgBreath {
        0% { transform: scale(1.035) translate3d(-1.2%, -0.7%, 0); }
        100% { transform: scale(1.085) translate3d(1.2%, 0.8%, 0); }
      }
      @keyframes agyLiveCausticSweep {
        0% { background-position: 0% 0%; }
        100% { background-position: 100% 100%; }
      }
      #agy-live-media-wrap {
        transform: translate3d(var(--agy-wp-px, 0px), var(--agy-wp-py, 0px), 0);
        transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        will-change: transform;
      }
      #agy-live-bg-img.agy-live-img-motion {
        transform-origin: center center;
        will-change: transform;
        animation: agyLiveImgBreath 24s ease-in-out infinite alternate !important;
      }
      #agy-live-scrim.agy-live-caustic-sweep {
        background: linear-gradient(118deg, transparent 22%, rgba(255, 255, 255, 0.08) 46%, rgba(${priRgbStr}, 0.13) 52%, transparent 76%) !important;
        background-size: 240% 240% !important;
        mix-blend-mode: screen;
        animation: agyLiveCausticSweep 16s ease-in-out infinite alternate !important;
      }
      #agy-dynamic-ambient-aura {
        display: block;
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        background-image: radial-gradient(circle at 76% 32%, ${mainTheme.glow} 0%, transparent 56%), radial-gradient(circle at 22% 76%, ${mainTheme.secondaryGlow || mainTheme.glow} 0%, transparent 52%);
        opacity: 0.06 !important;
        animation: none !important;
      }
      .agy-shell .agy-user-bubble-frame::before,
      .agy-shell .surface-composer::before {
        will-change: transform;
        animation: agyOrnamentFloat 4.5s ease-in-out infinite;
      }
      .agy-shell .agy-user-bubble-frame::after,
      .agy-shell .surface-composer::after {
        animation: agyFiligreeShimmer 3.8s ease-in-out infinite;
      }
      #agy-custom-theme-topbar-btn {
        position: relative;
      }
      #agy-custom-theme-topbar-btn::after {
        content: "";
        position: absolute;
        inset: -3px;
        border-radius: inherit;
        pointer-events: none;
        background: radial-gradient(circle, ${mainTheme.glow} 0%, transparent 72%);
        will-change: opacity, transform;
        animation: agyStudioBreath 3.2s ease-in-out infinite;
      }
      .agy-shell :is([data-testid="status-loading-spinner"], [data-testid="status-task-running"], [data-agent-state-dot], [data-testid="subagent-stop"], button[aria-label="Stop execution"], button[aria-label="Cancel Task"]) {
        will-change: opacity, transform;
        animation: agyWorkingPulse 1.8s ease-in-out infinite !important;
      }
      ` : `
      body::before {
        content: none !important;
        display: none !important;
      }
      #agy-dynamic-ambient-aura {
        display: none !important;
      }
      .agy-user-bubble-frame,
      .surface-composer,
      .agy-user-bubble-frame::before,
      .surface-composer::before,
      .agy-user-bubble-frame::after,
      .surface-composer::after,
      #agy-custom-theme-topbar-btn,
      #agy-custom-theme-topbar-btn::after,
      #agy-live-media-wrap,
      #agy-live-bg-img.agy-live-img-motion,
      #agy-live-scrim.agy-live-caustic-sweep,
      .agy-shell :is([data-testid="status-loading-spinner"], [data-testid="status-task-running"], [data-agent-state-dot], [data-testid="subagent-stop"], button[aria-label="Stop execution"], button[aria-label="Cancel Task"]) {
        animation: none !important;
        transition: none !important;
      }
      `}
      .agy-shell > #agy-live-bg-layer,
      #agy-live-bg-layer {
        display: block !important;
        position: absolute !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        z-index: 0 !important;
        pointer-events: none !important;
        overflow: hidden !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      #agy-live-bg-layer.agy-bg-hidden {
        display: none !important;
      }
      body[data-has-browser-hole="true"] .agy-shell[data-agy-hole-active="1"] > #agy-live-bg-layer {
        clip-path: var(--agy-hole-clip, none) !important;
      }
      .agy-shell.agy-pet-chat-docked:not([data-agy-pet-chat-open="1"]) [data-agy-composer-wrap="1"] {
        height: 0 !important;
        min-height: 0 !important;
        max-height: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        border: 0 !important;
        flex: 0 0 0px !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
        overflow: hidden !important;
      }
      .agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] .agy-sheet {
        z-index: auto !important;
      }
      .agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] [data-testid="conversation-view"] {
        isolation: auto !important;
      }
      .agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] [data-agy-composer-wrap="1"] {
        position: fixed !important;
        z-index: 2147483002 !important;
        width: var(--agy-pet-comp-w, min(340px, calc(100vw - 24px))) !important;
        max-width: calc(100vw - 24px) !important;
        left: var(--agy-pet-comp-left, auto) !important;
        top: var(--agy-pet-comp-top, auto) !important;
        right: auto !important;
        bottom: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: min(68vh, 520px) !important;
        overflow: visible !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
        transform: translateY(0) scale(1) !important;
        transition: opacity 0.18s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1) !important;
      }
      .agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] .surface-composer[data-agy-composer-host="1"] {
        width: 100% !important;
        max-width: 100% !important;
        overflow: visible !important;
      }
      /* Pet composer frame: ONE layer, not separated layers (bug 2026-12-03:
         user: "khong phai do rong, ma do tach lop layer" — the frame read as
         split layers: (1) the floating sticker ::before bobbing 15px above
         the top-right corner, a detached layer the code itself meant to hide
         when the pet is active (see "masquer le sticker" comment, but no rule
         ever hid it); (2) the card's own 1px white border drawing a second
         seam line between the gradient rim and the card. Hide the sticker and
         drop the card border on the hosted composer so rim + card read as one
         frame. Scoped to the hosted composer only; the main-chat composer
         keeps its sticker/border. */
      .agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] .surface-composer[data-agy-composer-host="1"]::before,
      .agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] .surface-composer[data-agy-composer-host="1"]::after {
        display: none !important;
        content: none !important;
        animation: none !important;
      }
      .agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] .surface-composer[data-agy-composer-host="1"] .surface-composer-card {
        border: 0 !important;
      }
      .agy-shell [data-side-panel-open] .surface-composer::before,
      .agy-shell [data-side-panel-open] .surface-composer::after {
        display: none !important;
      }
      /* Side panel (image preview) open: keep the chat composer above the
         preview layer and inside the narrowed chat column. Without this the
         theme's composer restyle leaves the input under the preview panel
         (bug 2026-12-03: composer hidden behind the right image preview). */
      .agy-shell [data-side-panel-open] [data-agy-composer-wrap="1"] {
        position: relative !important;
        left: auto !important;
        right: auto !important;
        top: auto !important;
        bottom: auto !important;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        z-index: 2147483010 !important;
      }
      .agy-shell [data-side-panel-open] .surface-composer[data-agy-composer-host="1"] {
        min-width: 0 !important;
        max-width: 100% !important;
      }
      .agy-shell.agy-pet-chat-docked .surface-composer {
        margin-top: 8px !important;
      }
      /* Khi dùng khung chat gốc ở dưới: chừa chỗ cho thanh nhạc YouTube */
      .agy-shell:not(.agy-pet-chat-docked) [data-agy-composer-wrap="1"] {
        padding-bottom: 52px !important;
      }
      /* Full-Width Workspace Unlock (phủ cân đối toàn bộ vùng trung tâm, không để khoảng trống thừa) */
      .agy-shell [data-testid="conversation-view"] .mx-auto.w-full {
        max-width: calc(100% - 24px) !important;
        margin-inline: auto !important;
        transition: none !important;
      }
      /* 1. Thanh Topbar FULL chiều ngang, glass, bo góc thống nhất qua .agy-inset-shell::before */
      .agy-shell > .agy-inset-shell {
        position: relative !important;
      }
      .agy-shell > .agy-inset-shell::before {
        content: "" !important;
        position: absolute !important;
        top: 4px !important;
        left: 10px !important;
        right: 10px !important;
        height: 36px !important;
        border-radius: 13px !important;
        background: ${topbarGlassBg} !important;
        border: 1px solid ${themeHeaderBorder} !important;
        box-shadow: inset 0 1px 0 ${glassInnerSheen}, 0 6px 22px rgba(0, 0, 0, 0.24) !important;
        pointer-events: none !important;
        z-index: 1 !important;
      }
      .agy-shell > .agy-inset-shell > :not(.z-50) {
        z-index: 2 !important;
      }
      .agy-shell > .agy-inset-shell > .z-50 {
        z-index: 50 !important;
      }
      .agy-shell [data-agy-left-col="1"],
      .agy-shell [data-agy-right-col="1"] {
        background: transparent !important;
        border: 0 !important;
        box-shadow: none !important;
        overflow: visible !important;
      }
      .agy-shell [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"] {
        position: relative !important;
        background: transparent !important;
      }
      /* Các phần header & cluster icon bên trong thanh Topbar: hoàn toàn trong suốt, căn giữa dọc chuẩn tâm 52px (top 4px + height 36px) */
      .agy-shell [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"] > :first-child,
      .agy-shell [data-main-content-header],
      .agy-shell [data-agy-right-col="1"] [data-side-panel-strip] {
        box-sizing: border-box !important;
        height: 36px !important;
        min-height: 36px !important;
        max-height: 36px !important;
        margin: 4px 0 !important;
        background: transparent !important;
        background-color: transparent !important;
        border: 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        overflow: visible !important;
        display: flex !important;
        align-items: center !important;
      }
      .agy-shell [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"] > :first-child {
        padding-left: 14px !important;
      }
      .agy-shell [data-agy-right-col="1"] [data-side-panel-strip] {
        padding-left: 8px !important;
        padding-right: 78px !important;
      }
      .agy-shell > .agy-inset-shell :has(> [data-testid="app-icon-new-conversation-button"]),
      .agy-shell > .agy-inset-shell :has(> [data-testid="sidebar-toggle"]) {
        height: 36px !important;
        margin-top: 0 !important;
        margin-bottom: 0 !important;
        background: transparent !important;
        background-color: transparent !important;
        box-shadow: none !important;
        display: flex !important;
        align-items: center !important;
      }
      .agy-shell > .agy-inset-shell :has(> [data-testid="app-icon-new-conversation-button"]) {
        margin-top: 4px !important;
        margin-bottom: 4px !important;
        padding-left: 16px !important;
      }
      .agy-shell > .agy-inset-shell .absolute.right-0:has([data-testid="toggle-aux-sidebar"]) {
        top: 4px !important;
        height: 36px !important;
        margin: 0 !important;
        display: flex !important;
        align-items: center !important;
      }
      .agy-shell > .agy-inset-shell :has(> [data-testid="toggle-aux-sidebar"]) {
        height: 36px !important;
        top: 0 !important;
        margin: 0 !important;
        padding-right: 16px !important;
        background: transparent !important;
        background-color: transparent !important;
        box-shadow: none !important;
        display: flex !important;
        align-items: center !important;
      }
      /* 2 nút tròn trên Topbar cho side panel trái & phải */
      .agy-shell [data-testid="sidebar-toggle"],
      .agy-shell [data-testid="toggle-aux-sidebar"] {
        width: 26px !important;
        height: 26px !important;
        min-width: 26px !important;
        padding: 0 !important;
        border-radius: 9999px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        background: rgba(255, 255, 255, 0.08) !important;
        border: 1px solid ${glassRimBorder} !important;
        box-shadow: inset 0 1px 0 ${glassInnerSheen} !important;
        transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease, transform 0.14s ease !important;
      }
      .agy-shell [data-testid="sidebar-toggle"]:hover,
      .agy-shell [data-testid="toggle-aux-sidebar"]:hover {
        background: rgba(255, 255, 255, 0.14) !important;
        border-color: ${mainTheme.primary || '#38bdf8'} !important;
        color: ${mainTheme.primary || '#38bdf8'} !important;
      }
      .agy-shell [data-testid="sidebar-toggle"]:active,
      .agy-shell [data-testid="toggle-aux-sidebar"]:active {
        transform: scale(0.92) !important;
      }
      /* 2. Bảng trái & bảng phải bên dưới Topbar: khung glass bo góc, mọc mượt 60fps từ Topbar xuống */
      .agy-shell [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"]::before {
        content: "" !important;
        position: absolute !important;
        top: 46px !important;
        bottom: 10px !important;
        left: 10px !important;
        right: 4px !important;
        border-radius: 16px !important;
        border: 1px solid ${glassRimBorder} !important;
        background: ${causticBgUrl ? causticBgUrl + ', ' : ''}${sidebarGlassBg} !important;
        background-size: 100% 100% !important;
        box-shadow: ${glassRimShadow}, 0 10px 28px rgba(0, 0, 0, 0.22) !important;
        backdrop-filter: ${crystalGlassBlur} !important;
        -webkit-backdrop-filter: ${crystalGlassBlur} !important;
        pointer-events: none !important;
        z-index: 0 !important;
        transform-origin: top center !important;
        transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease !important;
        will-change: transform, opacity;
      }
      .agy-shell [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"] > :not(:first-child) {
        position: relative !important;
        z-index: 1 !important;
        margin-left: 10px !important;
        margin-right: 4px !important;
        transform-origin: top center !important;
        transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease !important;
        will-change: transform, opacity;
      }
      .agy-shell [data-agy-right-col="1"][data-agy-right-open="1"] [data-side-panel-body] {
        margin: 0 10px 10px 4px !important;
        border-radius: 16px !important;
        border: 1px solid ${glassRimBorder} !important;
        background: ${causticBgUrl ? causticBgUrl + ', ' : ''}${rightPanelGlassBg} !important;
        background-size: 100% 100% !important;
        box-shadow: ${glassRimShadow}, 0 10px 28px rgba(0, 0, 0, 0.22) !important;
        backdrop-filter: none !important;
        overflow: hidden !important;
        transform-origin: top center !important;
        transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease !important;
        will-change: transform, opacity;
      }
      .agy-shell:is([data-agy-left-anim="closing"], [data-agy-left-anim="opening"], [data-agy-left-collapsed="1"]) [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"]::before,
      .agy-shell:is([data-agy-left-anim="closing"], [data-agy-left-anim="opening"], [data-agy-left-collapsed="1"]) [data-agy-left-col="1"] [role="navigation"][aria-label="Sidebar"] > :not(:first-child) {
        transform: scaleY(0) !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      .agy-shell:is([data-agy-right-anim="closing"], [data-agy-right-anim="opening"], [data-agy-right-collapsed="1"]) [data-agy-right-col="1"] [data-side-panel-body] {
        transform: scaleY(0) !important;
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      /* Compact YouTube Music Bar — Glass Buttons + Theme-Synced Audio Waveform */
      #agy-yt-bar {
        position: fixed;
        bottom: 10px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483008;
        display: flex;
        align-items: center;
        gap: 6px;
        height: 40px;
        max-width: min(600px, calc(100vw - 32px));
        padding: 0 12px 0 8px;
        border-radius: 9999px;
        background: var(--agy-yt-bg, ${modalHeaderBg});
        border: 1px solid var(--agy-yt-border, ${themeAiCardBorder});
        box-shadow: ${glassRimShadow}, 0 8px 26px rgba(0, 0, 0, 0.38);
        color: var(--agy-yt-ink, #f8fafc);
        font-size: 12px;
        overflow: hidden;
        user-select: none;
        -webkit-app-region: no-drag;
        backdrop-filter: none !important;
        transition: padding 0.2s ease, opacity 0.16s ease;
      }
      #agy-yt-bar[data-collapsed="1"] {
        width: auto;
        padding: 0 10px 0 8px;
        gap: 8px;
      }
      #agy-yt-bar[data-collapsed="1"] .agy-yt-expand-only {
        display: none !important;
      }
      #agy-yt-bar .agy-yt-search-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }
      #agy-yt-bar .agy-yt-search {
        width: 138px;
        min-width: 96px;
        height: 26px;
        padding: 0 28px 0 10px;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(255, 255, 255, 0.05);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        color: inherit;
        font-size: 11.5px;
        outline: none;
        transition: width 0.18s ease, border-color 0.15s ease, background 0.15s ease;
      }
      #agy-yt-bar .agy-yt-search:focus {
        width: 174px;
        background: rgba(255, 255, 255, 0.08);
        border-color: var(--agy-yt-accent, #38bdf8);
      }
      #agy-yt-bar .agy-yt-search-go {
        position: absolute;
        right: 3px;
        width: 20px;
        height: 20px;
        border: 0;
        border-radius: 9999px;
        background: transparent;
        color: inherit;
        opacity: 0.68;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: opacity 0.14s ease, color 0.14s ease;
      }
      #agy-yt-bar .agy-yt-search-go:hover {
        opacity: 1;
        color: var(--agy-yt-accent, #38bdf8);
      }
      #agy-yt-bar .agy-yt-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        padding: 0;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 9999px;
        background: rgba(255, 255, 255, 0.06);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
        color: inherit;
        cursor: pointer;
        flex-shrink: 0;
        opacity: 0.9;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease, transform 0.12s ease;
      }
      #agy-yt-bar .agy-yt-btn:hover {
        background: rgba(255, 255, 255, 0.13);
        border-color: var(--agy-yt-accent, #38bdf8);
        color: var(--agy-yt-accent, #38bdf8);
        opacity: 1;
      }
      #agy-yt-bar .agy-yt-btn:active {
        transform: scale(0.92);
      }
      @keyframes agyYtSpin {
        to { transform: rotate(360deg); }
      }
      #agy-yt-bar .agy-yt-btn[data-loading="1"] svg {
        animation: agyYtSpin 0.75s linear infinite;
      }
      #agy-yt-bar .agy-yt-btn--primary {
        border-color: color-mix(in srgb, var(--agy-yt-accent, #38bdf8) 55%, rgba(255, 255, 255, 0.2));
        background: color-mix(in srgb, var(--agy-yt-accent, #38bdf8) 18%, rgba(255, 255, 255, 0.06));
        color: var(--agy-yt-accent, #38bdf8);
      }
      #agy-yt-bar .agy-yt-wave {
        display: inline-flex;
        align-items: center;
        gap: 2.5px;
        height: 16px;
        padding: 0 2px;
        flex-shrink: 0;
      }
      #agy-yt-bar .agy-yt-wave span {
        width: 2.5px;
        height: 14px;
        border-radius: 9999px;
        background: linear-gradient(180deg, var(--agy-yt-accent, #38bdf8), var(--agy-yt-secondary, #818cf8));
        box-shadow: 0 0 6px var(--agy-yt-glow, rgba(56, 189, 248, 0.35));
        transform-origin: center bottom;
        transform: scaleY(0.28);
        opacity: 0.55;
        transition: transform 0.22s ease, opacity 0.22s ease;
        will-change: transform;
      }
      #agy-yt-bar[data-playing="1"] .agy-yt-wave span {
        opacity: 0.96;
        animation: agyYtWaveBar 0.85s ease-in-out infinite alternate;
      }
      #agy-yt-bar[data-playing="1"] .agy-yt-wave span:nth-child(1) { animation-duration: 0.72s; animation-delay: 0.00s; }
      #agy-yt-bar[data-playing="1"] .agy-yt-wave span:nth-child(2) { animation-duration: 0.94s; animation-delay: 0.16s; }
      #agy-yt-bar[data-playing="1"] .agy-yt-wave span:nth-child(3) { animation-duration: 0.64s; animation-delay: 0.32s; }
      #agy-yt-bar[data-playing="1"] .agy-yt-wave span:nth-child(4) { animation-duration: 0.88s; animation-delay: 0.10s; }
      #agy-yt-bar[data-playing="1"] .agy-yt-wave span:nth-child(5) { animation-duration: 0.76s; animation-delay: 0.24s; }
      @keyframes agyYtWaveBar {
        0% { transform: scaleY(0.24); }
        50% { transform: scaleY(0.96); }
        100% { transform: scaleY(0.42); }
      }
      #agy-yt-bar .agy-yt-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 auto;
      }
      #agy-yt-bar .agy-yt-title {
        max-width: 170px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-weight: 500;
        font-size: 11.5px;
      }
      #agy-yt-bar .agy-yt-time {
        font-variant-numeric: tabular-nums;
        font-size: 11px;
        opacity: 0.72;
        white-space: nowrap;
        flex-shrink: 0;
      }
      #agy-yt-bar .agy-yt-progress {
        position: absolute;
        left: 14px;
        right: 14px;
        bottom: 0;
        height: 2px;
        background: rgba(255, 255, 255, 0.10);
        cursor: pointer;
        border-radius: 2px;
        overflow: hidden;
      }
      #agy-yt-bar .agy-yt-progress-fill {
        width: 0%;
        height: 100%;
        background: var(--agy-yt-accent, #38bdf8);
        transition: width 0.2s linear;
      }
      #agy-yt-dropdown {
        position: fixed;
        bottom: 54px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483009;
        width: min(520px, calc(100vw - 32px));
        max-height: 320px;
        overflow-y: auto;
        padding: 6px;
        border-radius: 14px;
        background: var(--agy-yt-bg, rgba(12, 16, 26, 0.94));
        border: 1px solid ${glassRimBorder};
        box-shadow: ${glassRimShadow}, 0 12px 36px rgba(0, 0, 0, 0.48);
        color: var(--agy-yt-ink, #f8fafc);
        backdrop-filter: none !important;
        -webkit-app-region: no-drag;
      }
      #agy-yt-dropdown[hidden] {
        display: none !important;
      }
      .agy-yt-item {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 6px 8px;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: inherit;
        text-align: left;
        cursor: pointer;
        transition: background 0.14s ease;
      }
      .agy-yt-item:hover,
      .agy-yt-item[data-active="1"] {
        background: rgba(255, 255, 255, 0.10);
      }
      .agy-yt-item__thumb {
        width: 56px;
        height: 34px;
        border-radius: 6px;
        object-fit: cover;
        flex-shrink: 0;
        background: rgba(255, 255, 255, 0.08);
      }
      .agy-yt-item__info {
        min-width: 0;
        flex: 1 1 auto;
      }
      .agy-yt-item__title {
        font-size: 12px;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .agy-yt-item__sub {
        font-size: 11px;
        opacity: 0.68;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .agy-yt-item__dur {
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        opacity: 0.78;
        flex-shrink: 0;
      }
      .agy-shell [data-agy-greeting] {
        font-size: 0 !important;
        line-height: 0 !important;
        color: transparent !important;
        text-shadow: none !important;
      }
      .agy-shell [data-agy-greeting]::after {
        content: attr(data-agy-greeting);
        font-family: 'AgyTawaMali', 'Mali', 'Segoe Print', 'Comic Sans MS', cursive !important;
        font-size: clamp(22px, 2.15vw, 29px) !important;
        line-height: 1.44 !important;
        font-weight: 500 !important;
        color: ${isLight ? '#0f172a' : '#f8fafc'} !important;
        text-shadow: ${isLight ? '0 1px 2px rgba(255, 255, 255, 0.55)' : '0 2px 15px rgba(0, 0, 0, 0.85), 0 1px 4px rgba(0, 0, 0, 0.65)'} !important;
        display: block !important;
        text-align: center !important;
        letter-spacing: 0.01em !important;
        max-width: 820px;
        margin: 0 auto;
        white-space: normal !important;
      }
    `;

    const effectiveBlur = Number.isFinite(st.glassBlur) ? `${st.glassBlur}px` : (mainTheme.headerBlur || '3px');
    if (st.themeMode === 'dynamic' && st.wpEnabled) {
      syncVideoAndRevealLayer(st, mainTheme, wpUrl, wpVideoUrl, isVideoMode, overlayRgb, overlayAlpha, bgPosition, effectiveBlur);
    } else {
      clearRevealRaf();
      releaseVideoDecoder(document.getElementById('agy-live-bg-video'));
      const liveLayer = document.getElementById('agy-live-bg-layer');
      if (liveLayer) liveLayer.remove();
    }

    syncDynamicAuraElement(st.themeMode === 'dynamic', st.wpEnabled);
    syncDynamicFxLayer(st.themeMode === 'dynamic', mainTheme);
    syncLiveWallpaperParallax(st.themeMode === 'dynamic' && st.wpEnabled && !isVideoMode);
    removeDynamicHudWidgets();
    syncBetterPet(st.themeMode === 'dynamic', mainTheme, st.petEnabled !== false);
    if (st.themeMode === 'dynamic') {
      const bootOverlayActive = Boolean(
        window.__AGY_BOOT_PLAYED__
        && !window.__AGY_BOOT_FINISHED__
        && (document.getElementById('agy-boot-overlay') && !document.getElementById('agy-boot-overlay').classList.contains('done'))
      );
      if (!bootOverlayActive && (!st.bootIntro || window.__AGY_BOOT_FINISHED__ || overrides.themeMode === 'dynamic')) {
        window.__AGY_BOOT_FINISHED__ = true;
        if (!window.__AGY_REVEAL_DONE_ONCE__) {
          scheduleRevealWhenReady(true);
        }
      }
    } else {
      dismissThemeIntro();
      teardownBootOverlay();
    }
    syncEmptyGreeting(st);
    syncComposerHost(st);
    syncCustomBrandLogo(st);
    syncLayoutCollapsers(st);
    syncScrollControls(st);
    try {
      document.body.dataset.agyChatFeedHidden = isChatFeedHidden() ? '1' : '0';
      syncChatFeedToggleBtn();
    } catch (_) {}
    syncYouTubeBar(st, mainTheme);
    syncTitleBarOverlay(st);
    scheduleTitleBarSync(st);
  }

  function syncLiveWallpaperParallax(enabled) {
    window.__AGY_PARALLAX_ENABLED__ = Boolean(enabled);
    const wrap = document.getElementById('agy-live-media-wrap');
    if (wrap && !enabled) {
      wrap.style.setProperty('--agy-wp-px', '0px');
      wrap.style.setProperty('--agy-wp-py', '0px');
    }
    if (window.__AGY_PARALLAX_BOUND__) return;
    window.__AGY_PARALLAX_BOUND__ = true;
    let rafId = 0;
    let lastX = 0;
    let lastY = 0;
    window.addEventListener('mousemove', (e) => {
      if (!window.__AGY_PARALLAX_ENABLED__ || document.hidden) return;
      lastX = e.clientX;
      lastY = e.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!window.__AGY_PARALLAX_ENABLED__ || document.hidden) return;
        const w = window.innerWidth || 1920;
        const h = window.innerHeight || 1080;
        const nx = (lastX / w) - 0.5;
        const ny = (lastY / h) - 0.5;
        const el = document.getElementById('agy-live-media-wrap');
        if (el) {
          el.style.setProperty('--agy-wp-px', `${(-nx * 20).toFixed(1)}px`);
          el.style.setProperty('--agy-wp-py', `${(-ny * 12).toFixed(1)}px`);
        }
      });
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      const img = document.getElementById('agy-live-bg-img');
      const scrim = document.getElementById('agy-live-scrim');
      const state = document.hidden ? 'paused' : '';
      if (img) img.style.animationPlayState = state;
      if (scrim) scrim.style.animationPlayState = state;
    });
  }

  function removeYouTubeBar() {
    const ctrl = window.__AGY_YT_CTRL__;
    if (ctrl && typeof ctrl.destroy === 'function') {
      try { ctrl.destroy(); } catch (_) {}
    }
    window.__AGY_YT_CTRL__ = null;
    const bar = document.getElementById('agy-yt-bar');
    if (bar) bar.remove();
    const dd = document.getElementById('agy-yt-dropdown');
    if (dd) dd.remove();
  }

  function formatYtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function syncYouTubeBar(stOverride, themeOverride) {
    const st = stOverride || getStateSafe();
    const th = themeOverride || getActiveThemeRecord(st);
    const primary = th.primary || '#38bdf8';
    const secondary = th.secondary || primary;
    const glow = th.glow || 'rgba(56, 189, 248, 0.35)';
    const isLight = Boolean(th.isLight);
    const ovStr = (typeof th.overlayRgb === 'string' && /^\d{1,3},\s*\d{1,3},\s*\d{1,3}$/.test(th.overlayRgb.trim()))
      ? th.overlayRgb.trim()
      : (isLight ? '245, 248, 252' : '18, 21, 28');
    const bg = isLight
      ? (th.modalHeaderBg || `rgba(${ovStr}, 0.92)`)
      : (th.modalHeaderBg || `rgba(${ovStr}, 0.90)`);
    const border = th.borderColor || th.aiCardBorder || (isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.14)');
    const ink = isLight ? '#0f172a' : '#f8fafc';

    const YT_BAR_VERSION = 'yt-v5';
    let bar = document.getElementById('agy-yt-bar');
    let dropdown = document.getElementById('agy-yt-dropdown');
    if (bar && window.__AGY_YT_CTRL__ && window.__AGY_YT_CTRL__.version === YT_BAR_VERSION) {
      bar.style.setProperty('--agy-yt-accent', primary);
      bar.style.setProperty('--agy-yt-secondary', secondary);
      bar.style.setProperty('--agy-yt-glow', glow);
      bar.style.setProperty('--agy-yt-bg', bg);
      bar.style.setProperty('--agy-yt-border', border);
      bar.style.setProperty('--agy-yt-ink', ink);
      if (dropdown) {
        dropdown.style.setProperty('--agy-yt-accent', primary);
        dropdown.style.setProperty('--agy-yt-bg', bg);
        dropdown.style.setProperty('--agy-yt-border', border);
        dropdown.style.setProperty('--agy-yt-ink', ink);
      }
      return;
    }

    removeYouTubeBar();
    const mediaBase = (window.__AGY_INIT__ && window.__AGY_INIT__.mediaBaseUrl)
      ? String(window.__AGY_INIT__.mediaBaseUrl).replace(/\/+$/, '')
      : 'http://127.0.0.1:47821';

    const ICON_NOTE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
    const ICON_SEARCH = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
    const ICON_PREV = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>';
    const ICON_PLAY = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    const ICON_PAUSE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    const ICON_NEXT = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>';
    const ICON_RELOAD = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>';

    bar = document.createElement('div');
    bar.id = 'agy-yt-bar';
    bar.dataset.collapsed = '0';
    bar.dataset.playing = '0';
    bar.style.setProperty('--agy-yt-accent', primary);
    bar.style.setProperty('--agy-yt-secondary', secondary);
    bar.style.setProperty('--agy-yt-glow', glow);
    bar.style.setProperty('--agy-yt-bg', bg);
    bar.style.setProperty('--agy-yt-border', border);
    bar.style.setProperty('--agy-yt-ink', ink);
    bar.innerHTML = `
      <button type="button" class="agy-yt-btn" data-yt-act="collapse" title="Thu gọn / Mở thanh nhạc">${ICON_NOTE}</button>
      <div class="agy-yt-search-wrap agy-yt-expand-only">
        <input type="text" class="agy-yt-search" placeholder="Tìm nhạc YouTube..." aria-label="Tìm nhạc YouTube" />
        <button type="button" class="agy-yt-search-go" data-yt-act="search" title="Tìm">${ICON_SEARCH}</button>
      </div>
      <button type="button" class="agy-yt-btn agy-yt-expand-only" data-yt-act="prev" title="Bài trước">${ICON_PREV}</button>
      <button type="button" class="agy-yt-btn agy-yt-btn--primary" data-yt-act="play" title="Phát / Tạm dừng">${ICON_PLAY}</button>
      <button type="button" class="agy-yt-btn agy-yt-expand-only" data-yt-act="next" title="Bài tiếp">${ICON_NEXT}</button>
      <button type="button" id="agy-yt-reload-btn" class="agy-yt-btn agy-yt-expand-only" data-yt-act="reload" title="Load lại danh sách nhạc">${ICON_RELOAD}</button>
      <span class="agy-yt-wave" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></span>
      <div class="agy-yt-meta" data-yt-act="toggle-list" style="cursor:pointer;" title="Bấm để xem danh sách vừa tìm">
        <span class="agy-yt-title">Chưa phát nhạc</span>
        <span class="agy-yt-time agy-yt-expand-only">0:00 / 0:00</span>
      </div>
      <div class="agy-yt-progress agy-yt-expand-only" title="Tua nhanh"><div class="agy-yt-progress-fill"></div></div>
    `;

    dropdown = document.createElement('div');
    dropdown.id = 'agy-yt-dropdown';
    dropdown.hidden = true;
    dropdown.style.setProperty('--agy-yt-accent', primary);
    dropdown.style.setProperty('--agy-yt-bg', bg);
    dropdown.style.setProperty('--agy-yt-ink', ink);

    const inputEl = bar.querySelector('.agy-yt-search');
    const playBtn = bar.querySelector('[data-yt-act="play"]');
    const reloadBtn = bar.querySelector('[data-yt-act="reload"]');
    const titleEl = bar.querySelector('.agy-yt-title');
    const timeEl = bar.querySelector('.agy-yt-time');
    const progEl = bar.querySelector('.agy-yt-progress');
    const progFillEl = bar.querySelector('.agy-yt-progress-fill');

    const STORAGE_YT_LAST_QUERY = 'agy_yt_last_query_v1';
    let lastQuery = '';
    try { lastQuery = localStorage.getItem(STORAGE_YT_LAST_QUERY) || ''; } catch (_) {}
    if (lastQuery && inputEl && !inputEl.value) inputEl.value = lastQuery;

    const audio = new Audio();
    audio.preload = 'auto';

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;
    iframe.allow = 'autoplay; encrypted-media';
    iframe.style.cssText = 'position:fixed;right:6px;bottom:6px;width:2px;height:2px;opacity:0.01;pointer-events:none;border:0;z-index:-1;';
    document.body.appendChild(iframe);

    let queue = [];
    let currentIndex = -1;
    let currentDuration = 0;
    let currentTime = 0;
    let isPlaying = false;
    let activeVideoId = '';
    let playbackMode = 'none'; // 'audio' | 'iframe' | 'none'

    const sendCmd = (func, args = []) => {
      if (!iframe.contentWindow) return;
      try {
        iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
      } catch (_) {}
    };

    const stopAllPlayback = () => {
      try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (_) {}
      try { iframe.src = 'about:blank'; } catch (_) {}
      playbackMode = 'none';
      isPlaying = false;
    };

    const updateTimeUi = () => {
      const cur = playbackMode === 'audio' ? (audio.currentTime || 0) : currentTime;
      const dur = playbackMode === 'audio'
        ? ((Number.isFinite(audio.duration) && audio.duration > 0) ? audio.duration : currentDuration)
        : (currentDuration > 0 ? currentDuration : 0);
      timeEl.textContent = `${formatYtTime(cur)} / ${formatYtTime(dur)}`;
      const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
      progFillEl.style.width = `${pct.toFixed(1)}%`;
    };

    const syncPlayIcon = () => {
      bar.dataset.playing = isPlaying ? '1' : '0';
      playBtn.innerHTML = isPlaying ? ICON_PAUSE : ICON_PLAY;
    };

    const renderDropdown = () => {
      if (!queue.length) {
        dropdown.hidden = true;
        dropdown.innerHTML = '';
        return;
      }
      dropdown.innerHTML = queue.map((item, idx) => `
        <button type="button" class="agy-yt-item" data-yt-pick="${idx}" data-active="${idx === currentIndex ? '1' : '0'}">
          <img class="agy-yt-item__thumb" src="${escHtml(item.thumbnail || '')}" alt="" loading="lazy" />
          <div class="agy-yt-item__info">
            <div class="agy-yt-item__title">${escHtml(item.title || item.videoId)}</div>
            <div class="agy-yt-item__sub">${escHtml(item.author || 'YouTube')}</div>
          </div>
          <span class="agy-yt-item__dur">${escHtml(item.durationText || formatYtTime(item.durationSec || 0))}</span>
        </button>
      `).join('');
      dropdown.hidden = false;
    };

    const callYtSearchBridge = (q) => new Promise((resolve, reject) => {
      if (typeof window.agyYtSearch === 'function') {
        const reqId = `yts_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        if (!window.__AGY_YT_SEARCH_PEND__) window.__AGY_YT_SEARCH_PEND__ = new Map();
        window.__AGY_YT_SEARCH_CB__ = (id, jsonStr) => {
          const cb = window.__AGY_YT_SEARCH_PEND__ && window.__AGY_YT_SEARCH_PEND__.get(id);
          if (!cb) return;
          window.__AGY_YT_SEARCH_PEND__.delete(id);
          try { cb.resolve(JSON.parse(jsonStr)); } catch (e) { cb.reject(e); }
        };
        const timer = setTimeout(() => {
          window.__AGY_YT_SEARCH_PEND__?.delete(reqId);
          reject(new Error('YouTube search timeout'));
        }, 12000);
        window.__AGY_YT_SEARCH_PEND__.set(reqId, {
          resolve: (val) => { clearTimeout(timer); resolve(val); },
          reject: (err) => { clearTimeout(timer); reject(err); }
        });
        window.agyYtSearch(JSON.stringify({ id: reqId, q }));
        return;
      }
      fetch(`${mediaBase}/api/yt-search?q=${encodeURIComponent(q)}`).then((r) => r.json()).then(resolve).catch(reject);
    });

    const callYtResolveBridge = (videoId) => new Promise((resolve) => {
      if (typeof window.agyYtResolve === 'function') {
        const reqId = `ytr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        if (!window.__AGY_YT_RESOLVE_PEND__) window.__AGY_YT_RESOLVE_PEND__ = new Map();
        window.__AGY_YT_RESOLVE_CB__ = (id, jsonStr) => {
          const cb = window.__AGY_YT_RESOLVE_PEND__ && window.__AGY_YT_RESOLVE_PEND__.get(id);
          if (!cb) return;
          window.__AGY_YT_RESOLVE_PEND__.delete(id);
          try { cb(JSON.parse(jsonStr)); } catch (_) { cb({ ok: false }); }
        };
        const timer = setTimeout(() => {
          window.__AGY_YT_RESOLVE_PEND__?.delete(reqId);
          resolve({ ok: false });
        }, 8000);
        window.__AGY_YT_RESOLVE_PEND__.set(reqId, (val) => { clearTimeout(timer); resolve(val); });
        window.agyYtResolve(JSON.stringify({ id: reqId, v: videoId }));
        return;
      }
      resolve({ ok: false });
    });

    const startIframeFallback = (videoId) => {
      if (videoId !== activeVideoId) return;
      playbackMode = 'iframe';
      try { audio.pause(); audio.removeAttribute('src'); } catch (_) {}
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}`;
    };

    const playTrackAt = async (idx) => {
      if (!queue.length) return;
      const wrapped = ((idx % queue.length) + queue.length) % queue.length;
      currentIndex = wrapped;
      const track = queue[wrapped];
      stopAllPlayback();
      activeVideoId = track.videoId;
      currentDuration = track.durationSec || 0;
      currentTime = 0;
      isPlaying = true;
      playbackMode = 'audio';
      titleEl.textContent = track.title || track.videoId;
      titleEl.title = track.title || track.videoId;
      updateTimeUi();
      syncPlayIcon();
      if (!dropdown.hidden) renderDropdown();

      const resolved = await callYtResolveBridge(track.videoId);
      if (activeVideoId !== track.videoId) return;
      if (resolved && resolved.ok && resolved.url) {
        if (resolved.durationSec > 0) currentDuration = resolved.durationSec;
        audio.src = resolved.url;
        audio.play().catch(() => {
          if (activeVideoId === track.videoId && playbackMode === 'audio') {
            startIframeFallback(track.videoId);
          }
        });
      } else {
        audio.src = `${mediaBase}/api/yt-stream?v=${encodeURIComponent(track.videoId)}`;
        audio.play().catch(() => {
          if (activeVideoId === track.videoId && playbackMode === 'audio') {
            startIframeFallback(track.videoId);
          }
        });
      }
    };

    const searchAndShowList = async (q, opts = {}) => {
      const query = String(q || lastQuery || 'lofi chill').trim();
      if (!query) return;
      lastQuery = query;
      try { localStorage.setItem(STORAGE_YT_LAST_QUERY, query); } catch (_) {}
      if (inputEl && !inputEl.value.trim()) inputEl.value = query;
      const prevTitle = titleEl.textContent;
      if (reloadBtn) reloadBtn.dataset.loading = '1';
      if (!activeVideoId || opts.forceStatus) titleEl.textContent = 'Đang tải danh sách...';
      try {
        const data = await callYtSearchBridge(query);
        if (!data || !data.ok || !Array.isArray(data.results) || data.results.length === 0) {
          titleEl.textContent = 'Không tìm thấy bài hát';
          dropdown.hidden = true;
          return;
        }
        let nextList = data.results.slice();
        if (opts.shuffleIfSame && queue.length && nextList.length > 1) {
          const sameIds = queue.length === nextList.length && queue.every((t, i) => t.videoId === nextList[i].videoId);
          if (sameIds) {
            nextList = nextList.slice().sort(() => Math.random() - 0.5);
          }
        }
        queue = nextList;
        currentIndex = activeVideoId ? queue.findIndex((t) => t.videoId === activeVideoId) : -1;
        titleEl.textContent = activeVideoId ? prevTitle : `Tìm thấy ${queue.length} bài — chọn để phát`;
        renderDropdown();
      } catch (_) {
        titleEl.textContent = activeVideoId ? prevTitle : 'Lỗi kết nối YouTube';
      } finally {
        if (reloadBtn) reloadBtn.dataset.loading = '0';
      }
    };

    audio.addEventListener('timeupdate', () => { if (playbackMode === 'audio') updateTimeUi(); });
    audio.addEventListener('loadedmetadata', () => { if (playbackMode === 'audio') updateTimeUi(); });
    audio.addEventListener('play', () => { if (playbackMode === 'audio') { isPlaying = true; syncPlayIcon(); } });
    audio.addEventListener('pause', () => { if (playbackMode === 'audio') { isPlaying = false; syncPlayIcon(); } });
    audio.addEventListener('ended', () => {
      if (playbackMode !== 'audio') return;
      isPlaying = false;
      syncPlayIcon();
      if (queue.length > 1) playTrackAt(currentIndex + 1);
    });
    audio.addEventListener('error', () => {
      if (playbackMode === 'audio' && activeVideoId) {
        startIframeFallback(activeVideoId);
      }
    });

    iframe.addEventListener('load', () => {
      if (playbackMode !== 'iframe' || !activeVideoId || !iframe.contentWindow) return;
      try {
        iframe.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');
        sendCmd('unMute', []);
        sendCmd('setVolume', [100]);
        sendCmd('playVideo', []);
      } catch (_) {}
    });

    const onYtMessage = (e) => {
      if (playbackMode !== 'iframe' || !iframe.contentWindow || e.source !== iframe.contentWindow) return;
      if (typeof e.data !== 'string') return;
      let msg;
      try { msg = JSON.parse(e.data); } catch (_) { return; }
      if (!msg) return;
      if (msg.event === 'onError') {
        isPlaying = false;
        syncPlayIcon();
        titleEl.textContent = 'Bài này chặn phát nhúng — chọn bài khác';
        return;
      }
      if (!msg.info) return;
      const info = msg.info;
      if (Number.isFinite(info.duration) && info.duration > 0) currentDuration = info.duration;
      if (Number.isFinite(info.currentTime) && info.currentTime >= 0) currentTime = info.currentTime;
      if (typeof info.playerState === 'number') {
        if (info.playerState === 1) {
          isPlaying = true;
          syncPlayIcon();
        } else if (info.playerState === 2) {
          isPlaying = false;
          syncPlayIcon();
        } else if (info.playerState === 0) {
          isPlaying = false;
          syncPlayIcon();
          if (queue.length > 1) playTrackAt(currentIndex + 1);
        }
      }
      updateTimeUi();
    };
    window.addEventListener('message', onYtMessage);

    const onDocPointerDown = (e) => {
      if (dropdown.hidden) return;
      if (dropdown.contains(e.target) || bar.contains(e.target)) return;
      dropdown.hidden = true;
    };
    document.addEventListener('pointerdown', onDocPointerDown);

    inputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        searchAndShowList(inputEl.value);
      } else if (e.key === 'Escape') {
        dropdown.hidden = true;
        inputEl.blur();
      }
    });
    inputEl.addEventListener('pointerdown', (e) => e.stopPropagation());

    dropdown.addEventListener('click', (e) => {
      const item = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-yt-pick]') : null;
      if (!item) return;
      const idx = parseInt(item.dataset.ytPick, 10);
      if (!Number.isFinite(idx)) return;
      dropdown.hidden = true;
      playTrackAt(idx);
    });

    progEl.addEventListener('click', (e) => {
      if (!activeVideoId) return;
      const dur = playbackMode === 'audio'
        ? ((Number.isFinite(audio.duration) && audio.duration > 0) ? audio.duration : currentDuration)
        : currentDuration;
      if (!dur || dur <= 0) return;
      const rect = progEl.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const target = ratio * dur;
      if (playbackMode === 'audio') {
        try { audio.currentTime = target; } catch (_) {}
      } else if (playbackMode === 'iframe') {
        currentTime = target;
        updateTimeUi();
        sendCmd('seekTo', [target, true]);
      }
    });

    bar.addEventListener('click', (e) => {
      const btn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-yt-act]') : null;
      if (!btn) return;
      const act = btn.dataset.ytAct;
      if (act === 'collapse') {
        bar.dataset.collapsed = bar.dataset.collapsed === '1' ? '0' : '1';
        if (bar.dataset.collapsed === '1') dropdown.hidden = true;
      } else if (act === 'search') {
        searchAndShowList(inputEl.value);
      } else if (act === 'toggle-list') {
        if (queue.length) {
          if (dropdown.hidden) renderDropdown();
          else dropdown.hidden = true;
        }
      } else if (act === 'play') {
        if (!activeVideoId) {
          if (queue.length) playTrackAt(0);
          else if (inputEl.value.trim()) searchAndShowList(inputEl.value);
          return;
        }
        if (playbackMode === 'audio') {
          if (audio.paused) audio.play().catch(() => {});
          else audio.pause();
        } else if (playbackMode === 'iframe') {
          if (isPlaying) { sendCmd('pauseVideo', []); isPlaying = false; }
          else { sendCmd('unMute', []); sendCmd('setVolume', [100]); sendCmd('playVideo', []); isPlaying = true; }
          syncPlayIcon();
        }
      } else if (act === 'prev') {
        if (queue.length) playTrackAt(currentIndex - 1);
      } else if (act === 'next') {
        if (queue.length) playTrackAt(currentIndex + 1);
      } else if (act === 'reload') {
        const q = (inputEl && inputEl.value.trim()) || lastQuery || (titleEl && activeVideoId ? titleEl.textContent.trim() : '') || 'lofi chill';
        searchAndShowList(q, { shuffleIfSame: true });
      }
    });

    document.body.appendChild(dropdown);
    document.body.appendChild(bar);
    window.__AGY_YT_CTRL__ = {
      version: YT_BAR_VERSION,
      destroy: () => {
        window.removeEventListener('message', onYtMessage);
        document.removeEventListener('pointerdown', onDocPointerDown);
        stopAllPlayback();
        try { iframe.remove(); } catch (_) {}
      }
    };
  }

  function syncTitleBarOverlay(stOverride) {
    const st = stOverride || getState();
    const activeTh = THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
    if (window.electronNative && typeof window.electronNative.setTitleBarOverlay === 'function') {
      try {
        window.electronNative.setTitleBarOverlay({
          color: st.wpEnabled ? '#00000000' : '#111114',
          symbolColor: (st.wpEnabled && activeTh.isLight) ? '#0f172a' : '#f8fafc'
        });
      } catch (e) {}
    }
  }

  function clearTitleBarTimers() {
    if (Array.isArray(window.__AGY_TBO_TIMERS__)) {
      window.__AGY_TBO_TIMERS__.forEach(id => clearTimeout(id));
    }
    window.__AGY_TBO_TIMERS__ = [];
  }

  function scheduleTitleBarSync(stOverride) {
    clearTitleBarTimers();
    const st = stOverride || getState();
    syncTitleBarOverlay(st);
    [300, 900, 2000, 4000, 7000].forEach(ms => {
      window.__AGY_TBO_TIMERS__.push(setTimeout(() => syncTitleBarOverlay(), ms));
    });
  }

  function removeCustomTheme() {
    clearTitleBarTimers();
    if (window.__AGY_TOPBAR_WATCHDOG__) {
      clearInterval(window.__AGY_TOPBAR_WATCHDOG__);
      window.__AGY_TOPBAR_WATCHDOG__ = null;
    }
    if (window.__AGY_SCROLL_AC__) {
      try { window.__AGY_SCROLL_AC__.abort(); } catch (e) {}
    }
    const styleEl = document.getElementById('antigravity-custom-theme-active');
    if (styleEl) styleEl.remove();
    const topbarBtn = document.getElementById('agy-custom-theme-topbar-btn');
    if (topbarBtn) topbarBtn.remove();
    const chatFeedBtn = document.getElementById('agy-toggle-chat-feed-btn');
    if (chatFeedBtn) chatFeedBtn.remove();
    const navBtn = document.getElementById('agy-custom-theme-sidebar-btn');
    if (navBtn) navBtn.remove();
    const settingsBtn = document.getElementById('agy-custom-theme-settings-btn');
    if (settingsBtn) settingsBtn.remove();
    const modal = document.getElementById('agy-custom-theme-modal-backdrop');
    if (modal) modal.remove();
    const aura = document.getElementById('agy-dynamic-ambient-aura');
    if (aura) aura.remove();
    const fxLayer = document.getElementById('agy-dynamic-fx-layer');
    if (fxLayer) fxLayer.remove();
    removeDynamicHudWidgets();
    removeBetterPet();
    const brandLogo = document.getElementById('agy-custom-brand-logo');
    if (brandLogo) brandLogo.remove();
    restoreDynamicFavicon();
    const watermark = document.getElementById('agy-bg-emblem-watermark');
    if (watermark) watermark.remove();
    const scrollCtrl = document.getElementById('agy-scroll-controls');
    if (scrollCtrl) scrollCtrl.remove();
    removeYouTubeBar();
    ['agy-collapse-left-btn', 'agy-collapse-right-btn', 'agy-collapse-topbar-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.remove();
    });
    document.querySelectorAll('[data-agy-orig-brand]').forEach((el) => {
      if (el.dataset.agyOrigBrand && el.children.length === 0) {
        el.textContent = el.dataset.agyOrigBrand;
      }
      delete el.dataset.agyOrigBrand;
    });
    document.querySelectorAll('[data-agy-orig-brand-title]').forEach((el) => {
      if (el.dataset.agyOrigBrandTitle) el.setAttribute('title', el.dataset.agyOrigBrandTitle);
      delete el.dataset.agyOrigBrandTitle;
    });
    document.querySelectorAll('[data-agy-orig-brand-aria]').forEach((el) => {
      if (el.dataset.agyOrigBrandAria) el.setAttribute('aria-label', el.dataset.agyOrigBrandAria);
      delete el.dataset.agyOrigBrandAria;
    });
    if (window.__AGY_LAST_BRAND_TITLE__ && String(document.title || '').endsWith(` - ${window.__AGY_LAST_BRAND_TITLE__}`)) {
      document.title = document.title.slice(0, document.title.length - window.__AGY_LAST_BRAND_TITLE__.length) + 'Antigravity';
      window.__AGY_LAST_BRAND_TITLE__ = '';
    }
    dismissThemeIntro();
    teardownBootOverlay();
    clearRevealRaf();
    releaseVideoDecoder(document.getElementById('agy-live-bg-video'));
    const liveBgLayer = document.getElementById('agy-live-bg-layer');
    if (liveBgLayer) liveBgLayer.remove();
    document.querySelectorAll('[data-agy-greeting]').forEach((el) => {
      el.removeAttribute('data-agy-greeting');
      delete el.dataset.agyGreetingOrig;
    });
    document.querySelectorAll('[data-agy-composer-wrap]').forEach((el) => {
      el.removeAttribute('data-agy-composer-wrap');
    });
    document.querySelectorAll('[data-agy-composer-host]').forEach((el) => {
      el.removeAttribute('data-agy-composer-host');
    });
    document.querySelectorAll('[data-agy-left-col], [data-agy-right-col], [data-agy-top-menubar]').forEach((el) => {
      el.removeAttribute('data-agy-left-col');
      el.removeAttribute('data-agy-right-col');
      el.removeAttribute('data-agy-top-menubar');
    });
    const shell = document.querySelector('.agy-shell');
    if (shell) {
      shell.classList.remove('agy-pet-chat-docked');
      delete shell.dataset.agyHoleActive;
      delete shell.dataset.agyPetChatOpen;
      delete shell.dataset.agyAgentRunning;
      delete shell.dataset.agyLeftCollapsed;
      delete shell.dataset.agyRightCollapsed;
      delete shell.dataset.agyTopbarCollapsed;
      shell.style.removeProperty('--agy-hole-clip');
      shell.style.removeProperty('--agy-l-glass-bg');
      shell.style.removeProperty('--agy-pet-comp-left');
      shell.style.removeProperty('--agy-pet-comp-top');
      shell.style.removeProperty('--agy-pet-comp-w');
    }
    delete document.body.dataset.agyPetChatOpen;
    delete document.body.dataset.agyChatFeedHidden;
    if (window.electronNative && typeof window.electronNative.setTitleBarOverlay === 'function') {
      try {
        window.electronNative.setTitleBarOverlay({ color: '#111114', symbolColor: '#f8fafc' });
      } catch (e) {}
    }
  }

  function cleanupStaleEngineArtifacts() {
    teardownBootOverlay();
    dismissThemeIntro();
    const staleFx = document.getElementById('agy-dynamic-fx-layer');
    if (staleFx) staleFx.remove();
    ['agy-custom-brand-logo', 'agy-bg-emblem-watermark', 'agy-scroll-controls', 'agy-pet-composer-close', 'agy-pet-comp-resize-l', 'agy-pet-comp-resize-r', 'agy-toggle-chat-feed-btn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    document.querySelectorAll('[id^="agy-hud-"]').forEach((el) => el.remove());
    removeDynamicHudWidgets();
    removeBetterPet();
  }

  window.__AGY_INTERNAL__ = {
    THEMES, BOOT_ASSETS, THEME_KEYS, DEFAULT_THEME_KEY, getDefaultThemeKey,
    STORAGE_THEME, STORAGE_BUBBLE, STORAGE_INPUT, STORAGE_DIMMING,
    STORAGE_WP_ENABLED, STORAGE_WP_MODE, STORAGE_CUSTOM_WP, STORAGE_CUSTOM_VIDEO,
    STORAGE_TASK_VOICE_ENABLED, STORAGE_TASK_VOICE_VOL, STORAGE_CUSTOM_GREETINGS,
    STORAGE_USER_AVATAR, STORAGE_AGENT_AVATAR, STORAGE_GLASS_BLUR,
    STORAGE_AVATAR_SIZE, STORAGE_AVATAR_RADIUS, STORAGE_BOOT_INTRO,
    STORAGE_SKETCH_REVEAL, STORAGE_TAWA_GREETING, STORAGE_PET_ENABLED, STORAGE_PET_CHAT_DOCK,
    CHECK_SVG,
    escapeHtml: escHtml, canonicalMediaKey, isSameMediaUrl, deriveMediaName,
    getMediaLibrary, upsertSavedMedia, removeSavedMediaFromStore,
    normalizeGreetingLines, getState, resolveMediaUrl, sanitizeCssUrl,
    resolveDynamicPack, syncDynamicFxLayer, mountBetterPet, syncBetterPet, removeBetterPet,
    syncComposerHost, findActiveShell, clearRevealRaf, clearBootTimers, stopBootAudio,
    teardownBootOverlay, scheduleRevealWhenReady, applyTheme,
    syncEmptyGreeting, playOneShotTaskAudio, playRandomTaskVoice,
    mountBootSequence, triggerSketchBloomReveal
  };

  window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__ = applyTheme;
  window.__ANTIGRAVITY_REMOVE_CUSTOM_THEME__ = removeCustomTheme;
  window.__ANTIGRAVITY_OPEN_THEME_MODAL__ = openCustomThemeModal;

  cleanupStaleEngineArtifacts();
  const runStartupSequence = () => {
    const st0 = getStateSafe();
    if (st0.themeMode === 'dynamic') {
      if (st0.bootIntro && !window.__AGY_BOOT_PLAYED__) {
        mountBootSequence(false);
      } else if (st0.introEnabled && !window.__AGY_INTRO_SHOWN_ONCE__) {
        window.__AGY_INTRO_SHOWN_ONCE__ = true;
        const th0 = THEMES[st0.themeName] || THEMES[getDefaultThemeKey()] || {};
        setTimeout(() => showThemeIntro(th0, false), 250);
      }
    }
    try { applyTheme(); } catch (_) {}
  };
  if (document.body) {
    runStartupSequence();
  } else {
    window.addEventListener('DOMContentLoaded', runStartupSequence, { once: true });
  }

  const STUDIO_ICONS = {
    palette: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
    layers: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>',
    paw: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>',
    chat: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>',
    settings: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
    sparkles: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>',
    zap: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>',
    snowflake: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/></svg>',
    play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    terminal: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>',
    close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    mic: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
    volumeOn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    volumeOff: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>',
    trash: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
    restore: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
    image: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
    video: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>',
    music: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    upload: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>',
    dock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 15h18"/></svg>'
  };

  function syncThemeModeToggleBtn(mode, primaryColor) {
    const btn = document.getElementById('agy-theme-mode-toggle');
    if (!btn) return;
    const isDyn = mode !== 'static';
    const accent = primaryColor || '#38bdf8';
    btn.dataset.themeMode = isDyn ? 'dynamic' : 'static';
    btn.setAttribute('aria-pressed', isDyn ? 'true' : 'false');
    const dynPill = btn.querySelector('[data-mode-pill="dynamic"]');
    const statPill = btn.querySelector('[data-mode-pill="static"]');
    if (dynPill) {
      dynPill.style.background = isDyn ? accent : 'transparent';
      dynPill.style.color = isDyn ? '#090d16' : '#94a3b8';
      dynPill.style.fontWeight = isDyn ? '700' : '500';
      dynPill.style.boxShadow = isDyn ? '0 2px 10px rgba(0,0,0,0.3)' : 'none';
    }
    if (statPill) {
      statPill.style.background = !isDyn ? 'rgba(255, 255, 255, 0.16)' : 'transparent';
      statPill.style.color = !isDyn ? '#f8fafc' : '#94a3b8';
      statPill.style.fontWeight = !isDyn ? '700' : '500';
      statPill.style.boxShadow = !isDyn ? 'inset 0 1px 0 rgba(255,255,255,0.2)' : 'none';
    }
    syncExtraToggleBtns(primaryColor);
  }

  function syncExtraToggleBtns(primaryColor) {
    const st = getStateSafe();
    const syncSwitchBtn = (btnId, on, mirrorId) => {
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (mirrorId) {
        const mirror = document.getElementById(mirrorId);
        if (mirror) mirror.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    };
    syncSwitchBtn('agy-voice-toggle-btn', !!st.voiceEnabled, 'agy-comp-voice-switch');
    syncSwitchBtn('agy-intro-toggle-btn', !!st.introEnabled, 'agy-comp-intro-switch');
    syncSwitchBtn('agy-pet-toggle-btn', st.petEnabled !== false, 'agy-comp-pet-switch');
    syncSwitchBtn('agy-pet-chat-dock-btn', st.petChatDocked !== false, 'agy-comp-dock-switch');
  }

  function syncStudioAccentVars(themeObj, stateObj) {
    const backdrop = document.getElementById('agy-custom-theme-modal-backdrop');
    if (!backdrop) return;
    const th = themeObj || {};
    const st = stateObj || getStateSafe();
    const accent = th.primary || '#38bdf8';
    const accent2 = th.secondary || accent;
    const glow = th.glow || 'rgba(56, 189, 248, 0.22)';
    backdrop.style.setProperty('--agy-st-accent', accent);
    backdrop.style.setProperty('--agy-st-accent-2', accent2);
    backdrop.style.setProperty('--agy-st-glow', glow);
    backdrop.style.setProperty('--agy-st-border-strong', th.borderColor || 'rgba(255,255,255,0.24)');

    const drop = document.getElementById('agy-studio-ai-drop');
    if (drop) {
      drop.style.borderColor = accent;
      const dropIco = drop.querySelector('.agy-ai-drop-ico');
      if (dropIco) {
        dropIco.style.borderColor = th.borderColor || 'rgba(255,255,255,0.2)';
        dropIco.style.color = accent;
      }
    }
    const strip = document.getElementById('agy-live-preview-strip');
    if (strip) {
      const pack = resolveDynamicPack(th);
      const isDyn = st.themeMode !== 'static';
      strip.innerHTML = isDyn
        ? `<span style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:650;color:#f8fafc;"><span style="width:7px;height:7px;border-radius:9999px;background:${accent};box-shadow:0 0 10px ${accent};"></span>${escHtml(pack.archetypeLabel)}</span><span style="font-size:11.5px;color:#94a3b8;">${escHtml(pack.uiDesign.layoutPreset)} · ${escHtml(pack.uiDesign.sidebarStyle)} · ${escHtml(pack.uiDesign.composerStyle)}</span><span style="margin-left:auto;font-size:10px;font-weight:700;letter-spacing:0.5px;color:${accent};background:rgba(255,255,255,0.06);border:1px solid ${th.borderColor || 'rgba(255,255,255,0.18)'};border-radius:9999px;padding:2px 9px;">DYNAMIC ON</span>`
        : `<span style="display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;color:#94a3b8;"><span style="width:7px;height:7px;border-radius:9999px;background:#64748b;"></span>Static Mode</span><span style="font-size:11.5px;color:#64748b;">Tắt mọi chuyển động để tối ưu pin &amp; GPU</span><span style="margin-left:auto;font-size:10px;font-weight:700;letter-spacing:0.5px;color:#94a3b8;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:9999px;padding:2px 9px;">STATIC</span>`;
      strip.style.borderColor = isDyn ? (th.borderColor || 'rgba(255,255,255,0.16)') : 'rgba(255,255,255,0.10)';
    }
    syncThemeModeToggleBtn(st.themeMode, accent);
  }

  function openCustomThemeModal(initialFile) {
    let backdrop = document.getElementById('agy-custom-theme-modal-backdrop');
    if (backdrop && backdrop.dataset.studioVersion !== 'studio-glass-v2') {
      backdrop.remove();
      backdrop = null;
    }
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'agy-custom-theme-modal-backdrop';
      backdrop.dataset.studioVersion = 'studio-glass-v2';
      backdrop.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 2147483020;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 28px;
        background: rgba(4, 6, 12, 0.62);
        backdrop-filter: none;
      `;

      backdrop.innerHTML = `
        <div id="agy-custom-theme-modal-dialog" style="background: rgba(11, 14, 23, 0.84); border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 20px; width: 100%; max-width: 1060px; height: 86vh; max-height: 820px; display: flex; flex-direction: column; overflow: hidden; font-family: system-ui, -apple-system, sans-serif;">
          <div id="agy-custom-theme-modal-header" style="display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 13px 20px; flex-shrink: 0;">
            <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
              <div id="agy-studio-brand-mark" style="width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;">${STUDIO_ICONS.palette}</div>
              <div style="min-width: 0;">
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: nowrap;">
                  <span id="agy-studio-modal-title" style="font-size: 15px; font-weight: 700; color: #f8fafc; letter-spacing: -0.2px; white-space: nowrap;">Theme Studio</span>
                  <span id="agy-custom-theme-badge" style="font-size: 11px; padding: 2px 9px; border-radius: 9999px; font-weight: 600; white-space: nowrap;">${THEME_KEYS.length} Preset${THEME_KEYS.length > 1 ? 's' : ''}</span>
                </div>
                <div style="font-size: 11px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Không gian tùy biến giao diện Glass, hình nền, Pet &amp; hiệu ứng</div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
              <button id="agy-theme-mode-toggle" type="button" title="Chuyển chế độ Động / Tĩnh (Dynamic / Static)" style="display: inline-flex; align-items: center; gap: 2px; padding: 3px; border-radius: 9999px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.14); cursor: pointer; font-size: 11.5px; line-height: 1; user-select: none;">
                <span data-mode-pill="dynamic" style="display: inline-flex; align-items: center; gap: 5px; padding: 5px 11px; border-radius: 9999px; transition: background-color 0.15s ease, color 0.15s ease;">${STUDIO_ICONS.zap} Động</span>
                <span data-mode-pill="static" style="display: inline-flex; align-items: center; gap: 5px; padding: 5px 11px; border-radius: 9999px; transition: background-color 0.15s ease, color 0.15s ease;">${STUDIO_ICONS.snowflake} Tĩnh</span>
              </button>
              <button id="agy-intro-preview-btn" class="agy-st-btn" type="button" title="Xem thử hiệu ứng Intro của theme hiện tại">${STUDIO_ICONS.play} <span>Thử Intro</span></button>
              <button id="agy-boot-hud-btn" class="agy-st-btn" type="button" title="Chạy thử Boot Intro HUD">${STUDIO_ICONS.terminal} <span>Boot HUD</span></button>
              <button id="agy-theme-modal-close-btn" class="agy-st-btn" type="button" title="Đóng (Esc)" style="width: 32px; height: 32px; padding: 0; border-radius: 9999px;">${STUDIO_ICONS.close}</button>
            </div>
          </div>
          <div id="agy-studio-shell" style="flex: 1; min-height: 0; display: flex; overflow: hidden;">
            <aside id="agy-studio-nav-rail" style="width: 222px; flex-shrink: 0; padding: 16px 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 14px;">
              <div>
                <div style="font-size: 10px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #64748b; padding: 0 10px 8px 10px;">Danh mục</div>
                <div style="display: flex; flex-direction: column; gap: 4px;">
                  <button type="button" class="agy-studio-tab-btn" data-studio-tab="presets"><span class="agy-st-tab-ico" style="display:inline-flex;">${STUDIO_ICONS.palette}</span> <span>Giao diện &amp; AI</span></button>
                  <button type="button" class="agy-studio-tab-btn" data-studio-tab="backdrop"><span class="agy-st-tab-ico" style="display:inline-flex;">${STUDIO_ICONS.layers}</span> <span>Nền &amp; Glass</span></button>
                  <button type="button" class="agy-studio-tab-btn" data-studio-tab="companion"><span class="agy-st-tab-ico" style="display:inline-flex;">${STUDIO_ICONS.paw}</span> <span>Pet, Voice &amp; Chào</span></button>
                  <button type="button" class="agy-studio-tab-btn" data-studio-tab="chat"><span class="agy-st-tab-ico" style="display:inline-flex;">${STUDIO_ICONS.chat}</span> <span>Chat, Avatar &amp; JSON</span></button>
                  <button type="button" class="agy-studio-tab-btn" data-studio-tab="settings"><span class="agy-st-tab-ico" style="display:inline-flex;">${STUDIO_ICONS.settings}</span> <span>Cài đặt &amp; HF Key</span></button>
                </div>
              </div>
              <div style="display: flex; flex-direction: column; gap: 6px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
                <div style="font-size: 10px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #64748b; padding: 0 6px 2px 6px;">Bật / Tắt nhanh</div>
                <button id="agy-voice-toggle-btn" class="agy-st-switch-row" type="button" title="Bật/tắt giọng nói chào mừng (Web Speech)">
                  <span style="display:inline-flex;align-items:center;gap:7px;">${STUDIO_ICONS.mic} <span>Giọng nói</span></span>
                  <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
                </button>
                <button id="agy-intro-toggle-btn" class="agy-st-switch-row" type="button" title="Bật/tắt Intro khởi động khi đổi theme">
                  <span style="display:inline-flex;align-items:center;gap:7px;">${STUDIO_ICONS.sparkles} <span>Intro chuyển</span></span>
                  <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
                </button>
                <button id="agy-pet-toggle-btn" class="agy-st-switch-row" type="button" title="Bật/tắt Pixel Companion Pet">
                  <span style="display:inline-flex;align-items:center;gap:7px;">${STUDIO_ICONS.paw} <span>Pet đồng hành</span></span>
                  <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
                </button>
                <button id="agy-pet-chat-dock-btn" class="agy-st-switch-row" type="button" title="Dock khung chat ngay dưới chân Pet">
                  <span style="display:inline-flex;align-items:center;gap:7px;">${STUDIO_ICONS.dock} <span>Khung Pet Chat</span></span>
                  <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
                </button>
                <div style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; margin-top: 4px; border-radius: 10px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.08);">
                  <button id="agy-sound-mute-btn" type="button" title="Bật/tắt âm thanh" style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 6px; border-radius: 7px; background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.10); color: #e2e8f0; cursor: pointer; font-size: 11px; white-space: nowrap;">${STUDIO_ICONS.volumeOn} <span id="agy-sound-mute-label">Âm</span></button>
                  <input id="agy-sound-vol-slider" type="range" min="0" max="100" value="38" title="Âm lượng" style="flex: 1; min-width: 56px; cursor: pointer; height: 4px;" />
                </div>
              </div>
            </aside>
            <div id="agy-theme-modal-body" style="flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden;"></div>
          </div>
        </div>
      `;

      document.body.appendChild(backdrop);

      const applyStudioTabUi = (tabId) => {
        const activeTab = tabId || window.__AGY_STUDIO_TAB__ || 'presets';
        window.__AGY_STUDIO_TAB__ = activeTab;
        backdrop.querySelectorAll('.agy-studio-tab-btn').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.studioTab === activeTab);
        });
        backdrop.querySelectorAll('[data-studio-panel]').forEach((sec) => {
          sec.style.display = sec.dataset.studioPanel === activeTab ? 'block' : 'none';
        });
      };
      backdrop._applyStudioTabUi = applyStudioTabUi;
      backdrop.querySelectorAll('.agy-studio-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyStudioTabUi(btn.dataset.studioTab);
          playClickSound();
        });
      });

      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.style.display = 'none';
      });
      backdrop.querySelector('#agy-theme-modal-close-btn').addEventListener('click', () => {
        backdrop.style.display = 'none';
      });
      backdrop.querySelector('#agy-theme-mode-toggle').addEventListener('click', () => {
        const cur = getState();
        const nextMode = cur.themeMode === 'static' ? 'dynamic' : 'static';
        playModeToggleSound(nextMode === 'dynamic');
        applyTheme({ themeMode: nextMode });
        const th = THEMES[cur.themeName] || THEMES[getDefaultThemeKey()] || {};
        syncThemeModeToggleBtn(nextMode, th.primary);
        const body = backdrop.querySelector('#agy-theme-modal-body');
        if (body) renderThemePanels(body);
        if (nextMode === 'dynamic') {
          speakThemeVoice('Dynamic protocol engaged.', th);
        }
      });
      const toggleStateFlag = (key, onVoice) => {
        const cur = getState();
        const curVal = (key === 'petEnabled' || key === 'petChatDocked') ? (cur[key] !== false) : !!cur[key];
        const next = !curVal;
        const th = THEMES[cur.themeName] || THEMES[getDefaultThemeKey()] || {};
        applyTheme({ [key]: next });
        syncExtraToggleBtns(th.primary);
        playClickSound(th);
        if (onVoice && next) speakThemeVoice(onVoice, th);
      };
      backdrop._toggleStudioFlag = toggleStateFlag;
      const voiceToggleBtn = backdrop.querySelector('#agy-voice-toggle-btn');
      if (voiceToggleBtn) voiceToggleBtn.addEventListener('click', () => toggleStateFlag('voiceEnabled', 'Voice feedback enabled.'));
      const introToggleBtn = backdrop.querySelector('#agy-intro-toggle-btn');
      if (introToggleBtn) introToggleBtn.addEventListener('click', () => toggleStateFlag('introEnabled'));
      const petToggleBtn = backdrop.querySelector('#agy-pet-toggle-btn');
      if (petToggleBtn) petToggleBtn.addEventListener('click', () => toggleStateFlag('petEnabled'));
      const petChatDockBtn = backdrop.querySelector('#agy-pet-chat-dock-btn');
      if (petChatDockBtn) petChatDockBtn.addEventListener('click', () => toggleStateFlag('petChatDocked'));

      const triggerIntroPreview = () => {
        const cur = getState();
        const th = THEMES[cur.themeName] || THEMES[getDefaultThemeKey()] || {};
        if (cur.themeMode === 'static') {
          applyTheme({ themeMode: 'dynamic' });
          syncThemeModeToggleBtn('dynamic', th.primary);
          const body = backdrop.querySelector('#agy-theme-modal-body');
          if (body) renderThemePanels(body);
        }
        playThemeSelectSound(th.primary, th);
        showThemeIntro(th, true);
      };
      const triggerBootHud = () => {
        const cur = getState();
        const th = THEMES[cur.themeName] || THEMES[getDefaultThemeKey()] || {};
        if (cur.themeMode === 'static') {
          applyTheme({ themeMode: 'dynamic' });
          syncThemeModeToggleBtn('dynamic', th.primary);
          const body = backdrop.querySelector('#agy-theme-modal-body');
          if (body) renderThemePanels(body);
        }
        backdrop.style.display = 'none';
        mountBootSequence(true);
      };
      backdrop._triggerIntroPreview = triggerIntroPreview;
      backdrop._triggerBootHud = triggerBootHud;
      const introPreviewBtn = backdrop.querySelector('#agy-intro-preview-btn');
      if (introPreviewBtn) introPreviewBtn.addEventListener('click', triggerIntroPreview);
      const bootHudBtn = backdrop.querySelector('#agy-boot-hud-btn');
      if (bootHudBtn) bootHudBtn.addEventListener('click', triggerBootHud);

      const soundMuteBtn = backdrop.querySelector('#agy-sound-mute-btn');
      const soundVolSlider = backdrop.querySelector('#agy-sound-vol-slider');
      const paintMuteBtn = (muted) => {
        if (!soundMuteBtn) return;
        soundMuteBtn.innerHTML = muted
          ? `${STUDIO_ICONS.volumeOff} <span id="agy-sound-mute-label">Tắt</span>`
          : `${STUDIO_ICONS.volumeOn} <span id="agy-sound-mute-label">Âm</span>`;
        soundMuteBtn.style.color = muted ? '#71717a' : '#e2e8f0';
      };
      if (soundMuteBtn) {
        const initMuted = localStorage.getItem(STORAGE_SOUND_MUTED) === 'true';
        const initVol = localStorage.getItem(STORAGE_SOUND_VOLUME);
        paintMuteBtn(initMuted);
        if (soundVolSlider && initVol !== null) {
          soundVolSlider.value = Math.round(parseFloat(initVol) * 100);
        }
        soundMuteBtn.addEventListener('click', () => {
          const curMuted = localStorage.getItem(STORAGE_SOUND_MUTED) === 'true';
          const nextMuted = !curMuted;
          localStorage.setItem(STORAGE_SOUND_MUTED, String(nextMuted));
          paintMuteBtn(nextMuted);
          syncLiveVideoSound();
          if (!nextMuted) playClickSound();
        });
      }
      if (soundVolSlider) {
        soundVolSlider.addEventListener('input', (e) => {
          const vol = parseInt(e.target.value, 10) / 100;
          localStorage.setItem(STORAGE_SOUND_VOLUME, String(vol));
          if (vol > 0) localStorage.setItem(STORAGE_SOUND_MUTED, 'false');
          paintMuteBtn(vol <= 0);
          syncLiveVideoSound();
          playClickSound();
        });
      }
      const sig = window.__AGY_SCROLL_AC__ ? window.__AGY_SCROLL_AC__.signal : undefined;
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && backdrop.style.display !== 'none') {
          backdrop.style.display = 'none';
        }
      }, { signal: sig });
      window.addEventListener('paste', (e) => {
        if (backdrop.style.display === 'none') return;
        const items = (e.clipboardData && e.clipboardData.items) || [];
        for (const it of items) {
          if (it.type.startsWith('image/')) {
            e.preventDefault();
            if (typeof backdrop._handleAiFile === 'function') backdrop._handleAiFile(it.getAsFile());
            return;
          }
        }
      }, { signal: sig });
    }

    const wasOpen = backdrop.style.display === 'flex';
    backdrop.style.display = 'flex';
    const body = backdrop.querySelector('#agy-theme-modal-body');
    renderThemePanels(body);
    if (initialFile && typeof backdrop._handleAiFile === 'function') {
      backdrop._handleAiFile(initialFile);
    }
    if (!wasOpen) {
      const st = getStateSafe();
      if (st.themeMode !== 'static' && st.voiceEnabled) {
        const th = THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
        const pack = resolveDynamicPack(th);
        const line = pack.archetypeLabel ? `${pack.archetypeLabel} console accessed.` : 'System menu accessed.';
        speakThemeVoice(line, pack, { volumeScale: 0.7 });
      }
    }
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function renderThemePanels(container, aiStatusHtml = '') {
    const st = getState();
    const defKey = getDefaultThemeKey();
    const mainTheme = THEMES[st.themeName] || THEMES[defKey] || {};
    const accent = mainTheme.primary || '#38bdf8';
    const effUserAv = st.userAvatar === 'none' ? '' : (st.userAvatar || mainTheme.userAvatar || '');
    const effAgentAv = st.agentAvatar === 'none' ? '' : (st.agentAvatar || mainTheme.agentAvatar || '');
    const hiddenBuiltins = loadHiddenBuiltins();
    const customCount = THEME_KEYS.filter((k) => !BUILTIN_KEYS.has(k)).length;
    const badge = document.getElementById('agy-custom-theme-badge');
    if (badge) badge.textContent = `${THEME_KEYS.length} Preset${THEME_KEYS.length > 1 ? 's' : ''}`;
    syncStudioAccentVars(mainTheme, st);

    const activeTab = window.__AGY_STUDIO_TAB__ || 'presets';
    const prevScrollEl = container.querySelector('#agy-theme-scroll-container');
    const prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;

    container.innerHTML = `
      <div id="agy-theme-scroll-container" style="padding: 20px 26px 36px 26px; width: 100%; max-width: 840px; margin: 0 auto; color: #f4f4f5; box-sizing: border-box;">
        <section data-studio-panel="presets" style="display: ${activeTab === 'presets' ? 'block' : 'none'};">
          <div id="agy-studio-ai-drop" tabindex="0" style="border: 1.5px dashed ${accent}; background: rgba(255, 255, 255, 0.032); box-shadow: inset 0 1px 0 rgba(255,255,255,0.12); border-radius: 15px; padding: 14px 18px; margin-bottom: 14px; cursor: pointer; display: flex; flex-direction: column; gap: 10px; transition: border-color 0.15s ease, background-color 0.15s ease;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
              <div style="display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1 1 260px;">
                <div class="agy-ai-drop-ico" style="width: 38px; height: 38px; border-radius: 11px; background: rgba(255,255,255,0.05); border: 1px solid ${mainTheme.borderColor || 'rgba(255,255,255,0.18)'}; color: ${accent}; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">${STUDIO_ICONS.sparkles}</div>
                <div style="min-width: 0;">
                  <div style="font-size: 14px; font-weight: 650; color: #f8fafc;">Tạo mới &amp; Chau chuốt Theme (AI • Logo SVG • Pet 8×11)</div>
                  <div style="font-size: 12px; color: #94a3b8; margin-top: 1px;">Thả ảnh bất kỳ, Ctrl+V, hoặc nhập yêu cầu để AGY tạo lại / chau chuốt thêm</div>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <button id="agy-studio-ai-upload-btn" class="agy-st-btn agy-st-btn-primary" type="button" style="padding: 7px 13px;">${STUDIO_ICONS.upload} Chọn ảnh</button>
                <button id="agy-studio-refine-btn" class="agy-st-btn" type="button" title="Tạo lại hoặc chau chuốt theme đang chọn theo yêu cầu bên dưới" style="padding: 7px 13px;">${STUDIO_ICONS.restore} Tạo lại / Chau chuốt</button>
                <input id="agy-studio-ai-file" type="file" accept="image/*" style="display: none;" />
              </div>
            </div>
            <div style="display: flex; align-items: stretch; gap: 8px;">
              <textarea id="agy-studio-ai-prompt" rows="2" placeholder="Nhập yêu cầu cho AGY chau chuốt thêm (vd: tông neon tím-cyan nổi hơn, giữ nhân vật trong ảnh làm pet chibi, làm glass tối dễ đọc chữ hơn…)" style="flex: 1; min-height: 46px; max-height: 92px; resize: vertical; border-radius: 10px; border: 1px solid rgba(255, 255, 255, 0.16); background: rgba(6, 9, 16, 0.64); color: #f8fafc; font-size: 12.5px; line-height: 1.4; padding: 8px 11px; outline: none; font-family: inherit; box-sizing: border-box;">${escHtml(window.__AGY_STUDIO_AI_PROMPT__ || '')}</textarea>
            </div>
            <div id="agy-studio-ai-status" style="font-size: 12.5px; color: #e4e4e7; ${aiStatusHtml ? '' : 'display:none;'}">${aiStatusHtml}</div>
          </div>

          <div id="agy-live-preview-strip" style="position: relative; overflow: hidden; border-radius: 12px; height: 36px; margin-bottom: 16px; background: rgba(255, 255, 255, 0.036); border: 1px solid ${st.themeMode === 'dynamic' ? (mainTheme.borderColor || 'rgba(255,255,255,0.16)') : 'rgba(255,255,255,0.10)'}; box-shadow: inset 0 1px 0 rgba(255,255,255,0.10); display: flex; align-items: center; padding: 0 14px; gap: 10px;"></div>

          <div style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
            <div>
              <div style="font-size: 15px; font-weight: 650; color: #f8fafc;">Theme Presets (${THEME_KEYS.length})</div>
              <div style="font-size: 12px; color: #94a3b8;">Áp dụng đồng bộ hình nền, bảng màu, logo, Pet &amp; bề mặt Glass.</div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              ${hiddenBuiltins.length ? `<button id="agy-restore-builtins-btn" class="agy-st-btn" type="button">${STUDIO_ICONS.restore} Khôi phục (${hiddenBuiltins.length})</button>` : ''}
              ${customCount ? `<button id="agy-clear-custom-btn" class="agy-st-btn agy-st-btn-danger" type="button">${STUDIO_ICONS.trash} Xóa tự tạo (${customCount})</button>` : ''}
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;">
            ${THEME_KEYS.map(name => {
              const th = THEMES[name];
              const cardPack = resolveDynamicPack(th);
              const isSelected = name === st.themeName;
              const canDelete = THEME_KEYS.length > 1;
              const isBuiltin = BUILTIN_KEYS.has(name);
              const thumbRaw = th.wallpaper || th.posterUrl || '';
              const thumbUrl = thumbRaw ? resolveMediaUrl(thumbRaw) : '';
              const thumbBg = thumbUrl
                ? `linear-gradient(180deg, rgba(6,8,14,0.06) 10%, rgba(8,10,16,0.88) 100%), url('${thumbUrl}')`
                : (th.pureBg || th.bg);
              const thumbOrnamentStyle = th.isOrnament
                ? 'right: 10px; bottom: 8px; width: 72px; height: 22px; background-position: center;'
                : 'right: 12px; bottom: 4px; width: 40px; height: 36px; background-position: bottom center;';
              const dynCardStyle = st.themeMode === 'dynamic'
                ? `animation: agyPreviewCardPulse 3.5s ease-in-out infinite; animation-delay: ${(THEME_KEYS.indexOf(name) % 4) * 0.6}s;`
                : 'animation: none;';
              const dynThumbExtra = st.themeMode === 'dynamic'
                ? `<div style="position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, rgba(255,255,255,0.08) 50%, transparent 80%); background-size: 200% 100%; animation: agyPreviewCardShimmer 2.5s linear infinite; animation-delay: ${(THEME_KEYS.indexOf(name) % 4) * 0.4}s; pointer-events: none;"></div>`
                : '';
              const modeIndicator = st.themeMode === 'dynamic'
                ? `<span style="position: absolute; top: 9px; left: 10px; z-index: 2; display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 650; color: ${th.primary || '#38bdf8'}; background: rgba(7, 9, 15, 0.72); border-radius: 9999px; padding: 2px 8px; border: 1px solid ${th.borderColor || 'rgba(255,255,255,0.18)'};">${escHtml(cardPack.archetypeLabel)}</span>`
                : `<span style="position: absolute; top: 9px; left: 10px; z-index: 2; display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 650; color: #cbd5e1; background: rgba(7, 9, 15, 0.72); border-radius: 9999px; padding: 2px 8px; border: 1px solid rgba(255,255,255,0.14);">Static</span>`;
              const cardUi = cardPack.uiDesign || { cardRadiusPx: 12, fontVibe: 'sans' };
              const cardFont = getFontVibeStack(cardUi.fontVibe);
              return `
                <div class="agy-preset-card ${isSelected ? 'is-selected' : ''}" data-name="${escHtml(name)}" style="overflow: hidden; display: flex; flex-direction: column; font-family: ${cardFont}; ${dynCardStyle}">
                  ${thumbRaw ? `<button class="agy-refine-preset-btn" data-refine-preset="${escHtml(name)}" type="button" title="Tạo lại / Chau chuốt preset này với AI" style="position: absolute; top: 8px; right: ${canDelete ? '68px' : '8px'}; z-index: 3; width: 26px; height: 26px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.20); background: rgba(7, 9, 15, 0.74); color: #93c5fd; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">${STUDIO_ICONS.restore}</button>` : ''}
                  ${canDelete ? `<button class="agy-delete-preset-btn" data-del-preset="${escHtml(name)}" type="button" title="${isBuiltin ? 'Ẩn tạm thời preset gốc' : 'Ẩn preset'}" style="position: absolute; top: 8px; right: 38px; z-index: 3; width: 26px; height: 26px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.20); background: rgba(7, 9, 15, 0.74); color: #fca5a5; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">${STUDIO_ICONS.trash}</button>` : ''}
                  ${canDelete ? `<button class="agy-perm-delete-preset-btn" data-perm-del-preset="${escHtml(name)}" type="button" title="Xóa hoàn toàn khỏi themes.json &amp; xóa file asset" style="position: absolute; top: 8px; right: 8px; z-index: 3; height: 26px; min-width: 26px; padding: 0 6px; border-radius: 8px; border: 1px solid rgba(248, 113, 113, 0.45); background: rgba(69, 10, 10, 0.84); color: #fecaca; font-size: 10.5px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 3px; cursor: pointer;">✕</button>` : ''}
                  <div style="height: 86px; width: 100%; background-image: ${thumbBg}; background-size: cover; background-position: ${th.bgPosition || 'center'}; position: relative; display: flex; align-items: flex-end; padding: 9px 14px;">
                    ${dynThumbExtra}
                    ${th.sticker ? `<div style="position: absolute; ${thumbOrnamentStyle} background-image: url('${sanitizeCssUrl(resolveMediaUrl(th.sticker))}'); background-size: contain; background-repeat: no-repeat; pointer-events: none;"></div>` : ''}
                    ${modeIndicator}
                    <span style="font-size: 14px; font-weight: 700; color: #ffffff; position: relative; z-index: 1; text-shadow: 0 2px 6px rgba(0,0,0,0.9); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-right: 44px;">${escHtml(name)}</span>
                  </div>
                  <div style="padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; gap: 10px; min-height: 52px;">
                    <div style="min-width: 0;">
                      <div style="font-size: 12px; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escHtml(th.concept || '')}</div>
                      ${st.themeMode === 'dynamic' ? `<div style="font-size: 10.5px; color: #64748b; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escHtml(cardPack.uiDesign.layoutPreset)} · ${escHtml(cardPack.uiDesign.sidebarStyle)}</div>` : ''}
                    </div>
                    <div class="agy-card-check-slot">${isSelected ? CHECK_SVG : ''}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <section data-studio-panel="backdrop" style="display: ${activeTab === 'backdrop' ? 'block' : 'none'};">
          <div class="agy-st-glass-card">
            <div style="font-size: 15px; font-weight: 650; color: #f8fafc; margin-bottom: 4px;">Ảnh nền sắc nét &amp; Lớp phủ Glass</div>
            <div style="font-size: 12.5px; color: #94a3b8; margin-bottom: 16px;">Ảnh nền giữ nguyên độ nét gốc. Thanh Độ tối nền chữ chỉ điều chỉnh độ tương phản phía sau thẻ Glass &amp; khung chat.</div>
            <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;">
              <label style="display: flex; align-items: center; justify-content: space-between; padding: 11px 14px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.10); background: rgba(255,255,255,0.03); font-size: 13px; color: #e2e8f0; cursor: pointer;">
                <span>Hiển thị Ảnh nền (Backdrop)</span>
                <input id="agy-wp-toggle" type="checkbox" ${st.wpEnabled ? 'checked' : ''} style="cursor: pointer;" />
              </label>
              <label style="display: flex; align-items: center; justify-content: space-between; padding: 11px 14px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.10); background: rgba(255,255,255,0.03); font-size: 13px; color: #e2e8f0; cursor: pointer;">
                <span>Hiệu ứng Sketch Reveal</span>
                <input id="agy-sketch-reveal-toggle" type="checkbox" ${st.sketchReveal ? 'checked' : ''} style="cursor: pointer;" />
              </label>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 14px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.10); background: rgba(255,255,255,0.03);">
                <span style="font-size: 12.5px; color: #cbd5e1;">Độ tối nền chữ</span>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <input id="agy-dim-slider" type="range" min="15" max="92" value="${st.dimming}" style="width: 110px; cursor: pointer; height: 5px;" />
                  <span id="agy-dim-val" style="min-width: 36px; text-align: right; font-size: 12px; font-weight: 600; color: #f8fafc;">${st.dimming}%</span>
                </div>
              </div>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 14px; border-radius: 11px; border: 1px solid rgba(255,255,255,0.10); background: rgba(255,255,255,0.03);">
                <span style="font-size: 12.5px; color: #cbd5e1;">Pre-baked Glass Blur</span>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <input id="agy-blur-slider" type="range" min="0" max="16" value="${st.glassBlur}" style="width: 110px; cursor: pointer; height: 5px;" />
                  <span id="agy-blur-val" style="min-width: 34px; text-align: right; font-size: 12px; font-weight: 600; color: #f8fafc;">${st.glassBlur}px</span>
                </div>
              </div>
            </div>
          </div>

          <div class="agy-st-glass-card">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
              <div>
                <div style="font-size: 15px; font-weight: 650; color: #f8fafc; margin-bottom: 2px;">Nguồn Ảnh / Video Nền Cá Nhân</div>
                <div style="font-size: 12px; color: #94a3b8;">Chuyển chế độ hiển thị Ảnh tĩnh hoặc Video MP4/WebM cho không gian làm việc.</div>
              </div>
              ${(st.customWp || st.customVideo) ? `<button id="agy-clear-custom-media-btn" class="agy-st-btn" type="button">${STUDIO_ICONS.restore} Về nền Preset</button>` : ''}
            </div>
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
              <button id="agy-wp-mode-btn" class="agy-st-btn" type="button">${st.wpMode === 'video' ? `${STUDIO_ICONS.video} Chế độ Video` : `${STUDIO_ICONS.image} Chế độ Ảnh`}</button>
              <label class="agy-st-btn" style="cursor: pointer;">${STUDIO_ICONS.upload} Tải Ảnh Nền Riêng <input id="agy-wp-upload" type="file" accept="image/*" style="display: none;" /></label>
              <label class="agy-st-btn" style="cursor: pointer;">${STUDIO_ICONS.video} Tải Video Nền (MP4/WebM) <input id="agy-video-upload" type="file" accept="video/mp4,video/webm,.mp4,.webm" style="display: none;" /></label>
            </div>
          </div>
        </section>

        <section data-studio-panel="settings" style="display: ${activeTab === 'settings' ? 'block' : 'none'};">
          <div class="agy-st-glass-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
              <div>
                <div style="font-size: 15px; font-weight: 650; color: #f8fafc;">HuggingFace Key (HF_TOKEN) &amp; Cloud Wan 2.2 14B</div>
                <div style="font-size: 12px; color: #94a3b8;">Cấu hình token để mở rộng hạn mức ZeroGPU khi render video AI 4K trên Cloud.</div>
              </div>
              <button id="agy-hf-status-refresh-btn" class="agy-st-btn" type="button">${STUDIO_ICONS.restore} Kiểm tra lại</button>
            </div>
            <div id="agy-hf-status-badge" style="font-size: 12.5px; color: #cbd5e1; padding: 9px 12px; border-radius: 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.10); margin-bottom: 12px;">
              Đang kiểm tra trạng thái HF_TOKEN…
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
              <input id="agy-hf-token-input" type="password" placeholder="Nhập HF_TOKEN (vd: hf_xxxxxxxxxxxxxxxxxxxx)" autocomplete="off" style="flex: 1; min-width: 240px; height: 36px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.16); background: rgba(6,9,16,0.68); color: #f8fafc; font-size: 12.5px; padding: 0 12px; outline: none; font-family: monospace;" />
              <button id="agy-hf-token-save-btn" class="agy-st-btn agy-st-btn-primary" type="button">Lưu &amp; Kiểm tra</button>
              <button id="agy-hf-token-clear-btn" class="agy-st-btn agy-st-btn-danger" type="button">Xóa Key</button>
            </div>
            <div style="font-size: 11.5px; color: #94a3b8; line-height: 1.55;">
              • <strong>Free HF_TOKEN</strong>: ~<strong>5 phút/ngày</strong> ZeroGPU (300s, reset sau 24h; hỗ trợ <code>HF_TOKEN_1..5</code> trong <code>.env</code>).<br/>
              • <strong>HF PRO</strong>: ~<strong>40 phút/ngày</strong> ZeroGPU + ưu tiên hàng đợi.
            </div>
          </div>

          <div class="agy-st-glass-card">
            <div style="font-size: 15px; font-weight: 650; color: #f8fafc; margin-bottom: 6px;">Cơ chế Miễn phí Tích hợp (Khi chưa có HF Key)</div>
            <div style="font-size: 12.5px; color: #cbd5e1; line-height: 1.65;">
              • <strong>ZeroGPU ẩn danh (~2 phút/ngày)</strong>: Khi chưa cấu hình <code>HF_TOKEN</code>, pipeline tự động dùng hạn mức ZeroGPU ẩn danh miễn phí để chạy <strong>Cloud Wan 2.2 14B</strong> (qua các mirror <code>Saravutw/WAN2.2_I2V_LIGHTNING_4-8step_custom</code> &amp; <code>multimodalart/wan-2-2-first-last-frame</code>, dự phòng <code>alexnasa/ltx-2-TURBO</code>).<br/>
              • <strong>Tùy chọn Local / Three.js Fallback</strong>: Hỗ trợ chạy <strong>Local Wan 2.2 5B</strong> hoặc <strong>Three.js 2.5D</strong> khi được chỉ định rõ trong pipeline (<code>--provider local-wan22</code> / <code>--provider threejs</code>).
            </div>
          </div>
        </section>

        <section data-studio-panel="companion" style="display: ${activeTab === 'companion' ? 'block' : 'none'};">
          <div class="agy-st-glass-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px;">
              <div>
                <div style="font-size: 15px; font-weight: 650; color: #f8fafc; margin-bottom: 2px;">Pet Đồng Hành &amp; Hiệu Ứng Khởi Động</div>
                <div style="font-size: 12px; color: #94a3b8;">Điều khiển Pixel Pet, khung chat gắn dưới chân Pet và hiệu ứng chào mở màn.</div>
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <button id="agy-comp-preview-intro-btn" class="agy-st-btn" type="button">${STUDIO_ICONS.play} Xem Intro</button>
                <button id="agy-comp-boot-hud-btn" class="agy-st-btn" type="button">${STUDIO_ICONS.terminal} Chạy Boot HUD</button>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;">
              <button id="agy-comp-pet-switch" class="agy-st-switch-row" type="button" aria-pressed="${st.petEnabled !== false ? 'true' : 'false'}" style="padding: 11px 14px;">
                <span style="display:inline-flex;align-items:center;gap:8px;">${STUDIO_ICONS.paw} <span>Hiển thị Pixel Companion Pet</span></span>
                <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
              </button>
              <button id="agy-comp-dock-switch" class="agy-st-switch-row" type="button" aria-pressed="${st.petChatDocked !== false ? 'true' : 'false'}" style="padding: 11px 14px;">
                <span style="display:inline-flex;align-items:center;gap:8px;">${STUDIO_ICONS.dock} <span>Neo khung nhập ngay dưới chân Pet</span></span>
                <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
              </button>
              <button id="agy-comp-intro-switch" class="agy-st-switch-row" type="button" aria-pressed="${st.introEnabled ? 'true' : 'false'}" style="padding: 11px 14px;">
                <span style="display:inline-flex;align-items:center;gap:8px;">${STUDIO_ICONS.sparkles} <span>Phát Intro khi đổi Theme</span></span>
                <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
              </button>
              <button id="agy-comp-voice-switch" class="agy-st-switch-row" type="button" aria-pressed="${st.voiceEnabled ? 'true' : 'false'}" style="padding: 11px 14px;">
                <span style="display:inline-flex;align-items:center;gap:8px;">${STUDIO_ICONS.mic} <span>Giọng nói chào mừng (Web Speech)</span></span>
                <span class="agy-st-pill-track"><span class="agy-st-pill-knob"></span></span>
              </button>
            </div>
          </div>

          <div class="agy-st-glass-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
              <div>
                <div style="font-size: 15px; font-weight: 650; color: #f8fafc; margin-bottom: 2px;">Voice Đồng Bộ Theo Pet &amp; Task Voice</div>
                <div style="font-size: 12px; color: #94a3b8;">Tự phát giọng riêng của từng Pet khi hoàn thành tác vụ hoặc khi bấm nghe thử — hoặc tự tạo câu thoại mới bằng Edge Neural TTS.</div>
              </div>
              <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #e2e8f0; cursor: pointer;"><input id="agy-sync-pet-voice-toggle" type="checkbox" ${st.syncPetVoice !== false ? 'checked' : ''} style="cursor: pointer;" /> Đồng bộ Pet</label>
                <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #e2e8f0; cursor: pointer;"><input id="agy-task-voice-toggle" type="checkbox" ${st.taskVoiceEnabled ? 'checked' : ''} style="cursor: pointer;" /> Bật Task Voice</label>
                <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: #94a3b8;">Vol <input id="agy-task-voice-vol" type="range" min="0" max="100" value="${st.taskVoiceVol}" style="width: 78px; cursor: pointer; height: 5px;" /><span id="agy-task-voice-vol-val" style="min-width: 30px; color: #e2e8f0;">${st.taskVoiceVol}%</span></label>
                <button id="agy-task-voice-test" class="agy-st-btn" type="button">${STUDIO_ICONS.play} Nghe thử</button>
                <label class="agy-st-btn" style="cursor: pointer;">${STUDIO_ICONS.upload} Thêm Audio <input id="agy-task-voice-upload" type="file" accept="audio/*,.mp3,.wav,.ogg" style="display: none;" /></label>
              </div>
            </div>
            ${(() => {
              const activePetVoices = getActivePetVoices(st);
              const petNm = (mainTheme.petDirective && mainTheme.petDirective.petName) || st.themeName || 'Pet';
              const ovStyle = (st.petVoiceOverrides && st.petVoiceOverrides[st.themeName] && st.petVoiceOverrides[st.themeName].style) || mainTheme.petVoiceStyle || 'auto';
              return `
                <div style="padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.10); margin-bottom: 12px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px;">
                    <span style="font-size: 12px; font-weight: 650; color: ${accent};">🎙️ Voice riêng của ${escHtml(petNm)} (${activePetVoices.length} clip)</span>
                    <span style="font-size: 11px; color: #94a3b8;">Style: ${escHtml(ovStyle)}</span>
                  </div>
                  <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px;">
                    ${activePetVoices.length ? activePetVoices.map((v, idx) => `
                      <span style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 9999px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); font-size: 11.5px; color: #f8fafc;">
                        <button class="agy-task-voice-play-one" data-url="${escHtml(v.url)}" type="button" title="${escHtml(v.text || v.name || '')}" style="background:none;border:none;color:${accent};cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:0;font-size:11.5px;">${STUDIO_ICONS.play} <span>${escHtml(v.name || ('Clip ' + (idx + 1)))}</span></button>
                        <button class="agy-pet-voice-del-one" data-idx="${idx}" type="button" title="Xóa clip này" style="background:none;border:none;color:#fca5a5;cursor:pointer;padding:0 2px;font-size:12px;">×</button>
                      </span>
                    `).join('') : '<span style="font-size:12px;color:#64748b;">Chưa có clip riêng cho Pet này — bấm Tạo Voice ngay bên dưới!</span>'}
                  </div>
                  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 8px;">
                    <select id="agy-pet-voice-style" style="background: rgba(6,9,16,0.75); color: #f8fafc; border: 1px solid rgba(255,255,255,0.16); border-radius: 8px; padding: 6px 8px; font-size: 12px;">
                      <option value="auto" ${ovStyle === 'auto' ? 'selected' : ''}>Tự động theo Pet</option>
                      <option value="anime-girl" ${ovStyle === 'anime-girl' ? 'selected' : ''}>Anime Kawaii (Cao sáng)</option>
                      <option value="noble-lady" ${ovStyle === 'noble-lady' ? 'selected' : ''}>Quý tộc / Dịu dàng</option>
                      <option value="calm-lady" ${ovStyle === 'calm-lady' ? 'selected' : ''}>Thanh tao sâu lắng</option>
                      <option value="trickster" ${ovStyle === 'trickster' ? 'selected' : ''}>Tinh quái / Ranh mãnh</option>
                      <option value="kaiju-deep" ${ovStyle === 'kaiju-deep' ? 'selected' : ''}>Trầm hùng / Kaiju</option>
                      <option value="calm-guardian" ${ovStyle === 'calm-guardian' ? 'selected' : ''}>Hộ vệ trầm ấm</option>
                      <option value="cyber-bot" ${ovStyle === 'cyber-bot' ? 'selected' : ''}>Cyber Telemetry Bot</option>
                      <option value="warm-scholar" ${ovStyle === 'warm-scholar' ? 'selected' : ''}>Học giả ấm áp</option>
                      <option value="vi-female" ${ovStyle === 'vi-female' ? 'selected' : ''}>Tiếng Việt (Nữ - Hoài My)</option>
                      <option value="vi-male" ${ovStyle === 'vi-male' ? 'selected' : ''}>Tiếng Việt (Nam - Nam Minh)</option>
                      <option value="ja-kawaii" ${ovStyle === 'ja-kawaii' ? 'selected' : ''}>Tiếng Nhật Kawaii (Nanami)</option>
                    </select>
                    <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;color:#cbd5e1;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:4px 8px;">Pitch <input id="agy-pet-voice-pitch" type="range" min="-35" max="35" value="${window.__AGY_PET_VOICE_PITCH__ ?? ''}" placeholder="0" style="flex:1;height:4px;" /><span id="agy-pet-voice-pitch-val" style="min-width:34px;text-align:right;">auto</span></label>
                    <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;color:#cbd5e1;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:4px 8px;">Rate <input id="agy-pet-voice-rate" type="range" min="-25" max="35" value="${window.__AGY_PET_VOICE_RATE__ ?? ''}" placeholder="0" style="flex:1;height:4px;" /><span id="agy-pet-voice-rate-val" style="min-width:32px;text-align:right;">auto</span></label>
                  </div>
                  <textarea id="agy-pet-voice-lines" rows="2" placeholder="Nhập các câu thoại cho ${escHtml(petNm)} (mỗi dòng 1 câu — hỗ trợ Tiếng Việt, Tiếng Anh, Tiếng Nhật; để trống tự tạo bộ thoại chuẩn tính cách Pet)…" style="width:100%;box-sizing:border-box;background:rgba(6,9,16,0.68);color:#f8fafc;border:1px solid rgba(255,255,255,0.14);border-radius:9px;padding:7px 10px;font-size:12px;resize:vertical;margin-bottom:8px;">${escHtml(window.__AGY_PET_VOICE_DRAFT__ || '')}</textarea>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                    <span id="agy-pet-voice-gen-status" style="font-size:11.5px;color:#cbd5e1;"></span>
                    <button id="agy-pet-voice-gen-btn" class="agy-st-btn agy-st-btn-primary" type="button" style="padding:6px 14px;">${STUDIO_ICONS.sparkles} Tạo Voice cho ${escHtml(petNm)}</button>
                  </div>
                </div>
              `;
            })()}
            <div id="agy-task-voice-list" style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px;">
              ${st.taskVoices.length ? st.taskVoices.map((v) => `
                <span style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 9999px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); font-size: 11.5px; color: #e4e4e7;">
                  <span style="display:inline-flex;align-items:center;gap:5px;">${STUDIO_ICONS.music} ${escHtml(v.name)}</span>
                  <button class="agy-task-voice-play-one" data-url="${escHtml(v.url)}" type="button" style="background:none;border:none;color:${accent};cursor:pointer;display:inline-flex;align-items:center;padding:0;">${STUDIO_ICONS.play}</button>
                </span>
              `).join('') : '<span style="font-size:12px;color:#64748b;">Chưa có clip voice chung nào — tải lên .mp3/.wav/.ogg hoặc bỏ vào themes/user_media/.</span>'}
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.08);">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
                <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #e2e8f0; cursor: pointer;"><input id="agy-tawa-greeting-toggle" type="checkbox" ${st.tawaGreeting ? 'checked' : ''} style="cursor: pointer;" /> Hiện lời chào tùy chỉnh (Font Mali)</label>
                <button id="agy-custom-greetings-save" class="agy-st-btn agy-st-btn-primary" type="button">Lưu lời chào</button>
              </div>
              <textarea id="agy-custom-greetings-input" rows="3" placeholder="Mỗi dòng 1 câu chào..." style="width: 100%; box-sizing: border-box; background: rgba(0,0,0,0.28); color: #f4f4f5; border: 1px solid rgba(255,255,255,0.14); border-radius: 10px; padding: 9px 12px; font-size: 12.5px; resize: vertical;">${escHtml((st.customGreetings || []).join('\n'))}</textarea>
            </div>
          </div>
        </section>

        <section data-studio-panel="settings" style="display: ${activeTab === 'settings' ? 'block' : 'none'};">
          <div class="agy-st-glass-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
              <div>
                <div style="font-size: 15px; font-weight: 650; color: #f8fafc;">HuggingFace Key (HF_TOKEN) &amp; Cloud Wan 2.2 14B</div>
                <div style="font-size: 12px; color: #94a3b8;">Cấu hình token để mở rộng hạn mức ZeroGPU khi render video AI 4K trên Cloud.</div>
              </div>
              <button id="agy-hf-status-refresh-btn" class="agy-st-btn" type="button">${STUDIO_ICONS.restore} Kiểm tra lại</button>
            </div>
            <div id="agy-hf-status-badge" style="font-size: 12.5px; color: #cbd5e1; padding: 9px 12px; border-radius: 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.10); margin-bottom: 12px;">
              Đang kiểm tra trạng thái HF_TOKEN…
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
              <input id="agy-hf-token-input" type="password" placeholder="Nhập HF_TOKEN (vd: hf_xxxxxxxxxxxxxxxxxxxx)" autocomplete="off" style="flex: 1; min-width: 240px; height: 36px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.16); background: rgba(6,9,16,0.68); color: #f8fafc; font-size: 12.5px; padding: 0 12px; outline: none; font-family: monospace;" />
              <button id="agy-hf-token-save-btn" class="agy-st-btn agy-st-btn-primary" type="button">Lưu &amp; Kiểm tra</button>
              <button id="agy-hf-token-clear-btn" class="agy-st-btn agy-st-btn-danger" type="button">Xóa Key</button>
            </div>
            <div style="font-size: 11.5px; color: #94a3b8; line-height: 1.55;">
              • <strong>Free HF_TOKEN</strong>: ~<strong>5 phút/ngày</strong> ZeroGPU (300s, reset sau 24h; hỗ trợ <code>HF_TOKEN_1..5</code> trong <code>.env</code>).<br/>
              • <strong>HF PRO</strong>: ~<strong>40 phút/ngày</strong> ZeroGPU + ưu tiên hàng đợi.
            </div>
          </div>

          <div class="agy-st-glass-card">
            <div style="font-size: 15px; font-weight: 650; color: #f8fafc; margin-bottom: 6px;">Cơ chế Miễn phí Tích hợp (Khi chưa có HF Key)</div>
            <div style="font-size: 12.5px; color: #cbd5e1; line-height: 1.65;">
              • <strong>ZeroGPU ẩn danh (~2 phút/ngày)</strong>: Khi chưa cấu hình <code>HF_TOKEN</code>, pipeline tự động dùng hạn mức ZeroGPU ẩn danh miễn phí để chạy <strong>Cloud Wan 2.2 14B</strong> (qua các mirror <code>Saravutw/WAN2.2_I2V_LIGHTNING_4-8step_custom</code> &amp; <code>multimodalart/wan-2-2-first-last-frame</code>, dự phòng <code>alexnasa/ltx-2-TURBO</code>).<br/>
              • <strong>Tùy chọn Local / Three.js Fallback</strong>: Hỗ trợ chạy <strong>Local Wan 2.2 5B</strong> hoặc <strong>Three.js 2.5D</strong> khi được chỉ định rõ trong pipeline (<code>--provider local-wan22</code> / <code>--provider threejs</code>).
            </div>
          </div>
        </section>

        <section data-studio-panel="chat" style="display: ${activeTab === 'chat' ? 'block' : 'none'};">
          <div class="agy-st-glass-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 12px;">
              <div>
                <div style="font-size: 15px; font-weight: 650; color: #f8fafc;">Avatar Chat &amp; Chia sẻ Config JSON</div>
                <div style="font-size: 12px; color: #94a3b8;">Tùy chỉnh ảnh đại diện User/AI và xuất/nhập cấu hình Studio.</div>
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <button id="agy-export-btn" class="agy-st-btn" type="button">Export JSON</button>
                <button id="agy-import-toggle" class="agy-st-btn" type="button">Import JSON</button>
                <button id="agy-reset-btn" class="agy-st-btn agy-st-btn-danger" type="button">Reset</button>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.08);">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);">
                <div style="display: flex; align-items: center; gap: 9px;">
                  <div id="agy-user-av-preview" style="width: 32px; height: 32px; border-radius: ${st.avatarRadius}%; border: 1.5px solid ${accent}; background: rgba(255,255,255,0.06) ${effUserAv ? `url('${effUserAv}') center/cover no-repeat` : ''}; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #a1a1aa;">${effUserAv ? '' : 'U'}</div>
                  <span style="font-size: 12.5px; color: #e2e8f0; font-weight: 500;">User</span>
                </div>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <label class="agy-st-btn" style="padding: 4px 9px; font-size: 11.5px; cursor: pointer;">Đổi <input id="agy-user-av-upload" type="file" accept="image/*" style="display: none;" /></label>
                  <button id="agy-user-av-clear" class="agy-st-btn" type="button" style="padding: 4px 8px; font-size: 11.5px; color: #94a3b8;">Gỡ</button>
                </div>
              </div>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);">
                <div style="display: flex; align-items: center; gap: 9px;">
                  <div id="agy-agent-av-preview" style="width: 32px; height: 32px; border-radius: ${st.avatarRadius}%; border: 1.5px solid ${mainTheme.secondary || accent}; background: rgba(255,255,255,0.06) ${effAgentAv ? `url('${effAgentAv}') center/cover no-repeat` : ''}; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #a1a1aa;">${effAgentAv ? '' : 'AI'}</div>
                  <span style="font-size: 12.5px; color: #e2e8f0; font-weight: 500;">Agent</span>
                </div>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <label class="agy-st-btn" style="padding: 4px 9px; font-size: 11.5px; cursor: pointer;">Đổi <input id="agy-agent-av-upload" type="file" accept="image/*" style="display: none;" /></label>
                  <button id="agy-agent-av-clear" class="agy-st-btn" type="button" style="padding: 4px 8px; font-size: 11.5px; color: #94a3b8;">Gỡ</button>
                </div>
              </div>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);">
                <span style="font-size: 12px; color: #94a3b8;">Kích thước</span>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <input id="agy-av-size" type="range" min="22" max="52" value="${st.avatarSize}" style="width: 96px; cursor: pointer; height: 5px;" />
                  <span id="agy-av-size-val" style="min-width: 34px; text-align: right; font-size: 12px; color: #e2e8f0;">${st.avatarSize}px</span>
                </div>
              </div>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);">
                <span style="font-size: 12px; color: #94a3b8;">Độ bo góc</span>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <input id="agy-av-rad" type="range" min="0" max="50" value="${st.avatarRadius}" style="width: 96px; cursor: pointer; height: 5px;" />
                  <span id="agy-av-rad-val" style="min-width: 34px; text-align: right; font-size: 12px; color: #e2e8f0;">${st.avatarRadius}%</span>
                </div>
              </div>
            </div>
            <div id="agy-import-box" style="display: none; flex-direction: column; gap: 8px; padding-top: 12px;">
              <textarea id="agy-import-text" rows="3" placeholder='Dán JSON theme config tại đây...' style="width: 100%; box-sizing: border-box; background: rgba(0,0,0,0.32); color: #f4f4f5; border: 1px solid rgba(255,255,255,0.14); border-radius: 10px; padding: 8px 10px; font-family: monospace; font-size: 12px; resize: vertical;"></textarea>
              <div style="display: flex; justify-content: flex-end; align-items: center; gap: 8px;">
                <span id="agy-import-msg" style="font-size: 12px; color: #fca5a5;"></span>
                <button id="agy-import-apply" class="agy-st-btn agy-st-btn-primary" type="button">Apply JSON</button>
              </div>
            </div>
          </div>

          <div style="margin-bottom: 18px;">
            <div style="font-size: 14.5px; font-weight: 650; color: #f8fafc; margin-bottom: 10px;">User Chat Bubble</div>
            <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;">
              ${THEME_KEYS.map(name => {
                const th = THEMES[name];
                const isSelected = name === st.bubbleName;
                const stickerTop = th.isOrnament ? Math.round((th.stickerTop || 0) * 0.85) : Math.round((th.stickerTop || 0) * 0.74);
                const stickerW = Math.round((th.stickerW || 0) * 0.78);
                const stickerH = th.isOrnament ? Math.round((th.stickerH || 0) * 0.8) : Math.round((th.stickerH || 0) * 0.78);
                const bubbleIdx = THEME_KEYS.indexOf(name);
                const dynBubbleAnim = st.themeMode === 'dynamic'
                  ? `animation: agyPreviewCardPulse 4s ease-in-out infinite; animation-delay: ${(bubbleIdx % 4) * 0.55}s;`
                  : 'animation: none;';
                return `
                  <div class="agy-bubble-card ${isSelected ? 'is-selected' : ''}" data-name="${escHtml(name)}" style="padding: 18px 14px 12px 14px; display: flex; flex-direction: column; justify-content: space-between; min-height: 104px; ${dynBubbleAnim}">
                    <div style="display: flex; justify-content: center; align-items: center; width: 100%; height: 48px; margin-bottom: 8px;">
                      <div style="position: relative; width: 188px; height: 40px; padding: 1.2px; border-radius: ${th.isScroll ? '6px' : '12px'}; background: ${th.frameBg};">
                        <div style="position: relative; width: 100%; height: 100%; background: ${th.bg}; border: ${th.innerBorder || '1px solid ' + th.borderColor}; border-radius: ${th.isScroll ? '4px' : '11px'}; display: flex; align-items: center; padding: 0 14px;">
                          ${th.sticker ? `<div style="position: absolute; top: ${stickerTop}px; right: 8px; width: ${stickerW}px; height: ${stickerH}px; background-image: url('${sanitizeCssUrl(resolveMediaUrl(th.sticker))}'); background-size: contain; background-position: ${th.isOrnament ? 'center' : 'bottom center'}; background-repeat: no-repeat; pointer-events: none;"></div>` : ''}
                          <span style="font-size: 13px; font-weight: 500; color: ${th.textColor};">Hello ✨</span>
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                      <span style="font-size: 13px; font-weight: 600; color: #e2e8f0;">${escHtml(name)}</span>
                      <div class="agy-card-check-slot">${isSelected ? CHECK_SVG : ''}</div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div>
            <div style="font-size: 14.5px; font-weight: 650; color: #f8fafc; margin-bottom: 10px;">Composer Style</div>
            <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px;">
              ${Object.entries(INPUT_STYLES).map(([key, item]) => {
                const isSelected = key === st.inputStyle;
                const activeBubbleTh = THEMES[st.bubbleName] || mainTheme;
                const previewInnerBg = key === 'glass' ? (activeBubbleTh.inputGlassBg || 'rgba(20, 15, 13, 0.45)') : (activeBubbleTh.inputCardBg || 'rgba(26, 18, 15, 0.92)');
                return `
                  <div class="agy-input-card ${isSelected ? 'is-selected' : ''}" data-style="${key}" style="padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;">
                    <div class="agy-input-preview-outer" style="position: relative; padding: 1.5px; border-radius: 10px; background: ${key === 'double_gold' ? 'linear-gradient(135deg, #f59e0b, #fbbf24)' : activeBubbleTh.frameBg};">
                      <div class="agy-input-preview-inner" style="background: ${previewInnerBg}; border-radius: 9px; padding: 8px 12px; font-size: 12px; color: #a1a1aa; display: flex; justify-content: space-between; align-items: center;">
                        <span>Ask anything...</span>
                        <span class="agy-input-preview-turbo" style="color: ${activeBubbleTh.primary}; font-size: 11px; font-weight: 600;">Send →</span>
                      </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                      <div>
                        <div style="font-size: 13px; font-weight: 600; color: #e2e8f0;">${item.label}</div>
                        <div style="font-size: 11px; color: #94a3b8;">${item.desc}</div>
                      </div>
                      <div class="agy-card-check-slot">${isSelected ? CHECK_SVG : ''}</div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </section>

        <section data-studio-panel="settings" style="display: ${activeTab === 'settings' ? 'block' : 'none'};">
          <div class="agy-st-glass-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;">
              <div>
                <div style="font-size: 15px; font-weight: 650; color: #f8fafc;">HuggingFace Key (HF_TOKEN) &amp; Cloud Wan 2.2 14B</div>
                <div style="font-size: 12px; color: #94a3b8;">Cấu hình token để mở rộng hạn mức ZeroGPU khi render video AI 4K trên Cloud.</div>
              </div>
              <button id="agy-hf-status-refresh-btn" class="agy-st-btn" type="button">${STUDIO_ICONS.restore} Kiểm tra lại</button>
            </div>
            <div id="agy-hf-status-badge" style="font-size: 12.5px; color: #cbd5e1; padding: 9px 12px; border-radius: 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.10); margin-bottom: 12px;">
              Đang kiểm tra trạng thái HF_TOKEN…
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
              <input id="agy-hf-token-input" type="password" placeholder="Nhập HF_TOKEN (vd: hf_xxxxxxxxxxxxxxxxxxxx)" autocomplete="off" style="flex: 1; min-width: 240px; height: 36px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.16); background: rgba(6,9,16,0.68); color: #f8fafc; font-size: 12.5px; padding: 0 12px; outline: none; font-family: monospace;" />
              <button id="agy-hf-token-save-btn" class="agy-st-btn agy-st-btn-primary" type="button">Lưu &amp; Kiểm tra</button>
              <button id="agy-hf-token-clear-btn" class="agy-st-btn agy-st-btn-danger" type="button">Xóa Key</button>
            </div>
            <div style="font-size: 11.5px; color: #94a3b8; line-height: 1.55;">
              • <strong>Free HF_TOKEN</strong>: ~<strong>5 phút/ngày</strong> ZeroGPU (300s, reset sau 24h; hỗ trợ <code>HF_TOKEN_1..5</code> trong <code>.env</code>).<br/>
              • <strong>HF PRO</strong>: ~<strong>40 phút/ngày</strong> ZeroGPU + ưu tiên hàng đợi.
            </div>
          </div>

          <div class="agy-st-glass-card">
            <div style="font-size: 15px; font-weight: 650; color: #f8fafc; margin-bottom: 6px;">Cơ chế Miễn phí Tích hợp (Khi chưa có HF Key)</div>
            <div style="font-size: 12.5px; color: #cbd5e1; line-height: 1.65;">
              • <strong>ZeroGPU ẩn danh (~2 phút/ngày)</strong>: Khi chưa cấu hình <code>HF_TOKEN</code>, pipeline tự động dùng hạn mức ZeroGPU ẩn danh miễn phí để chạy <strong>Cloud Wan 2.2 14B</strong> (qua các mirror <code>Saravutw/WAN2.2_I2V_LIGHTNING_4-8step_custom</code> &amp; <code>multimodalart/wan-2-2-first-last-frame</code>, dự phòng <code>alexnasa/ltx-2-TURBO</code>).<br/>
              • <strong>Tùy chọn Local / Three.js Fallback</strong>: Hỗ trợ chạy <strong>Local Wan 2.2 5B</strong> hoặc <strong>Three.js 2.5D</strong> khi được chỉ định rõ trong pipeline (<code>--provider local-wan22</code> / <code>--provider threejs</code>).
            </div>
          </div>
        </section>
      </div>
    `;
    const newScrollEl = container.querySelector('#agy-theme-scroll-container');
    if (newScrollEl && prevScrollTop > 0) newScrollEl.scrollTop = prevScrollTop;
    const curBackdrop = document.getElementById('agy-custom-theme-modal-backdrop');
    if (curBackdrop && typeof curBackdrop._applyStudioTabUi === 'function') {
      curBackdrop._applyStudioTabUi(activeTab);
    }
    syncStudioAccentVars(mainTheme, st);

    function updateInputPreviews(bName) {
      const activeTh = THEMES[bName] || THEMES[getDefaultThemeKey()] || {};
      container.querySelectorAll('.agy-input-card').forEach(card => {
        const key = card.dataset.style;
        const outer = card.querySelector('.agy-input-preview-outer');
        if (outer) {
          outer.style.background = key === 'double_gold'
            ? 'linear-gradient(135deg, #f59e0b, #fbbf24)'
            : activeTh.frameBg;
        }
        const inner = card.querySelector('.agy-input-preview-inner');
        if (inner) {
          inner.style.background = key === 'glass'
            ? (activeTh.inputGlassBg || 'rgba(20, 15, 13, 0.45)')
            : (activeTh.inputCardBg || 'rgba(26, 18, 15, 0.92)');
        }
        const sticker = card.querySelector('.agy-input-preview-sticker');
        if (sticker) {
          if (key !== 'minimal' && activeTh.sticker) {
            sticker.style.display = 'block';
            sticker.style.backgroundImage = `url('${sanitizeCssUrl(resolveMediaUrl(activeTh.sticker))}')`;
            if (activeTh.isOrnament) {
              sticker.style.top = '-12px';
              sticker.style.width = '72px';
              sticker.style.height = '22px';
              sticker.style.backgroundPosition = 'center';
            } else {
              sticker.style.top = '-22px';
              sticker.style.width = '32px';
              sticker.style.height = '28px';
              sticker.style.backgroundPosition = 'bottom center';
            }
          } else {
            sticker.style.display = 'none';
          }
        }
        const turbo = card.querySelector('.agy-input-preview-turbo');
        if (turbo) {
          turbo.style.color = activeTh.primary;
        }
      });
    }

    const aiDrop = container.querySelector('#agy-studio-ai-drop');
    const aiInput = container.querySelector('#agy-studio-ai-file');
    const aiUploadBtn = container.querySelector('#agy-studio-ai-upload-btn');
    const aiRefineBtn = container.querySelector('#agy-studio-refine-btn');
    const aiPromptEl = container.querySelector('#agy-studio-ai-prompt');
    const modalBackdrop = document.getElementById('agy-custom-theme-modal-backdrop');
    if (aiPromptEl) {
      aiPromptEl.addEventListener('click', (e) => e.stopPropagation());
      aiPromptEl.addEventListener('keydown', (e) => e.stopPropagation());
      aiPromptEl.addEventListener('input', () => {
        window.__AGY_STUDIO_AI_PROMPT__ = aiPromptEl.value;
      });
    }
    const readStudioPrompt = () => (aiPromptEl ? aiPromptEl.value : (window.__AGY_STUDIO_AI_PROMPT__ || '')).trim();
    const runWithStatus = async (initialMsg, worker) => {
      if (modalBackdrop && modalBackdrop._aiTimer) { clearInterval(modalBackdrop._aiTimer); modalBackdrop._aiTimer = null; }
      const started = Date.now();
      let baseMsg = initialMsg;
      const paint = () => {
        const s0 = container.querySelector('#agy-studio-ai-status');
        if (s0) {
          s0.style.display = 'block';
          s0.innerHTML = `⏳ ${escHtml(baseMsg)} (${Math.floor((Date.now() - started) / 1000)}s)`;
        }
      };
      paint();
      if (modalBackdrop) modalBackdrop._aiTimer = setInterval(paint, 1000);
      try {
        const r = await worker((m) => { baseMsg = m; paint(); });
        if (modalBackdrop && modalBackdrop._aiTimer) { clearInterval(modalBackdrop._aiTimer); modalBackdrop._aiTimer = null; }
        const sw = (c) => `<span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:${toHex(c)};border:1px solid rgba(255,255,255,0.3);vertical-align:middle;"></span>`;
        const okHtml = `<div style="display:flex;align-items:center;gap:10px;padding-top:6px;"><img src="${r.wallpaper}" style="width:64px;height:40px;object-fit:cover;border-radius:6px;"><div>✅ Đã tạo &amp; áp dụng <b>${escHtml(r.name)}</b> (${r.ai ? 'AI design' : 'Auto palette'}) ${sw(r.pal.primary)} ${sw(r.pal.secondary)}${r.aiNote ? `<div style="opacity:0.8;margin-top:2px;">⚠️ ${escHtml(r.aiNote)}</div>` : ''}</div></div>`;
        renderThemePanels(container, okHtml);
      } catch (err) {
        if (modalBackdrop && modalBackdrop._aiTimer) { clearInterval(modalBackdrop._aiTimer); modalBackdrop._aiTimer = null; }
        const s1 = container.querySelector('#agy-studio-ai-status');
        if (s1) {
          s1.style.display = 'block';
          s1.innerHTML = `⚠️ ${escHtml(err.message || err)}`;
        }
      }
    };
    const handleAiFile = (file) => file && runWithStatus('Đang chuẩn bị ảnh…', (onStat) => createThemeFromImageFile(file, onStat, { userPrompt: readStudioPrompt() }));
    const handleAiRefine = (targetName) => {
      const tName = targetName || getState().themeName;
      return runWithStatus(`Đang chau chuốt "${tName}" với AGY…`, (onStat) => refineThemeWithAi(tName, readStudioPrompt(), onStat));
    };
    if (modalBackdrop) modalBackdrop._handleAiFile = handleAiFile;
    if (aiUploadBtn && aiInput) {
      aiUploadBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); aiInput.click(); });
    }
    if (aiRefineBtn) {
      aiRefineBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); handleAiRefine(getState().themeName); });
    }
    if (aiDrop && aiInput) {
      aiDrop.addEventListener('click', (e) => {
        if (e.target !== aiInput && !e.target.closest('button, textarea, input')) aiInput.click();
      });
      aiDrop.addEventListener('dragover', (e) => { e.preventDefault(); aiDrop.style.background = 'rgba(255, 255, 255, 0.08)'; });
      aiDrop.addEventListener('dragleave', () => { aiDrop.style.background = 'rgba(255, 255, 255, 0.032)'; });
      aiDrop.addEventListener('drop', (e) => {
        e.preventDefault();
        aiDrop.style.background = 'rgba(255, 255, 255, 0.032)';
        handleAiFile(e.dataTransfer.files && e.dataTransfer.files[0]);
      });
      aiInput.addEventListener('change', () => handleAiFile(aiInput.files && aiInput.files[0]));
    }

    const slider = container.querySelector('#agy-dim-slider');
    const valLabel = container.querySelector('#agy-dim-val');
    slider.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      valLabel.textContent = v + '%';
      applyTheme({ dimming: v });
    });

    const wpToggle = container.querySelector('#agy-wp-toggle');
    wpToggle.addEventListener('change', (e) => {
      applyTheme({ wpEnabled: e.target.checked });
    });

    const sketchRevealToggle = container.querySelector('#agy-sketch-reveal-toggle');
    if (sketchRevealToggle) {
      sketchRevealToggle.addEventListener('change', (e) => {
        applyTheme({ sketchReveal: e.target.checked });
      });
    }

    const wpModeBtn = container.querySelector('#agy-wp-mode-btn');
    if (wpModeBtn) {
      wpModeBtn.addEventListener('click', () => {
        const cur = getState();
        const nextMode = cur.wpMode === 'video' ? 'image' : 'video';
        applyTheme({ wpMode: nextMode });
        wpModeBtn.innerHTML = nextMode === 'video'
          ? `${STUDIO_ICONS.video} Chế độ Video`
          : `${STUDIO_ICONS.image} Chế độ Ảnh`;
      });
    }

    const clearCustomMediaBtn = container.querySelector('#agy-clear-custom-media-btn');
    if (clearCustomMediaBtn) {
      clearCustomMediaBtn.addEventListener('click', () => {
        const cur = getState();
        const th = THEMES[cur.themeName] || THEMES[getDefaultThemeKey()] || {};
        const nextMode = (th.wallpaperVideo || th.videoUrl) ? 'video' : 'image';
        applyTheme({ customWp: '', customVideo: '', wpMode: nextMode });
        renderThemePanels(container);
      });
    }

    const compSwitches = [
      ['#agy-comp-pet-switch', 'petEnabled'],
      ['#agy-comp-dock-switch', 'petChatDocked'],
      ['#agy-comp-intro-switch', 'introEnabled'],
      ['#agy-comp-voice-switch', 'voiceEnabled']
    ];
    compSwitches.forEach(([sel, key]) => {
      const el = container.querySelector(sel);
      if (el && modalBackdrop && typeof modalBackdrop._toggleStudioFlag === 'function') {
        el.addEventListener('click', () => modalBackdrop._toggleStudioFlag(key, key === 'voiceEnabled' ? 'Voice feedback enabled.' : ''));
      }
    });
    const compIntroBtn = container.querySelector('#agy-comp-preview-intro-btn');
    if (compIntroBtn && modalBackdrop && typeof modalBackdrop._triggerIntroPreview === 'function') {
      compIntroBtn.addEventListener('click', modalBackdrop._triggerIntroPreview);
    }
    const compBootBtn = container.querySelector('#agy-comp-boot-hud-btn');
    if (compBootBtn && modalBackdrop && typeof modalBackdrop._triggerBootHud === 'function') {
      compBootBtn.addEventListener('click', modalBackdrop._triggerBootHud);
    }

    const wpUpload = container.querySelector('#agy-wp-upload');
    wpUpload.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        applyTheme({ customWp: reader.result, wpEnabled: true, wpMode: 'image' });
        renderThemePanels(container);
      };
      reader.readAsDataURL(file);
    });

    const videoUpload = container.querySelector('#agy-video-upload');
    if (videoUpload) {
      videoUpload.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const base = (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
          ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
          : MEDIA_BASE;
        try {
          const resp = await fetch(`${base}/upload?kind=video&name=${encodeURIComponent(file.name)}`, {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'video/mp4' },
            body: file
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data && data.url) {
              const savedVideos = upsertSavedMedia('video', { url: data.url, name: file.name, addedAt: Date.now() });
              applyTheme({ customVideo: data.url, savedVideos, wpEnabled: true, wpMode: 'video', themeMode: 'dynamic' });
              renderThemePanels(container);
              return;
            }
          }
        } catch (err) {}
      });
    }

    const taskVoiceToggle = container.querySelector('#agy-task-voice-toggle');
    if (taskVoiceToggle) {
      taskVoiceToggle.addEventListener('change', (e) => {
        applyTheme({ taskVoiceEnabled: e.target.checked });
      });
    }
    const taskVoiceVol = container.querySelector('#agy-task-voice-vol');
    const taskVoiceVolVal = container.querySelector('#agy-task-voice-vol-val');
    if (taskVoiceVol) {
      taskVoiceVol.addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10);
        if (taskVoiceVolVal) taskVoiceVolVal.textContent = v + '%';
        applyTheme({ taskVoiceVol: v });
      });
    }
    const syncPetVoiceToggle = container.querySelector('#agy-sync-pet-voice-toggle');
    if (syncPetVoiceToggle) {
      syncPetVoiceToggle.addEventListener('change', (e) => {
        applyTheme({ syncPetVoice: e.target.checked });
      });
    }
    const petVoicePitch = container.querySelector('#agy-pet-voice-pitch');
    const petVoicePitchVal = container.querySelector('#agy-pet-voice-pitch-val');
    const petVoiceRate = container.querySelector('#agy-pet-voice-rate');
    const petVoiceRateVal = container.querySelector('#agy-pet-voice-rate-val');
    if (petVoicePitch) {
      petVoicePitch.addEventListener('input', () => {
        window.__AGY_PET_VOICE_PITCH__ = Number(petVoicePitch.value);
        if (petVoicePitchVal) petVoicePitchVal.textContent = `${petVoicePitch.value > 0 ? '+' : ''}${petVoicePitch.value}Hz`;
      });
    }
    if (petVoiceRate) {
      petVoiceRate.addEventListener('input', () => {
        window.__AGY_PET_VOICE_RATE__ = Number(petVoiceRate.value);
        if (petVoiceRateVal) petVoiceRateVal.textContent = `${petVoiceRate.value > 0 ? '+' : ''}${petVoiceRate.value}%`;
      });
    }
    const petVoiceLines = container.querySelector('#agy-pet-voice-lines');
    if (petVoiceLines) {
      petVoiceLines.addEventListener('input', () => { window.__AGY_PET_VOICE_DRAFT__ = petVoiceLines.value; });
    }
    container.querySelectorAll('.agy-pet-voice-del-one').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx, 10);
        const stCur = getState();
        const thCur = THEMES[stCur.themeName] || {};
        const curClips = [...getActivePetVoices(stCur)];
        if (idx >= 0 && idx < curClips.length) {
          curClips.splice(idx, 1);
          const nextOv = { ...(stCur.petVoiceOverrides || {}) };
          nextOv[stCur.themeName] = { clips: curClips, style: thCur.petVoiceStyle || 'auto' };
          thCur.petVoices = curClips;
          applyTheme({ petVoiceOverrides: nextOv });
          renderThemePanels(container);
        }
      });
    });
    const petVoiceGenBtn = container.querySelector('#agy-pet-voice-gen-btn');
    const petVoiceStatus = container.querySelector('#agy-pet-voice-gen-status');
    const petVoiceStyleEl = container.querySelector('#agy-pet-voice-style');
    if (petVoiceGenBtn) {
      petVoiceGenBtn.addEventListener('click', async () => {
        const stCur = getState();
        const thCur = THEMES[stCur.themeName] || {};
        const petNm = (thCur.petDirective && thCur.petDirective.petName) || stCur.themeName || 'Pet';
        const linesRaw = petVoiceLines ? petVoiceLines.value.trim() : '';
        if (petVoiceStatus) petVoiceStatus.textContent = `⏳ Đang tạo giọng neural đồng bộ với ${petNm}…`;
        petVoiceGenBtn.disabled = true;
        try {
          const gen = await requestPetVoiceGeneration({
            petId: thCur.petId || stCur.themeName,
            petName: petNm,
            themeName: stCur.themeName,
            workIdentity: thCur.workIdentity,
            petDirective: thCur.petDirective,
            voiceLines: linesRaw,
            voiceStyle: petVoiceStyleEl ? petVoiceStyleEl.value : 'auto',
            pitchHz: window.__AGY_PET_VOICE_PITCH__,
            ratePct: window.__AGY_PET_VOICE_RATE__,
          });
          const existing = getActivePetVoices(stCur);
          const merged = linesRaw
            ? [...gen.clips, ...existing.filter((x) => !gen.clips.some((g) => g.url === x.url))].slice(0, 12)
            : gen.clips;
          const nextOv = { ...(stCur.petVoiceOverrides || {}) };
          nextOv[stCur.themeName] = { clips: merged, style: gen.style || 'auto' };
          thCur.petVoices = merged;
          thCur.petVoiceStyle = gen.style || 'auto';
          if (!BUILTIN_KEYS.has(stCur.themeName)) {
            const allCustom = loadCustomThemes();
            if (allCustom[stCur.themeName]) {
              allCustom[stCur.themeName].petVoices = merged;
              allCustom[stCur.themeName].petVoiceStyle = gen.style || 'auto';
              persistCustomThemes(allCustom);
            }
          }
          applyTheme({ petVoiceOverrides: nextOv, taskVoiceEnabled: true, syncPetVoice: true });
          window.__AGY_PET_VOICE_DRAFT__ = '';
          if (gen.clips && gen.clips[0]) {
            playOneShotTaskAudio(gen.clips[0].url, stCur.taskVoiceVol);
          }
          renderThemePanels(container);
        } catch (err) {
          petVoiceGenBtn.disabled = false;
          if (petVoiceStatus) petVoiceStatus.textContent = `⚠️ ${err.message || err}`;
        }
      });
    }

    const taskVoiceTest = container.querySelector('#agy-task-voice-test');
    if (taskVoiceTest) {
      taskVoiceTest.addEventListener('click', () => playRandomTaskVoice(true));
    }
    container.querySelectorAll('.agy-task-voice-play-one').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stCur = getState();
        playOneShotTaskAudio(btn.dataset.url, stCur.taskVoiceVol);
      });
    });
    const taskVoiceUpload = container.querySelector('#agy-task-voice-upload');
    if (taskVoiceUpload) {
      taskVoiceUpload.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const base = (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
          ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
          : MEDIA_BASE;
        try {
          const resp = await fetch(`${base}/upload?kind=audio&name=${encodeURIComponent(file.name)}`, {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'audio/mpeg' },
            body: file
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data && data.url) {
              const taskVoices = upsertSavedMedia('audio', { url: data.url, name: file.name, addedAt: Date.now() });
              applyTheme({ taskVoices, taskVoiceEnabled: true });
              renderThemePanels(container);
              return;
            }
          }
        } catch (err) {}
      });
    }
    const tawaGreetingToggle = container.querySelector('#agy-tawa-greeting-toggle');
    if (tawaGreetingToggle) {
      tawaGreetingToggle.addEventListener('change', (e) => {
        applyTheme({ tawaGreeting: e.target.checked });
      });
    }
    const customGreetingsSave = container.querySelector('#agy-custom-greetings-save');
    const customGreetingsInput = container.querySelector('#agy-custom-greetings-input');
    if (customGreetingsSave && customGreetingsInput) {
      customGreetingsSave.addEventListener('click', () => {
        const lines = normalizeGreetingLines(String(customGreetingsInput.value || '').split(/\r?\n/));
        window.__AGY_GREETING_NEED_FRESH__ = true;
        applyTheme({ customGreetings: lines, tawaGreeting: true });
        if (tawaGreetingToggle) tawaGreetingToggle.checked = true;
      });
    }

    const userAvUpload = container.querySelector('#agy-user-av-upload');
    const userAvPreview = container.querySelector('#agy-user-av-preview');
    const userAvClear = container.querySelector('#agy-user-av-clear');
    const agentAvUpload = container.querySelector('#agy-agent-av-upload');
    const agentAvPreview = container.querySelector('#agy-agent-av-preview');
    const agentAvClear = container.querySelector('#agy-agent-av-clear');

    function syncAvPreview(el, url, fallbackText) {
      if (!el) return;
      if (url) {
        el.style.backgroundImage = `url("${url}")`;
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
        el.textContent = '';
      } else {
        el.style.backgroundImage = 'none';
        el.textContent = fallbackText;
      }
    }

    if (userAvUpload) {
      userAvUpload.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        compressAvatarFile(file, (dataUrl) => {
          applyTheme({ userAvatar: dataUrl });
          syncAvPreview(userAvPreview, dataUrl, 'U');
        });
      });
    }
    if (userAvClear) {
      userAvClear.addEventListener('click', () => {
        applyTheme({ userAvatar: 'none' });
        syncAvPreview(userAvPreview, '', 'U');
      });
    }
    if (agentAvUpload) {
      agentAvUpload.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        compressAvatarFile(file, (dataUrl) => {
          applyTheme({ agentAvatar: dataUrl });
          syncAvPreview(agentAvPreview, dataUrl, 'AI');
        });
      });
    }
    if (agentAvClear) {
      agentAvClear.addEventListener('click', () => {
        applyTheme({ agentAvatar: 'none' });
        syncAvPreview(agentAvPreview, '', 'AI');
      });
    }

    const blurSlider = container.querySelector('#agy-blur-slider');
    const blurLabel = container.querySelector('#agy-blur-val');
    if (blurSlider) {
      blurSlider.addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10);
        if (blurLabel) blurLabel.textContent = v + 'px';
        applyTheme({ glassBlur: v });
      });
    }

    const avSizeSlider = container.querySelector('#agy-av-size');
    const avSizeVal = container.querySelector('#agy-av-size-val');
    if (avSizeSlider) {
      avSizeSlider.addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10);
        if (avSizeVal) avSizeVal.textContent = v + 'px';
        applyTheme({ avatarSize: v });
      });
    }

    const avRadSlider = container.querySelector('#agy-av-rad');
    const avRadVal = container.querySelector('#agy-av-rad-val');
    if (avRadSlider) {
      avRadSlider.addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10);
        if (avRadVal) avRadVal.textContent = v + '%';
        if (userAvPreview) userAvPreview.style.borderRadius = v + '%';
        if (agentAvPreview) agentAvPreview.style.borderRadius = v + '%';
        applyTheme({ avatarRadius: v });
      });
    }

    const exportBtn = container.querySelector('#agy-export-btn');
    const importToggle = container.querySelector('#agy-import-toggle');
    const importBox = container.querySelector('#agy-import-box');
    const importText = container.querySelector('#agy-import-text');
    const importApply = container.querySelector('#agy-import-apply');
    const importMsg = container.querySelector('#agy-import-msg');

    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const json = JSON.stringify(getState(), null, 2);
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(json).then(() => {
            exportBtn.textContent = 'Copied ✓';
            setTimeout(() => { exportBtn.textContent = 'Export JSON'; }, 1500);
          }).catch(() => {
            if (importBox && importText) {
              importBox.style.display = 'flex';
              importText.value = json;
              importText.select();
            }
          });
        } else if (importBox && importText) {
          importBox.style.display = 'flex';
          importText.value = json;
          importText.select();
        }
      });
    }
    if (importToggle && importBox) {
      importToggle.addEventListener('click', () => {
        importBox.style.display = importBox.style.display === 'none' ? 'flex' : 'none';
        if (importMsg) importMsg.textContent = '';
      });
    }
    if (importApply && importText) {
      importApply.addEventListener('click', () => {
        try {
          const parsed = JSON.parse(importText.value.trim());
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('Config must be a JSON object');
          }
          const allowed = {};
          const keys = ['themeName', 'bubbleName', 'inputStyle', 'dimming', 'wpEnabled', 'customWp', 'userAvatar', 'agentAvatar', 'glassBlur', 'avatarSize', 'avatarRadius', 'themeMode', 'soundMuted', 'soundVolume', 'voiceEnabled', 'introEnabled', 'petEnabled', 'petChatDocked'];
          keys.forEach((k) => {
            if (parsed[k] !== undefined) allowed[k] = parsed[k];
          });
          applyTheme(allowed);
          renderThemePanels(container);
        } catch (err) {
          if (importMsg) importMsg.textContent = 'Invalid JSON: ' + err.message;
        }
      });
    }

    const syncCardSelection = (selector, attr, activeVal) => {
      container.querySelectorAll(selector).forEach((el) => {
        const isSel = el.dataset[attr] === activeVal;
        el.classList.toggle('is-selected', isSel);
        const slot = el.querySelector('.agy-card-check-slot');
        if (slot) slot.innerHTML = isSel ? CHECK_SVG : '';
      });
    };

    const resetBtn = container.querySelector('#agy-reset-btn');
    resetBtn.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_CUSTOM_WP);
      localStorage.removeItem(STORAGE_USER_AVATAR);
      localStorage.removeItem(STORAGE_AGENT_AVATAR);
      localStorage.removeItem(STORAGE_GLASS_BLUR);
      localStorage.removeItem(STORAGE_AVATAR_SIZE);
      localStorage.removeItem(STORAGE_AVATAR_RADIUS);
      localStorage.removeItem(STORAGE_THEME);
      localStorage.removeItem(STORAGE_BUBBLE);
      localStorage.removeItem(STORAGE_INPUT);
      localStorage.removeItem(STORAGE_DIMMING);
      localStorage.removeItem(STORAGE_WP_ENABLED);
      localStorage.removeItem(STORAGE_THEME_MODE);
      localStorage.removeItem(STORAGE_SOUND_MUTED);
      localStorage.removeItem(STORAGE_SOUND_VOLUME);
      localStorage.removeItem(STORAGE_VOICE_ENABLED);
      localStorage.removeItem(STORAGE_INTRO_ENABLED);
      localStorage.removeItem(STORAGE_PET_CHAT_DOCK);
      const resetDefKey = getDefaultThemeKey();
      applyTheme({
        themeName: resetDefKey,
        bubbleName: resetDefKey,
        inputStyle: 'sync',
        dimming: 69,
        wpEnabled: true,
        customWp: '',
        userAvatar: '',
        agentAvatar: '',
        glassBlur: 3,
        avatarSize: 32,
        avatarRadius: 50,
        themeMode: 'dynamic',
        voiceEnabled: true,
        introEnabled: true,
        petEnabled: true,
        petChatDocked: true
      });
      renderThemePanels(container);
    });

    const clearCustomBtn = container.querySelector('#agy-clear-custom-btn');
    if (clearCustomBtn) {
      clearCustomBtn.addEventListener('click', () => {
        if (clearAllCustomThemes()) openCustomThemeModal();
      });
    }

    const restoreBuiltinsBtn = container.querySelector('#agy-restore-builtins-btn');
    if (restoreBuiltinsBtn) {
      restoreBuiltinsBtn.addEventListener('click', () => {
        restoreBuiltinThemes();
        openCustomThemeModal();
      });
    }

    container.querySelectorAll('.agy-refine-preset-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const name = btn.dataset.refinePreset;
        if (name) handleAiRefine(name);
      });
    });

    container.querySelectorAll('.agy-delete-preset-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const name = btn.dataset.delPreset;
        if (name && deletePreset(name)) {
          openCustomThemeModal();
        }
      });
    });

    container.querySelectorAll('.agy-perm-delete-preset-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const name = btn.dataset.permDelPreset;
        if (!name || THEME_KEYS.length <= 1) return;
        if (btn.dataset.confirm !== '1') {
          btn.dataset.confirm = '1';
          btn.textContent = 'Xóa?';
          btn.title = `Nhấn lần nữa để xóa hoàn toàn "${name}"`;
          setTimeout(() => {
            if (btn.isConnected && btn.dataset.confirm === '1' && !btn.disabled) {
              delete btn.dataset.confirm;
              btn.textContent = '✕';
              btn.title = 'Xóa hoàn toàn khỏi themes.json & xóa file asset';
            }
          }, 4000);
          return;
        }
        btn.disabled = true;
        btn.textContent = '…';
        const base = (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
          ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
          : MEDIA_BASE;
        try {
          const resp = await fetch(`${base}/api/presets/delete-permanent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: name })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            throw new Error(data.error || `HTTP ${resp.status}`);
          }
          delete BUILTIN_THEMES[name];
          BUILTIN_KEYS.delete(name);
          delete THEMES[name];
          const ix = THEME_KEYS.indexOf(name);
          if (ix >= 0) THEME_KEYS.splice(ix, 1);
          const allCustom = loadCustomThemes();
          if (allCustom[name]) {
            delete allCustom[name];
            persistCustomThemes(allCustom);
          }
          const hidden = loadHiddenBuiltins().filter((x) => x !== name);
          persistHiddenBuiltins(hidden);
          const curSt = getState();
          const fallbackTheme = data.activeTheme && THEMES[data.activeTheme]
            ? data.activeTheme
            : (THEMES[curSt.themeName] ? curSt.themeName : THEME_KEYS[0]);
          if (curSt.themeName === name || curSt.bubbleName === name || !THEMES[curSt.themeName]) {
            applyTheme({
              themeName: fallbackTheme,
              bubbleName: THEMES[curSt.bubbleName] ? curSt.bubbleName : fallbackTheme
            });
          }
          openCustomThemeModal();
        } catch (err) {
          btn.disabled = false;
          delete btn.dataset.confirm;
          btn.textContent = '✕';
          const statusEl = container.querySelector('#agy-studio-ai-status');
          if (statusEl) {
            statusEl.style.display = 'block';
            statusEl.innerHTML = `<span style="color:#fca5a5;">⚠️ Xóa hoàn toàn thất bại: ${escHtml(err.message || err)}</span>`;
          }
        }
      });
    });

    const hfStatusBadge = container.querySelector('#agy-hf-status-badge');
    const hfTokenInput = container.querySelector('#agy-hf-token-input');
    const hfSaveBtn = container.querySelector('#agy-hf-token-save-btn');
    const hfClearBtn = container.querySelector('#agy-hf-token-clear-btn');
    const hfRefreshBtn = container.querySelector('#agy-hf-status-refresh-btn');
    const renderHfStatusData = (data) => {
      if (!hfStatusBadge) return;
      if (!data || !data.ok) {
        hfStatusBadge.innerHTML = `<span style="color:#fca5a5;">⚠️ Không kết nối được daemon HF status (${escHtml((data && data.error) || 'offline')}).</span>`;
        return;
      }
      const probe = data.probe || {};
      const runningSpaces = Array.isArray(probe.spaces)
        ? probe.spaces.filter((s) => s && s.stage === 'RUNNING').length
        : 0;
      const totalSpaces = Array.isArray(probe.spaces) ? probe.spaces.length : 0;
      const tokenLine = data.hasToken
        ? `<span style="color:#86efac;font-weight:600;">Đã cấu hình HF_TOKEN: <code>${escHtml(data.maskedToken)}</code></span> (${Number(data.validTokenCount || 0)} key hợp lệ)`
        : `<span style="color:#fde047;font-weight:600;">Chưa cấu hình HF_TOKEN</span> — đang dùng ZeroGPU ẩn danh miễn phí (~2 phút/ngày)`;
      const spaceLine = totalSpaces > 0
        ? ` · Cloud Spaces: <strong>${runningSpaces}/${totalSpaces} RUNNING</strong>`
        : '';
      hfStatusBadge.innerHTML = `${tokenLine}${spaceLine}`;
    };
    const fetchHfStatus = async (endpoint = '/api/hf-status', method = 'GET', payloadObj = null) => {
      const base = (typeof window !== 'undefined' && window.__AGY_MEDIA_BASE_URL__)
        ? String(window.__AGY_MEDIA_BASE_URL__).replace(/\/+$/, '')
        : MEDIA_BASE;
      try {
        const opts = { method };
        if (payloadObj !== null) {
          opts.headers = { 'Content-Type': 'application/json' };
          opts.body = JSON.stringify(payloadObj);
        }
        const r = await fetch(`${base}${endpoint}`, opts);
        const d = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
        renderHfStatusData(d);
      } catch (err) {
        renderHfStatusData({ ok: false, error: err && err.message ? err.message : String(err) });
      }
    };
    if (hfStatusBadge) {
      fetchHfStatus('/api/hf-status', 'GET');
    }
    if (hfRefreshBtn) {
      hfRefreshBtn.addEventListener('click', () => {
        if (hfStatusBadge) hfStatusBadge.textContent = '⏳ Đang kiểm tra lại HF_TOKEN & Cloud Spaces…';
        fetchHfStatus('/api/hf-status', 'GET');
      });
    }
    if (hfSaveBtn && hfTokenInput) {
      hfSaveBtn.addEventListener('click', async () => {
        const tok = hfTokenInput.value.trim();
        hfSaveBtn.disabled = true;
        if (hfStatusBadge) hfStatusBadge.textContent = '⏳ Đang lưu HF_TOKEN vào .env & kiểm tra ZeroGPU…';
        await fetchHfStatus('/api/hf-token', 'POST', { token: tok });
        hfTokenInput.value = '';
        hfSaveBtn.disabled = false;
      });
    }
    if (hfClearBtn) {
      hfClearBtn.addEventListener('click', async () => {
        hfClearBtn.disabled = true;
        if (hfStatusBadge) hfStatusBadge.textContent = '⏳ Đang xóa HF_TOKEN khỏi .env…';
        await fetchHfStatus('/api/hf-token', 'POST', { token: '' });
        if (hfTokenInput) hfTokenInput.value = '';
        hfClearBtn.disabled = false;
      });
    }

    container.querySelectorAll('.agy-preset-card').forEach(card => {
      card.addEventListener('click', () => {
        const name = card.dataset.name;
        const th = THEMES[name] || {};
        const curSt = getState();
        playThemeSelectSound(th.primary, th);
        const nextWpMode = (th.wallpaperVideo || th.videoUrl) ? 'video' : 'image';
        applyTheme({ themeName: name, bubbleName: name, customWp: '', customVideo: '', wpMode: nextWpMode });
        if (wpModeBtn) {
          wpModeBtn.innerHTML = nextWpMode === 'video'
            ? `${STUDIO_ICONS.video} Chế độ Video`
            : `${STUDIO_ICONS.image} Chế độ Ảnh`;
        }
        if (curSt.themeMode !== 'static') {
          const pack = resolveDynamicPack(th);
          if (curSt.introEnabled) {
            showThemeIntro(th, false);
          } else {
            speakThemeVoice(pack.voiceSwitch, pack);
          }
        }
        syncStudioAccentVars(th, getState());
        syncCardSelection('.agy-preset-card', 'name', name);
        syncCardSelection('.agy-bubble-card', 'name', name);
        updateInputPreviews(name);
      });
    });

    container.querySelectorAll('.agy-bubble-card').forEach(card => {
      card.addEventListener('click', () => {
        const name = card.dataset.name;
        playClickSound();
        applyTheme({ bubbleName: name });
        syncCardSelection('.agy-bubble-card', 'name', name);
        updateInputPreviews(name);
      });
    });

    container.querySelectorAll('.agy-input-card').forEach(card => {
      card.addEventListener('click', () => {
        const styleKey = card.dataset.style;
        applyTheme({ inputStyle: styleKey });
        syncCardSelection('.agy-input-card', 'style', styleKey);
      });
    });
  }

  function injectMainSidebarButton() {
    if (document.getElementById('agy-custom-theme-sidebar-btn')) return;

    const sidebar = document.querySelector('.bg-sidebar');
    if (!sidebar) return;

    const spans = Array.from(sidebar.querySelectorAll('span'));
    const customSpan = spans.find(s => s.textContent?.trim() === 'Customizations');
    if (!customSpan) return;

    const row = customSpan.closest('a, button, div[role="button"], .group\\/headerbtn') || customSpan.parentElement;
    if (!row || !row.parentNode) return;

    const btn = document.createElement('button');
    btn.id = 'agy-custom-theme-sidebar-btn';
    btn.type = 'button';
    btn.className = 'w-full flex items-center gap-2.5 px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground rounded-lg transition-colors cursor-pointer select-none';
    btn.style.cssText = 'text-align: left;';
    btn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
      <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Custom theme</span>
    `;

    row.parentNode.insertBefore(btn, row.nextSibling);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      window.__ANTIGRAVITY_OPEN_THEME_MODAL__();
    });
  }

  function injectSettingsModalButton() {
    const modal = document.querySelector('.settings-modal-container');
    if (!modal || document.getElementById('agy-custom-theme-settings-btn')) return;

    const headers = Array.from(modal.querySelectorAll('h2, h3'));
    const appearanceHeader = headers.find(h => h.textContent?.trim() === 'Appearance');
    if (!appearanceHeader) return;

    let targetContainer = appearanceHeader.parentElement;
    while (targetContainer && !targetContainer.className.includes('justify-between') && targetContainer !== modal) {
      targetContainer = targetContainer.parentElement;
    }

    if (!targetContainer || !targetContainer.parentNode) return;

    Array.from(targetContainer.parentNode.children).forEach(child => {
      if (child.id === 'agy-custom-theme-settings-btn') child.remove();
    });

    const btn = document.createElement('button');
    btn.id = 'agy-custom-theme-settings-btn';
    btn.type = 'button';
    btn.className = 'select-none rounded px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer text-white';
    btn.style.cssText = 'background: linear-gradient(135deg, #e08e55 0%, #b45309 100%); border: 1px solid rgba(251, 191, 36, 0.4); box-shadow: 0 2px 10px rgba(224, 142, 85, 0.3); margin-top: 8px; margin-bottom: 8px; display: inline-flex; align-items: center; gap: 6px;';
    btn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
      <span>Open Custom Theme Studio</span>
    `;

    targetContainer.parentNode.insertBefore(btn, targetContainer.nextSibling);

    btn.addEventListener('click', () => {
      window.__ANTIGRAVITY_OPEN_THEME_MODAL__();
    });
  }

  function hookSidebarScroll() {
    if (!window.__AGY_SCROLL_AC__) return;
    const scrollers = document.querySelectorAll('.agy-shell .bg-sidebar .overflow-y-auto');
    scrollers.forEach(sc => {
      if (sc.dataset.agyScrollBound) return;
      sc.dataset.agyScrollBound = '1';
      const sync = () => sc.classList.toggle('agy-scrolled', sc.scrollTop > 2);
      sync();
      sc.addEventListener('scroll', sync, { passive: true, signal: window.__AGY_SCROLL_AC__.signal });
    });
  }

  function syncShellMetrics() {
    const shell = document.querySelector('.agy-shell');
    if (!shell) return;
    const split = shell.querySelector('[data-testid="sidebar-split"]');
    const sidebarPane = split ? split.firstElementChild : null;
    const titleBar = shell.querySelector('[class*="@container/titlebar"]');
    const sw = sidebarPane ? Math.round(sidebarPane.getBoundingClientRect().width) : 0;
    const shellRect = shell.getBoundingClientRect();
    const hdrBottom = titleBar ? Math.round(titleBar.getBoundingClientRect().bottom - shellRect.top) : 35;
    shell.style.setProperty('--agy-sidebar-w', sw + 'px');
    shell.style.setProperty('--agy-hdr-h', hdrBottom + 'px');

    const hasHoleAttr = document.body.getAttribute('data-has-browser-hole') === 'true';
    const holeEl = hasHoleAttr ? shell.querySelector('[data-browser-hole]:not([data-browser-hole="false"])') : null;
    if (holeEl) {
      if (window.__AGY_SHELL_RO__ && window.__AGY_HOLE_EL__ !== holeEl) {
        try { window.__AGY_SHELL_RO__.observe(holeEl); } catch (e) {}
        window.__AGY_HOLE_EL__ = holeEl;
      }
      const hRect = holeEl.getBoundingClientRect();
      if (hRect.width > 1 && hRect.height > 1) {
        const l = Math.max(0, Math.round(hRect.left - shellRect.left));
        const t = Math.max(0, Math.round(hRect.top - shellRect.top));
        const r = Math.max(l, Math.round(hRect.right - shellRect.left));
        const b = Math.max(t, Math.round(hRect.bottom - shellRect.top));
        shell.style.setProperty(
          '--agy-hole-clip',
          `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l}px ${t}px, ${r}px ${t}px, ${r}px ${b}px, ${l}px ${b}px, ${l}px ${t}px)`
        );
        shell.dataset.agyHoleActive = '1';
        delete shell.dataset.agySideGlass;
        return;
      }
    }
    window.__AGY_HOLE_EL__ = null;
    delete shell.dataset.agyHoleActive;
    shell.style.removeProperty('--agy-hole-clip');

    const sideBody = shell.querySelector('[data-side-panel-body="true"]');
    if (sideBody) {
      if (window.__AGY_SHELL_RO__ && window.__AGY_SIDE_EL__ !== sideBody) {
        try { window.__AGY_SHELL_RO__.observe(sideBody); } catch (e) {}
        window.__AGY_SIDE_EL__ = sideBody;
      }
      const sRect = sideBody.getBoundingClientRect();
      const hasContent = sideBody.children.length > 0;
      if (hasContent && sRect.width > 24 && sRect.height > 24 && sRect.left < shellRect.right - 8 && sRect.right > shellRect.left + 8) {
        const sl = Math.max(sw, Math.round(sRect.left - shellRect.left));
        const st = Math.max(hdrBottom, Math.round(sRect.top - shellRect.top));
        const sr = Math.min(Math.round(shellRect.width), Math.max(sl, Math.round(sRect.right - shellRect.left)));
        const sb = Math.min(Math.round(shellRect.height), Math.max(st, Math.round(sRect.bottom - shellRect.top)));
        if (sr - sl > 20 && sb - st > 20) {
          shell.style.setProperty('--agy-side-l', sl + 'px');
          shell.style.setProperty('--agy-side-t', st + 'px');
          shell.style.setProperty('--agy-side-r', sr + 'px');
          shell.style.setProperty('--agy-side-b', sb + 'px');
          shell.dataset.agySideGlass = '1';
          return;
        }
      }
    }
    delete shell.dataset.agySideGlass;
  }

  function hookShellMetrics() {
    const shell = document.querySelector('.agy-shell');
    if (!shell) return;
    if (!shell.dataset.agyTboMounted) {
      shell.dataset.agyTboMounted = '1';
      scheduleTitleBarSync();
    }
    if (!window.__AGY_SHELL_RO__ && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncShellMetrics);
      ro.observe(shell);
      const sidebarPane = shell.querySelector('[data-testid="sidebar-split"]')?.firstElementChild;
      if (sidebarPane) ro.observe(sidebarPane);
      window.__AGY_SHELL_RO__ = ro;
    }
    syncShellMetrics();
  }

  // ---- Image -> theme generator (top bar popup) ----
  const MAX_CUSTOM_THEMES = 8;

  function loadHiddenBuiltins() {
    const raw = localStorage.getItem(STORAGE_HIDDEN_BUILTINS);
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((k) => BUILTIN_KEYS.has(k));
      } catch (e) {}
    }
    const init = (window.__AGY_INITIAL_CONFIG__ && Array.isArray(window.__AGY_INITIAL_CONFIG__.hiddenBuiltins))
      ? window.__AGY_INITIAL_CONFIG__.hiddenBuiltins
      : [];
    return init.filter((k) => BUILTIN_KEYS.has(k));
  }

  function persistHiddenBuiltins(list) {
    const clean = Array.from(new Set(list.filter((k) => BUILTIN_KEYS.has(k))));
    if (window.__AGY_INITIAL_CONFIG__) window.__AGY_INITIAL_CONFIG__.hiddenBuiltins = [...clean];
    try { localStorage.setItem(STORAGE_HIDDEN_BUILTINS, JSON.stringify(clean)); } catch (e) {}
    if (window.agySaveThemeConfig) {
      try { window.agySaveThemeConfig(JSON.stringify({ hiddenBuiltins: clean })); } catch (e) {}
    }
  }

  function loadCustomThemes() {
    const init = (window.__AGY_INITIAL_CONFIG__ && window.__AGY_INITIAL_CONFIG__.customThemes) || null;
    if (init && typeof init === 'object' && !Array.isArray(init)) {
      return { ...init };
    }
    const raw = localStorage.getItem(STORAGE_CUSTOM_THEMES);
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return {};
  }

  function registerCustomThemes() {
    const all = loadCustomThemes();
    Object.keys(all).forEach((name) => {
      if (BUILTIN_KEYS.has(name)) return;
      THEMES[name] = enforceReadableTheme({ ...all[name] });
      if (!THEME_KEYS.includes(name)) THEME_KEYS.push(name);
    });
    const hidden = new Set(loadHiddenBuiltins());
    hidden.forEach((name) => {
      if (!BUILTIN_KEYS.has(name) || THEME_KEYS.length <= 1) return;
      delete THEMES[name];
      const ix = THEME_KEYS.indexOf(name);
      if (ix >= 0) THEME_KEYS.splice(ix, 1);
    });
  }

  function persistCustomThemes(all) {
    if (window.__AGY_INITIAL_CONFIG__) window.__AGY_INITIAL_CONFIG__.customThemes = { ...all };
    try {
      localStorage.setItem(STORAGE_CUSTOM_THEMES, JSON.stringify(all));
    } catch (e) {
      // 4K WebP themes can exceed the 5MB localStorage quota; clear stale localStorage so disk theme_config.json stays authoritative.
      try { localStorage.removeItem(STORAGE_CUSTOM_THEMES); } catch (_) {}
    }
    if (window.agySaveThemeConfig) {
      try { window.agySaveThemeConfig(JSON.stringify({ customThemes: all })); } catch (e) {}
    }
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
    function inGamut(c) {
      const [lr, lg, lb] = oklabToLinearRgb(Lc, c * cosH, c * sinH);
      return lr >= -1e-4 && lr <= 1.0001 && lg >= -1e-4 && lg <= 1.0001 && lb >= -1e-4 && lb <= 1.0001;
    }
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

  function obsidianChromaCapClient(hDeg) {
    const h = ((hDeg % 360) + 360) % 360;
    if (h >= 82 && h <= 138) return { targetC: 0.090, maxC: 0.125 };
    if (h >= 15 && h < 82) return { targetC: 0.115, maxC: 0.155 };
    if (h > 138 && h <= 265) return { targetC: 0.125, maxC: 0.165 };
    return { targetC: 0.130, maxC: 0.175 };
  }

  function buildSafeObsidianRgbClient(targetL, targetC, hDeg) {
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

  function hex2(n) { return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'); }
  function toHex(c) { return '#' + c.map(hex2).join(''); }
  function rgba(c, a) { return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`; }

  function hueDiff(h1, h2) {
    const d = Math.abs((((h1 - h2) % 360) + 360) % 360);
    return Math.min(d, 360 - d);
  }

  function tuneAccentRgbClient(rgb, isLight, minRatio, allowNeutral = false) {
    const raw = Array.isArray(rgb) && rgb.length === 3 ? rgb.map((n) => Math.max(0, Math.min(255, Math.round(n)))) : (isLight ? [37, 99, 235] : [125, 211, 252]);
    let [L, C, h] = rgbToOklch(raw[0], raw[1], raw[2]);
    const bgObj = isLight ? { r: 246, g: 248, b: 252, a: 1 } : { r: 20, g: 22, b: 28, a: 1 };

    // Preserve crisp silver / tinted highlights (e.g. #e2e8f0) instead of clobbering to sky blue
    if (C < 0.042) {
      if (isLight) {
        if (!allowNeutral) return [37, 99, 235];
        if (L >= 0.30 && L <= 0.48 && contrastRatio({ r: raw[0], g: raw[1], b: raw[2] }, bgObj) >= minRatio) return raw;
        return oklchToRgb(Math.max(0.30, Math.min(0.45, L)), Math.min(0.03, C), h);
      }
      if (allowNeutral || L >= 0.76) {
        if (L >= 0.82 && L <= 0.94 && contrastRatio({ r: raw[0], g: raw[1], b: raw[2] }, bgObj) >= minRatio) return raw;
        return oklchToRgb(Math.max(0.85, Math.min(0.91, L)), Math.min(0.035, C), h);
      }
      return [125, 211, 252];
    }

    if (isLight) {
      if (L >= 0.36 && L <= 0.56 && C >= 0.11 && C <= 0.22 && contrastRatio({ r: raw[0], g: raw[1], b: raw[2] }, bgObj) >= minRatio) {
        return raw;
      }
      L = Math.max(0.38, Math.min(0.55, L));
      C = Math.max(0.11, Math.min(0.20, C));
      for (let i = 0; i < 24; i++) {
        const cand = oklchToRgb(L, C, h);
        if (contrastRatio({ r: cand[0], g: cand[1], b: cand[2] }, bgObj) >= minRatio) return cand;
        L = Math.max(0.26, L - 0.02);
      }
      return oklchToRgb(L, C, h);
    }

    const isWarmGold = h >= 68 && h <= 108;
    const minL = 0.69;
    const maxL = isWarmGold ? 0.87 : 0.84;
    const minC = allowNeutral ? 0.05 : 0.105;
    const maxC = isWarmGold ? 0.195 : 0.21;
    if (L >= minL && L <= maxL && C >= minC && C <= maxC && contrastRatio({ r: raw[0], g: raw[1], b: raw[2] }, bgObj) >= minRatio) {
      return raw;
    }

    L = Math.max(0.72, Math.min(isWarmGold ? 0.84 : 0.80, L));
    C = Math.max(minC, Math.min(0.185, C));
    for (let i = 0; i < 24; i++) {
      const cand = oklchToRgb(L, C, h);
      if (contrastRatio({ r: cand[0], g: cand[1], b: cand[2] }, bgObj) >= minRatio) return cand;
      if (L < 0.90) L = Math.min(0.90, L + 0.02);
      else C = Math.max(0.06, C - 0.015);
    }
    return oklchToRgb(L, C, h);
  }

  function sanitizeOverlayRgbClient(rawOv, primaryRgb, isLight) {
    const pArr = Array.isArray(primaryRgb) && primaryRgb.length === 3 ? primaryRgb : [125, 211, 252];
    const [, pC, pH] = rgbToOklch(pArr[0], pArr[1], pArr[2]);
    if (isLight) {
      const rgb = oklchToRgb(0.97, pC < 0.04 ? 0.005 : 0.012, pH);
      return rgb.map((c) => Math.max(236, Math.min(252, c)));
    }
    if (typeof rawOv === 'string') {
      const pts = rawOv.split(',').map((x) => parseInt(x.trim(), 10));
      if (pts.length === 3 && pts.every((n) => Number.isFinite(n))) {
        const [bL, bC, bH] = rgbToOklch(pts[0], pts[1], pts[2]);
        const cap = obsidianChromaCapClient(bC >= 0.012 ? bH : pH);
        const maxCh = Math.max(...pts);
        const minCh = Math.min(...pts);
        // Strictly idempotent fast path when already inside Pure Zero-Chalk Crystal envelope
        if (bL >= 0.24 && bL <= 0.44 && minCh >= 4 && minCh <= 26 && maxCh >= 72 && maxCh <= 145) {
          return pts;
        }
        const useH = bC >= 0.012 ? bH : (pC >= 0.035 ? pH : 250);
        const useCap = obsidianChromaCapClient(useH);
        const targetL = 0.33;
        const targetC = bC < 0.012
          ? 0.020
          : Math.min(useCap.maxC, Math.max(useCap.targetC, bC));
        return buildSafeObsidianRgbClient(targetL, targetC, useH);
      }
    }
    if (pC < 0.035) {
      return buildSafeObsidianRgbClient(0.36, 0.020, 250);
    }
    const cap = obsidianChromaCapClient(pH);
    return buildSafeObsidianRgbClient(0.33, cap.targetC, pH);
  }

  function buildFrameBgGradientClient(p, s, isLight) {
    const [, pC, pH] = rgbToOklch(p[0], p[1], p[2]);
    const [, sC, sH] = rgbToOklch(s[0], s[1], s[2]);
    const dh = hueDiff(pH, sH);
    if (sC >= 0.055 && dh > 85) {
      const bridge = oklchToRgb(isLight ? 0.92 : 0.90, Math.min(0.045, pC * 0.28), pH);
      return `linear-gradient(135deg, ${rgba(p, 0.64)} 0%, ${rgba(bridge, 0.46)} 50%, ${rgba(s, 0.54)} 100%)`;
    }
    return `linear-gradient(135deg, ${rgba(p, 0.62)} 0%, ${rgba(s, 0.44)} 50%, ${rgba(p, 0.56)} 100%)`;
  }

  function buildCleanSurfacesClient(p, s, ovStr, isLight, brightBackdrop = false) {
    const oNums = String(ovStr || '').split(',').map((x) => Math.max(0, Math.min(255, parseInt(x.trim(), 10) || 0)));
    const o = oNums.length === 3 ? oNums : (isLight ? [244, 247, 252] : [14, 44, 106]);
    const ov = o.join(', ');
    const frameBg = buildFrameBgGradientClient(p, s, isLight);
    const brightBoost = brightBackdrop ? 0.06 : 0;
    if (isLight) {
      const ovSoft = `${Math.max(230, o[0] - 6)}, ${Math.max(232, o[1] - 5)}, ${Math.max(238, o[2] - 3)}`;
      return {
        glow: rgba(p, 0.22),
        secondaryGlow: rgba(s, 0.16),
        bg: `linear-gradient(145deg, rgba(${ov}, 0.90) 0%, rgba(${ovSoft}, 0.94) 100%)`,
        frameBg,
        borderColor: rgba(p, 0.30),
        innerBorder: `1px solid ${rgba(p, 0.18)}`,
        overlayRgb: ov,
        sidebarBg: `rgba(${ov}, 0.74)`,
        sidebarHoverBg: rgba(p, 0.12),
        aiCardBg: `rgba(${ov}, 0.88)`,
        aiCardBorder: rgba(p, 0.20),
        headerBg: `rgba(${ov}, 0.78)`,
        headerBorder: rgba(p, 0.16),
        btnBg: `rgba(${ovSoft}, 0.85)`,
        inputGlassBg: `rgba(${ov}, 0.88)`,
        inputCardBg: `linear-gradient(145deg, rgba(${ov}, 0.94) 0%, rgba(${ovSoft}, 0.96) 100%)`,
        modalBg: `rgba(${ov}, 0.97)`,
        modalHeaderBg: `rgba(${ovSoft}, 0.92)`,
        cardBg: `rgba(${ov}, 0.86)`,
        cardSelectedBg: rgba(p, 0.16),
      pillBg: `rgba(${ov}, 0.88)`,
        pillHoverBg: rgba(p, 0.14),
        pillBorder: rgba(p, 0.28),
        textColor: '#0f172a',
        uiTextColor: '#0f172a',
        uiMutedColor: '#475569',
        headingColor: '#1e293b',
        pillTextColor: '#0f172a',
        textShadowRgb: '255, 255, 255',
      };
    }
    const [oL, oC, oH] = rgbToOklch(o[0], o[1], o[2]);
    const [, , pH] = rgbToOklch(p[0], p[1], p[2]);
    const ovDeep = oklchToRgb(Math.max(0.22, oL - 0.07), oC * 0.95, oH).join(', ');
    const ovCard = oklchToRgb(Math.min(0.42, oL + 0.045), Math.min(0.17, oC * 1.12), oH).join(', ');
    const ovHeader = oklchToRgb(Math.min(0.43, oL + 0.055), Math.min(0.17, oC * 1.14), oH).join(', ');
    const ovElevated = oklchToRgb(Math.min(0.46, oL + 0.080), Math.min(0.18, oC * 1.18), oH).join(', ');

    const bodyInkHex = toHex(oklchToRgb(0.975, 0.014, pH));
    const mutedInkHex = toHex(oklchToRgb(0.915, 0.030, pH));
    const headingInkHex = toHex(oklchToRgb(0.89, 0.115, pH));
    const shadowRgbStr = oklchToRgb(0.11, Math.min(0.04, oC * 0.45), oH).join(', ');

    const aSideHi = Number(Math.min(0.18, 0.09 + brightBoost).toFixed(2));
    const aSideLo = Number(Math.min(0.24, 0.16 + brightBoost).toFixed(2));
    const aCardHi = Number(Math.min(0.24, 0.14 + brightBoost).toFixed(2));
    const aCardLo = Number(Math.min(0.32, 0.22 + brightBoost).toFixed(2));

    return {
      glow: rgba(p, 0.22),
      secondaryGlow: rgba(s, 0.16),
      bg: `linear-gradient(135deg, rgba(255, 255, 255, 0.16) 0%, rgba(${ovElevated}, 0.22) 30%, rgba(${ov}, 0.32) 100%)`,
      frameBg,
      borderColor: 'rgba(255, 255, 255, 0.36)',
      innerBorder: '1px solid rgba(255, 255, 255, 0.30)',
      overlayRgb: ov,
      sidebarBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(${ovElevated}, ${aSideHi}) 34%, rgba(${ov}, ${aSideLo}) 82%, ${rgba(p, 0.14)} 100%)`,
      sidebarHoverBg: rgba(p, 0.22),
      aiCardBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.03) 14%, rgba(${ovCard}, ${aCardHi}) 32%, rgba(${ov}, ${aCardLo}) 84%, ${rgba(p, 0.14)} 100%)`,
      aiCardBorder: 'rgba(255, 255, 255, 0.30)',
      headerBg: `linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(${ovElevated}, 0.14) 36%, rgba(${ov}, 0.20) 100%)`,
      headerBorder: 'rgba(255, 255, 255, 0.28)',
      btnBg: `rgba(${ovElevated}, 0.26)`,
      inputGlassBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(${ovElevated}, 0.14) 35%, rgba(${ov}, 0.22) 100%)`,
      inputCardBg: `linear-gradient(128deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(${ovCard}, 0.20) 32%, rgba(${ovDeep}, 0.34) 86%, ${rgba(p, 0.16)} 100%)`,
      modalBg: `rgba(${ovDeep}, 0.78)`,
      modalHeaderBg: `rgba(${ovHeader}, 0.68)`,
      cardBg: `rgba(${ovCard}, 0.22)`,
      cardSelectedBg: rgba(p, 0.28),
      pillBg: `rgba(${ovElevated}, 0.32)`,
      pillHoverBg: rgba(p, 0.28),
      pillBorder: rgba(p, 0.44),
      textColor: bodyInkHex,
      uiTextColor: bodyInkHex,
      uiMutedColor: mutedInkHex,
      headingColor: headingInkHex,
      pillTextColor: bodyInkHex,
      textShadowRgb: shadowRgbStr,
    };
  }

  function analyzePalette(img) {
    const S = 64;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, S, S);
    const data = cx.getImageData(0, 0, S, S).data;
    let ar = 0, ag = 0, ab = 0, n = 0, transparent = 0, okLSum = 0, brightCnt = 0;
    const samples = [];
    const totalPx = S * S;
    const stride = Math.max(1, Math.floor(totalPx / 900));
    for (let pxIdx = 0; pxIdx < totalPx; pxIdx++) {
      const i = pxIdx * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 128) {
        transparent++;
        ar += 14; ag += 17; ab += 24; n++;
        okLSum += 0.19;
        continue;
      }
      ar += r; ag += g; ab += b; n++;
      const [L, la, lb] = rgbToOklab(r, g, b);
      okLSum += L;
      if (L >= 0.72) brightCnt++;
      if (pxIdx % stride === 0) {
        const x = pxIdx % S;
        const y = Math.floor(pxIdx / S);
        const nx = Math.abs((x + 0.5) / S - 0.5) * 2;
        const ny = Math.abs((y + 0.5) / S - 0.5) * 2;
        const cw = (nx <= 0.62 && ny <= 0.62) ? 1.25 : 0.85;
        samples.push([L, la, lb, cw]);
      }
    }
    n = Math.max(1, n);
    const avg = [Math.round(ar / n), Math.round(ag / n), Math.round(ab / n)];
    const lum = relLum({ r: avg[0], g: avg[1], b: avg[2] });
    const avgOkL = okLSum / n;
    const brightBackdrop = (avgOkL >= 0.60) || ((brightCnt / n) >= 0.45);
    const isLight = false; // Always Dark Smoked Glass for Antigravity Dark Mode

    const clusters = [];
    if (samples.length) {
      const K = Math.min(6, samples.length);
      let firstIdx = 0, bestSeed = -1;
      for (let i = 0; i < samples.length; i++) {
        const sc = Math.hypot(samples[i][1], samples[i][2]) * (samples[i][0] >= 0.16 && samples[i][0] <= 0.96 ? 1 : 0.3);
        if (sc > bestSeed) { bestSeed = sc; firstIdx = i; }
      }
      const centers = [samples[firstIdx].slice(0, 3)];
      for (let k = 1; k < K; k++) {
        let bestI = 0, bestD = -1;
        for (let i = 0; i < samples.length; i++) {
          let md = 1e9;
          for (let j = 0; j < centers.length; j++) {
            const dL = samples[i][0] - centers[j][0];
            const da = samples[i][1] - centers[j][1];
            const db = samples[i][2] - centers[j][2];
            const d = dL * dL + da * da + db * db;
            if (d < md) md = d;
          }
          if (md > bestD) { bestD = md; bestI = i; }
        }
        centers.push(samples[bestI].slice(0, 3));
      }
      const assign = new Int32Array(samples.length);
      for (let iter = 0; iter < 12; iter++) {
        let changed = false;
        for (let i = 0; i < samples.length; i++) {
          let bi = 0, bd = 1e9;
          for (let k = 0; k < K; k++) {
            const dL = samples[i][0] - centers[k][0];
            const da = samples[i][1] - centers[k][1];
            const db = samples[i][2] - centers[k][2];
            const d = dL * dL + da * da + db * db;
            if (d < bd) { bd = d; bi = k; }
          }
          if (assign[i] !== bi) { assign[i] = bi; changed = true; }
        }
        const acc = Array.from({ length: K }, () => [0, 0, 0, 0]);
        for (let i = 0; i < samples.length; i++) {
          const a = acc[assign[i]];
          a[0] += samples[i][0]; a[1] += samples[i][1]; a[2] += samples[i][2]; a[3]++;
        }
        for (let k = 0; k < K; k++) {
          if (acc[k][3] > 0) {
            centers[k] = [acc[k][0] / acc[k][3], acc[k][1] / acc[k][3], acc[k][2] / acc[k][3]];
          }
        }
        if (!changed) break;
      }
      const stats = Array.from({ length: K }, () => [0, 0, 0, 0, 0]);
      for (let i = 0; i < samples.length; i++) {
        const st = stats[assign[i]];
        st[0] += samples[i][0]; st[1] += samples[i][1]; st[2] += samples[i][2]; st[3]++; st[4] += samples[i][3];
      }
      for (let k = 0; k < K; k++) {
        const cnt = stats[k][3];
        if (!cnt) continue;
        const L = stats[k][0] / cnt, la = stats[k][1] / cnt, lb = stats[k][2] / cnt;
        const C = Math.hypot(la, lb);
        let H = Math.atan2(lb, la) * (180 / Math.PI);
        if (H < 0) H += 360;
        clusters.push({ L, C, H, frac: cnt / samples.length, cw: stats[k][4] / cnt });
      }
    }

    function focalScore(c) {
      const mudPen = (c.H >= 45 && c.H <= 92 && c.C < 0.085 && c.L < 0.56) ? 0.45 : 1.0;
      const lPref = Math.max(0.45, 1.0 - Math.abs(c.L - 0.66) * 0.55);
      return Math.pow(c.frac, 0.40) * (Math.min(0.24, c.C) / 0.14) * lPref * mudPen * c.cw;
    }

    const chrom = clusters.filter((c) => c.C >= 0.018 && c.L >= 0.16 && c.L <= 0.96).sort((a, b) => focalScore(b) - focalScore(a));
    let primary, secondary, overlay;
    if (chrom.length) {
      const pCl = chrom[0];
      const pInitC = pCl.C >= 0.06 ? pCl.C : 0.12;
      primary = tuneAccentRgbClient(oklchToRgb(pCl.L, pInitC, pCl.H), false, 5.5, false);
      const [pL, pC, pH] = rgbToOklch(primary[0], primary[1], primary[2]);
      let sec = null;
      for (let i = 1; i < chrom.length; i++) {
        const c = chrom[i];
        const hd = hueDiff(pH, c.H);
        if (hd >= 22 && hd <= 74 && c.frac >= 0.015) {
          sec = tuneAccentRgbClient(oklchToRgb(c.L, c.C >= 0.06 ? c.C : 0.11, c.H), false, 4.8, false);
          break;
        }
      }
      if (!sec) {
        const hasLightNeutral = clusters.some((c) => c.L >= 0.72 && c.C <= 0.055 && c.frac >= 0.08);
        if (hasLightNeutral) {
          sec = oklchToRgb(0.88, 0.042, (pH + 18) % 360);
        } else {
          const candH = (pH + 34) % 360;
          const shift = (candH >= 82 && candH <= 122) ? -34 : 34;
          sec = tuneAccentRgbClient(oklchToRgb(Math.max(0.78, pL + 0.04), Math.min(0.15, pC * 0.85), (pH + shift + 360) % 360), false, 4.8, false);
        }
      }
      secondary = sec;
      const ambCands = clusters.slice().sort((a, b) => {
        const sa = a.frac * (1.35 - a.cw * 0.4) * (a.L < 0.65 ? 1.15 : 0.75);
        const sb = b.frac * (1.35 - b.cw * 0.4) * (b.L < 0.65 ? 1.15 : 0.75);
        return sb - sa;
      });
      let ambH = pH;
      for (let i = 0; i < ambCands.length; i++) {
        if (ambCands[i].C >= 0.018) { ambH = ambCands[i].H; break; }
      }
      const cap = obsidianChromaCapClient(ambH);
      overlay = buildSafeObsidianRgbClient(0.33, cap.targetC, ambH);
    } else {
      primary = [125, 211, 252];
      secondary = [226, 232, 240];
      overlay = buildSafeObsidianRgbClient(0.36, 0.020, 250);
    }
    return { avg, lum, isLight, brightBackdrop, primary, secondary, overlay, transparentRatio: transparent / Math.max(1, n) };
  }

  function makeOrnaments(p, s, o) {
    const P = toHex(p), S = toHex(s);
    const tint = toHex(p.map((x) => Math.round(x + (255 - x) * 0.82)));
    const orb = toHex(o.map((x) => Math.round(x * 0.5)));
    const corner = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44" fill="none"><path d="M 3 26 L 3 9 Q 3 3 9 3 L 26 3" stroke="${P}" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/><path d="M 7 19 L 7 11 Q 7 7 11 7 L 19 7" stroke="${S}" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/><path d="M 8.5 4.5 L 9.5 7.5 L 12.5 8.5 L 9.5 9.5 L 8.5 12.5 L 7.5 9.5 L 4.5 8.5 L 7.5 7.5 Z" fill="${tint}"/><circle cx="29" cy="3" r="1.5" fill="${P}" opacity="0.85"/><path d="M 2 34 Q 18 18 34 2" stroke="${P}" stroke-opacity="0.4" stroke-width="0.9" stroke-dasharray="2 3"/></svg>`;
    const sticker = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 38" fill="none"><defs><linearGradient id="og" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="${P}" stop-opacity="0.1"/><stop offset="40%" stop-color="${P}" stop-opacity="0.9"/><stop offset="70%" stop-color="${tint}" stop-opacity="0.95"/><stop offset="100%" stop-color="${S}" stop-opacity="0.2"/></linearGradient><radialGradient id="pg" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${orb}"/><stop offset="85%" stop-color="${orb}"/><stop offset="100%" stop-color="${P}" stop-opacity="0.8"/></radialGradient></defs><path d="M 6 26 Q 64 6 122 22" stroke="url(#og)" stroke-width="1.3" stroke-linecap="round"/><path d="M 16 30 Q 64 12 112 25" stroke="${P}" stroke-width="0.75" stroke-dasharray="2 3" opacity="0.6"/><g transform="translate(64, 18)"><circle cx="0" cy="0" r="7.5" fill="url(#pg)" stroke="${P}" stroke-width="0.8"/><ellipse cx="0" cy="0" rx="14" ry="4.2" stroke="${tint}" stroke-width="0.9" transform="rotate(-15)" opacity="0.85"/></g><path d="M 22 18 L 23.2 15 L 26 14 L 23.2 13 L 22 10 L 20.8 13 L 18 14 L 20.8 15 Z" fill="${tint}" opacity="0.9"/><path d="M 104 15 L 105 12.8 L 107 12 L 105 11.2 L 104 9 L 103 11.2 L 101 12 L 103 12.8 Z" fill="${P}" opacity="0.85"/><circle cx="38" cy="14" r="1.2" fill="#ffffff" opacity="0.75"/><circle cx="90" cy="22" r="1.1" fill="${S}" opacity="0.8"/></svg>`;
    const uri = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg);
    return { cornerSvg: uri(corner), sticker: uri(sticker) };
  }

  function resolveCausticStyle(theme) {
    const t = theme || {};
    const explicit = String(t.causticStyle || '').trim().toLowerCase();
    if (['water', 'celestial', 'cyber', 'pixel', 'botanical', 'editorial'].includes(explicit)) {
      return explicit;
    }
    const text = [
      t.id,
      t.name,
      t.concept,
      t.fontVibe,
      t.dynamicPack && t.dynamicPack.archetype,
    ].filter(Boolean).join(' ').toLowerCase();
    if (/\b(furina|hydro|water|ocean|aqua|wave|waves|rain|fontaine|sea|tide)\b/.test(text)) return 'water';
    if (/\b(pixel|kaiju|retro|8-bit|8bit|arcade|crimson|flame|fire|lava|magma)\b/.test(text)) return 'pixel';
    if (/\b(miku|cyber|voltage|codex|neon|visor|hud|circuit|mecha|tech|matrix|terminal|telemetry)\b/.test(text) || t.fontVibe === 'cyber' || t.fontVibe === 'mono') return 'cyber';
    if (/\b(grotto|flora|forest|botanical|sakura|flower|garden|leaf|zen|nature|crystal)\b/.test(text)) return 'botanical';
    if (/\b(wlop|cosmic|eclipse|celestial|star|starlight|violin|moon|nebula|galaxy|gemini|snow|arcane|astral|orbital)\b/.test(text)) return 'celestial';
    if (/\b(claude|obsidian|charcoal|minimal|office|editorial|warm)\b/.test(text) || t.fontVibe === 'literary') return 'editorial';
    return 'editorial';
  }

  function buildCausticDataUri(primaryHex, secondaryHex, styleKey = 'celestial') {
    const pCol = (typeof primaryHex === 'string' && /^#[0-9a-f]{3,6}$/i.test(primaryHex.trim())) ? primaryHex.trim() : '#38bdf8';
    const sCol = (typeof secondaryHex === 'string' && /^#[0-9a-f]{3,6}$/i.test(secondaryHex.trim())) ? secondaryHex.trim() : '#e2e8f0';
    const key = ['water', 'celestial', 'cyber', 'pixel', 'botanical', 'editorial'].includes(styleKey) ? styleKey : 'celestial';
    const defs = `<defs><radialGradient id="cg1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.30"/><stop offset="48%" stop-color="${pCol}" stop-opacity="0.18"/><stop offset="100%" stop-color="${pCol}" stop-opacity="0"/></radialGradient><radialGradient id="cg2" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/><stop offset="52%" stop-color="${sCol}" stop-opacity="0.16"/><stop offset="100%" stop-color="${sCol}" stop-opacity="0"/></radialGradient></defs>`;
    let body = '';
    if (key === 'water') {
      // Delicate hydro ripples & droplet glints along top (y=0..21) and bottom (y=239..260) edges
      body = `<ellipse cx="80" cy="10" rx="68" ry="10" fill="url(#cg1)"/><ellipse cx="394" cy="250" rx="74" ry="10" fill="url(#cg2)"/><path d="M 10 7 Q 134 2 252 11 T 470 6" stroke="#ffffff" stroke-opacity="0.30" stroke-width="0.95" stroke-linecap="round"/><path d="M 18 14 Q 162 6 296 17 T 464 13" stroke="${pCol}" stroke-opacity="0.24" stroke-width="0.9" stroke-linecap="round"/><path d="M 18 252 Q 148 240 280 250 T 466 245" stroke="#ffffff" stroke-opacity="0.28" stroke-width="1.0" stroke-linecap="round"/><path d="M 52 256 Q 182 245 318 255 T 470 250" stroke="${sCol}" stroke-opacity="0.22" stroke-width="0.85" stroke-linecap="round"/><circle cx="116" cy="11" r="1.4" fill="#ffffff" fill-opacity="0.36"/><circle cx="368" cy="249" r="1.5" fill="${pCol}" fill-opacity="0.34"/>`;
    } else if (key === 'celestial') {
      // Hairline orbital arcs, 4-point starlight sparkles & stardust glints (strictly edge-only)
      body = `<ellipse cx="88" cy="9" rx="72" ry="9" fill="url(#cg1)"/><ellipse cx="388" cy="251" rx="76" ry="9" fill="url(#cg2)"/><path d="M 14 5 Q 240 17 466 5" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.85" stroke-linecap="round"/><path d="M 32 13 Q 240 4 448 14" stroke="${pCol}" stroke-opacity="0.22" stroke-width="0.75" stroke-dasharray="3 5" stroke-linecap="round"/><path d="M 16 254 Q 240 241 464 254" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.85" stroke-linecap="round"/><path d="M 40 247 Q 240 257 440 246" stroke="${sCol}" stroke-opacity="0.22" stroke-width="0.75" stroke-dasharray="2 5" stroke-linecap="round"/><path d="M 54 6 L 55.3 9.5 L 59 10.8 L 55.3 12.1 L 54 15.6 L 52.7 12.1 L 49 10.8 L 52.7 9.5 Z" fill="#ffffff" fill-opacity="0.38"/><path d="M 418 7 L 419 9.5 L 421.5 10.5 L 419 11.5 L 418 14 L 417 11.5 L 414.5 10.5 L 417 9.5 Z" fill="${pCol}" fill-opacity="0.34"/><path d="M 122 243 L 123 245.5 L 125.5 246.5 L 123 247.5 L 122 250 L 121 247.5 L 118.5 246.5 L 121 245.5 Z" fill="${sCol}" fill-opacity="0.34"/><path d="M 392 242 L 393.3 245.8 L 397 247 L 393.3 248.2 L 392 252 L 390.7 248.2 L 387 247 L 390.7 245.8 Z" fill="#ffffff" fill-opacity="0.36"/><circle cx="196" cy="9" r="1.1" fill="#ffffff" fill-opacity="0.32"/><circle cx="310" cy="12" r="1.0" fill="${sCol}" fill-opacity="0.30"/><circle cx="238" cy="251" r="1.1" fill="${pCol}" fill-opacity="0.32"/><circle cx="332" cy="249" r="1.0" fill="#ffffff" fill-opacity="0.28"/>`;
    } else if (key === 'cyber') {
      // Angled 45-deg HUD chamfer hairlines, micro circuit nodes & geometric prism ticks
      body = `<ellipse cx="76" cy="9" rx="64" ry="8" fill="url(#cg1)"/><ellipse cx="402" cy="251" rx="68" ry="8" fill="url(#cg2)"/><path d="M 12 14 L 22 5 L 164 5 L 172 11 L 312 11 L 320 5 L 458 5 L 468 14" stroke="#ffffff" stroke-opacity="0.28" stroke-width="0.9"/><path d="M 36 16 L 148 16 L 156 9" stroke="${pCol}" stroke-opacity="0.26" stroke-width="0.85"/><path d="M 14 246 L 24 255 L 176 255 L 184 248 L 328 248 L 336 255 L 456 255 L 466 246" stroke="${pCol}" stroke-opacity="0.28" stroke-width="0.9"/><path d="M 290 244 L 418 244 L 426 251" stroke="${sCol}" stroke-opacity="0.24" stroke-width="0.85"/><path d="M 214 5 L 222 5 M 228 5 L 236 5 M 242 5 L 250 5 M 214 255 L 222 255 M 228 255 L 236 255" stroke="#ffffff" stroke-opacity="0.32" stroke-width="1.0"/><circle cx="172" cy="11" r="1.5" fill="${pCol}" fill-opacity="0.36"/><circle cx="328" cy="248" r="1.5" fill="#ffffff" fill-opacity="0.34"/>`;
    } else if (key === 'pixel') {
      // Stepped pixel-crystal refraction clusters & sharp crisp edge blocks
      body = `<ellipse cx="82" cy="9" rx="62" ry="8" fill="url(#cg1)"/><ellipse cx="396" cy="251" rx="66" ry="8" fill="url(#cg2)"/><path d="M 12 12 L 12 5 L 184 5 M 288 5 L 468 5 L 468 12" stroke="#ffffff" stroke-opacity="0.26" stroke-width="1.0" shape-rendering="crispEdges"/><path d="M 12 248 L 12 255 L 196 255 M 304 255 L 468 255 L 468 248" stroke="${pCol}" stroke-opacity="0.28" stroke-width="1.0" shape-rendering="crispEdges"/><g shape-rendering="crispEdges"><rect x="28" y="8" width="5" height="5" fill="#ffffff" fill-opacity="0.30"/><rect x="36" y="8" width="5" height="5" fill="${pCol}" fill-opacity="0.32"/><rect x="44" y="13" width="4" height="4" fill="${sCol}" fill-opacity="0.26"/><rect x="412" y="7" width="6" height="4" fill="${pCol}" fill-opacity="0.30"/><rect x="422" y="7" width="4" height="4" fill="#ffffff" fill-opacity="0.28"/><rect x="64" y="246" width="5" height="5" fill="${sCol}" fill-opacity="0.28"/><rect x="72" y="250" width="6" height="4" fill="#ffffff" fill-opacity="0.26"/><rect x="392" y="247" width="6" height="5" fill="#ffffff" fill-opacity="0.32"/><rect x="401" y="247" width="5" height="5" fill="${pCol}" fill-opacity="0.34"/><rect x="409" y="243" width="4" height="4" fill="${sCol}" fill-opacity="0.26"/></g>`;
    } else if (key === 'botanical') {
      // Faceted crystal diamonds & delicate luminous bio-orb glints along edges
      body = `<ellipse cx="86" cy="10" rx="68" ry="9" fill="url(#cg1)"/><ellipse cx="390" cy="250" rx="70" ry="9" fill="url(#cg2)"/><path d="M 18 11 C 120 3 210 15 320 7 C 380 3 428 11 462 7" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.9" stroke-linecap="round"/><path d="M 18 251 C 126 244 218 256 326 248 C 386 244 432 252 464 247" stroke="${pCol}" stroke-opacity="0.24" stroke-width="0.9" stroke-linecap="round"/><polygon points="68,5 73,10 68,15 63,10" stroke="#ffffff" stroke-opacity="0.34" stroke-width="0.85" fill="${pCol}" fill-opacity="0.16"/><polygon points="402,243 407,248 402,253 397,248" stroke="#ffffff" stroke-opacity="0.34" stroke-width="0.85" fill="${sCol}" fill-opacity="0.16"/><circle cx="152" cy="9" r="1.8" fill="${pCol}" fill-opacity="0.32"/><circle cx="342" cy="11" r="1.3" fill="#ffffff" fill-opacity="0.34"/><circle cx="140" cy="249" r="1.5" fill="#ffffff" fill-opacity="0.32"/><circle cx="328" cy="248" r="1.8" fill="${sCol}" fill-opacity="0.30"/>`;
    } else {
      // Editorial / minimal: crisp double-hairline specular sheen & corner prism ticks
      body = `<ellipse cx="90" cy="7" rx="70" ry="7" fill="url(#cg1)"/><ellipse cx="390" cy="253" rx="70" ry="7" fill="url(#cg2)"/><path d="M 18 6 L 210 6 M 270 6 L 462 6" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.8" stroke-linecap="round"/><path d="M 28 10 L 136 10" stroke="${pCol}" stroke-opacity="0.22" stroke-width="0.75" stroke-linecap="round"/><path d="M 18 254 L 210 254 M 270 254 L 462 254" stroke="#ffffff" stroke-opacity="0.22" stroke-width="0.8" stroke-linecap="round"/><path d="M 344 250 L 452 250" stroke="${sCol}" stroke-opacity="0.22" stroke-width="0.75" stroke-linecap="round"/>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 260" preserveAspectRatio="none" fill="none">${defs}${body}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  function parseCssColor(str) {
    if (typeof str !== 'string') return null;
    const s = str.trim();
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }
    const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
    if (rgb) {
      return {
        r: Math.min(255, Math.max(0, Number(rgb[1]))),
        g: Math.min(255, Math.max(0, Number(rgb[2]))),
        b: Math.min(255, Math.max(0, Number(rgb[3]))),
        a: rgb[4] !== undefined ? Math.min(1, Math.max(0, Number(rgb[4]))) : 1
      };
    }
    return null;
  }

  function extractFirstColor(cssBg) {
    if (typeof cssBg !== 'string') return null;
    const direct = parseCssColor(cssBg);
    if (direct) return direct;
    const m = /rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*[\d.]+)?\s*\)|#[0-9a-f]{3,8}\b/i.exec(cssBg);
    return m ? parseCssColor(m[0]) : null;
  }

  function relLum(c) {
    return 0.2126 * srgbToLinear(c.r) + 0.7152 * srgbToLinear(c.g) + 0.0722 * srgbToLinear(c.b);
  }

  function contrastRatio(c1, c2) {
    const l1 = relLum(c1), l2 = relLum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function compositeOver(fg, bg) {
    const a = fg.a !== undefined ? fg.a : 1;
    return {
      r: Math.round(fg.r * a + bg.r * (1 - a)),
      g: Math.round(fg.g * a + bg.g * (1 - a)),
      b: Math.round(fg.b * a + bg.b * (1 - a)),
      a: 1
    };
  }

  function enforceSurfaceAlpha(cssColor, minAlpha, isLight, fallbackCss) {
    const parsed = parseCssColor(cssColor);
    if (!parsed) return fallbackCss;
    const lum = relLum(parsed);
    if (isLight && lum < 0.55) return fallbackCss;
    if (!isLight && lum > 0.06) return fallbackCss;
    const a = Math.max(minAlpha, parsed.a);
    return `rgba(${Math.round(parsed.r)}, ${Math.round(parsed.g)}, ${Math.round(parsed.b)}, ${Number(a.toFixed(2))})`;
  }

  function ensureReadableInk(inkCss, surfaceCss, minRatio, isLight, fallbackHex) {
    const ink = parseCssColor(inkCss);
    const surf = extractFirstColor(surfaceCss) || (isLight ? { r: 248, g: 250, b: 252, a: 0.9 } : { r: 18, g: 21, b: 28, a: 0.9 });
    const worstUnder = isLight ? { r: 24, g: 28, b: 36, a: 1 } : { r: 235, g: 240, b: 248, a: 1 };
    const effectiveBg = compositeOver(surf, worstUnder);
    const pureBg = { r: surf.r, g: surf.g, b: surf.b, a: 1 };
    if (ink) {
      const effInk = compositeOver(ink, effectiveBg);
      const rWorst = contrastRatio(effInk, effectiveBg);
      const rPure = contrastRatio(compositeOver(ink, pureBg), pureBg);
      if (rWorst >= minRatio && rPure >= minRatio) return inkCss;
    }
    return fallbackHex;
  }

  function enforceReadableTheme(t, pal) {
    const L = typeof t.isLight === 'boolean' ? t.isLight : false;
    const brightBackdrop = Boolean(t.brightBackdrop || (pal && pal.brightBackdrop));
    t.isLight = L;
    if (brightBackdrop) t.brightBackdrop = true;
    const pParsed = parseCssColor(t.primary) || (pal && pal.primary ? { r: pal.primary[0], g: pal.primary[1], b: pal.primary[2] } : (L ? { r: 37, g: 99, b: 235 } : { r: 125, g: 211, b: 252 }));
    const sParsed = parseCssColor(t.secondary) || (pal && pal.secondary ? { r: pal.secondary[0], g: pal.secondary[1], b: pal.secondary[2] } : (L ? { r: 99, g: 102, b: 241 } : { r: 226, g: 232, b: 240 }));
    const pArr = tuneAccentRgbClient([Math.round(pParsed.r), Math.round(pParsed.g), Math.round(pParsed.b)], L, L ? 4.5 : 5.5, false);
    const sArr = tuneAccentRgbClient([Math.round(sParsed.r), Math.round(sParsed.g), Math.round(sParsed.b)], L, L ? 4.0 : 4.8, true);
    t.primary = toHex(pArr);
    t.secondary = toHex(sArr);

    const ovArr = sanitizeOverlayRgbClient(t.overlayRgb, pArr, L);
    const ov = ovArr.join(', ');
    const cleanSurfaces = buildCleanSurfacesClient(pArr, sArr, ov, L, brightBackdrop);
    Object.assign(t, cleanSurfaces);

    if (L) {
      t.uiTextColor = ensureReadableInk(t.uiTextColor, t.aiCardBg, 7.0, L, '#0f172a');
      t.uiMutedColor = ensureReadableInk(t.uiMutedColor, t.aiCardBg, 4.5, L, '#475569');
      t.pillTextColor = ensureReadableInk(t.pillTextColor, t.pillBg, 7.0, L, '#0f172a');
      t.textColor = ensureReadableInk(t.textColor, t.bg, 7.0, L, '#0f172a');
    } else {
      // On clear crystal dark glass, preserve OKLCH light harmonized inks unless genuinely too dim
      const isBrightInk = (css, minLum) => {
        const c = parseCssColor(css);
        return Boolean(c && relLum(c) >= minLum);
      };
      if (!isBrightInk(t.uiTextColor, 0.72)) t.uiTextColor = cleanSurfaces.uiTextColor;
      if (!isBrightInk(t.uiMutedColor, 0.56)) t.uiMutedColor = cleanSurfaces.uiMutedColor;
      if (!isBrightInk(t.pillTextColor, 0.72)) t.pillTextColor = cleanSurfaces.pillTextColor;
      if (!isBrightInk(t.textColor, 0.72)) t.textColor = cleanSurfaces.textColor;
    }
    t.sidebarEnhanceText = !L;
    t.clearBackdrop = true;
    t.unifiedGlass = true;
    if (!t.fontVibe) t.fontVibe = getThemeFontPairing(t, t.dynamicPack).vibe;
    t.dynamicPack = resolveDynamicPack(t);
    return t;
  }

  function applyUserHintsToClientTheme(theme, userPrompt) {
    if (!theme || typeof theme !== 'object') return theme;
    const raw = typeof userPrompt === 'string' ? userPrompt.trim() : '';
    if (!raw) return theme;
    const p = raw.toLowerCase();
    const colorMap = [
      [/\b(tím|purple|violet|lavender|neon\s*tím|cyberpunk)\b/i, '#c084fc', '#f472b6', '23, 18, 32'],
      [/\b(hồng|pink|magenta|rose|sakura)\b/i, '#f472b6', '#c084fc', '28, 18, 26'],
      [/\b(xanh dương|blue|sapphire|ocean|thủy)\b/i, '#38bdf8', '#818cf8', '14, 22, 32'],
      [/\b(ngọc|cyan|teal|aqua|miku|băng)\b/i, '#2dd4bf', '#38bdf8', '13, 25, 27'],
      [/\b(vàng|gold|amber|nắng|warm|ấm)\b/i, '#fbbf24', '#f5e6c8', '25, 21, 16'],
      [/\b(đỏ|red|crimson|kaiju|lửa)\b/i, '#fb7185', '#fb923c', '28, 17, 19'],
      [/\b(xanh lá|emerald|green|forest|grotto)\b/i, '#34d399', '#2dd4bf', '14, 25, 20'],
    ];
    for (let i = 0; i < colorMap.length; i++) {
      const [re, pri, sec, rgb] = colorMap[i];
      if (re.test(p)) {
        theme.primary = pri;
        theme.secondary = sec;
        theme.overlayRgb = rgb;
        enforceReadableTheme(theme);
        const pCol = parseCssColor(theme.primary);
        const sCol = parseCssColor(theme.secondary);
        const oArr = String(theme.overlayRgb || '18, 21, 28').split(',').map((x) => parseInt(x.trim(), 10) || 18);
        if (pCol && sCol) {
          Object.assign(theme, makeOrnaments([pCol.r, pCol.g, pCol.b], [sCol.r, sCol.g, sCol.b], oArr));
        }
        break;
      }
    }
    theme.concept = `Refined • ${raw.slice(0, 48)}`;
    return theme;
  }

  function buildThemeFromPalette(pal, wallpaper, concept, nameHint = '') {
    const isLight = Boolean(pal && pal.isLight);
    const brightBackdrop = Boolean(pal && pal.brightBackdrop);
    const p = pal.primary, s = pal.secondary, o = pal.overlay;
    const ov = o.join(', ');
    const primaryHex = toHex(p);
    const secondaryHex = toHex(s);
    const surfaces = buildCleanSurfacesClient(p, s, ov, isLight, brightBackdrop);
    const cleanBrand = String(nameHint || concept || 'Custom Studio')
      .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .join(' ')
      .toUpperCase() || 'CUSTOM STUDIO';
    const t = {
      concept,
      primary: primaryHex, secondary: secondaryHex,
      ...surfaces,
      isLight,
      brightBackdrop,
      clearBackdrop: true, bgPosition: 'center center',
      sidebarBlur: '3px', sidebarEnhanceText: !isLight,
      headerBlur: '3px', unifiedGlass: true,
      wallpaper, isOrnament: true, ...makeOrnaments(p, s, o), stickerW: 96, stickerH: 30, stickerTop: -15, stickerRight: 14,
      isCustomImageTheme: true,
      workIdentity: {
        franchise: cleanBrand,
        brandTitle: cleanBrand,
        characterName: cleanBrand,
        operator: 'OPERATOR',
        bootTagline: concept || 'Adaptive Palette Smoked Glass Interface',
        secondary: secondaryHex,
        sigilSvgInner: '<path d="M12 2.4L15.6 6.2L19.8 7.8L18.2 12L19.8 16.2L15.6 17.8L12 21.6L8.4 17.8L4.2 16.2L5.8 12L4.2 7.8L8.4 6.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" fill="none"/><path d="M12 6.2L14.5 9.8L17.8 12L14.5 14.2L12 17.8L9.5 14.2L6.2 12L9.5 9.8Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" fill="none"/><polygon points="12,9.4 14.6,12 12,14.6 9.4,12" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
        role: `${cleanBrand} Companion`,
        badge: cleanBrand,
        tagline: concept || 'Adaptive Smoked Glass Studio',
        focusLabel: 'PALETTE SYNC'
      },
      vfxSpec: {
        leftColumn: { surfaceMode: 'smoked-glass', density: 'balanced', borderHairline: 'subtle', showOrnament: true },
        centerStage: { cardStyle: 'glass-card', radiusPx: 14, typographyVibe: 'sans', contrastFloor: 'wcag-aa-dark' },
        rightColumn: { panelMode: 'unified-glass', sashGlow: 'subtle', tabIndicator: 'underline' },
        motionRules: { budget: 'atmospheric', particleCount: 7, particleOpacity: [0.22, 0.38] }
      },
      petDirective: {
        hasCharacter: false,
        sourceObject: 'chromatic prism crystal',
        petName: 'Rocky',
        personifiedConcept: 'Compact chromatic prism mascot harmonized to the wallpaper palette',
        style: 'pixel',
        palette: [primaryHex, secondaryHex, '#0f172a', '#f8fafc'],
        idleMood: 'calm-focus',
        prop: 'glowing prism',
        signatureAction: 'cheerful wave',
        spritePrompt: `8x11 pixel chibi mascot sprite atlas of chromatic prism spirit in ${primaryHex} and ${secondaryHex}`,
        animationMood: 'calm-focus'
      },
      petSpriteUrl: 'assets/pets/rocky.webp',
      petId: 'rocky'
    };
    return enforceReadableTheme(t, pal);
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh')); };
      img.src = url;
    });
  }

  function loadImageFromSrc(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Không tải được ảnh kết quả'));
      img.src = src;
    });
  }

  function encodeSourceForAi(img) {
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    const k = Math.min(1, 2048 / Math.max(sw, sh));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(sw * k));
    cv.height = Math.max(1, Math.round(sh * k));
    const cx = cv.getContext('2d');
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(img, 0, 0, cv.width, cv.height);
    let out = cv.toDataURL('image/webp', 0.92);
    if (!out.startsWith('data:image/webp')) out = cv.toDataURL('image/jpeg', 0.92);
    return out;
  }

  function progressiveScaleToCanvas(src, dstW, dstH) {
    let cur = src;
    let cw = src.naturalWidth || src.width;
    let ch = src.naturalHeight || src.height;
    const makeStep = (w, h) => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      x.drawImage(cur, 0, 0, c.width, c.height);
      return c;
    };
    while (cw * 1.85 < dstW || ch * 1.85 < dstH) {
      cw = Math.min(dstW, Math.round(cw * 1.8));
      ch = Math.min(dstH, Math.round(ch * 1.8));
      cur = makeStep(cw, ch);
    }
    while (cw > dstW * 2.1 || ch > dstH * 2.1) {
      cw = Math.max(dstW, Math.round(cw * 0.55));
      ch = Math.max(dstH, Math.round(ch * 0.55));
      cur = makeStep(cw, ch);
    }
    if (cw !== dstW || ch !== dstH || cur === src) {
      cur = makeStep(dstW, dstH);
    }
    return cur;
  }

  function sharpenCanvas(cv, amount) {
    if (!amount || amount <= 0.02) return;
    const w = cv.width, h = cv.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, w, h);
    const src = imgData.data;
    const out = new Uint8ClampedArray(src);
    const a = Math.min(0.45, Math.max(0.05, amount));
    const rowStride = w * 4;
    for (let y = 1; y < h - 1; y++) {
      let idx = y * rowStride + 4;
      for (let x = 1; x < w - 1; x++, idx += 4) {
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const avg = (
            src[idx - 4 + c] + src[idx + 4 + c] +
            src[idx - rowStride + c] + src[idx + rowStride + c]
          ) * 0.25;
          const diff = center - avg;
          // Suppress micro-noise while sharpening real detail edges
          if (Math.abs(diff) > 2.5) {
            const v = center + diff * a * 2.4;
            out[idx + c] = v < 0 ? 0 : (v > 255 ? 255 : v);
          }
        }
      }
    }
    imgData.data.set(out);
    ctx.putImageData(imgData, 0, 0);
  }

  function finalize4k16x9Wallpaper(img) {
    const targetW = 3840;
    const targetH = 2160;
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Solid dark substrate prevents transparent PNG alpha pixels from washing out
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, targetW, targetH);

    const ar = sw / Math.max(1, sh);
    if (ar < 1.25 || ar > 2.35) {
      // Portrait / square / tiny cover fallback: dark blurred ambient fill + uncropped centered subject
      const bgScale = Math.max(targetW / sw, targetH / sh);
      const bw = Math.round(sw * bgScale);
      const bh = Math.round(sh * bgScale);
      ctx.save();
      ctx.filter = 'blur(42px) brightness(0.42)';
      ctx.drawImage(img, Math.round((targetW - bw) / 2), Math.round((targetH - bh) / 2), bw, bh);
      ctx.restore();
      const fgScale = Math.min(targetW / sw, targetH / sh);
      const fw = Math.round(sw * fgScale);
      const fh = Math.round(sh * fgScale);
      const fgScaled = progressiveScaleToCanvas(img, fw, fh);
      ctx.drawImage(fgScaled, Math.round((targetW - fw) / 2), Math.round((targetH - fh) / 2));
    } else {
      const scale = Math.max(targetW / sw, targetH / sh);
      const drawW = Math.round(sw * scale);
      const drawH = Math.round(sh * scale);
      const scaled = progressiveScaleToCanvas(img, drawW, drawH);
      if (scale > 1.05) {
        sharpenCanvas(scaled, Math.min(0.42, 0.16 + (scale - 1) * 0.14));
      }
      ctx.drawImage(scaled, Math.round((targetW - drawW) / 2), Math.round((targetH - drawH) / 2));
    }

    let dataUrl = canvas.toDataURL('image/webp', 0.9);
    if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    return { dataUrl, canvas, width: targetW, height: targetH };
  }

  // ---- AI design (agy CLI via daemon) ----
  window.__AGY_DESIGN_PENDING__ = window.__AGY_DESIGN_PENDING__ || {};
  window.__AGY_DESIGN_RESULT_V2__ = (id, json) => {
    const p = window.__AGY_DESIGN_PENDING__[id];
    if (!p) return;
    delete window.__AGY_DESIGN_PENDING__[id];
    clearTimeout(p.t);
    try {
      const r = JSON.parse(json);
      if (r.error) p.reject(new Error(r.error));
      else p.resolve({ theme: r.theme, wallpaperDataUrl: r.wallpaperDataUrl || '', wpMeta: r.wpMeta || null });
    } catch (e) { p.reject(e); }
  };

  function requestAiDesign(payloadObj) {
    if (typeof window.agyDesignThemeV2 !== 'function') {
      return Promise.reject(new Error('Daemon chưa nâng cấp V2 hoặc chưa khởi động lại (hãy chạy install-win.ps1)'));
    }
    return new Promise((resolve, reject) => {
      const id = 'd' + Date.now() + Math.random().toString(36).slice(2, 6);
      const t = setTimeout(() => {
        delete window.__AGY_DESIGN_PENDING__[id];
        reject(new Error('AI thiết kế quá thời gian chờ'));
      }, 620000);
      window.__AGY_DESIGN_PENDING__[id] = { resolve, reject, t };
      try { window.agyDesignThemeV2(JSON.stringify({ id, ...payloadObj })); }
      catch (e) { clearTimeout(t); delete window.__AGY_DESIGN_PENDING__[id]; reject(e); }
    });
  }

  const CSS_SAFE = /^[#a-zA-Z0-9(),.%\s\-/+]+$/;
  function cssVal(v, fallback) {
    if (typeof v !== 'string') return fallback;
    const s = v.trim();
    if (!s || s.length > 400 || !CSS_SAFE.test(s) || /url\s*\(|expression|import/i.test(s)) return fallback;
    return s;
  }
  function numIn(v, lo, hi, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
  }
  function svgToDataUri(markup, fallbackUri) {
    if (typeof markup !== 'string') return fallbackUri;
    const raw = markup.trim();
    const start = raw.search(/<svg[\s>]/i);
    const end = raw.lastIndexOf('</svg>');
    if (start < 0 || end < start) return fallbackUri;
    let s = raw.slice(start, end + 6);
    if (s.length > 20000) return fallbackUri;
    if (/<\s*(script|foreignObject|image|style|iframe|use)\b|\son\w+\s*=|javascript:|(?:xlink:)?href\s*=\s*["'](?!#)/i.test(s)) return fallbackUri;
    if (!/xmlns=/.test(s)) s = s.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    return 'data:image/svg+xml,' + encodeURIComponent(s);
  }

  function sanitizeDesignedTheme(raw, wallpaper, pal, opts = {}) {
    const fb = buildThemeFromPalette(pal, wallpaper, 'AI Glass', raw && raw.name);
    const t = { ...fb };
    ['primary', 'secondary', 'glow', 'secondaryGlow', 'bg', 'frameBg', 'textColor', 'borderColor', 'innerBorder',
      'bgPosition', 'sidebarBg', 'sidebarHoverBg', 'aiCardBg', 'aiCardBorder', 'headerBg', 'headerBorder',
      'btnBg', 'inputGlassBg', 'inputCardBg', 'modalBg', 'modalHeaderBg', 'cardBg', 'cardSelectedBg'
    ].forEach((k) => { t[k] = cssVal(raw[k], fb[k]); });
    if (typeof raw.concept === 'string' && raw.concept.trim()) t.concept = raw.concept.trim().slice(0, 80);
    t.overlayRgb = /^\d{1,3},\s*\d{1,3},\s*\d{1,3}$/.test(String(raw.overlayRgb || '').trim()) ? String(raw.overlayRgb).trim() : fb.overlayRgb;
    t.isLight = typeof raw.isLight === 'boolean' ? raw.isLight : false;
    if (raw.brightBackdrop || (pal && pal.brightBackdrop)) t.brightBackdrop = true;
    t.sidebarEnhanceText = !t.isLight;
    if (t.isLight) {
      ['uiTextColor', 'uiMutedColor', 'pillBg', 'pillHoverBg', 'pillTextColor', 'pillBorder'].forEach((k) => {
        const v = cssVal(raw[k], fb[k]); if (v) t[k] = v;
      });
    } else {
      ['uiTextColor', 'uiMutedColor', 'pillBg', 'pillHoverBg', 'pillTextColor', 'pillBorder'].forEach((k) => {
        const v = cssVal(raw[k], ''); if (v) t[k] = v;
      });
    }
    t.isOrnament = true;
    t.bgPosition = 'center center';
    t.stickerW = numIn(raw.stickerW, 40, 200, 96);
    t.stickerH = numIn(raw.stickerH, 12, 60, 30);
    t.stickerTop = numIn(raw.stickerTop, -40, 0, -15);
    t.stickerRight = numIn(raw.stickerRight, -20, 60, 14);
    if (raw.vfxSpec && typeof raw.vfxSpec === 'object') t.vfxSpec = raw.vfxSpec;
    if (raw.petDirective && typeof raw.petDirective === 'object') t.petDirective = raw.petDirective;
    if (typeof raw.petSpriteUrl === 'string' && raw.petSpriteUrl.trim()) t.petSpriteUrl = raw.petSpriteUrl.trim();
    if (typeof raw.petId === 'string' && raw.petId.trim()) t.petId = raw.petId.trim();
    if (raw.petMeta && typeof raw.petMeta === 'object') t.petMeta = raw.petMeta;
    if (Array.isArray(raw.petVoices) && raw.petVoices.length) {
      const validVoices = raw.petVoices
        .filter((v) => v && typeof v.url === 'string' && v.url.trim())
        .map((v) => ({
          url: v.url.trim(),
          name: typeof v.name === 'string' ? v.name.trim().slice(0, 80) : 'Pet Voice',
          text: typeof v.text === 'string' ? v.text.trim().slice(0, 240) : '',
          petId: typeof v.petId === 'string' ? v.petId.trim() : '',
          voice: typeof v.voice === 'string' ? v.voice.trim() : '',
          style: typeof v.style === 'string' ? v.style.trim() : ''
        }));
      if (validVoices.length) t.petVoices = validVoices;
    }
    if (raw.petVoiceStyle && typeof raw.petVoiceStyle === 'object') t.petVoiceStyle = raw.petVoiceStyle;
    if (raw.dynamicPack && typeof raw.dynamicPack === 'object') t.dynamicPack = raw.dynamicPack;
    if (raw.workIdentity && typeof raw.workIdentity === 'object') t.workIdentity = raw.workIdentity;
    if (typeof raw.brandLogoUrl === 'string' && raw.brandLogoUrl.trim()) t.brandLogoUrl = raw.brandLogoUrl.trim();
    if (raw.brandLogoMeta && typeof raw.brandLogoMeta === 'object') t.brandLogoMeta = raw.brandLogoMeta;
    if (typeof raw.brandTitle === 'string' && raw.brandTitle.trim()) t.brandTitle = raw.brandTitle.trim().slice(0, 80);
    if (typeof raw.wallpaperVideo === 'string' && raw.wallpaperVideo.trim()) t.wallpaperVideo = raw.wallpaperVideo.trim();
    if (typeof raw.videoUrl === 'string' && raw.videoUrl.trim()) t.videoUrl = raw.videoUrl.trim();
    if (typeof raw.posterUrl === 'string' && raw.posterUrl.trim()) t.posterUrl = raw.posterUrl.trim();
    if (typeof raw.wallpaperUrl === 'string' && raw.wallpaperUrl.trim()) t.wallpaperUrl = raw.wallpaperUrl.trim();
    if (typeof raw.fontVibe === 'string' && raw.fontVibe.trim()) t.fontVibe = raw.fontVibe.trim();
    const isLocalFallback = Boolean((opts && opts.isLocalFallback) || (raw && raw.isLocalFallback));
    t.isAiDesigned = !isLocalFallback;
    if (isLocalFallback) t.isLocalFallback = true;

    const out = enforceReadableTheme(t, pal);
    const pCol = parseCssColor(out.primary);
    const sCol = parseCssColor(out.secondary);
    const pArr = pCol ? [Math.round(pCol.r), Math.round(pCol.g), Math.round(pCol.b)] : pal.primary;
    const sArr = sCol ? [Math.round(sCol.r), Math.round(sCol.g), Math.round(sCol.b)] : pal.secondary;
    const oArr = String(out.overlayRgb || '18, 21, 28').split(',').map((x) => Math.max(0, Math.min(255, parseInt(x.trim(), 10) || 18)));
    // Derive fallback ornaments from the FINAL harmonized palette (never raw pre-harmonized pal)
    const finalOrnaments = makeOrnaments(pArr, sArr, oArr.length === 3 ? oArr : pal.overlay);
    out.cornerSvg = svgToDataUri(raw.cornerSvgMarkup, finalOrnaments.cornerSvg);
    out.sticker = svgToDataUri(raw.stickerSvgMarkup, finalOrnaments.sticker);
    if (out.workIdentity && typeof out.workIdentity === 'object') {
      out.workIdentity = { ...out.workIdentity, secondary: out.secondary };
    }
    return out;
  }

  async function createThemeFromImageFile(file, onStatus, opts = {}) {
    if (!file || !/^image\//.test(file.type)) throw new Error('File không phải ảnh');
    if (file.type === 'image/svg+xml') throw new Error('Ảnh SVG không hỗ trợ — hãy gửi PNG, JPG, WebP, GIF hoặc AVIF');
    if (file.size && file.size > 50 * 1024 * 1024) throw new Error('Ảnh quá lớn (>50MB) — hãy gửi bản nhỏ hơn');
    const userPrompt = (opts && typeof opts.userPrompt === 'string') ? opts.userPrompt.trim().slice(0, 600) : '';
    const { img, url } = await loadImageFromFile(file);
    try {
      const sw = img.naturalWidth || img.width;
      const sh = img.naturalHeight || img.height;
      if (!sw || !sh) throw new Error('Không đọc được kích thước ảnh');
      if (onStatus) {
        onStatus('AI đang vẽ tranh mới chuẩn 4K 16:9 theo chủ đề ảnh gốc và thiết kế bảng màu (khoảng 1–2 phút)…');
      }
      let res = null, aiError = '';
      try {
        res = await requestAiDesign({ image: encodeSourceForAi(img), width: sw, height: sh, userPrompt });
        if (!res || !res.wallpaperDataUrl) throw new Error('AI không trả về ảnh 4K 16:9');
      } catch (e) {
        aiError = e && e.message ? String(e.message) : String(e);
        res = null;
      }
      if (res) {
      const aiImg = await loadImageFromSrc(res.wallpaperDataUrl);
      const normalizedDataUrl = (aiImg.naturalWidth === 3840 && aiImg.naturalHeight === 2160 && res.wallpaperDataUrl.startsWith('data:image/webp'))
        ? res.wallpaperDataUrl
        : finalize4k16x9Wallpaper(aiImg).dataUrl;
      const persistedWpUrl = (res.wpMeta && typeof res.wpMeta.wallpaperUrl === 'string' && res.wpMeta.wallpaperUrl.trim())
        ? res.wpMeta.wallpaperUrl.trim()
        : '';
      const wallpaper = persistedWpUrl || normalizedDataUrl;
      const isDaemonFallback = Boolean((res.wpMeta && (res.wpMeta.isLocalFallback || res.wpMeta.aiOutpainted === false)) || (res.theme && res.theme.isLocalFallback));
      const fallbackReason = (res.wpMeta && typeof res.wpMeta.fallbackReason === 'string') ? res.wpMeta.fallbackReason.trim() : '';
      const wpMeta = {
        width: 3840,
        height: 2160,
        aiOutpainted: !isDaemonFallback && Boolean(res.wpMeta && res.wpMeta.aiOutpainted !== false),
        isLocalFallback: isDaemonFallback,
        wallpaperUrl: persistedWpUrl
      };
      const pal = analyzePalette(aiImg);
      const theme = sanitizeDesignedTheme(res.theme || {}, wallpaper, pal, { isLocalFallback: isDaemonFallback });
      const aiName = (!isDaemonFallback && res.theme && typeof res.theme.name === 'string')
        ? res.theme.name.trim().replace(/[^\p{L}\p{N} '&-]/gu, '').slice(0, 24)
        : '';

      let base = aiName || (file.name || 'My Theme').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 24) || 'My Theme';
      let name = base, i = 2;
      while (THEMES[name]) name = `${base} ${i++}`;
      const all = loadCustomThemes();
      all[name] = theme;
      const names = Object.keys(all);
      while (names.length > MAX_CUSTOM_THEMES) {
        const old = names.shift();
        delete all[old]; delete THEMES[old];
        const ix = THEME_KEYS.indexOf(old); if (ix >= 0) THEME_KEYS.splice(ix, 1);
      }
      THEMES[name] = theme;
      if (!THEME_KEYS.includes(name)) THEME_KEYS.push(name);
      persistCustomThemes(all);
      applyTheme({ themeName: name, bubbleName: name, customWp: '' });
      return {
        name,
        pal: { primary: hexToRgbList(theme.primary), secondary: hexToRgbList(theme.secondary), overlay: theme.overlayRgb.split(',').map((x) => parseInt(x, 10)), isLight: Boolean(theme.isLight) },
        wallpaper: persistedWpUrl ? resolveMediaUrl(persistedWpUrl) : normalizedDataUrl,
        aiNote: isDaemonFallback
          ? (fallbackReason ? `AI không dùng được (${fallbackReason.slice(0, 110)}), đã tạo bằng palette OKLCH tự động.` : 'AI không dùng được, đã tạo bằng palette OKLCH tự động.')
          : '',
        ai: !!theme.isAiDesigned,
        wpMeta
      };
      }
      // ── Local fallback (no AI): OKLCH palette + 4K cover from the original image ──
      if (onStatus) onStatus('AI không khả dụng — đang tạo theme từ palette OKLCH của ảnh gốc…');
      const palLocal = analyzePalette(img);
      const wallpaperLocal = finalize4k16x9Wallpaper(img).dataUrl;
      let baseLocal = (file.name || 'My Theme').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 24) || 'My Theme';
      const themeLocal = applyUserHintsToClientTheme(
        buildThemeFromPalette(palLocal, wallpaperLocal, 'Auto Palette • OKLCH', baseLocal),
        userPrompt
      );
      let nameLocal = baseLocal, j = 2;
      while (THEMES[nameLocal]) nameLocal = `${baseLocal} ${j++}`;
      const allLocal = loadCustomThemes();
      allLocal[nameLocal] = themeLocal;
      const namesLocal = Object.keys(allLocal);
      while (namesLocal.length > MAX_CUSTOM_THEMES) {
        const old = namesLocal.shift();
        delete allLocal[old]; delete THEMES[old];
        const ix = THEME_KEYS.indexOf(old); if (ix >= 0) THEME_KEYS.splice(ix, 1);
      }
      THEMES[nameLocal] = themeLocal;
      if (!THEME_KEYS.includes(nameLocal)) THEME_KEYS.push(nameLocal);
      persistCustomThemes(allLocal);
      applyTheme({ themeName: nameLocal, bubbleName: nameLocal, customWp: '' });
      return {
        name: nameLocal,
        pal: { primary: hexToRgbList(themeLocal.primary), secondary: hexToRgbList(themeLocal.secondary), overlay: themeLocal.overlayRgb.split(',').map((x) => parseInt(x, 10)), isLight: Boolean(themeLocal.isLight) },
        wallpaper: wallpaperLocal,
        aiNote: aiError ? `AI không dùng được (${aiError.slice(0, 120)}), đã tạo bằng palette tự động.` : 'AI không dùng được, đã tạo bằng palette tự động.',
        ai: false,
        wpMeta: { width: 3840, height: 2160, aiOutpainted: false, isLocalFallback: true }
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function refineThemeWithAi(targetName, userPrompt, onStatus) {
    const th = THEMES[targetName];
    if (!th) throw new Error(`Không tìm thấy preset "${targetName}"`);
    const rawWp = (th.wallpaper || th.wallpaperUrl || th.posterUrl || '').trim();
    if (!rawWp) throw new Error(`Preset "${targetName}" không có ảnh nền để tạo lại.`);
    const cleanPrompt = typeof userPrompt === 'string' ? userPrompt.trim().slice(0, 600) : '';
    const isCustom = !BUILTIN_KEYS.has(targetName);
    const isDataImg = rawWp.startsWith('data:image/');
    const existingWallpaperPath = isDataImg
      ? ''
      : rawWp.replace(/^https?:\/\/127\.0\.0\.1:\d+\//i, '').replace(/^\/+/, '').split('?')[0];

    if (onStatus) onStatus(`AGY đang phân tích & chau chuốt lại "${targetName}"…`);
    let res = null, aiError = '';
    try {
      res = await requestAiDesign({
        image: isDataImg ? rawWp : '',
        existingWallpaperPath,
        existingThemeName: targetName,
        existingTheme: {
          primary: th.primary,
          secondary: th.secondary,
          concept: th.concept,
          workIdentity: th.workIdentity,
          petDirective: th.petDirective,
          petSpriteUrl: th.petSpriteUrl,
          petId: th.petId,
          petMeta: th.petMeta,
          brandLogoUrl: th.brandLogoUrl
        },
        userPrompt: cleanPrompt
      });
      if (!res || !res.wallpaperDataUrl) throw new Error('AI không trả về dữ liệu mới');
    } catch (e) {
      aiError = e && e.message ? String(e.message) : String(e);
      res = null;
    }

    if (res) {
      const aiImg = await loadImageFromSrc(res.wallpaperDataUrl);
      const normalizedDataUrl = (aiImg.naturalWidth === 3840 && aiImg.naturalHeight === 2160 && res.wallpaperDataUrl.startsWith('data:image/webp'))
        ? res.wallpaperDataUrl
        : finalize4k16x9Wallpaper(aiImg).dataUrl;
      const persistedWpUrl = (res.wpMeta && typeof res.wpMeta.wallpaperUrl === 'string' && res.wpMeta.wallpaperUrl.trim())
        ? res.wpMeta.wallpaperUrl.trim()
        : '';
      const wallpaper = persistedWpUrl || normalizedDataUrl;
      const isDaemonFallback = Boolean((res.wpMeta && (res.wpMeta.isLocalFallback || res.wpMeta.aiOutpainted === false)) || (res.theme && res.theme.isLocalFallback));
      const fallbackReason = (res.wpMeta && typeof res.wpMeta.fallbackReason === 'string') ? res.wpMeta.fallbackReason.trim() : '';
      const pal = analyzePalette(aiImg);
      const refined = sanitizeDesignedTheme(res.theme || {}, wallpaper, pal, { isLocalFallback: isDaemonFallback });
      if (th.petSpriteUrl && (!refined.petSpriteUrl || refined.petId === 'rocky')) {
        refined.petSpriteUrl = th.petSpriteUrl;
        refined.petId = th.petId;
        refined.petMeta = th.petMeta;
      }
      if (th.brandLogoUrl && !refined.brandLogoUrl) refined.brandLogoUrl = th.brandLogoUrl;

      let outName = targetName;
      if (!isCustom) {
        const base = ((res.theme && res.theme.name) || `${targetName} Studio`).trim().slice(0, 24);
        outName = base;
        let idx = 2;
        while (THEMES[outName]) outName = `${base} ${idx++}`;
      }
      const all = loadCustomThemes();
      all[outName] = refined;
      THEMES[outName] = refined;
      if (!THEME_KEYS.includes(outName)) THEME_KEYS.push(outName);
      persistCustomThemes(all);
      applyTheme({ themeName: outName, bubbleName: outName, customWp: '' });
      return {
        name: outName,
        pal: { primary: hexToRgbList(refined.primary), secondary: hexToRgbList(refined.secondary), overlay: refined.overlayRgb.split(',').map((x) => parseInt(x, 10)), isLight: Boolean(refined.isLight) },
        wallpaper: persistedWpUrl ? resolveMediaUrl(persistedWpUrl) : normalizedDataUrl,
        aiNote: isDaemonFallback
          ? (fallbackReason ? `AI không khả dụng (${fallbackReason.slice(0, 90)}), đã cân chỉnh cục bộ bằng OKLCH.` : 'Đã cân chỉnh cục bộ bằng OKLCH.')
          : '',
        ai: !!refined.isAiDesigned
      };
    }

    // Pure browser fallback if daemon was unavailable
    const resolvedSrc = resolveMediaUrl(rawWp);
    const img = await loadImageFromSrc(resolvedSrc);
    const palLocal = analyzePalette(img);
    const wpLocal = existingWallpaperPath || finalize4k16x9Wallpaper(img).dataUrl;
    const outName = isCustom ? targetName : `${targetName} Remix`;
    const themeLocal = applyUserHintsToClientTheme(
      buildThemeFromPalette(palLocal, wpLocal, cleanPrompt ? `Refined • ${cleanPrompt.slice(0, 36)}` : 'Auto Refined • OKLCH', outName),
      cleanPrompt
    );
    if (th.petSpriteUrl) {
      themeLocal.petSpriteUrl = th.petSpriteUrl;
      themeLocal.petId = th.petId;
      themeLocal.petMeta = th.petMeta;
    }
    if (th.brandLogoUrl) themeLocal.brandLogoUrl = th.brandLogoUrl;
    const allLocal = loadCustomThemes();
    allLocal[outName] = themeLocal;
    THEMES[outName] = themeLocal;
    if (!THEME_KEYS.includes(outName)) THEME_KEYS.push(outName);
    persistCustomThemes(allLocal);
    applyTheme({ themeName: outName, bubbleName: outName, customWp: '' });
    return {
      name: outName,
      pal: { primary: hexToRgbList(themeLocal.primary), secondary: hexToRgbList(themeLocal.secondary), overlay: themeLocal.overlayRgb.split(',').map((x) => parseInt(x, 10)), isLight: Boolean(themeLocal.isLight) },
      wallpaper: resolvedSrc,
      aiNote: aiError ? `AI không khả dụng (${aiError.slice(0, 90)}), đã tự cân chỉnh cục bộ.` : 'Đã tự cân chỉnh cục bộ.',
      ai: false
    };
  }

  function hexToRgbList(h) {
    const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
    if (!m) return [128, 128, 128];
    const v = parseInt(m[1], 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function deletePreset(name) {
    if (!THEMES[name] || THEME_KEYS.length <= 1) return false;
    if (BUILTIN_KEYS.has(name)) {
      const hidden = loadHiddenBuiltins();
      if (!hidden.includes(name)) hidden.push(name);
      persistHiddenBuiltins(hidden);
    } else {
      const all = loadCustomThemes();
      delete all[name];
      persistCustomThemes(all);
    }
    delete THEMES[name];
    const ix = THEME_KEYS.indexOf(name);
    if (ix >= 0) THEME_KEYS.splice(ix, 1);
    const st = getState();
    if (!THEMES[st.themeName] || !THEMES[st.bubbleName]) {
      const nextTheme = THEMES[st.themeName] ? st.themeName : THEME_KEYS[0];
      const nextBubble = THEMES[st.bubbleName] ? st.bubbleName : THEME_KEYS[0];
      applyTheme({ themeName: nextTheme, bubbleName: nextBubble });
    }
    return true;
  }

  function clearAllCustomThemes() {
    const customNames = THEME_KEYS.filter((k) => !BUILTIN_KEYS.has(k));
    if (!customNames.length) return false;
    customNames.forEach((name) => {
      delete THEMES[name];
      const ix = THEME_KEYS.indexOf(name);
      if (ix >= 0) THEME_KEYS.splice(ix, 1);
    });
    if (THEME_KEYS.length === 0) {
      persistHiddenBuiltins([]);
      Object.keys(BUILTIN_THEMES).forEach((name) => {
        THEMES[name] = BUILTIN_THEMES[name];
        THEME_KEYS.push(name);
      });
    }
    persistCustomThemes({});
    const st = getState();
    if (!THEMES[st.themeName] || !THEMES[st.bubbleName]) {
      const nextTheme = THEMES[st.themeName] ? st.themeName : THEME_KEYS[0];
      const nextBubble = THEMES[st.bubbleName] ? st.bubbleName : THEME_KEYS[0];
      applyTheme({ themeName: nextTheme, bubbleName: nextBubble });
    }
    return true;
  }

  function restoreBuiltinThemes() {
    persistHiddenBuiltins([]);
    const customOrder = THEME_KEYS.filter((k) => !BUILTIN_KEYS.has(k));
    THEME_KEYS.length = 0;
    Object.keys(BUILTIN_THEMES).forEach((name) => {
      THEMES[name] = BUILTIN_THEMES[name];
      THEME_KEYS.push(name);
    });
    customOrder.forEach((name) => {
      if (THEMES[name] && !THEME_KEYS.includes(name)) THEME_KEYS.push(name);
    });
  }

  function closeQuickThemeMenu() {
    const m = document.getElementById('agy-theme-popup-backdrop');
    if (m) {
      if (typeof m._cleanup === 'function') m._cleanup();
      m.remove();
    }
    const b = document.getElementById('agy-custom-theme-topbar-btn');
    if (b) b.setAttribute('aria-expanded', 'false');
  }

  function openImageThemePopup(anchor, initialFile) {
    if (document.getElementById('agy-theme-popup-backdrop')) { if (!initialFile) { closeQuickThemeMenu(); return; } closeQuickThemeMenu(); }
    const esc = escHtml;
    const bd = document.createElement('div');
    bd.id = 'agy-theme-popup-backdrop';
    bd.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,0.52);display:flex;align-items:center;justify-content:center;app-region:no-drag;';
    const card = document.createElement('div');
    card.setAttribute('role', 'dialog');
    card.style.cssText = 'width:min(520px,94vw);max-height:88vh;overflow:auto;padding:20px;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,0.6);font-size:13px;';
    bd.appendChild(card);
    let waitTimer = null;
    bd._cleanup = () => { if (waitTimer) { clearInterval(waitTimer); waitTimer = null; } };

    function render(statusHtml) {
      const stState = getState();
      const cur = THEMES[stState.themeName] || THEMES[getDefaultThemeKey()] || {};
      const ink = cur.isLight ? '#0f172a' : '#f8fafc';
      const muted = cur.isLight ? '#475569' : '#94a3b8';
      const accent = cur.primary || '#38bdf8';
      card.style.background = cur.modalBg || 'rgba(10,14,24,0.97)';
      card.style.border = `1px solid ${cur.borderColor || 'rgba(255,255,255,0.15)'}`;
      card.style.color = ink;

      const customCount = THEME_KEYS.filter((k) => !BUILTIN_KEYS.has(k)).length;
      const hiddenBuiltins = loadHiddenBuiltins();
      const canDelete = THEME_KEYS.length > 1;
      const rows = THEME_KEYS.map((name) => {
        const th = THEMES[name];
        const active = name === stState.themeName;
        const isBuiltin = BUILTIN_KEYS.has(name);
        const badge = isBuiltin ? 'Gốc' : (th.isAiDesigned ? 'AI' : 'Tự tạo');
        const rowBg = active ? (cur.cardSelectedBg || 'rgba(255,255,255,0.10)') : 'rgba(128,128,128,0.06)';
        return `
          <div style="display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:10px;border:1px solid ${active ? accent : 'rgba(128,128,128,0.25)'};background:${rowBg};">
            <button type="button" data-theme="${esc(name)}" style="flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:4px 6px;border:0;background:transparent;color:inherit;cursor:pointer;text-align:left;">
              <span style="flex:none;width:18px;height:18px;border-radius:50%;background:linear-gradient(135deg,${th.primary},${th.secondary});box-shadow:0 0 0 1px rgba(255,255,255,0.25);"></span>
              <span style="flex:1;min-width:0;display:flex;flex-direction:column;">
                <span style="display:flex;align-items:center;gap:6px;">
                  <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(name)}</span>
                  <span style="flex:none;font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid rgba(128,128,128,0.3);color:${muted};">${badge}</span>
                </span>
                <span style="font-size:11px;color:${muted};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(th.concept || '')}</span>
              </span>
              ${active ? `<span style="flex:none;color:${accent};font-weight:700;padding-right:2px;">✓</span>` : ''}
            </button>
            ${canDelete ? `<button type="button" data-del="${esc(name)}" title="${isBuiltin ? 'Ẩn preset gốc' : 'Xóa preset'}" style="flex:none;width:28px;height:28px;border-radius:7px;border:1px solid rgba(239,68,68,0.28);background:rgba(239,68,68,0.1);color:#fca5a5;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:12px;">🗑️</button>` : ''}
          </div>`;
      }).join('');

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <div style="font-size:16px;font-weight:700;">Tạo theme từ ảnh</div>
          <button type="button" data-close style="border:0;background:transparent;color:inherit;font-size:18px;cursor:pointer;opacity:0.7;">✕</button>
        </div>
        <div data-drop tabindex="0" style="border:2px dashed ${accent};border-radius:14px;padding:24px 16px;text-align:center;cursor:pointer;background:${rgba(hexToRgbArr(accent), 0.08)};">
          <div style="font-size:28px;line-height:1;">🖼️</div>
          <div style="margin-top:8px;font-weight:600;">Thả ảnh vào đây, dán (Ctrl+V) hoặc bấm để chọn ảnh</div>
          <div style="opacity:0.65;margin-top:4px;">AI nhìn ảnh &amp; thiết kế trọn bộ preset (dùng quota Antigravity)</div>
          <input type="file" accept="image/*" data-file style="display:none;">
        </div>
        <div data-status style="margin-top:12px;min-height:20px;">${statusHtml || ''}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin:14px 0 8px;">
          <div style="font-weight:600;">Theme của bạn (${THEME_KEYS.length})</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${hiddenBuiltins.length ? `<button type="button" data-restore-builtins style="border:1px solid rgba(128,128,128,0.4);background:transparent;color:inherit;border-radius:7px;padding:3px 9px;font-size:11.5px;cursor:pointer;">↺ Khôi phục gốc (${hiddenBuiltins.length})</button>` : ''}
            ${customCount ? `<button type="button" data-clear-custom style="border:1px solid rgba(239,68,68,0.4);background:rgba(239,68,68,0.12);color:#fca5a5;border-radius:7px;padding:3px 9px;font-size:11.5px;cursor:pointer;">🗑️ Xóa tất cả tự tạo (${customCount})</button>` : ''}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto;padding-right:2px;">${rows}</div>
        <div style="margin-top:14px;text-align:right;"><button type="button" data-studio style="border:1px solid rgba(128,128,128,0.4);background:transparent;color:inherit;border-radius:8px;padding:6px 12px;cursor:pointer;">Theme Studio…</button></div>`;

      const drop = card.querySelector('[data-drop]');
      const input = card.querySelector('[data-file]');
      drop.addEventListener('click', () => input.click());
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.style.background = rgba(hexToRgbArr(accent), 0.22); });
      drop.addEventListener('dragleave', () => { drop.style.background = rgba(hexToRgbArr(accent), 0.08); });
      drop.addEventListener('drop', (e) => { e.preventDefault(); handle(e.dataTransfer.files && e.dataTransfer.files[0]); });
      input.addEventListener('change', () => handle(input.files && input.files[0]));
      card.querySelector('[data-close]').addEventListener('click', closeQuickThemeMenu);
      card.querySelector('[data-studio]').addEventListener('click', () => { closeQuickThemeMenu(); window.__ANTIGRAVITY_OPEN_THEME_MODAL__(); });
      const clearBtn = card.querySelector('[data-clear-custom]');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          if (clearAllCustomThemes()) render('🗑️ Đã xóa tất cả preset tự tạo.');
        });
      }
      const restoreBtn = card.querySelector('[data-restore-builtins]');
      if (restoreBtn) {
        restoreBtn.addEventListener('click', () => {
          restoreBuiltinThemes();
          render('↺ Đã khôi phục các preset gốc.');
        });
      }
      card.querySelectorAll('[data-theme]').forEach((el) => el.addEventListener('click', () => {
        const name = el.getAttribute('data-theme');
        applyTheme({ themeName: name, bubbleName: name });
        render(`Đã chuyển sang <b>${esc(name)}</b>`);
      }));
      card.querySelectorAll('[data-del]').forEach((el) => {
        el.addEventListener('mouseenter', () => { el.style.background = 'rgba(239,68,68,0.85)'; el.style.color = '#fff'; });
        el.addEventListener('mouseleave', () => { el.style.background = 'rgba(239,68,68,0.1)'; el.style.color = '#fca5a5'; });
        el.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const name = el.getAttribute('data-del');
          if (name && deletePreset(name)) {
            render(`🗑️ Đã xóa preset <b>${esc(name)}</b>`);
          }
        });
      });
    }

    async function handle(file) {
      if (!file) return;
      if (waitTimer) { clearInterval(waitTimer); waitTimer = null; }
      const started = Date.now();
      let baseMsg = 'Đang chuẩn bị ảnh…';
      const paintStatus = () => {
        const s0 = card.querySelector('[data-status]');
        if (s0) s0.innerHTML = `⏳ ${esc(baseMsg)} (${Math.floor((Date.now() - started) / 1000)}s)`;
      };
      paintStatus();
      waitTimer = setInterval(paintStatus, 1000);
      try {
        const r = await createThemeFromImageFile(file, (m) => { baseMsg = m; paintStatus(); });
        clearInterval(waitTimer); waitTimer = null;
        const sw = (c) => `<span style="display:inline-block;width:22px;height:22px;border-radius:6px;background:${toHex(c)};border:1px solid rgba(255,255,255,0.3);"></span>`;
        const wpBadge = r.wpMeta ? ` • ${r.wpMeta.width}×${r.wpMeta.height} 4K 16:9${r.wpMeta.aiOutpainted ? ' (AI vẽ bù)' : ''}` : '';
        render(`<div style="display:flex;align-items:center;gap:12px;"><img src="${r.wallpaper}" style="width:96px;height:60px;object-fit:cover;border-radius:8px;"><div><div>✅ Đã áp dụng <b>${esc(r.name)}</b> (${r.ai ? 'AI design' : (r.pal.isLight ? 'Light' : 'Dark') + ' Glass'}${esc(wpBadge)})</div>${r.aiNote ? '<div style="margin-top:4px;opacity:0.8;">⚠️ ' + esc(r.aiNote) + '</div>' : ''}<div style="display:flex;gap:6px;margin-top:6px;">${sw(r.pal.primary)}${sw(r.pal.secondary)}${sw(r.pal.overlay)}</div></div></div>`);
      } catch (err) {
        if (waitTimer) { clearInterval(waitTimer); waitTimer = null; }
        const st2 = card.querySelector('[data-status]');
        if (st2) st2.innerHTML = `⚠️ ${esc(err.message || err)}`;
      }
    }

    function hexToRgbArr(h) {
      const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
      if (!m) return [56, 189, 248];
      const v = parseInt(m[1], 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    }

    render('');
    bd.addEventListener('mousedown', (e) => { if (e.target === bd) closeQuickThemeMenu(); });
    document.body.appendChild(bd);
    anchor.setAttribute('aria-expanded', 'true');
    const onKey = (e) => {
      if (!document.getElementById('agy-theme-popup-backdrop')) { document.removeEventListener('keydown', onKey, true); document.removeEventListener('paste', onPaste, true); return; }
      if (e.key === 'Escape') closeQuickThemeMenu();
    };
    const onPaste = (e) => {
      const items = (e.clipboardData && e.clipboardData.items) || [];
      for (const it of items) if (it.type.startsWith('image/')) { handle(it.getAsFile()); e.preventDefault(); return; }
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('paste', onPaste, true);
    if (initialFile) handle(initialFile);
  }

  function isElementVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function findTopbarMountTarget() {
    const toolbar = document.querySelector('[data-testid="pane-titlebar-toolbar"]');
    if (isElementVisible(toolbar)) {
      const moreBtn = toolbar.querySelector('[data-testid="titlebar-more-actions"]');
      if (isElementVisible(moreBtn) && moreBtn.parentElement) {
        return { parent: moreBtn.parentElement, before: moreBtn, mode: 'native' };
      }
      const group = Array.from(toolbar.children).find((el) =>
        el.tagName === 'DIV' && !el.shadowRoot && !el.classList.contains('wm-capsule-host') && isElementVisible(el)
      ) || toolbar;
      return { parent: group, before: group.firstChild, mode: 'native' };
    }
    const anchorBtn =
      document.querySelector('[data-testid="titlebar-more-actions"]') ||
      document.querySelector('[data-testid="toggle-overview-panel"]');
    if (isElementVisible(anchorBtn) && anchorBtn.parentElement) {
      return { parent: anchorBtn.parentElement, before: anchorBtn, mode: 'native' };
    }
    const ideTitlebar = document.querySelector('.part.titlebar .titlebar-right');
    if (isElementVisible(ideTitlebar)) {
      return { parent: ideTitlebar, before: ideTitlebar.firstChild, mode: 'native' };
    }
    const titlebar =
      document.querySelector('[class*="@container/titlebar"]') ||
      document.querySelector('[data-main-content-header]') ||
      document.querySelector('header');
    if (isElementVisible(titlebar)) {
      const rightGroup = titlebar.lastElementChild || titlebar;
      if (isElementVisible(rightGroup)) {
        return { parent: rightGroup, before: rightGroup.firstChild, mode: 'native' };
      }
    }
    if (document.body) {
      return { parent: document.body, before: null, mode: 'floating' };
    }
    return null;
  }

  function isChatFeedHidden() {
    try {
      return localStorage.getItem(STORAGE_CHAT_FEED_HIDDEN) === '1';
    } catch (_) {
      return false;
    }
  }

  function syncChatFeedToggleBtn(btnOverride) {
    const btn = btnOverride || document.getElementById('agy-toggle-chat-feed-btn');
    if (!btn) return;
    const hidden = isChatFeedHidden();
    btn.setAttribute('aria-pressed', hidden ? 'true' : 'false');
    btn.setAttribute('aria-label', hidden ? 'Hiện khu vực trả lời' : 'Ẩn khu vực trả lời');
    btn.title = hidden ? 'Hiện lại khu vực trả lời' : 'Ẩn khu vực trả lời (xem hình nền)';
    btn.innerHTML = hidden
      ? '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  }

  function setChatFeedHidden(hidden) {
    const next = Boolean(hidden);
    try { localStorage.setItem(STORAGE_CHAT_FEED_HIDDEN, next ? '1' : '0'); } catch (_) {}
    if (document.body) {
      document.body.dataset.agyChatFeedHidden = next ? '1' : '0';
    }
    syncChatFeedToggleBtn();
  }

  function styleTopbarButton(btn, mode, floatingRightPx = 156) {
    btn.dataset.agyMountMode = mode;
    if (mode === 'floating') {
      const th = THEMES[getState().themeName] || THEMES[getDefaultThemeKey()] || {};
      btn.className = 'inline-flex items-center justify-center cursor-pointer select-none outline-none';
      btn.style.cssText = `position:fixed;top:8px;right:${floatingRightPx}px;z-index:2147482000;width:28px;height:28px;border-radius:8px;app-region:no-drag;background:${th.btnBg || 'rgba(15, 23, 42, 0.72)'};border:1px solid ${th.borderColor || 'rgba(255,255,255,0.18)'};color:${th.primary || '#38bdf8'};box-shadow:0 4px 14px rgba(0,0,0,0.35);`;
    } else {
      btn.className = 'agy-button agy-button-icon-lg inline-flex items-center font-medium transition-colors select-none outline-none cursor-pointer justify-center h-7 w-7 shrink-0 rounded-lg bg-transparent text-secondary-foreground hover:text-foreground hover:bg-secondary focus-visible:text-foreground focus-visible:bg-secondary';
      btn.style.cssText = 'app-region: no-drag;';
    }
  }

  function createChatFeedToggleButton(mode) {
    const btn = document.createElement('button');
    btn.id = 'agy-toggle-chat-feed-btn';
    btn.type = 'button';
    styleTopbarButton(btn, mode, 190);
    syncChatFeedToggleBtn(btn);
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setChatFeedHidden(!isChatFeedHidden());
    });
    return btn;
  }

  function createTopbarButton(mode) {
    const btn = document.createElement('button');
    btn.id = 'agy-custom-theme-topbar-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Custom Theme Studio');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.title = 'Custom Theme Studio (hoặc thả ảnh vào đây)';
    styleTopbarButton(btn, mode, 156);
    btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openCustomThemeModal();
    });
    const dropFile = (e) => { const f = e.dataTransfer && Array.from(e.dataTransfer.files || []).find((x) => /^image\//.test(x.type)); return f || null; };
    btn.addEventListener('dragenter', (e) => { e.preventDefault(); btn.style.boxShadow = '0 0 0 2px ' + ((THEMES[getState().themeName] || {}).primary || '#38bdf8'); });
    btn.addEventListener('dragover', (e) => { e.preventDefault(); });
    btn.addEventListener('dragleave', () => { btn.style.boxShadow = btn.dataset.agyMountMode === 'floating' ? '0 4px 14px rgba(0,0,0,0.35)' : ''; });
    btn.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); btn.style.boxShadow = btn.dataset.agyMountMode === 'floating' ? '0 4px 14px rgba(0,0,0,0.35)' : ''; const f = dropFile(e); openCustomThemeModal(f); });
    return btn;
  }

  function injectTopbarButton() {
    const target = findTopbarMountTarget();
    if (!target || !target.parent) return;

    const all = document.querySelectorAll('#agy-custom-theme-topbar-btn');
    if (all.length > 1) {
      for (let i = 1; i < all.length; i++) all[i].remove();
    }
    let existing = all[0] || null;

    if (existing && existing.isConnected) {
      const rect = existing.getBoundingClientRect();
      const visible = rect.width > 0 && rect.height > 0;
      const inTarget = existing.parentElement === target.parent;
      const sameMode = existing.dataset.agyMountMode === target.mode;
      if (!visible || !inTarget || !sameMode) {
        styleTopbarButton(existing, target.mode, 156);
        if (!inTarget) {
          if (target.before && target.before.parentElement === target.parent) {
            target.parent.insertBefore(existing, target.before);
          } else {
            target.parent.appendChild(existing);
          }
        }
      }
    } else {
      existing = createTopbarButton(target.mode);
      if (target.before && target.before.parentElement === target.parent) {
        target.parent.insertBefore(existing, target.before);
      } else {
        target.parent.appendChild(existing);
      }
    }

    const allToggle = document.querySelectorAll('#agy-toggle-chat-feed-btn');
    if (allToggle.length > 1) {
      for (let i = 1; i < allToggle.length; i++) allToggle[i].remove();
    }
    let toggleBtn = allToggle[0] || null;
    if (toggleBtn && toggleBtn.isConnected) {
      const tRect = toggleBtn.getBoundingClientRect();
      const tVisible = tRect.width > 0 && tRect.height > 0;
      const tInTarget = toggleBtn.parentElement === target.parent;
      const tSameMode = toggleBtn.dataset.agyMountMode === target.mode;
      if (!tVisible || !tInTarget || !tSameMode || toggleBtn.nextElementSibling !== existing) {
        styleTopbarButton(toggleBtn, target.mode, 190);
        if (target.mode === 'native' && existing && existing.parentElement === target.parent) {
          target.parent.insertBefore(toggleBtn, existing);
        } else if (!tInTarget) {
          target.parent.appendChild(toggleBtn);
        }
      }
      syncChatFeedToggleBtn(toggleBtn);
    } else {
      toggleBtn = createChatFeedToggleButton(target.mode);
      if (target.mode === 'native' && existing && existing.parentElement === target.parent) {
        target.parent.insertBefore(toggleBtn, existing);
      } else {
        target.parent.appendChild(toggleBtn);
      }
    }
  }

  function pickTawaGreeting() {
    const st = getState();
    const pool = Array.isArray(st.customGreetings) ? st.customGreetings.filter(Boolean) : [];
    if (!pool.length) return '';
    const prev = window.__AGY_LAST_GREETING__;
    const choices = pool.length > 1 ? pool.filter(s => s !== prev) : pool;
    const picked = choices[Math.floor(Math.random() * choices.length)] || pool[0];
    window.__AGY_LAST_GREETING__ = picked;
    return picked;
  }

  function syncEmptyGreeting(stOverride) {
    const st = stOverride || getState();
    const hasCustom = Array.isArray(st.customGreetings) && st.customGreetings.some(Boolean);
    if (!st.tawaGreeting || !hasCustom) {
      if (window.__AGY_GREETING_ACTIVE__) {
        window.__AGY_GREETING_ACTIVE__ = false;
        document.querySelectorAll('[data-agy-greeting]').forEach((el) => {
          el.removeAttribute('data-agy-greeting');
          delete el.dataset.agyGreetingOrig;
        });
      }
      return;
    }
    const shell = findActiveShell();
    if (!shell) return;
    const root = shell.querySelector('[data-main-content-body="true"]') || shell;
    const hasChat = Boolean(root.querySelector('[data-testid="agent-response"], .agy-user-bubble-frame'));
    if (hasChat) {
      window.__AGY_GREETING_NEED_FRESH__ = true;
      return;
    }
    const candidates = root.querySelectorAll('h1, h2, h3, p, div, span');
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.children.length > 0) continue;
      if (el.closest('.surface-composer, [data-testid="agent-response"], .agy-user-bubble-frame, .settings-modal-container, #agy-custom-theme-modal-backdrop, .bg-sidebar, [class*="@container/titlebar"], pre, code, button, input, textarea')) {
        continue;
      }
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 85) continue;
      if (!GREETING_RX.test(txt)) continue;
      if (!el.hasAttribute('data-agy-greeting') || window.__AGY_GREETING_NEED_FRESH__ || el.dataset.agyGreetingOrig !== txt) {
        el.dataset.agyGreetingOrig = txt;
        el.setAttribute('data-agy-greeting', pickTawaGreeting());
        window.__AGY_GREETING_NEED_FRESH__ = false;
      }
      window.__AGY_GREETING_ACTIVE__ = true;
      break;
    }
  }

  const taskVoiceState = {
    wasRunning: false,
    lastUrl: location.href,
    urlChangedAt: 0,
    userCancelledAt: 0,
    lastPlayedUrl: ''
  };

  function stopTaskAudio() {
    const audio = window.__AGY_TASK_AUDIO__;
    if (audio) {
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch (e) {}
      window.__AGY_TASK_AUDIO__ = null;
    }
  }

  function playOneShotTaskAudio(rawUrl, volPercent = 85) {
    const resolved = resolveMediaUrl(rawUrl);
    if (!resolved) return;
    stopTaskAudio();
    try {
      const audio = new Audio(resolved);
      audio.volume = Math.max(0, Math.min(1, (Number.isFinite(Number(volPercent)) ? Number(volPercent) : 85) / 100));
      window.__AGY_TASK_AUDIO__ = audio;
      const cleanup = () => {
        try {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        } catch (e) {}
        if (window.__AGY_TASK_AUDIO__ === audio) {
          window.__AGY_TASK_AUDIO__ = null;
        }
      };
      audio.addEventListener('ended', cleanup, { once: true });
      audio.addEventListener('error', cleanup, { once: true });
      audio.play().catch(cleanup);
    } catch (e) {}
  }

  function getActivePetVoices(stOverride) {
    const st = stOverride || getStateSafe();
    const th = THEMES[st.themeName] || THEMES[getDefaultThemeKey()] || {};
    const ov = st.petVoiceOverrides && st.petVoiceOverrides[st.themeName];
    if (ov && Array.isArray(ov.clips) && ov.clips.length > 0) return ov.clips;
    if (Array.isArray(th.petVoices) && th.petVoices.length > 0) return th.petVoices;
    return [];
  }

  window.__AGY_VOICE_GEN_PENDING__ = window.__AGY_VOICE_GEN_PENDING__ || {};
  window.__AGY_VOICE_GEN_CB__ = (id, json) => {
    const p = window.__AGY_VOICE_GEN_PENDING__[id];
    if (!p) return;
    delete window.__AGY_VOICE_GEN_PENDING__[id];
    clearTimeout(p.t);
    try {
      const r = JSON.parse(json);
      if (r && r.ok) p.resolve(r);
      else p.reject(new Error((r && r.error) || 'Không tạo được voice cho Pet'));
    } catch (e) { p.reject(e); }
  };

  function requestPetVoiceGeneration(payloadObj) {
    if (typeof window.agyGeneratePetVoice !== 'function') {
      return Promise.reject(new Error('Daemon chưa hỗ trợ agyGeneratePetVoice — hãy chạy install-win.ps1'));
    }
    return new Promise((resolve, reject) => {
      const id = 'v' + Date.now() + Math.random().toString(36).slice(2, 6);
      const t = setTimeout(() => {
        delete window.__AGY_VOICE_GEN_PENDING__[id];
        reject(new Error('Tạo voice quá thời gian chờ'));
      }, 45000);
      window.__AGY_VOICE_GEN_PENDING__[id] = { resolve, reject, t };
      try { window.agyGeneratePetVoice(JSON.stringify({ id, ...payloadObj })); }
      catch (e) { clearTimeout(t); delete window.__AGY_VOICE_GEN_PENDING__[id]; reject(e); }
    });
  }

  function playRandomTaskVoice(ignoreEnabled = false) {
    const st = getState();
    if (!ignoreEnabled && !st.taskVoiceEnabled) return;
    const petPool = st.syncPetVoice !== false ? getActivePetVoices(st) : [];
    const pool = petPool.length > 0 ? petPool : getMediaLibrary('audio');
    if (pool.length === 0) return;
    const choices = pool.length > 1
      ? pool.filter((item) => !isSameMediaUrl(item.url, taskVoiceState.lastPlayedUrl))
      : pool;
    const picked = choices[Math.floor(Math.random() * choices.length)] || pool[0];
    if (!picked || !picked.url) return;
    taskVoiceState.lastPlayedUrl = picked.url;
    playOneShotTaskAudio(picked.url, st.taskVoiceVol);
  }
  window.__ANTIGRAVITY_TEST_TASK_VOICE__ = () => playRandomTaskVoice(true);

  function syncTaskCompletionVoice() {
    if (location.href !== taskVoiceState.lastUrl) {
      taskVoiceState.lastUrl = location.href;
      taskVoiceState.urlChangedAt = Date.now();
      taskVoiceState.wasRunning = false;
      if (window.__AGY_TASK_COMPLETE_TIMER__) {
        clearTimeout(window.__AGY_TASK_COMPLETE_TIMER__);
        window.__AGY_TASK_COMPLETE_TIMER__ = null;
      }
      return;
    }
    const shell = findActiveShell();
    if (!shell) return;
    const isRunning = Boolean(shell.querySelector('[data-testid="input-cancel-button"]'));
    if (isRunning) {
      if (window.__AGY_TASK_COMPLETE_TIMER__) {
        clearTimeout(window.__AGY_TASK_COMPLETE_TIMER__);
        window.__AGY_TASK_COMPLETE_TIMER__ = null;
      }
      taskVoiceState.wasRunning = true;
      return;
    }
    if (!taskVoiceState.wasRunning || window.__AGY_TASK_COMPLETE_TIMER__) return;
    window.__AGY_TASK_COMPLETE_TIMER__ = setTimeout(() => {
      window.__AGY_TASK_COMPLETE_TIMER__ = null;
      const curShell = findActiveShell();
      if (!curShell || curShell.querySelector('[data-testid="input-cancel-button"]')) {
        return;
      }
      taskVoiceState.wasRunning = false;
      const now = Date.now();
      if (location.href !== taskVoiceState.lastUrl) return;
      if (now - taskVoiceState.urlChangedAt < 1200) return;
      if (now - taskVoiceState.userCancelledAt < 1800) return;
      if (!curShell.querySelector('[data-testid="agent-response"]')) return;
      playRandomTaskVoice(false);
    }, 450);
  }

  window.__AGY_INTERNAL__ = Object.assign(window.__AGY_INTERNAL__ || {}, {
    THEMES, BOOT_ASSETS, THEME_KEYS, DEFAULT_THEME_KEY, getDefaultThemeKey,
    STORAGE_THEME, STORAGE_BUBBLE, STORAGE_INPUT, STORAGE_DIMMING,
    STORAGE_WP_ENABLED, STORAGE_WP_MODE, STORAGE_CUSTOM_WP, STORAGE_CUSTOM_VIDEO,
    STORAGE_TASK_VOICE_ENABLED, STORAGE_TASK_VOICE_VOL, STORAGE_CUSTOM_GREETINGS,
    STORAGE_USER_AVATAR, STORAGE_AGENT_AVATAR, STORAGE_GLASS_BLUR,
    STORAGE_AVATAR_SIZE, STORAGE_AVATAR_RADIUS, STORAGE_BOOT_INTRO,
    STORAGE_SKETCH_REVEAL, STORAGE_TAWA_GREETING, STORAGE_PET_ENABLED, STORAGE_PET_CHAT_DOCK,
    CHECK_SVG,
    escapeHtml: escHtml, canonicalMediaKey, isSameMediaUrl, deriveMediaName,
    getMediaLibrary, upsertSavedMedia, removeSavedMediaFromStore,
    normalizeGreetingLines, getState, resolveMediaUrl, sanitizeCssUrl,
    resolveDynamicPack, syncDynamicFxLayer, mountBetterPet, syncBetterPet, removeBetterPet,
    syncComposerHost, findActiveShell, clearRevealRaf, clearBootTimers, stopBootAudio,
    teardownBootOverlay, scheduleRevealWhenReady, applyTheme,
    syncEmptyGreeting, playOneShotTaskAudio, playRandomTaskVoice,
    mountBootSequence, triggerSketchBloomReveal
  });

  function tick() {
    injectTopbarButton();
    injectMainSidebarButton();
    injectSettingsModalButton();
    hookSidebarScroll();
    hookShellMetrics();
    syncEmptyGreeting();
    syncComposerHost();
    syncCustomBrandLogo();
    syncLayoutCollapsers();
    syncScrollControls();
    syncTaskCompletionVoice();
    syncTelemetryState();
  }

  function scheduleTick(mutations) {
    if (window.__AGY_COLLAPSE_PAUSE_UNTIL__ && Date.now() < window.__AGY_COLLAPSE_PAUSE_UNTIL__) return;
    if (Array.isArray(mutations) && mutations.length > 0) {
      let hasAppMutation = false;
      for (let i = 0; i < mutations.length; i++) {
        const tgt = mutations[i] && mutations[i].target;
        const el = tgt && tgt.nodeType === 1 ? tgt : (tgt ? tgt.parentElement : null);
        if (!el || !el.closest || !el.closest('#agy-better-pet, #agy-scroll-controls, #agy-dynamic-fx-layer, #agy-custom-theme-modal-backdrop, #agy-boot-overlay, #agy-bg-emblem-watermark')) {
          hasAppMutation = true;
          break;
        }
      }
      if (!hasAppMutation) return;
    }
    if (window.__AGY_TICK_TIMER__ || window.__AGY_TICK_RAF__) return;
    window.__AGY_TICK_TIMER__ = setTimeout(() => {
      window.__AGY_TICK_TIMER__ = 0;
      window.__AGY_TICK_RAF__ = requestAnimationFrame(() => {
        window.__AGY_TICK_RAF__ = 0;
        tick();
      });
    }, 140);
  }

  clearTitleBarTimers();
  if (window.__AGY_TOPBAR_WATCHDOG__) {
    clearInterval(window.__AGY_TOPBAR_WATCHDOG__);
    window.__AGY_TOPBAR_WATCHDOG__ = null;
  }
  if (window.__AGY_VIDEO_WATCHDOG__) {
    clearInterval(window.__AGY_VIDEO_WATCHDOG__);
    window.__AGY_VIDEO_WATCHDOG__ = null;
  }
  if (window.__AGY_TICK_TIMER__) {
    clearTimeout(window.__AGY_TICK_TIMER__);
    window.__AGY_TICK_TIMER__ = 0;
  }
  if (window.__AGY_TICK_RAF__) {
    cancelAnimationFrame(window.__AGY_TICK_RAF__);
    window.__AGY_TICK_RAF__ = 0;
  }
  if (window.__AGY_SHELL_RO__) {
    try { window.__AGY_SHELL_RO__.disconnect(); } catch (e) {}
    window.__AGY_SHELL_RO__ = null;
  }
  if (window.__AGY_SCROLL_AC__) {
    try { window.__AGY_SCROLL_AC__.abort(); } catch (e) {}
  }
  if (window.__AGY_TASK_COMPLETE_TIMER__) {
    clearTimeout(window.__AGY_TASK_COMPLETE_TIMER__);
    window.__AGY_TASK_COMPLETE_TIMER__ = null;
  }
  window.__AGY_SCROLL_AC__ = new AbortController();
  document.addEventListener('click', (e) => {
    if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-testid="input-cancel-button"]')) {
      taskVoiceState.userCancelledAt = Date.now();
    }
  }, { capture: true, signal: window.__AGY_SCROLL_AC__.signal });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'd') {
      taskVoiceState.userCancelledAt = Date.now();
    }
  }, { capture: true, signal: window.__AGY_SCROLL_AC__.signal });
  window.addEventListener('load', () => { scheduleTitleBarSync(); injectTopbarButton(); }, { signal: window.__AGY_SCROLL_AC__.signal });
  window.addEventListener('focus', () => { syncTitleBarOverlay(); injectTopbarButton(); }, { signal: window.__AGY_SCROLL_AC__.signal });
  window.addEventListener('popstate', () => scheduleTick(), { signal: window.__AGY_SCROLL_AC__.signal });
  window.addEventListener('hashchange', () => scheduleTick(), { signal: window.__AGY_SCROLL_AC__.signal });
  document.addEventListener('visibilitychange', () => {
    const vid = document.getElementById('agy-live-bg-video');
    if (document.hidden) {
      if (vid && !vid.paused) {
        vid.dataset.agyPausedByHidden = '1';
        try { vid.pause(); } catch (e) {}
      }
      return;
    }
    syncTitleBarOverlay();
    injectTopbarButton();
    if (vid && vid.dataset.agyPausedByHidden === '1') {
      delete vid.dataset.agyPausedByHidden;
      const cur = getState();
      if (cur.themeMode === 'dynamic' && cur.wpEnabled && cur.wpMode !== 'image' && vid.getAttribute('data-src')) {
        vid.play().catch(() => {});
      }
    }
  }, { signal: window.__AGY_SCROLL_AC__.signal });
  document.querySelectorAll('[data-agy-scroll-bound]').forEach(el => delete el.dataset.agyScrollBound);
  document.querySelectorAll('[data-agy-tbo-mounted]').forEach(el => delete el.dataset.agyTboMounted);
  const staleBackdrop = document.getElementById('agy-custom-theme-modal-backdrop');
  if (staleBackdrop) staleBackdrop.remove();
  const staleTopbarBtn = document.getElementById('agy-custom-theme-topbar-btn');
  if (staleTopbarBtn) staleTopbarBtn.remove();
  const staleChatFeedBtn = document.getElementById('agy-toggle-chat-feed-btn');
  if (staleChatFeedBtn) staleChatFeedBtn.remove();
  const staleQuickMenu = document.getElementById('agy-theme-popup-backdrop');
  if (staleQuickMenu) staleQuickMenu.remove();
  const staleSidebarBtn = document.getElementById('agy-custom-theme-sidebar-btn');
  if (staleSidebarBtn) staleSidebarBtn.remove();
  const staleSettingsBtn = document.getElementById('agy-custom-theme-settings-btn');
  if (staleSettingsBtn) staleSettingsBtn.remove();

  window.__AGY_HOLE_EL__ = null;
  if (window.__AGY_MODAL_OBSERVER__) {
    window.__AGY_MODAL_OBSERVER__.disconnect();
  }
  window.__AGY_MODAL_OBSERVER__ = new MutationObserver(scheduleTick);
  const attachModalObserver = () => {
    const obsTarget = document.body || document.documentElement;
    if (obsTarget && window.__AGY_MODAL_OBSERVER__) {
      window.__AGY_MODAL_OBSERVER__.observe(obsTarget, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-has-browser-hole', 'data-browser-hole']
      });
    }
  };
  if (document.body) {
    attachModalObserver();
  } else {
    window.addEventListener('DOMContentLoaded', attachModalObserver, { once: true });
  }
  if (window.__AGY_TOPBAR_WATCHDOG__) {
    clearInterval(window.__AGY_TOPBAR_WATCHDOG__);
  }
  window.__AGY_TOPBAR_WATCHDOG__ = setInterval(() => {
    try { injectTopbarButton(); } catch (e) {}
  }, 2000);
  if (window.__AGY_VIDEO_WATCHDOG__) {
    clearInterval(window.__AGY_VIDEO_WATCHDOG__);
  }
  window.__AGY_VIDEO_WATCHDOG__ = setInterval(() => {
    try {
      if (document.hidden) return;
      const vid = document.getElementById('agy-live-bg-video');
      if (!vid || vid.style.display === 'none' || vid.readyState < 2 || !vid.getAttribute('data-src')) return;
      if (vid.paused) {
        vid.play().catch(() => {});
        return;
      }
      const curT = vid.currentTime;
      if (vid.__agyLastTime !== undefined && curT === vid.__agyLastTime) {
        vid.__agyStallCount = (vid.__agyStallCount || 0) + 1;
        if (vid.__agyStallCount >= 4) {
          vid.__agyStallCount = 0;
          try { vid.load(); } catch (_) {}
          vid.play().catch(() => {});
        }
      } else {
        vid.__agyStallCount = 0;
      }
      vid.__agyLastTime = curT;
    } catch (e) {}
  }, 1500);
  tick();

  return 'Antigravity Custom Theme Engine Ready!';
})();