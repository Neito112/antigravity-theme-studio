'use strict';

function buildPetOverlayHtml(mediaBaseUrl) {
    const base = String(mediaBaseUrl || 'http://127.0.0.1:47821').replace(/\/+$/, '');
    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Antigravity Pet Overlay</title>
<script src="qrc:///qtwebchannel/qwebchannel.js"></script>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent !important;
    user-select: none;
    -webkit-user-select: none;
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  }

  @keyframes agyPetIdleBreathe {
    0%, 100% { transform: translateY(var(--pet-launch-shift, 0px)) scale(1); }
    50% { transform: translateY(calc(var(--pet-launch-shift, 0px) - 2px)) scale(1.015); }
  }
  @keyframes agyPetWorkBob {
    0%, 100% { transform: translateY(var(--pet-launch-shift, 0px)) scale(1); }
    50% { transform: translateY(calc(var(--pet-launch-shift, 0px) - 4px)) scale(1.03); }
  }
  @keyframes agyPetWaitBounce {
    0%, 100% { transform: translateY(var(--pet-launch-shift, 0px)); }
    45% { transform: translateY(calc(var(--pet-launch-shift, 0px) - 5px)); }
  }
  @keyframes agyPetWaveTilt {
    0%, 100% { transform: translateY(var(--pet-launch-shift, 0px)) rotate(0deg); }
    25% { transform: translateY(calc(var(--pet-launch-shift, 0px) - 3px)) rotate(-5deg); }
    75% { transform: translateY(calc(var(--pet-launch-shift, 0px) - 3px)) rotate(5deg); }
  }
  @keyframes agyPetJumpArc {
    0%, 100% { transform: translateY(var(--pet-launch-shift, 0px)) scale(1); }
    45% { transform: translateY(calc(var(--pet-launch-shift, 0px) - 10px)) scale(1.05); }
  }
  @keyframes agyPetFailDroop {
    0%, 100% { transform: translateY(var(--pet-launch-shift, 0px)) rotate(0deg); }
    50% { transform: translateY(calc(var(--pet-launch-shift, 0px) + 2px)) rotate(-3deg); }
  }
  @keyframes agyTelemetryPulse {
    0%, 100% { opacity: 0.7; transform: scale(0.95); }
    50% { opacity: 1; transform: scale(1.15); }
  }
  @keyframes agyShimmerSweep {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
  @keyframes agyOrnamentFloat {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-2.5px); }
  }

  #agy-better-pet {
    position: fixed;
    z-index: 2147483003;
    left: 57px;
    top: 16px;
    width: 96px;
    aspect-ratio: 192 / 208;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-drag: none;
    outline: none;
    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.42));
  }
  #agy-better-pet[data-pet-dragging="true"] {
    cursor: grabbing;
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
    --pet-launch-shift: -12px;
    animation: none;
    transform: translateY(-12px) scale(1.06);
    transition: transform 0.2s cubic-bezier(0.34, 1.3, 0.64, 1);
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
    max-width: 196px;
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
    background: var(--pet-surface, rgba(12, 16, 28, 0.88));
    border: 1px solid var(--pet-rim-border, rgba(255, 255, 255, 0.16));
    box-shadow: inset 0 1px 0 var(--pet-inner-sheen, rgba(255, 255, 255, 0.2)), 0 6px 16px rgba(0, 0, 0, 0.44), 0 0 10px var(--pet-glow, rgba(56, 189, 248, 0.22));
    color: var(--pet-ink, #f8fafc);
    font: 600 11px/1 system-ui, -apple-system, sans-serif;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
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

  #agy-better-pet-menu {
    position: fixed;
    z-index: 2147483005;
    min-width: 218px;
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
  }
  #agy-better-pet-menu[hidden] {
    display: none !important;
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

  /* Case B Standalone Composer (pixel-identical to .surface-composer + .surface-composer-card) */
  #agy-overlay-composer-wrap {
    position: fixed;
    z-index: 2147483002;
    left: 18px;
    top: 162px;
    width: 340px;
    overflow: visible;
  }
  #agy-overlay-composer-wrap[hidden] {
    display: none !important;
  }
  .surface-composer {
    position: relative;
    background: var(--comp-frame-bg, linear-gradient(135deg, rgba(56, 189, 248, 0.72), rgba(168, 85, 247, 0.68)));
    border: 0;
    border-radius: var(--pet-radius, 14px);
    padding: 1.2px;
    box-shadow: 0 8px 26px rgba(0, 0, 0, 0.34), 0 0 12px var(--pet-glow, transparent);
    overflow: visible;
  }
  .surface-composer::before {
    content: "";
    position: absolute;
    display: var(--sticker-display, none);
    top: var(--sticker-top, -15px);
    right: var(--sticker-right, 16px);
    width: var(--sticker-w, 84px);
    height: var(--sticker-h, 28px);
    background-image: var(--sticker-url, none);
    background-size: contain;
    background-position: var(--sticker-pos, center);
    background-repeat: no-repeat;
    z-index: 30;
    pointer-events: none;
    animation: agyOrnamentFloat 4.5s ease-in-out infinite;
  }
  .surface-composer-card {
    background: var(--comp-card-bg, rgba(12, 16, 28, 0.94));
    border-radius: calc(var(--pet-radius, 14px) - 1px);
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: var(--comp-ink, #f8fafc);
  }
  .agy-chat-link-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--comp-pill-border, rgba(255,255,255,0.10));
  }
  .agy-chat-link-title {
    font: 600 11px/1.25 system-ui, -apple-system, sans-serif;
    color: var(--pet-muted, #cbd5e1);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }
  .agy-chat-link-title:hover { color: var(--pet-accent, #38bdf8); }
  .agy-chat-switch-btn {
    padding: 2px 7px;
    border-radius: 9999px;
    border: 1px solid var(--comp-pill-border, rgba(255,255,255,0.14));
    background: var(--comp-pill-bg, rgba(255,255,255,0.06));
    color: var(--comp-ink, #f8fafc);
    font: 500 10.5px/1.2 system-ui, -apple-system, sans-serif;
    cursor: pointer;
    flex-shrink: 0;
  }
  #agy-overlay-chat-input {
    width: 100%;
    min-height: 36px;
    max-height: 200px;
    border: 0;
    outline: none;
    resize: none;
    background: transparent;
    color: var(--comp-ink, #f8fafc);
    font: 400 13px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif;
    overflow-y: auto;
    scrollbar-width: none;
  }
  #agy-overlay-chat-input::placeholder {
    color: var(--pet-muted, #94a3b8);
    opacity: 0.72;
  }
  .agy-comp-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .agy-comp-pills {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    min-width: 0;
  }
  .agy-comp-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 9999px;
    background: var(--comp-pill-bg, rgba(255, 255, 255, 0.08));
    border: 1px solid var(--comp-pill-border, rgba(255, 255, 255, 0.14));
    color: var(--comp-ink, #f8fafc);
    font: 500 11px/1.3 system-ui, -apple-system, sans-serif;
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .agy-comp-send {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 9999px;
    border: 1px solid var(--pet-accent, #38bdf8);
    background: var(--pet-accent, #38bdf8);
    color: #0b1020;
    cursor: pointer;
    flex-shrink: 0;
  }
  .agy-launcher-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .agy-launcher-status {
    font: 600 11px/1.3 system-ui, -apple-system, sans-serif;
    color: var(--pet-muted, #cbd5e1);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .agy-launcher-open-btn {
    padding: 4px 10px;
    border-radius: 9999px;
    border: 1px solid var(--pet-accent, #38bdf8);
    background: var(--pet-accent, #38bdf8);
    color: #0b1020;
    font: 700 11px/1.2 system-ui, -apple-system, sans-serif;
    cursor: pointer;
    flex-shrink: 0;
  }
  .agy-launcher-tabs {
    display: flex;
    gap: 6px;
  }
  .agy-launcher-tab {
    flex: 1;
    padding: 5px 8px;
    border-radius: 8px;
    border: 1px solid var(--comp-pill-border, rgba(255,255,255,0.14));
    background: var(--comp-pill-bg, rgba(255,255,255,0.06));
    color: var(--comp-ink, #f8fafc);
    font: 600 11px/1.2 system-ui, -apple-system, sans-serif;
    cursor: pointer;
    opacity: 0.78;
  }
  .agy-launcher-tab[data-active="1"] {
    opacity: 1;
    border-color: var(--pet-accent, #38bdf8);
    box-shadow: 0 0 0 1px var(--pet-accent, #38bdf8) inset;
  }
  .agy-launcher-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 175px;
    overflow-y: auto;
    scrollbar-width: thin;
  }
  .agy-launcher-item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    width: 100%;
    padding: 7px 9px;
    border: 1px solid transparent;
    border-radius: 9px;
    background: rgba(255, 255, 255, 0.04);
    color: var(--comp-ink, #f8fafc);
    text-align: left;
    cursor: pointer;
  }
  .agy-launcher-item:hover {
    background: rgba(255, 255, 255, 0.10);
    border-color: var(--pet-accent, #38bdf8);
  }
  .agy-launcher-item__title {
    font: 600 12px/1.25 system-ui, -apple-system, sans-serif;
    width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .agy-launcher-item__sub {
    font: 400 10.5px/1.2 system-ui, -apple-system, sans-serif;
    color: var(--pet-muted, #94a3b8);
    width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .agy-pet-comp-resizer {
    position: fixed;
    z-index: 2147483004;
    width: 10px;
    cursor: ew-resize;
    display: flex;
    align-items: center;
    justify-content: center;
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
</style>
</head>
<body>
  <div id="agy-better-pet" role="group" aria-label="Companion Pet" data-pet-state="idle" data-pet-dragging="false" data-pet-chat-open="false" data-pet-tone="idle">
    <div class="agy-better-pet__body" aria-hidden="true"></div>
    <span class="agy-better-pet__badge" aria-hidden="true"></span>
    <div class="agy-better-pet__tooltip">Companion</div>
    <button id="agy-better-pet-pill" type="button" aria-expanded="false" title="Bấm để mở/đóng khung chat ngay dưới Pet (Chuột phải để tùy chọn)">
      <span class="agy-better-pet-pill__dot" aria-hidden="true"></span>
      <span class="agy-better-pet-pill__label">Companion · Idle</span>
      <span id="agy-better-pet-pill-chevron" class="agy-better-pet-pill__chevron" aria-hidden="true">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
      </span>
    </button>
  </div>

  <div id="agy-better-pet-menu" role="menu" hidden></div>

  <div id="agy-overlay-composer-wrap" hidden>
    <div class="surface-composer">
      <div class="surface-composer-card">
        <div id="agy-direct-chat-box">
          <div class="agy-chat-link-bar">
            <span class="agy-chat-link-title" id="agy-chat-link-title" title="Bấm để mở Antigravity tới đoạn chat này">💬 Chat đang mở</span>
            <button type="button" class="agy-chat-switch-btn" id="agy-chat-switch-btn">📂 Đổi Chat / Project</button>
          </div>
          <textarea id="agy-overlay-chat-input" rows="2" placeholder="Nhắn trực tiếp tới đoạn chat đang mở... (Enter để gửi, Esc để đóng)"></textarea>
          <div class="agy-comp-toolbar">
            <div class="agy-comp-pills">
              <span class="agy-comp-pill" id="agy-overlay-model-pill" hidden></span>
              <span class="agy-comp-pill" id="agy-overlay-perm-pill" hidden></span>
            </div>
            <button type="button" class="agy-comp-send" id="agy-overlay-send-btn" title="Gửi (Enter)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </div>
        </div>
        <div id="agy-launcher-box" hidden>
          <div class="agy-launcher-head">
            <span class="agy-launcher-status" id="agy-launcher-status">Antigravity đang đóng</span>
            <button type="button" class="agy-launcher-open-btn" id="agy-launcher-open-app">🚀 Mở Antigravity</button>
          </div>
          <div class="agy-launcher-tabs">
            <button type="button" class="agy-launcher-tab" id="agy-tab-chats" data-active="1">💬 Đoạn chat</button>
            <button type="button" class="agy-launcher-tab" id="agy-tab-projects" data-active="0">📁 Projects</button>
          </div>
          <div class="agy-launcher-list" id="agy-launcher-list"></div>
        </div>
      </div>
    </div>
  </div>
  <div id="agy-pet-comp-resize-l" class="agy-pet-comp-resizer" hidden title="Kéo để co / dãn chiều rộng khung chat"></div>
  <div id="agy-pet-comp-resize-r" class="agy-pet-comp-resizer" hidden title="Kéo để co / dãn chiều rộng khung chat"></div>

<script>
(() => {
  const MEDIA_BASE = ${JSON.stringify(base)};
  const PET_SHEET = { columns: 8, rows: 11, cellWidth: 192, cellHeight: 208 };
  const PET_WIDTH_PX = 96;
  const PET_HEIGHT_PX = 104;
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
  const PET_IDLE_SLOW = PET_IDLE_FRAMES.map((f) => ({ ...f, frameDurationMs: f.frameDurationMs * 2 }));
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

  function buildPetSequence(state, reducedMotion) {
    const frames = PET_STATES[state] || PET_STATES.idle;
    if (reducedMotion) return { frames: [frames[0]], loopStartIndex: null };
    if (state === 'idle') return { frames: PET_IDLE_SLOW, loopStartIndex: 0 };
    if (state === 'running') return { frames, loopStartIndex: 0 };
    const burst = [...frames, ...frames, ...frames];
    return { frames: [...burst, ...PET_IDLE_SLOW], loopStartIndex: burst.length };
  }
  function petBgPosFor(frame) {
    return \`\${(frame.columnIndex / (PET_SHEET.columns - 1)) * 100}% \${(frame.rowIndex / (PET_SHEET.rows - 1)) * 100}%\`;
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
  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function resolveMediaUrl(u) {
    const s = String(u || '').trim();
    if (!s) return '';
    if (/^(https?:|data:|blob:)/i.test(s)) return s;
    return MEDIA_BASE + '/' + s.replace(/^\\/+/, '');
  }

  let pyBridge = null;
  if (typeof QWebChannel === 'function' && window.qt && window.qt.webChannelTransport) {
    try {
      new QWebChannel(window.qt.webChannelTransport, (channel) => {
        pyBridge = channel.objects.pyBridge || null;
      });
    } catch (_) {}
  }

  const pet = document.getElementById('agy-better-pet');
  const body = pet.querySelector('.agy-better-pet__body');
  const tooltip = pet.querySelector('.agy-better-pet__tooltip');
  const pill = document.getElementById('agy-better-pet-pill');
  const pillLabelEl = pill.querySelector('.agy-better-pet-pill__label');
  const menu = document.getElementById('agy-better-pet-menu');
  const compWrap = document.getElementById('agy-overlay-composer-wrap');
  const directChatBox = document.getElementById('agy-direct-chat-box');
  const launcherBox = document.getElementById('agy-launcher-box');
  const chatLinkTitle = document.getElementById('agy-chat-link-title');
  const chatSwitchBtn = document.getElementById('agy-chat-switch-btn');
  const chatInput = document.getElementById('agy-overlay-chat-input');
  const sendBtn = document.getElementById('agy-overlay-send-btn');
  const modelPill = document.getElementById('agy-overlay-model-pill');
  const permPill = document.getElementById('agy-overlay-perm-pill');
  const launcherStatus = document.getElementById('agy-launcher-status');
  const launcherOpenAppBtn = document.getElementById('agy-launcher-open-app');
  const tabChats = document.getElementById('agy-tab-chats');
  const tabProjects = document.getElementById('agy-tab-projects');
  const launcherList = document.getElementById('agy-launcher-list');
  const resizeL = document.getElementById('agy-pet-comp-resize-l');
  const resizeR = document.getElementById('agy-pet-comp-resize-r');
  let launcherTab = 'chats';
  let launcherData = { chats: [], projects: [] };
  let forceLauncher = false;

  let state = {
    statusState: 'idle',
    pillLabel: 'Companion · Idle',
    pillTone: 'idle',
    activePetName: 'Companion',
    petSpriteUrl: 'assets/pets/rocky.webp',
    voiceClips: [],
    syncPetVoice: true,
    taskVoiceEnabled: true,
    taskVoiceVol: 0.75,
    petChatDocked: true,
    primary: '#38bdf8',
    secondary: '#a855f7',
    glow: 'rgba(56, 189, 248, 0.28)',
    isLight: false,
    soundEnabled: true,
    soundVolume: 0.4,
    soundProfile: 'default',
    soundSynth: null,
    compW: 340
  };

  let petOffX = 57;
  let petOffY = 16;
  let caseBOpen = false;
  let caseAOpen = false;
  let desiredCompW = 340;
  let transient = null;
  let reactionState = null;
  let reactionTimer = null;
  let pointerAt = null;
  let pointerAtTime = 0;
  let pointerResumeTimer = null;
  let playing = 'idle';
  let reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sequence = buildPetSequence('idle', reducedMotion);
  let frameIndex = 0;
  let frameTimer = null;
  let looking = false;
  let drag = null;
  let lastVoiceUrl = '';

  // WebAudio click sound
  let audioCtx = null;
  function playTone(freq, wave, dur, gainVal, attack, release) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = wave || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const vol = Math.max(0.01, Math.min(1, Number(state.soundVolume) || 0.4));
      const peak = gainVal * vol;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + (attack || 0.005));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (dur || 0.09));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + (dur || 0.09) + 0.02);
    } catch (_) {}
  }
  function playClickSound() {
    if (state.soundEnabled === false || (Number(state.soundVolume) || 0) <= 0) return;
    const synth = state.soundSynth;
    if (synth && Array.isArray(synth.notes) && synth.notes.length > 0) {
      const wave = synth.waveform || 'sine';
      const f1 = synth.notes[0];
      const f2 = synth.notes.length > 1 ? synth.notes[synth.notes.length - 1] : Math.min(2400, f1 * 1.25);
      const gain = wave === 'square' ? 0.18 : 0.28;
      playTone(f1, wave, 0.07, gain, 0.004, 0.055);
      setTimeout(() => playTone(f2, wave, 0.06, gain * 0.75, 0.004, 0.045), 34);
      return;
    }
    const profile = state.soundProfile || 'default';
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

  function playRandomVoice() {
    const clips = Array.isArray(state.voiceClips) ? state.voiceClips : [];
    if (clips.length === 0) return;
    const choices = clips.length > 1 ? clips.filter((c) => (c.url || c) !== lastVoiceUrl) : clips;
    const picked = choices[Math.floor(Math.random() * choices.length)] || clips[0];
    const url = resolveMediaUrl(typeof picked === 'string' ? picked : picked.url);
    if (!url) return;
    lastVoiceUrl = url;
    try {
      const a = new Audio(url);
      a.volume = Math.max(0.05, Math.min(1, Number(state.taskVoiceVol) || 0.75));
      a.play().catch(() => {});
    } catch (_) {}
  }

  function postAction(obj) {
    if (pyBridge && typeof pyBridge.postAction === 'function') {
      pyBridge.postAction(JSON.stringify(obj));
      return;
    }
    fetch(MEDIA_BASE + '/api/pet-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(obj)
    }).catch(() => {});
  }

  function effectiveState() {
    if (transient) return transient;
    if (reactionState) return reactionState;
    return state.statusState || 'idle';
  }
  function currentLookFrame() {
    if (drag) return null;
    if (!PET_LOOKING_STATES.has(playing)) return null;
    if (pointerAt && (Date.now() - pointerAtTime < 1200)) {
      const cx = petOffX + PET_WIDTH_PX / 2;
      const cy = petOffY + PET_HEIGHT_PX / 2;
      if (Math.hypot(pointerAt.x - cx, pointerAt.y - cy) <= 220) {
        return petLookFrameFor({ left: petOffX, top: petOffY, width: PET_WIDTH_PX, height: PET_HEIGHT_PX }, pointerAt);
      }
    }
    return null;
  }
  function paint() {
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
  }
  function scheduleFrame() {
    clearTimeout(frameTimer);
    frameTimer = null;
    if (looking) return;
    const frame = sequence.frames[frameIndex];
    if (!frame || sequence.frames.length < 2) return;
    frameTimer = setTimeout(() => {
      const next = frameIndex + 1;
      if (next < sequence.frames.length) frameIndex = next;
      else if (sequence.loopStartIndex !== null) frameIndex = sequence.loopStartIndex;
      else return;
      paint();
      scheduleFrame();
    }, frame.frameDurationMs);
  }
  function rebuild() {
    sequence = buildPetSequence(playing, reducedMotion);
    frameIndex = 0;
    paint();
    scheduleFrame();
  }
  function refresh() {
    const next = effectiveState();
    if (next !== playing) {
      playing = next;
      pet.dataset.petState = next;
      rebuild();
    } else {
      paint();
    }
    pet.dataset.petTone = state.pillTone || 'idle';
    pillLabelEl.textContent = state.pillLabel || \`\${state.activePetName || 'Companion'} · Idle\`;
    pet.dataset.petChatOpen = (caseBOpen || caseAOpen) ? 'true' : 'false';
    pill.setAttribute('aria-expanded', (caseBOpen || caseAOpen) ? 'true' : 'false');
  }

  function applyState(next) {
    if (!next || typeof next !== 'object') return;
    state = { ...state, ...next };
    if (Number.isFinite(Number(next.compW)) && Number(next.compW) >= 280) {
      desiredCompW = Number(next.compW);
    }
    const root = document.documentElement.style;
    const sheetUrl = resolveMediaUrl(state.petSpriteUrl || 'assets/pets/rocky.webp');
    root.setProperty('--pet-sheet', \`url(\${JSON.stringify(sheetUrl)})\`);
    root.setProperty('--pet-accent', state.primary || '#38bdf8');
    root.setProperty('--pet-secondary', state.secondary || state.primary || '#a855f7');
    root.setProperty('--pet-glow', state.glow || 'rgba(56, 189, 248, 0.28)');
    root.setProperty('--pet-surface', state.surface || (state.isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(12, 16, 28, 0.90)'));
    root.setProperty('--pet-border', state.borderColor || 'rgba(255, 255, 255, 0.16)');
    root.setProperty('--pet-ink', state.ink || (state.isLight ? '#0f172a' : '#f8fafc'));
    root.setProperty('--pet-muted', state.muted || (state.isLight ? '#475569' : '#cbd5e1'));
    root.setProperty('--pet-rim-border', state.isLight ? 'rgba(255,255,255,0.56)' : 'rgba(255,255,255,0.16)');
    root.setProperty('--pet-inner-sheen', state.isLight ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.20)');
    root.setProperty('--pet-radius', \`\${Number(state.radius) || 14}px\`);

    root.setProperty('--comp-frame-bg', state.frameBg || state.primary || '#38bdf8');
    const cardBg = state.inputStyle === 'glass' ? (state.inputGlassBg || state.inputCardBg) : (state.inputCardBg || state.inputGlassBg);
    root.setProperty('--comp-card-bg', cardBg || (state.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(12, 16, 28, 0.94)'));
    root.setProperty('--comp-ink', state.isLight ? '#0f172a' : '#f8fafc');
    root.setProperty('--comp-pill-bg', state.isLight ? 'rgba(15, 23, 42, 0.07)' : 'rgba(255, 255, 255, 0.08)');
    root.setProperty('--comp-pill-border', state.isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)');

    const showSticker = state.inputStyle !== 'minimal' && Boolean(state.sticker);
    if (showSticker) {
      const sUrl = resolveMediaUrl(state.sticker);
      const isOrn = Boolean(state.isOrnament);
      const sw = (Number(state.stickerW) || 72) + (isOrn ? 8 : 6);
      const sh = (Number(state.stickerH) || 28) + (isOrn ? 2 : 6);
      const stop = (Number(state.stickerTop) || -14) - (isOrn ? 0 : 4);
      root.setProperty('--sticker-display', 'block');
      root.setProperty('--sticker-url', \`url(\${JSON.stringify(sUrl)})\`);
      root.setProperty('--sticker-w', \`\${sw}px\`);
      root.setProperty('--sticker-h', \`\${sh}px\`);
      root.setProperty('--sticker-top', \`\${stop}px\`);
      root.setProperty('--sticker-right', \`\${Number(state.stickerRight) || 16}px\`);
      root.setProperty('--sticker-pos', isOrn ? 'center' : 'bottom center');
    } else {
      root.setProperty('--sticker-display', 'none');
    }

    if (state.modelName) {
      modelPill.textContent = state.modelName;
      modelPill.hidden = false;
    } else {
      modelPill.hidden = true;
    }
    if (state.permissionMode) {
      permPill.textContent = state.permissionMode;
      permPill.hidden = false;
    } else {
      permPill.hidden = true;
    }
    chatLinkTitle.textContent = state.activeChatTitle ? \`💬 \${state.activeChatTitle}\` : '💬 Chat đang mở';
    if (caseBOpen) syncCaseBMode();

    if (state.antigravityOpen && state.activeChatTitle) {
      tooltip.textContent = \`\${state.activePetName || 'Companion'} · 💬 \${state.activeChatTitle}\`;
    } else {
      tooltip.textContent = state.petConcept ? \`\${state.activePetName} · \${state.petConcept}\` : (state.activePetName || 'Companion');
    }
    refresh();
  }

  function syncLayoutDom() {
    pet.style.left = \`\${petOffX}px\`;
    pet.style.top = \`\${petOffY}px\`;
    if (caseBOpen) {
      compWrap.hidden = false;
      const cw = Math.max(280, Math.min(desiredCompW, window.innerWidth - 24));
      const compLeft = Math.max(12, Math.round((window.innerWidth - cw) / 2));
      const compTop = petOffY + 130 + 16;
      compWrap.style.left = \`\${compLeft}px\`;
      compWrap.style.top = \`\${compTop}px\`;
      compWrap.style.width = \`\${cw}px\`;
      const compH = Math.max(90, Math.round(compWrap.getBoundingClientRect().height || 120));
      resizeL.hidden = false;
      resizeL.style.left = \`\${Math.max(2, compLeft - 5)}px\`;
      resizeL.style.top = \`\${compTop + 8}px\`;
      resizeL.style.height = \`\${Math.max(44, compH - 16)}px\`;
      resizeR.hidden = false;
      resizeR.style.left = \`\${Math.min(window.innerWidth - 12, compLeft + cw - 5)}px\`;
      resizeR.style.top = \`\${compTop + 8}px\`;
      resizeR.style.height = \`\${Math.max(44, compH - 16)}px\`;
    } else {
      compWrap.hidden = true;
      resizeL.hidden = true;
      resizeR.hidden = true;
    }
    refresh();
  }

  window.__AGY_OVERLAY_SET_LAYOUT__ = (offX, offY, cw, isCaseB, isCaseA) => {
    petOffX = Number(offX) || 57;
    petOffY = Number(offY) || 16;
    if (Number.isFinite(Number(cw)) && Number(cw) >= 280) desiredCompW = Number(cw);
    caseBOpen = Boolean(isCaseB);
    caseAOpen = Boolean(isCaseA);
    syncLayoutDom();
  };

  function syncCaseBMode() {
    const showLauncher = forceLauncher || !state.antigravityOpen;
    directChatBox.hidden = showLauncher;
    launcherBox.hidden = !showLauncher;
    if (showLauncher) {
      loadLauncherData();
      if (pyBridge && typeof pyBridge.setCompH === 'function') pyBridge.setCompH(290);
    } else {
      if (pyBridge && typeof pyBridge.setCompH === 'function') {
        const h = Math.max(145, Math.round(compWrap.getBoundingClientRect().height || 165));
        pyBridge.setCompH(h);
      }
      setTimeout(() => { try { chatInput.focus(); } catch (_) {} }, 30);
    }
  }

  window.__AGY_OVERLAY_SET_CASE_B__ = (open, launcherOnly) => {
    caseBOpen = Boolean(open);
    forceLauncher = Boolean(launcherOnly);
    syncLayoutDom();
    if (caseBOpen) syncCaseBMode();
  };

  window.__AGY_OVERLAY_POINTER__ = (rx, ry) => {
    pointerAt = { x: rx, y: ry };
    pointerAtTime = Date.now();
    clearTimeout(pointerResumeTimer);
    pointerResumeTimer = setTimeout(() => {
      if (!drag) paint();
    }, 1250);
    if (!drag) paint();
  };

  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    menu.innerHTML = '';
    if (pyBridge && typeof pyBridge.setMenuOpen === 'function') {
      pyBridge.setMenuOpen(false);
    }
  }

  function openMenu() {
    const docked = state.petChatDocked !== false;
    const chatOpen = caseBOpen || caseAOpen;
    const activeChat = state.activeChatTitle ? escHtml(state.activeChatTitle) : '';
    const appOpen = Boolean(state.antigravityOpen);
    menu.innerHTML = appOpen ? \`
      <button type="button" class="agy-better-pet-menu__item" data-act="toggle-chat">\${chatOpen ? '🔽 Đóng khung chat' : (activeChat ? '💬 ' + activeChat : '💬 Mở khung chat gốc')}</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="open-launcher">📂 Chọn Đoạn Chat / Project</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="toggle-dock">\${docked ? '👁️ Hiện lại thanh chat gốc' : '🧲 Thu gọn vào dưới chân Pet'}</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="speak">🔊 Nghe \${escHtml(state.activePetName || 'Companion')} nói</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="gen-voice">🎙️ Tạo Voice cho \${escHtml(state.activePetName || 'Companion')}</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="studio">🎨 Mở Custom Theme Studio</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="hide-pet">🐾 Ẩn Pet</button>
    \` : \`
      <button type="button" class="agy-better-pet-menu__item" data-act="open-launcher">🚀 Chọn Đoạn Chat / Project</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="speak">🔊 Nghe \${escHtml(state.activePetName || 'Companion')} nói</button>
      <button type="button" class="agy-better-pet-menu__item" data-act="hide-pet">🐾 Ẩn Pet</button>
    \`;
    menu.hidden = false;
    if (pyBridge && typeof pyBridge.setMenuOpen === 'function') {
      pyBridge.setMenuOpen(true);
    }
    setTimeout(() => {
      const mw = 248;
      const mh = appOpen ? 248 : 132;
      const ml = Math.min(Math.max(8, Math.round(petOffX + PET_WIDTH_PX / 2 - mw / 2)), Math.max(8, window.innerWidth - mw - 8));
      const mt = Math.max(8, Math.round(petOffY - mh - 6));
      menu.style.left = \`\${ml}px\`;
      menu.style.top = \`\${mt}px\`;
    }, 16);
  }

  function triggerChatToggle() {
    if (pyBridge && typeof pyBridge.handleChatToggle === 'function') {
      pyBridge.handleChatToggle();
    } else {
      window.__AGY_OVERLAY_SET_CASE_B__(!caseBOpen);
    }
  }

  function renderLauncherList() {
    tabChats.dataset.active = launcherTab === 'chats' ? '1' : '0';
    tabProjects.dataset.active = launcherTab === 'projects' ? '1' : '0';
    launcherStatus.textContent = state.antigravityOpen
      ? (state.activeChatTitle ? \`Đang mở: \${state.activeChatTitle}\` : 'Antigravity đang mở')
      : 'Antigravity đang đóng';
    const items = launcherTab === 'chats' ? (launcherData.chats || []) : (launcherData.projects || []);
    if (!items.length) {
      launcherList.innerHTML = '<div class="agy-launcher-item__sub" style="padding:8px 4px;">Chưa có dữ liệu gần đây.</div>';
      return;
    }
    if (launcherTab === 'chats') {
      launcherList.innerHTML = items.map((c) => \`
        <button type="button" class="agy-launcher-item" data-conv-id="\${escHtml(c.id)}" data-proj-id="\${escHtml(c.projectId)}" data-proj-path="\${escHtml(c.workspacePath)}">
          <span class="agy-launcher-item__title">💬 \${escHtml(c.title)}</span>
          <span class="agy-launcher-item__sub">\${escHtml(c.projectName || c.workspacePath || 'Workspace')}</span>
        </button>
      \`).join('');
    } else {
      launcherList.innerHTML = items.map((p) => \`
        <button type="button" class="agy-launcher-item" data-proj-id="\${escHtml(p.projectId)}" data-proj-path="\${escHtml(p.path)}">
          <span class="agy-launcher-item__title">📁 \${escHtml(p.name)}</span>
          <span class="agy-launcher-item__sub">\${escHtml(p.path)}</span>
        </button>
      \`).join('');
    }
  }

  async function loadLauncherData() {
    try {
      const res = await fetch(MEDIA_BASE + '/api/pet-launcher', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) {
          launcherData = data;
          renderLauncherList();
        }
      }
    } catch (_) {}
  }

  function sendDirectChat() {
    const text = String(chatInput.value || '').trim();
    if (!text) return;
    chatInput.value = '';
    chatInput.style.height = 'auto';
    if (pyBridge && typeof pyBridge.setCompH === 'function') pyBridge.setCompH(165);
    playClickSound();
    postAction({ action: 'send-chat', text });
  }
  chatInput.addEventListener('input', () => {
    chatInput.style.height = 'auto';
    const nextH = Math.min(200, Math.max(36, chatInput.scrollHeight));
    chatInput.style.height = \`\${nextH}px\`;
    if (caseBOpen && !launcherBox.hidden && pyBridge && typeof pyBridge.setCompH === 'function') return;
    if (caseBOpen && pyBridge && typeof pyBridge.setCompH === 'function') {
      pyBridge.setCompH(Math.max(145, Math.round(compWrap.getBoundingClientRect().height || 165)));
    }
  });
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendDirectChat();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (pyBridge && typeof pyBridge.closeCaseB === 'function') pyBridge.closeCaseB();
    }
  });
  sendBtn.addEventListener('click', (e) => { e.preventDefault(); sendDirectChat(); });
  chatSwitchBtn.addEventListener('click', () => { forceLauncher = true; syncCaseBMode(); });
  chatLinkTitle.addEventListener('click', () => {
    if (pyBridge && typeof pyBridge.restoreAntigravity === 'function') pyBridge.restoreAntigravity();
  });

  tabChats.addEventListener('click', () => { launcherTab = 'chats'; renderLauncherList(); });
  tabProjects.addEventListener('click', () => { launcherTab = 'projects'; renderLauncherList(); });
  launcherOpenAppBtn.addEventListener('click', () => {
    playClickSound();
    postAction({ action: 'launch-antigravity' });
    if (pyBridge && typeof pyBridge.closeCaseB === 'function') pyBridge.closeCaseB();
  });
  launcherList.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('.agy-launcher-item') : null;
    if (!btn) return;
    playClickSound();
    postAction({
      action: 'launch-antigravity',
      conversationId: btn.dataset.convId || '',
      projectId: btn.dataset.projId || '',
      projectPath: btn.dataset.projPath || '',
    });
    if (pyBridge && typeof pyBridge.closeCaseB === 'function') pyBridge.closeCaseB();
  });

  pill.addEventListener('pointerdown', (e) => e.stopPropagation());
  pill.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeMenu();
    playClickSound();
    triggerChatToggle();
  });

  const bindResizer = (el, dir) => {
    let rDrag = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      rDrag = { pointerId: e.pointerId, startX: e.screenX, startW: desiredCompW };
      el.dataset.dragging = '1';
    });
    el.addEventListener('pointermove', (e) => {
      if (!rDrag || rDrag.pointerId !== e.pointerId) return;
      const dx = (e.screenX - rDrag.startX) * dir;
      desiredCompW = Math.min(1100, Math.max(280, Math.round(rDrag.startW + dx * 2)));
      if (pyBridge && typeof pyBridge.setCompW === 'function') {
        pyBridge.setCompW(desiredCompW);
      } else {
        syncLayoutDom();
      }
    });
    const endR = (e) => {
      if (!rDrag || rDrag.pointerId !== e.pointerId) return;
      rDrag = null;
      delete el.dataset.dragging;
    };
    el.addEventListener('pointerup', endR);
    el.addEventListener('pointercancel', endR);
  };
  bindResizer(resizeL, -1);
  bindResizer(resizeR, 1);

  pet.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('#agy-better-pet-pill')) return;
    if (e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      postAction({ action: 'hide-pet' });
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    closeMenu();
    try { pet.setPointerCapture(e.pointerId); } catch (_) {}
    drag = {
      pointerId: e.pointerId,
      startX: e.screenX,
      startY: e.screenY,
      lastX: e.screenX,
      lastY: e.screenY,
      moved: false
    };
    pet.dataset.petDragging = 'true';
  });

  pet.addEventListener('pointermove', (e) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const totalDx = e.screenX - drag.startX;
    const totalDy = e.screenY - drag.startY;
    if (!drag.moved && Math.hypot(totalDx, totalDy) < 4) return;
    drag.moved = true;
    const stepDx = Math.round(e.screenX - drag.lastX);
    const stepDy = Math.round(e.screenY - drag.lastY);
    if (Math.abs(stepDx) >= 4) {
      transient = stepDx > 0 ? 'running-right' : 'running-left';
    }
    drag.lastX = e.screenX;
    drag.lastY = e.screenY;
    if ((stepDx !== 0 || stepDy !== 0) && pyBridge && typeof pyBridge.moveBy === 'function') {
      pyBridge.moveBy(stepDx, stepDy);
    }
    refresh();
  });

  const endDrag = (e) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const wasMoved = drag.moved;
    drag = null;
    pet.dataset.petDragging = 'false';
    transient = null;
    if (wasMoved) {
      if (pyBridge && typeof pyBridge.endDrag === 'function') pyBridge.endDrag();
    } else {
      playClickSound();
      reactionState = reactionState === 'waving' ? 'jumping' : 'waving';
      clearTimeout(reactionTimer);
      reactionTimer = setTimeout(() => {
        reactionState = null;
        refresh();
      }, 1600);
      triggerChatToggle();
    }
    refresh();
  };
  pet.addEventListener('pointerup', endDrag);
  pet.addEventListener('pointercancel', endDrag);

  pet.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openMenu();
  });

  menu.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    const act = btn.dataset.act;
    closeMenu();
    if (act === 'speak') {
      reactionState = 'jumping';
      clearTimeout(reactionTimer);
      reactionTimer = setTimeout(() => { reactionState = null; refresh(); }, 1800);
      refresh();
      playRandomVoice();
    } else if (act === 'toggle-chat') {
      triggerChatToggle();
    } else if (act === 'open-launcher') {
      if (pyBridge && typeof pyBridge.openLauncher === 'function') pyBridge.openLauncher();
      else window.__AGY_OVERLAY_SET_CASE_B__(true);
    } else if (act === 'toggle-dock') {
      postAction({ action: 'toggle-dock' });
    } else if (act === 'gen-voice') {
      if (pyBridge && typeof pyBridge.restoreAntigravity === 'function') pyBridge.restoreAntigravity();
      postAction({ action: 'gen-voice' });
    } else if (act === 'studio') {
      if (pyBridge && typeof pyBridge.restoreAntigravity === 'function') pyBridge.restoreAntigravity();
      postAction({ action: 'studio' });
    } else if (act === 'hide-pet') {
      postAction({ action: 'hide-pet' });
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && !menu.contains(e.target)) {
      closeMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!menu.hidden) closeMenu();
      else if (caseBOpen && pyBridge && typeof pyBridge.closeCaseB === 'function') pyBridge.closeCaseB();
    }
  });

  window.addEventListener('mousemove', (e) => {
    window.__AGY_OVERLAY_POINTER__(e.clientX, e.clientY);
  }, { passive: true });

  async function pollState() {
    try {
      const res = await fetch(MEDIA_BASE + '/api/pet-state', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) applyState(data);
      }
    } catch (_) {}
  }

  rebuild();
  pollState();
  setInterval(pollState, 800);
})();
</script>
</body>
</html>`;
}

module.exports = { buildPetOverlayHtml };
