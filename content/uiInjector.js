/**
 * UI注入器
 * 负责在flomo页面中注入扩展的UI组件
 */

class UIInjector { // eslint-disable-line no-unused-vars
  static components = new Map();
  static isInitialized = false;
  static componentId = 0;

  // Selection mode state
  static selectionMode = false;
  static selectedNoteIds = new Set();
  static lassoActive = false;
  static lassoStart = null;

  static lastFocusedCard = null;

  /**
   * 初始化UI注入器
   */
  static async initialize() {
    try {
      console.log('初始化UI注入器...');

      // 注入全局样式
      this.injectGlobalStyles();

      // 创建主控制面板
      await this.createMainPanel();

      // 创建工具栏按钮
      await this.createToolbarButton();

      // 创建进度指示器
      await this.createProgressIndicator();

      // 根据页面类型注入特定组件
      await this.injectPageSpecificComponents();

      this.isInitialized = true;
      console.log('UI注入器初始化完成');
    } catch (error) {
      console.error('UI注入器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 注入全局样式
   */
  static injectGlobalStyles() {
    const styleId = 'flomo-extension-styles';

    // 避免重复注入
    if (document.getElementById(styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      /* Flomo扩展全局样式 */
      .flomo-extension-panel {
        position: fixed;
        top: 24px;
        right: 24px;
        width: 360px;
        max-height: 640px;
        background: rgba(255,255,255,.75);
        backdrop-filter: saturate(180%) blur(20px);
        -webkit-backdrop-filter: saturate(180%) blur(20px);
        border: 1px solid rgba(0,0,0,.12);
        border-radius: 14px;
        box-shadow: 0 8px 30px rgba(0,0,0,.20);
        z-index: 10000;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        display: none;
        overflow: hidden;
      }
      @media (prefers-color-scheme: dark) {
        .flomo-extension-panel {
          background: rgba(28,28,30,.72);
          border-color: rgba(255,255,255,.08);
          box-shadow: 0 12px 36px rgba(0,0,0,.45);
        }
      }

      .flomo-extension-panel.visible {
        display: block;
        animation: slideInRight 0.3s ease-out;
      }

      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      .flomo-panel-header {
        padding: 14px 16px;
        border-bottom: 1px solid rgba(0,0,0,.08);
        background: transparent;
        font-weight: 600;
        font-size: 14px;
        color: #111;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .flomo-panel-close {
        appearance: none; background: rgba(60,60,67,.1); border: none;
        font-size: 14px; cursor: pointer; color: #111; padding: 6px; width: 28px; height: 28px;
        display: flex; align-items: center; justify-content: center; border-radius: 8px;
        transition: background .15s ease, transform .15s ease;
      }
      .flomo-panel-close:hover { background: rgba(60,60,67,.16); }
      .flomo-panel-close:active { transform: translateY(1px); }

      .flomo-panel-close:hover {
        color: #333;
        background: #e9ecef;
        border-radius: 4px;
      }

      .flomo-panel-body {
        padding: 12px 16px 16px;
        max-height: 560px;
        overflow-y: auto;
      }

      .flomo-toolbar-button {
        position: fixed;
        top: 50%;
        right: 20px;
        transform: translateY(-50%);
        width: 48px;
        height: 48px;
        background: var(--accent);
        color: white;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(48,207,121,.30);
        font-size: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        transition: all 0.3s ease;
      }

      .flomo-toolbar-button:hover {
        background: rgba(48,207,121,.95);
        transform: translateY(-50%) scale(1.1);
      }

      .flomo-toolbar-button.active {
        background: #28a745;
      }

      .flomo-progress-indicator {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: white;
        padding: 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 10001;
        display: none;
        min-width: 300px;
        text-align: center;
      }

      .flomo-progress-indicator.visible {
        display: block;
        animation: fadeIn 0.3s ease-out;
      }

      @keyframes fadeIn {
        from { opacity: 0; transform: translate(-50%, -50%) scale(0.9); }
        to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      }

      .flomo-progress-bar {
        width: 100%;
        height: 6px;
        border-radius: 999px;
        overflow: hidden;
        margin: 12px 0;
        background: linear-gradient(90deg, rgba(48,207,121,0), rgba(48,207,121,.25), rgba(48,207,121,0));
        background-size: 200% 100%;
        background-position: 0% 0%;
        animation: flomo-progress-move 1.2s ease-in-out infinite;
      }

      .flomo-progress-fill { display: none; }

      .flomo-tag-suggestion {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #f8f9fa;
        border: 1px solid #dee2e6;
        border-radius: 16px;
        padding: 6px 10px;
        margin: 4px;
        font-size: 12px;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      /* 两列网格布局，统一密度 */
      .flomo-rec-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; }
      .flomo-rec-grid .flomo-tag-suggestion { width: 100%; justify-content: flex-start; margin: 0; }

      .flomo-tag-suggestion:hover {
        background: #e9ecef;
        border-color: #adb5bd;
      }

      .flomo-tag-suggestion.selected {
        background: var(--accent);
        color: white;
        border-color: var(--accent);
      }

      .flomo-tag-suggestion .confidence {
        opacity: 0.7;
        font-size: 10px;
        margin-left: 4px;
      }
      .flomo-tag-suggestion .source-badge {
        font-size: 10px; line-height: 1; padding: 2px 6px; border-radius: 10px;
        color: #0b6e45; background: rgba(48,207,121,.12); border: 1px solid rgba(48,207,121,.24);
      }
      .flomo-tag-suggestion[data-source="in"] .source-badge { color: #0b6e45; background: rgba(48,207,121,.12); border-color: rgba(48,207,121,.24); }
      .flomo-tag-suggestion[data-source="out"] .source-badge { color: #3d0b91; background: rgba(148, 77, 255, .12); border-color: rgba(148, 77, 255, .24); }

      /* 旧复选框覆盖：默认隐藏，以新 Apple 风格角标替代 */
      .flomo-checkbox-overlay { display: none !important; }

      .flomo-note-selected {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
        border-radius: 4px;
      }

      .flomo-batch-toolbar {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: white;
        border: 1px solid #e1e5e9;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        padding: 12px 16px;
        display: none;
        align-items: center;
        gap: 12px;
        z-index: 9998;
      }

      .flomo-batch-toolbar.visible {
        display: flex;
        animation: slideInUp 0.3s ease-out;
      }

      @keyframes slideInUp {
        from {
          transform: translateX(-50%) translateY(100%);
          opacity: 0;
        }
        to {
          transform: translateX(-50%) translateY(0);
          opacity: 1;
        }
      }

      .flomo-button {
        appearance: none; border: none; border-radius: 10px;
        padding: 10px 14px; font-weight: 600; cursor: pointer; font-size: 14px;
        background: var(--accent); color: var(--accent-ink);
        box-shadow: 0 4px 14px rgba(48,207,121,.35);
        transition: transform .15s, box-shadow .15s, background .2s ease;
      }

      .flomo-button:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(48,207,121,.38); }
      .flomo-button:active { transform: translateY(0); box-shadow: 0 3px 10px rgba(48,207,121,.32); }
      .flomo-button:disabled { opacity: .75; cursor: not-allowed; transform: none; box-shadow: 0 4px 14px rgba(48,207,121,.25); }
      #flomo-get-recommendations .btn-loader { display: none; width: 16px; height: 16px; border: 2px solid rgba(0,0,0,.12); border-top-color: var(--accent); border-right-color: var(--accent); border-radius: 50%; animation: flomo-spin .8s linear infinite; }
      /* Gradient progress bar */
      .flomo-progressbar { height: 3px; width: 100%; border-radius: 999px; background: linear-gradient(90deg, rgba(48,207,121,0), rgba(48,207,121,.35), rgba(48,207,121,0)); background-size: 200% 100%; background-position: 0% 0%; margin-top: 8px; opacity: 0; transform: translateY(-2px); transition: opacity .2s ease, transform .2s ease; }
      .flomo-progressbar.active { opacity: 1; transform: translateY(0); animation: flomo-progress-move 1.2s ease-in-out infinite; }
      @keyframes flomo-progress-move { 0% { background-position: 0% 0%; } 100% { background-position: -200% 0%; } }
      #flomo-get-recommendations.btn-loading .btn-label { opacity: 0; }
      #flomo-get-recommendations.btn-loading .btn-loader { display: inline-block; }
      @keyframes flomo-spin { to { transform: rotate(360deg); } }

      /* Tag Library modal & link button */
      .flomo-link-btn { appearance:none; background:transparent; border:none; color:#2aa567; font-size:12px; cursor:pointer; padding:4px 6px; border-radius:6px; }
      .flomo-link-btn:hover { background: rgba(48,207,121,.08); }
      .flomo-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.35); display: none; align-items: center; justify-content: center; z-index: 9999; }
      .flomo-modal-overlay.visible { display: flex; animation: fadeIn .2s ease; }
      .flomo-modal-dialog { width: 520px; max-width: 92vw; max-height: 80vh; background: #fff; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,.2); padding: 14px; display: flex; flex-direction: column; }
      .flomo-modal-dialog .modal-title { font-weight:600; font-size:14px; margin-bottom:8px; }
      .flomo-modal-dialog .modal-desc { font-size:12px; color:#666; margin-bottom:8px; }
      .flomo-modal-dialog textarea { width:100%; min-height: 200px; max-height: 50vh; box-sizing: border-box; overflow: auto; resize: vertical; border:1px solid rgba(0,0,0,.12); border-radius:8px; padding:10px; font-size:12px; line-height:1.5; flex: 1 1 auto; }
      .flomo-modal-actions { display:flex; justify-content: flex-end; gap:8px; margin-top:10px; }
      .flomo-modal-actions .btn { appearance:none; border:1px solid rgba(0,0,0,.12); background:#fff; color:#333; border-radius:999px; padding:6px 12px; font-size:12px; cursor:pointer; }
      .flomo-modal-actions .btn.primary { background:#30CF79; border-color:#2fb871; color:#fff; }
      .flomo-modal-actions .btn:hover { background:#f6f7f8; }
      .flomo-modal-actions .btn.primary:hover { background:#2abb6d; border-color:#26a65f; color:#fff; }
      .flomo-modal-actions .btn.primary:active { transform: translateY(1px); filter: brightness(0.98); }
      @media (prefers-color-scheme: dark) {
        .flomo-modal-dialog { background: rgba(28,28,30,.92); color:#eaeaea; }
        .flomo-modal-dialog textarea { background: rgba(255,255,255,.06); color:#eaeaea; border-color: rgba(255,255,255,.12); }
        .flomo-link-btn { color:#7ee0b1; }
        .flomo-link-btn:hover { background: rgba(48,207,121,.16); }
      }

      .flomo-button.secondary { background: rgba(60,60,67,.1); color: #111; box-shadow: none; }
      .flomo-button.secondary:hover { background: rgba(60,60,67,.16); }

      .flomo-button.danger { background: #dc3545;
      }

      .flomo-button.danger:hover {
        background: #c82333;
      }

      .flomo-input {
        border: 1px solid #ced4da;
        border-radius: 4px;
        padding: 8px 12px;
        font-size: 14px;
        width: 100%;
        margin: 4px 0;
      }

      .flomo-input:focus {
        outline: none;
        border-color: var(--accent);
        box-shadow: 0 0 0 2px rgba(48,207,121,.25);
      }

      .flomo-tab-container {
        display: flex; gap: 6px; border-bottom: 1px solid rgba(0,0,0,.08); margin: 0 0 12px;
      }

      .flomo-tab {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 8px 12px; cursor: pointer; border-radius: 10px 10px 0 0;
        color: #222; font-size: 13px; background: transparent; border: 1px solid transparent; border-bottom: none;
        transition: background .15s ease, color .15s ease;
      }

      .flomo-tab.active { background: rgba(255,255,255,.7); border-color: rgba(0,0,0,.08); color: #111; }

      /* Custom progress slider — white unfilled, green filled */
      .flomo-slider-container { position: relative; width: 100%; height: 20px; display: flex; align-items: center; }
      .flomo-slider-track { position: absolute; left: 0; right: 0; height: 6px; background: #fff; border: 1px solid rgba(0,0,0,.12); border-radius: 999px; pointer-events: none; z-index: 0; }
      .flomo-slider-fill { position: absolute; left: 0; height: 6px; background: linear-gradient(90deg, #B8F2D0 0%, #30CF79 100%); border: none; border-radius: 999px 0 0 999px; width: 0%; pointer-events: none; z-index: 1; }
      .flomo-progress-slider { position: relative; width: 100%; -webkit-appearance: none; appearance: none; height: 6px; outline: none; border-radius: 999px; border: none; background: transparent; z-index: 2; }
      .flomo-progress-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 2px solid #30CF79; box-shadow: 0 2px 6px rgba(0,0,0,.15); cursor: pointer; margin-top: -5px; }
      .flomo-progress-slider::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 2px solid #30CF79; box-shadow: 0 2px 6px rgba(0,0,0,.15); cursor: pointer; }
      .flomo-progress-slider::-webkit-slider-runnable-track { height: 6px; background: transparent; }
      .flomo-progress-slider::-moz-range-track { height: 6px; background: transparent; }

      .flomo-tab:hover { background: rgba(60,60,67,.08); }

      /* Confidence slider: white track + soft green thumb */
      #confidence-slider { -webkit-appearance: none; appearance: none; width: 100%; height: 20px; background: transparent; }
      #confidence-slider::-webkit-slider-runnable-track { height: 6px; background: transparent; border: none; border-radius: 999px; }
      #confidence-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 16px; height: 16px; background: #fff; border: 2px solid #30CF79; border-radius: 50%; margin-top: -5px; box-shadow: 0 2px 6px rgba(0,0,0,.15); }
      #confidence-slider::-moz-range-track { height: 6px; background: transparent; border: none; border-radius: 999px; }
      #confidence-slider::-moz-range-thumb { width: 16px; height: 16px; background: #fff; border: 2px solid #30CF79; border-radius: 50%; box-shadow: 0 2px 6px rgba(0,0,0,.15); }

      .flomo-toast {
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(60,60,67,.92);
        color: white;
        padding: 12px 16px;
        border-radius: 10px;
        z-index: 10002;
        font-size: 14px;
        max-width: 320px;
        box-shadow: 0 8px 24px rgba(0,0,0,.22);
        backdrop-filter: saturate(180%) blur(12px);
      }

      .flomo-toast.success { background: var(--accent); color: #111; }
      .flomo-toast.warning { background: #ffc107; color: #333; }
      .flomo-toast.error { background: #dc3545; color: #fff; }

      /* Confidence analytics (Plan C) */
      .confidence-analytics { position: relative; padding: 8px 0 0; transition: opacity .15s ease, visibility .15s ease; }
      .confidence-analytics[aria-hidden="true"] { opacity: 0; visibility: hidden; height: 0; overflow: hidden; }
      .confidence-histogram { position: relative; height: 56px; background: #fff; border: 1px solid rgba(0,0,0,.08); border-radius: 8px; padding: 6px 6px 0; display: grid; grid-template-columns: repeat(20, 1fr); align-items: end; gap: 2px; }
      .confidence-histogram .hist-bar { background: linear-gradient(180deg, rgba(0,0,0,.12), rgba(0,0,0,.18)); border-radius: 3px 3px 0 0; min-height: 2px; pointer-events: none; }
      .confidence-histogram .hist-bar.selected { background: linear-gradient(180deg, rgba(48,207,121,.75), rgba(48,207,121,1)); }
      .threshold-handle { position: absolute; top: -2px; left: 70%; transform: translateX(-50%); width: 2px; height: 64px; background: #30CF79; box-shadow: 0 0 0 2px rgba(48,207,121,.16); border-radius: 2px; cursor: ew-resize; z-index: 2; }
      .threshold-handle::after { content: attr(data-label); position: absolute; top: -18px; left: 50%; transform: translateX(-50%); font-size: 11px; color: #111; background: rgba(255,255,255,.85); padding: 2px 6px; border-radius: 999px; border: 1px solid rgba(0,0,0,.08); white-space: nowrap; }
      .threshold-guide { position: absolute; top: -2px; width: 1px; height: 64px; background: rgba(0,0,0,.18); border-radius: 1px; pointer-events: none; z-index: 1; }
      .threshold-guide.avg { background: rgba(0,0,0,.12); box-shadow: 0 0 0 1px rgba(0,0,0,.06) inset; }
      .confidence-stats { margin-top: 6px; font-size: 12px; color: #666; display: flex; align-items: center; gap: 8px; }
      .confidence-controls { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 6px; }
      .toggle-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #555; cursor: pointer; user-select: none; padding: 1px 3px; }
      .toggle-switch.hover-only { opacity: 0; pointer-events: none; transition: opacity .15s ease; }
      .flomo-control-header:hover .toggle-switch.hover-only { opacity: 1; pointer-events: auto; }
      .toggle-switch input { -webkit-appearance: none; appearance: none; width: 34px; height: 18px; border-radius: 999px; background: #dcdfe3; position: relative; outline: none; transition: background .2s ease; box-shadow: inset 0 0 0 1px rgba(0,0,0,.06); cursor: pointer; }
      .toggle-switch input::after { content: ''; position: absolute; left: 2px; top: 2px; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: transform .2s ease; }
      .toggle-switch input:checked { background: #30CF79; }
      .toggle-switch input:checked::after { transform: translateX(16px); }
      @media (max-width: 480px) {
        .toggle-switch input { width: 32px; height: 16px; }
        .toggle-switch input::after { width: 12px; height: 12px; }
        .toggle-switch input:checked::after { transform: translateX(16px); }
      }
      /* Refined reset button */
      .reset-btn { appearance: none; border: 1px solid rgba(0,0,0,.12); background: linear-gradient(180deg, #ffffff, #f9fafb); color: #333; border-radius: 999px; padding: 6px 12px; font-size: 12px; cursor: pointer; line-height: 1; box-shadow: 0 1px 2px rgba(0,0,0,.06); transition: background .15s ease, box-shadow .15s ease, transform .05s ease, border-color .15s ease; }
      .reset-btn:hover { background: #f6f7f8; box-shadow: 0 2px 6px rgba(0,0,0,.08); }
      .reset-btn:active { transform: translateY(1px); box-shadow: 0 1px 3px rgba(0,0,0,.06); }
      .reset-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px rgba(48,207,121,.25); border-color: rgba(48,207,121,.45); }
      @media (max-width: 480px) { .reset-btn { padding: 5px 10px; font-size: 11px; } }
      @media (prefers-color-scheme: dark) {
        .reset-btn { background: linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.03)); color: #e6e6e6; border-color: rgba(255,255,255,.12); box-shadow: 0 1px 2px rgba(0,0,0,.4); }
        .reset-btn:hover { background: rgba(255,255,255,.08); box-shadow: 0 2px 8px rgba(0,0,0,.5); }
      }

      /* Hint chip (方案A) */
      .flomo-hint-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 999px; color: #333; font-size: 12px; opacity: 1; transform: translateY(0); transition: opacity .18s ease, transform .18s ease, background .2s ease;
        background: radial-gradient(120% 120% at 20% 20%, rgba(48,207,121,.10) 0%, rgba(48,207,121,.04) 60%, rgba(48,207,121,0) 100%); }
      .flomo-hint-chip.is-hidden { opacity: 0; transform: translateY(-4px); }
      .flomo-hint-chip.animate-in { animation: chip-bounce-in .24s ease-out; }
      @keyframes chip-bounce-in {
        0% { transform: translateY(-4px) scale(.98); opacity: 0; }
        60% { transform: translateY(0) scale(1.04); opacity: 1; }
        100% { transform: translateY(0) scale(1); }
      }
      @media (prefers-color-scheme: dark) { .flomo-hint-chip {
        background: radial-gradient(120% 120% at 20% 20%, rgba(48,207,121,.16) 0%, rgba(48,207,121,.06) 60%, rgba(48,207,121,0) 100%); color: #e6e6e6; } }

      /* Selection Mode styles - Apple-like accent */
      :root { --accent: #30CF79; --accent-ink: #fff; --accent-tint: rgba(48,207,121,.16); }
      @media (prefers-color-scheme: dark) {
        :root { --accent-tint: rgba(48,207,121,.22); }
      }

      /* 标题徽标更显著 */
      .flomo-chip { background: var(--accent); color: var(--accent-ink); padding: 4px 10px; border-radius: 999px; font-weight: 700; font-size: 12px; box-shadow: 0 2px 8px rgba(48,207,121,.35); }
      .flomo-panel-title { display: flex; align-items: center; gap: 8px; }
      .flomo-panel-title #flomo-selected-count-badge { font-size: 12px; padding: 4px 10px; }
      @media (prefers-color-scheme: dark) {
        .flomo-chip { box-shadow: 0 2px 10px rgba(0,0,0,.45); }
      }
      .flomo-action { appearance: none; border: none; border-radius: 10px; padding: 8px 12px; font-weight: 600; cursor: pointer;
        background: var(--accent); color: var(--accent-ink); box-shadow: 0 4px 14px rgba(48,207,121,.35); transition: transform .12s, box-shadow .12s; }
      .flomo-action.secondary { background: rgba(60,60,67,.1); color: #111; box-shadow: none; }
      .flomo-action:active { transform: translateY(1px); box-shadow: 0 2px 8px rgba(48,207,121,.35); }

      .flomo-note-selector { position: absolute; top: 0; left: 0; width: 22px; height: 22px; border-radius: 999px;
        background: rgba(255,255,255,.75); backdrop-filter: saturate(180%) blur(12px); border: 1.5px solid var(--accent);
        box-shadow: 0 2px 10px rgba(0,0,0,.10); display: flex; align-items: center; justify-content: center; cursor: pointer;
        z-index: 1;
        opacity: 0; transform: translate(-10px, -10px) scale(0.94);
        transition: transform .12s ease, background .12s ease, border-color .12s ease, opacity .12s ease; }
      .memo.normal:hover .flomo-note-selector, .memo.normal.is-selected .flomo-note-selector { opacity: 1; transform: translate(-10px, -10px) scale(1); }
      .flomo-note-selector:hover { transform: translate(-10px, -10px) scale(1.04); }
      .flomo-note-selector.is-on { background: var(--accent); border-color: var(--accent); }
      .flomo-note-selector.is-on::after { content: '\u2713'; color: #fff; font-size: 12px; font-weight: 800; }
      @media (max-width: 768px) {
        /* 移动端/紧凑布局：改为卡片内部更低位置，避开时间与溢出 */
        .flomo-note-selector { top: 32px; left: 8px; width: 20px; height: 20px; transform: scale(0.94); }
        .memo.normal:hover .flomo-note-selector, .memo.normal.is-selected .flomo-note-selector { transform: scale(1); }
        .flomo-note-selector:hover { transform: scale(1.04); }
      }

      .memo.normal.is-selected {
        background: var(--accent-tint);
        border-radius: 12px;
        /* 使用内阴影模拟描边，遵循圆角 */
        box-shadow: 0 0 0 2px rgba(48,207,121,.55) inset, 0 6px 18px rgba(83,212,135,.14);
        transition: box-shadow .12s, background .12s, border-radius .12s;
      }
      @media (prefers-color-scheme: dark) {
        .memo.normal.is-selected {
          box-shadow: 0 0 0 2px rgba(48,207,121,.70) inset, 0 8px 22px rgba(83,212,135,.20);
        }
      }

      .flomo-lasso { position: fixed; border: 2px dashed var(--accent); background: rgba(48,207,121,.08); border-radius: 10px;
        pointer-events: none; z-index: 99998; display: none; }


      .flomo-toast.error {
        background: #dc3545;
      }

      .flomo-toast.warning {
        background: #ffc107;
        color: #333;
      }

      /* AI Audit Report (Apple-like, light-touch) */
      .ai-audit-report { background: rgba(255,255,255,.75); border: 1px solid rgba(0,0,0,.08); border-radius: 14px; box-shadow: 0 8px 30px rgba(0,0,0,.12); padding: 12px; margin-top: 10px; backdrop-filter: saturate(180%) blur(20px); font-size: 13px; }
      @media (prefers-color-scheme: dark) {
        .ai-audit-report { background: rgba(28,28,30,.72); border-color: rgba(255,255,255,.08); box-shadow: 0 12px 36px rgba(0,0,0,.45); }
      }
      .ai-header { display:flex; align-items:center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
      .ai-title { display:flex; align-items:center; gap: 8px; font-weight:700; font-size: 14px; color:#111; }
      .ai-group { padding-left: 10px; border-radius: 4px; }
      .ai-tag.primary { color: var(--accent); border: 1px solid rgba(48,207,121,.35); background: rgba(48,207,121,.08); }
      .ai-mini-bar { display:inline-block; vertical-align: middle; width: 86px; height: 4px; border-radius: 999px; background: linear-gradient(90deg, #B8F2D0 0%, #30CF79 100%); opacity: .9; margin-left: 6px; }
      .ai-mini-pct { color: #0b6e45; font-size: 12px; margin-left: 4px; opacity: .9; }
      .ai-chip { background: var(--accent); color: var(--accent-ink); padding: 4px 10px; border-radius: 8px; font-weight: 700; font-size: 12px; box-shadow: 0 2px 8px rgba(48,207,121,.35); }
      .ai-badges { display:flex; align-items:center; gap: 6px; flex-wrap: wrap; }
      .ai-badge { display:inline-flex; align-items:center; gap:6px; padding:4px 8px; border-radius:999px; font-size:12px; background: rgba(60,60,67,.08); color:#111; border:1px solid rgba(0,0,0,.06); }
      .ai-badge.positive { background: rgba(48,207,121,.12); color:#0b6e45; border-color: rgba(48,207,121,.24); }
      .ai-badge.neutral { background: rgba(60,60,67,.08); }
      .ai-section { border-top: 1px solid rgba(0,0,0,.08); padding-top: 8px; margin-top: 8px; }
      .ai-section details { border: 1px solid rgba(0,0,0,.06); border-radius: 10px; background: rgba(255,255,255,.6); padding: 8px 10px; }
      .ai-section summary { cursor: pointer; list-style: none; display:flex; align-items:center; justify-content: space-between; gap: 6px; font-weight:600; }
      .ai-section summary::-webkit-details-marker { display:none; }
      .ai-list { margin: 6px 0 0; padding-left: 16px; }
      .ai-list li { margin: 6px 0; color:#333; }
      .ai-tag { display:inline-block; padding: 2px 6px; border-radius: 8px; background:#f0f2f4; margin-right:4px; }
      @media (prefers-color-scheme: dark) {
        .ai-title { color:#eaeaea; }
        .ai-hier { margin: 6px 0; }
        .ai-hier .parent { font-weight: 600; }
        .ai-hier .children { margin-top: 4px; margin-left: 8px; display:flex; flex-direction: column; gap: 4px; }
        .ai-hier .frag { color:#666; }
        .ai-hier .frag.sep { opacity:.6; padding: 0 4px; }
        .ai-hier .path { color:#333; }
        .ai-hier .path .last { color:#111; font-weight:600; }
        @media (prefers-color-scheme: dark) {
          .ai-hier .frag { color:#aaa; }
          .ai-hier .path { color:#ddd; }
          .ai-hier .path .last { color:#fff; }
        }
        .ai-badge { color:#eaeaea; background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.12); }
        .ai-section { border-top-color: rgba(255,255,255,.08); }
        .ai-section details { background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.12); }
        .ai-list li { color:#e6e6e6; }
        .ai-tag { background: rgba(255,255,255,.08); }
      }

      /* Analyze V2 (Apple-like MVP) */
      .analyze-wrap { display:block; }
      .analyze-kpis { display:flex; gap:10px; margin: 8px 0 12px; }
      .analyze-kpi { flex:1; background: rgba(255,255,255,.75); border: 1px solid rgba(0,0,0,.08); border-radius: 12px; padding: 12px; box-shadow: 0 6px 18px rgba(0,0,0,.12); backdrop-filter: saturate(180%) blur(12px); min-height: 64px; }
      .kpi-label { font-size: 12px; color: #666; }
      .kpi-value { font-size: 20px; font-weight: 700; color: #111; margin-top: 2px; }
      .analyze-grid { display:grid; grid-template-columns: 1fr; gap: 12px; }
      .govern-cluster { background: rgba(255,255,255,.85); border: 1px solid rgba(0,0,0,.08); border-radius: 12px; padding: 12px; box-shadow: 0 8px 22px rgba(0,0,0,.14); }
      .cluster-head { display:flex; align-items:center; justify-content: space-between; gap:8px; margin-bottom:8px; }
      .cluster-title { font-weight: 700; color: #111; font-size: 13px; }
      .cluster-actions { display:flex; gap:6px; }
      .cluster-tags { display:flex; flex-wrap:wrap; gap:6px; }
      .cluster-tag { background:#f1f3f5; padding:5px 10px; border-radius:999px; font-size:12px; }
      .queue-bar { display:flex; align-items:center; justify-content: space-between; gap:10px; margin:12px 0; padding:10px; border:1px solid rgba(0,0,0,.08); border-radius:10px; background: rgba(255,255,255,.75); box-shadow: 0 6px 16px rgba(0,0,0,.10); }
      .queue-stats { font-size:12px; color:#555; display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
      .queue-stats .sep { opacity: .6; }
      .queue-actions { display:flex; gap:6px; }
      .flomo-button.btn-compact { padding: 6px 10px; font-size: 12px; box-shadow: 0 1px 4px rgba(0,0,0,.12); }
      .flomo-button.secondary.btn-compact { background: rgba(60,60,67,.08); color: #111; box-shadow: 0 1px 4px rgba(0,0,0,.10); }
      /* Health tone mapping (softer) */
      .health-good { color: #2aa567; }
      .health-medium { color: #f5a623; }
      .health-low { color: #e85d75; }
      @media (prefers-color-scheme: dark) {
        .analyze-kpi, .govern-cluster, .queue-bar { background: rgba(28,28,30,.72); border-color: rgba(255,255,255,.08); box-shadow: 0 8px 22px rgba(0,0,0,.45); }
        .kpi-label { color: #aaa; }
        .kpi-value, .cluster-title { color: #eaeaea; }
        .cluster-tag { background: rgba(255,255,255,.08); color: #eaeaea; }
        .queue-stats { color:#cfcfcf; }
      }
    `;

    document.head.appendChild(style);
  }

  /**
   * 创建主控制面板
   */
  static async createMainPanel() {
    const panel = document.createElement('div');
    panel.id = 'flomo-extension-main-panel';
    panel.className = 'flomo-extension-panel';

    panel.innerHTML = `
      <div class="flomo-panel-header">
        <div class="flomo-panel-title">
          <span>🏷️ 智能标签管理</span>
          <span id="flomo-selected-count-badge" class="flomo-chip" title="当前选中的笔记数">已选 0</span>
        </div>
        <button class="flomo-panel-close" title="关闭">×</button>
      </div>
      <div class="flomo-panel-body">
        <div class="flomo-tab-container">
          <div class="flomo-tab active" data-tab="recommend">智能推荐</div>
          <div class="flomo-tab" data-tab="dedupe">标签整理</div>
          <div class="flomo-tab" data-tab="batch">批量操作</div>
        </div>

        <div id="flomo-tab-recommend" class="flomo-tab-content">
          <div class="flomo-control-group">
            <div class="flomo-control-header" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 14px; color: #333;">
              <label for="confidence-slider" style="display: inline-flex; align-items: center; gap: 6px; margin: 0;">
                <span>置信度阈值:</span>
                <span id="confidence-value" style="color: var(--accent); font-weight: 600;">70%</span>
              </label>
              <label class="toggle-switch hover-only" title="切换简化模式" style="margin-left: 12px;"><span class="toggle-text" style="font-size: 12px; color: #666;">简化模式</span><input type="checkbox" id="confidence-simple-toggle" aria-label="简化模式" /></label>
            </div>
            <div class="confidence-analytics" style="margin-bottom: 10px;">
              <div class="confidence-histogram" id="confidence-histogram" aria-label="置信度分布图" role="img">
                <!-- 渲染 N 个直方条 -->
              </div>
              <div class="threshold-handle" id="threshold-handle" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="70" aria-label="阈值线" tabindex="0"></div>
              <div class="threshold-guide" id="threshold-prev" aria-label="上次阈值"></div>
              <div class="threshold-guide avg" id="threshold-avg" aria-label="历史平均阈值"></div>
              <div class="confidence-stats" id="confidence-stats" aria-live="polite"></div>
            </div>
            <div class="flomo-slider-container">
              <input type="range" id="confidence-slider" min="0" max="100" value="70" class="flomo-progress-slider" />
              <div class="flomo-slider-track"></div>
              <div class="flomo-slider-fill" id="confidence-fill"></div>
            </div>
            <div class="flomo-slider-hint-row" style="display:flex; align-items:center; justify-content: space-between; gap: 8px; font-size:12px; color:#666; margin: 6px 0 16px;">
              <div class="hint-text">调整阈值将实时影响预计推荐标签数量</div>
              <button type="button" class="reset-btn" id="confidence-reset" style="flex-shrink:0;">重置为建议值</button>
            </div>
          </div>

          <div id="flomo-recommendations-container">
            <div class="flomo-hint-chip" id="recommend-chip" role="note" aria-live="polite" style="margin: 16px 0;">
              ✨ 选择要分析的笔记 → 点击「获取推荐」
            </div>
            <div class="flomo-taglib-actions" style="text-align:right; margin: 6px 0 8px;">
              <button type="button" id="flomo-manage-taglib" class="flomo-link-btn">管理标签库</button>
            </div>
          </div>
          <div id="flomo-lasso" class="flomo-lasso" aria-hidden="true"></div>

          <div class="flomo-button-wrap" style="margin-top: 12px;">
            <button id="flomo-get-recommendations" class="flomo-button" style="width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px;">
              <span class="btn-label">获取智能推荐</span>
              <span class="btn-loader" aria-hidden="true"></span>
            </button>
            <div id="flomo-progressbar" class="flomo-progressbar" aria-hidden="true"></div>
          </div>
        </div>

        <div id="flomo-tab-dedupe" class="flomo-tab-content" style="display: none;">
          <div id="flomo-duplicate-tags-container">
            <p style="color: #666; text-align: center; margin: 40px 0;">
              点击“AI 审计”获取整体整理建议，或用“分析标签”找出重复和相似标签
            </p>
          </div>
          <button id="flomo-audit-tags" class="flomo-button" style="width: 100%; margin-top: 12px;">
            AI 审计
          </button>
          <div style="display:flex; gap:8px;">
            <button id="flomo-analyze-tags" class="flomo-button" style="width: 100%; margin-top: 12px;">
              分析标签（旧）
            </button>
            <button id="flomo-analyze-tags-v2" class="flomo-button secondary" style="width: 100%; margin-top: 12px;">
              分析标签（新）
            </button>
          </div>
        </div>

        <div id="flomo-tab-batch" class="flomo-tab-content" style="display: none;">
          <div style="margin-bottom: 12px;">
            <label style="display: block; margin-bottom: 4px; font-weight: 500;">选择标签：</label>
            <input type="text" id="flomo-batch-tags-input" class="flomo-input"
                   placeholder="输入标签，用空格分隔，如：工作 学习 思考">
          </div>
          <div style="margin-bottom: 12px;">
            <label style="display: block; margin-bottom: 4px; font-weight: 500;">
              已选择 <span id="flomo-selected-count">0</span> 条笔记
            </label>
            <button id="flomo-select-all" class="flomo-button secondary" style="margin-right: 8px;">全选</button>
            <button id="flomo-clear-selection" class="flomo-button secondary">清除选择</button>
          </div>
          <button id="flomo-batch-add-tags" class="flomo-button" style="width: 100%;" disabled>
            批量添加标签
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(panel);

    // 设置事件监听器
    this.setupPanelEventListeners(panel);

    this.components.set('mainPanel', panel);
    return panel;
  }

  /**
   * 创建工具栏按钮
   */
  static async createToolbarButton() {
    const button = document.createElement('button');
    button.id = 'flomo-extension-toolbar-button';
    button.className = 'flomo-toolbar-button';
    button.innerHTML = '🏷️';
    button.title = '智能标签管理';
    // 进入/退出选择模式（点击工具栏主按钮二次进入，或在卡片上长按）
    document.addEventListener('mousedown', (e) => {
      const card = e.target.closest('.memo.normal');
      // 支持拖拽圈选起始：按住空白区域拖拽
      if (!card && e.button === 0 && e.altKey) {
    // 避免遮挡 flomo 原生按钮与菜单（更多 ...、收藏、标签等）
    document.addEventListener('mousemove', (e) => {
      const dotMenu = e.target.closest('.memo.normal .more, .memo.normal [aria-label="更多"], .memo.normal .bookmark');
      const selector = document.querySelectorAll('.memo.normal .flomo-note-selector');
      if (dotMenu) {
        selector.forEach(el => el.style.pointerEvents = 'none');
      } else {
        selector.forEach(el => el.style.pointerEvents = 'auto');
      }
    }, true);

        this.beginLasso(e.clientX, e.clientY);
        e.preventDefault();
      }
    });

    // 卡片层注入选择器与整卡点击切换
    document.addEventListener('click', (e) => {
      const card = e.target.closest('.memo.normal');
      if (!card) return;
      if (e.target.closest('.flomo-tag-suggestion')) return; // 避免与推荐标签点击冲突
      this.toggleCardSelection(card);
    });

    // 初始化选择模式状态
    this.selectionMode = false;
    this.updateSelectionCount();

    // Esc 退出选择模式
    document.addEventListener('keydown', (evt)=>{
      if (evt.key === 'Escape' && this.selectionMode) {
        this.clearNoteSelection();
        this.selectionMode = false;
      }
    });

    // Shift 范围选（从最后一次点击到当前卡片）
    document.addEventListener('click', (evt)=>{
      const card = evt.target.closest('.memo.normal');
      if (!card) return;
      if (!evt.shiftKey || !this.lastFocusedCard) { this.lastFocusedCard = card; return; }
      // 计算范围
      const notes = DOMManager.getAllNotes().map(n=>n.element);
      const start = notes.indexOf(this.lastFocusedCard);
      const end = notes.indexOf(card);
      if (start === -1 || end === -1) { this.lastFocusedCard = card; return; }
      const [lo, hi] = start <= end ? [start, end] : [end, start];
      for (let i=lo; i<=hi; i++) {
        const el = notes[i];
        if (!el.classList.contains('is-selected')) this.toggleCardSelection(el);
      }
      this.lastFocusedCard = card;
    }, true);


    button.addEventListener('click', () => {
      this.toggleMainPanel();
    });

    document.body.appendChild(button);

    this.components.set('toolbarButton', button);
    return button;
  }

  /**
   * 创建进度指示器
   */
  static async createProgressIndicator() {
    const indicator = document.createElement('div');
    indicator.id = 'flomo-extension-progress';
    indicator.className = 'flomo-progress-indicator';

    indicator.innerHTML = `
      <div id="flomo-progress-text">处理中...</div>
      <div class="flomo-progress-bar"></div>
      <div id="flomo-progress-details" style="font-size: 12px; color: #666;"></div>
    `;

    document.body.appendChild(indicator);

    this.components.set('progressIndicator', indicator);
    return indicator;
  }

  /**
   * 设置面板事件监听器
   */
  static setupPanelEventListeners(panel) {
    // 初始化自定义进度滑条的填充宽度
    const slider = panel.querySelector('#confidence-slider');
    const fill = panel.querySelector('#confidence-fill');
    const syncFill = ()=>{
      const val = parseInt(slider.value);
      if (!isNaN(val)) {
        slider.style.setProperty('--slider-pct', `${val}%`);
        if (fill) fill.style.width = `${val}%`;
      }
    };
    syncFill();
    slider.addEventListener('input', syncFill);

    // 初始化渲染直方图与阈值线（方案C）
    this.renderConfidenceHistogram(panel);
    this.updateThresholdUI(panel, parseInt(slider.value) || 70);
    // 历史辅助线初始化
    this._thresholdHistory = this._thresholdHistory || [];
    this._lastThresholdPct = parseInt(slider.value) || 70;
    this.updateHistoryGuides(panel);

    // 绑定阈值线拖拽与键盘
    const handle = panel.querySelector('#threshold-handle');
    if (handle) {
      const onMove = (clientX) => {
        const rect = panel.querySelector('.confidence-histogram')?.getBoundingClientRect();
        if (!rect) return;
        let pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
        // 峰值吸附（±3%），按住 Alt 禁用
        if (!altMode && Array.isArray(this._lastBins) && this._lastBins.length) {
          const bins = this._lastBins; const n = bins.length;
          let maxI = 0; for (let i=1;i<n;i++) if (bins[i]>bins[maxI]) maxI = i;
          const peakPct = ((maxI + 0.5) / n) * 100;
          if (Math.abs(pct - peakPct) <= 3) pct = peakPct;
        }
        const next = Math.round(pct);
        slider.value = String(next);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        this.updateThresholdUI(panel, next);
      };
      const onMouseMove = (e)=> onMove(e.clientX);
      let dragging = false;
      let altMode = false;
      handle.addEventListener('mousedown', (e)=>{ dragging = true; altMode = e.altKey; e.preventDefault(); });
      window.addEventListener('keydown', (e)=>{ if (dragging && e.key === 'Alt') altMode = true; });
      window.addEventListener('keyup', (e)=>{ if (e.key === 'Alt') altMode = false; });
      window.addEventListener('mousemove', (e)=>{ if (dragging) onMouseMove(e); });
      window.addEventListener('mouseup', ()=>{ dragging = false; });

      handle.addEventListener('keydown', (e)=>{
        const cur = parseInt(slider.value) || 0;
        let next = cur;
        if (e.key === 'ArrowLeft') next = cur - (e.shiftKey ? 5 : 1);
        if (e.key === 'ArrowRight') next = cur + (e.shiftKey ? 5 : 1);
        if (next !== cur) {
          next = Math.max(0, Math.min(100, next));
          slider.value = String(next);
          slider.dispatchEvent(new Event('input', { bubbles: true }));
          this.updateThresholdUI(panel, next);
          e.preventDefault();
        }
      });
    }


    // 简化模式与“重置为建议值”
    const simpleToggle = panel.querySelector('#confidence-simple-toggle');
    const resetBtn = panel.querySelector('#confidence-reset');
    if (simpleToggle) {
      simpleToggle.addEventListener('change', (e) => {
        const analytics = panel.querySelector('.confidence-analytics');
        if (analytics) analytics.setAttribute('aria-hidden', e.target.checked ? 'true' : 'false');
      });
      // 初始化控件状态同步（避免初次切换后无法恢复）
      const analytics = panel.querySelector('.confidence-analytics');
      if (analytics) analytics.setAttribute('aria-hidden', 'false');
      simpleToggle.checked = false;
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const bins = this._lastBins || [];
        let suggested = 70;
        if (bins.length) {
          let maxI = 0; for (let i = 1; i < bins.length; i++) if (bins[i] > bins[maxI]) maxI = i;
          suggested = Math.round(((maxI + 0.5) / bins.length) * 100);
        }
        const sliderEl = panel.querySelector('#confidence-slider');
        if (sliderEl) {
          sliderEl.value = String(suggested);
          sliderEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
        this._thresholdHistory = this._thresholdHistory || [];
        this._thresholdHistory.push(suggested);
        this._lastThresholdPct = suggested;
        this.updateThresholdUI(panel, suggested);
        this.updateHistoryGuides(panel);
      });
    }


    // 关闭按钮
    const closeButton = panel.querySelector('.flomo-panel-close');
    closeButton.addEventListener('click', () => {
      this.hideMainPanel();
    });

    // 标签页切换
    const tabs = panel.querySelectorAll('.flomo-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.switchTab(tab.dataset.tab);
      });
    });

    // 置信度滑块
    const confidenceSlider = panel.querySelector('#confidence-slider');
    const confidenceValue = panel.querySelector('#confidence-value');

    confidenceSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      confidenceValue.textContent = `${value}%`;

      // 更新进度填充
      const fillEl = panel.querySelector('#confidence-fill');
      if (fillEl) fillEl.style.width = `${value}%`;

      // 同步阈值线与统计
      this.updateThresholdUI(panel, value);

      // 保存用户的置信度偏好
      this.userConfidenceThreshold = value / 100;
      // 记录阈值历史
      this._thresholdHistory.push(value);
      this._lastThresholdPct = value;
      this.updateHistoryGuides(panel);
      console.log('用户调整置信度阈值:', this.userConfidenceThreshold);
    });

    // 获取推荐按钮
    const getRecommendationsBtn = panel.querySelector('#flomo-get-recommendations');
    getRecommendationsBtn.addEventListener('click', async () => {
      // 禁用按钮，启动按钮下方的渐变进度条
      getRecommendationsBtn.disabled = true;
      const progressBar = document.getElementById('flomo-progressbar');
      if (progressBar) { progressBar.classList.add('active'); progressBar.setAttribute('aria-hidden', 'false'); }
      try {
        await this.handleGetRecommendations();
      } finally {
        // 只负责复位按钮与进度条（不使用按钮内转圈）
        getRecommendationsBtn.disabled = false;
        if (progressBar) { progressBar.classList.remove('active'); progressBar.setAttribute('aria-hidden', 'true'); }
      }
    });

    // 新版分析按钮
    const analyzeTagsBtnV2 = panel.querySelector('#flomo-analyze-tags-v2');
    if (analyzeTagsBtnV2) {
      analyzeTagsBtnV2.addEventListener('click', () => {
        this.handleAnalyzeTagsV2();
      });
    }

    // 分析标签按钮
    const analyzeTagsBtn = panel.querySelector('#flomo-analyze-tags');
    analyzeTagsBtn.addEventListener('click', () => {
      this.handleAnalyzeTags();
    });

    // AI 审计按钮
    const auditBtn = panel.querySelector('#flomo-audit-tags');
    auditBtn.addEventListener('click', () => {
      this.handleAuditTagSystem();
    });


    // 批量操作相关
    const selectAllBtn = panel.querySelector('#flomo-select-all');
    const clearSelectionBtn = panel.querySelector('#flomo-clear-selection');
    const batchAddBtn = panel.querySelector('#flomo-batch-add-tags');

    selectAllBtn.addEventListener('click', () => {
      this.selectAllNotes();
    });

    clearSelectionBtn.addEventListener('click', () => {
      this.clearNoteSelection();
    });

    batchAddBtn.addEventListener('click', () => {
      this.handleBatchAddTags();
    });

    // 便于用户按回车触发批量添加
    const tagsInput = panel.querySelector('#flomo-batch-tags-input');
    if (tagsInput) {
      tagsInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.handleBatchAddTags();
        }
      });
    }

    // 标签库管理弹窗（在面板就绪后挂载，一次性创建）
    const manageBtn = panel.querySelector('#flomo-manage-taglib');
    if (manageBtn && !document.getElementById('flomo-taglib-overlay')) {
      const overlay = document.createElement('div');
      overlay.id = 'flomo-taglib-overlay';
      overlay.className = 'flomo-modal-overlay';
      overlay.innerHTML = `
        <div class="flomo-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="taglib-title">
          <div class="modal-title" id="taglib-title">管理标签库</div>
          <div class="modal-desc">一行一个标签。保存后将在推荐中优先使用，避免每次重新拉取。</div>
          <div class="taglib-toolbar" style="display:flex; align-items:center; justify-content: space-between; gap:8px; margin-bottom: 8px;">
            <div class="taglib-hint" style="font-size:12px; color:#888;">从当前页面抓取标签并填充到文本框</div>
            <button type="button" class="flomo-link-btn" id="taglib-pull" title="拉取页面标签">拉取页面标签</button>
          </div>
          <textarea id="flomo-taglib-textarea" placeholder="例如：\n工作\n学习\n思考"></textarea>
          <div class="flomo-modal-actions">
            <button type="button" class="btn" id="taglib-cancel">取消</button>
            <button type="button" class="btn primary" id="taglib-save">保存</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);

      const openModal = async () => {
        console.log('[TagLib] open modal');
        overlay.classList.add('visible');
        try {
          await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
          const tags = await MessageManager.sendMessage('GET_USER_TAGS', {}, { timeoutMs: 20000, retries: 1 });
          console.log('[TagLib] fetched user tags count:', Array.isArray(tags) ? tags.length : 0);
          const ta = document.getElementById('flomo-taglib-textarea');
          if (ta) ta.value = Array.isArray(tags) ? tags.join('\n') : '';
          setTimeout(()=> ta && ta.focus(), 50);
        } catch (e) {
          console.warn('[TagLib] failed to fetch user tags', e);
        }
      };
      const closeModal = () => overlay.classList.remove('visible');
      // 拉取页面标签并填充（绑定在 overlay 创建后、保存按钮绑定之前）
      const pullBtn = overlay.querySelector('#taglib-pull');
      if (pullBtn) {
        pullBtn.addEventListener('click', ()=>{
          try {
            console.log('[TagLib] pull clicked');
            const tags = DOMManager.extractAllUserTags();
            console.log('[TagLib] pulled page tags count:', Array.isArray(tags) ? tags.length : 0);
            const ta = document.getElementById('flomo-taglib-textarea');
            if (!ta) { console.warn('[TagLib] textarea not found'); return; }
            const lines = (ta.value || '').split(/\n+/).map(s=>s.trim()).filter(Boolean);
            const merged = Array.from(new Set([...lines, ...tags])).sort();
            console.log('[TagLib] merge before/after:', lines.length, '->', merged.length);
            ta.value = merged.join('\n');
            ErrorHandler.showToast('已拉取页面标签并合并', 'success');
          } catch (e) {
            console.error('[TagLib] pull failed', e);
            ErrorHandler.showUserError('拉取页面标签失败：' + (e?.message || ''), 'error');
          }
        });
      }


      manageBtn.addEventListener('click', (e)=>{ e.preventDefault(); e.stopPropagation(); openModal(); });
      overlay.addEventListener('click', (e)=>{ if (e.target === overlay) closeModal(); });
      overlay.querySelector('#taglib-cancel').addEventListener('click', closeModal);
      overlay.querySelector('#taglib-save').addEventListener('click', async ()=>{
        try {
          console.log('[TagLib] save clicked');
          const ta = document.getElementById('flomo-taglib-textarea');
          const lines = (ta?.value || '').split(/\n+/).map(s=>s.trim()).filter(Boolean);
          console.log('[TagLib] raw lines:', lines.length);
          // 自动去重排序
          const cleaned = Array.from(new Set(lines)).sort();
          console.log('[TagLib] cleaned count:', cleaned.length);
          await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
          await MessageManager.sendMessage('SAVE_USER_TAGS', { tags: cleaned.slice(0, 1000) }, { timeoutMs: 30000, retries: 1 });
          // 超时后重试一次
          try {
            await MessageManager.sendMessage('SAVE_USER_TAGS', { tags: cleaned.slice(0, 1000) }, { timeoutMs: 30000, retries: 1 });
          } catch (e1) {
            console.warn('[TagLib] first try failed, retry once...', e1?.message);
            await new Promise(r=>setTimeout(r, 1000));
            await MessageManager.sendMessage('SAVE_USER_TAGS', { tags: cleaned.slice(0, 800) }, { timeoutMs: 30000, retries: 0 });
          }
          console.log('[TagLib] saved to storage via background');

          // 提示保存成功并显示统计
          const count = cleaned.length;
          ErrorHandler.showToast(`标签库已保存（共 ${count} 个标签）`, 'success');

          // 关闭弹窗，返回面板
          closeModal();
          console.log('[TagLib] modal closed after save');
        } catch (error) {
          console.error('[TagLib] save failed', error);
          ErrorHandler.showUserError('保存标签库失败：' + (error?.message || ''), 'error');
        }
      });
    }

    // 监听选择变化
    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('flomo-note-checkbox')) {
        this.updateSelectionCount();
      }
    });

  }

  /**
   * 批量添加标签（从批量输入框或从已选推荐项）
   */
  static async handleBatchAddTags() {
    const selectedNotes = DOMManager.getSelectedNotes();
    if (selectedNotes.length === 0) {
      return ErrorHandler.showUserError('请先选择要分析的笔记', 'warning');
    }

    // 优先读取面板“批量操作”输入框
    const panel = this.components.get('mainPanel');
    const input = panel ? panel.querySelector('#flomo-batch-tags-input') : null;
    let tags = [];
    if (input && input.value.trim()) {
      tags = input.value.trim().split(/\s+/).filter(Boolean);
    } else {
      // 从推荐区读取已选中的建议
      const picked = Array.from(document.querySelectorAll('.flomo-tag-suggestion.selected'))
        .map(el => el.getAttribute('data-tag'))
        .filter(Boolean);
      tags = picked;
    }

    if (!tags.length) {
      return ErrorHandler.showUserError('请先选择或输入要添加的标签', 'warning');
    }

    this.showProgress('批量添加标签...', `目标标签: ${tags.join('、')}；笔记数: ${selectedNotes.length}`);

    try {
      const noteElements = selectedNotes.map(n => n.element);
      let completed = 0;
      const onProgress = ({ completed: c, total, successCount }) => {
        completed = c;
        this.updateProgress(Math.round((completed / total) * 100), `添加中... (${completed}/${total})`, `成功: ${successCount}`);
      };

      const result = await DOMManager.batchAddTags(noteElements, tags, onProgress);

      this.hideProgress();
      ErrorHandler.showToast(`完成：成功 ${result.success.length}，失败 ${result.failed.length}`, 'success');
    } catch (e) {
      this.hideProgress();
      ErrorHandler.showUserError('批量添加失败：' + e.message, 'error');
    }
  }



  /**
   * 切换标签页
   */
  static switchTab(tabName) {
    const panel = this.components.get('mainPanel');

    // 更新标签样式
    panel.querySelectorAll('.flomo-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === tabName);
    });

    // 更新内容显示
    panel.querySelectorAll('.flomo-tab-content').forEach(content => {
      content.style.display = content.id === `flomo-tab-${tabName}` ? 'block' : 'none';
    });
  }

  /**
   * 显示/隐藏主面板
   */
  static toggleMainPanel() {
    const panel = this.components.get('mainPanel');
    const isVisible = panel.classList.contains('visible');

    if (isVisible) {
      this.hideMainPanel();
    } else {
      this.showMainPanel();
    }
  }

  /**
   * 显示主面板
   */
  static showMainPanel() {
    const panel = this.components.get('mainPanel');
    panel.classList.add('visible');

    // 绑定点击外部关闭
    this.enableClickOutsideToClose();

    // 更新数据
    this.updateSelectionCount();
  }


  /**
   * 点击面板外空白区域时自动收起
   */
  static enableClickOutsideToClose() {
    const panel = this.components.get('mainPanel');
    if (!panel) return;

    // 避免重复绑定
    if (this._outsideClickHandler) {
      document.removeEventListener('mousedown', this._outsideClickHandler, true);
      document.removeEventListener('touchstart', this._outsideClickHandler, true);
    }

    this._outsideClickHandler = (evt) => {
      const isVisible = panel.classList.contains('visible');
      if (!isVisible) return;
      const target = evt.target;
      if (panel.contains(target)) return; // 点击在面板内部

      // 排除工具栏按钮（避免立刻关闭又打开冲突）
      const toolbarBtn = document.querySelector('.flomo-toolbar-button');
      if (toolbarBtn && (target === toolbarBtn || toolbarBtn.contains(target))) return;

      // 新增：在笔记卡片/笔记区域点击不收起面板
      const inNoteArea = target.closest('.memo.normal, .memo, [data-slug], [data-testid="memo-item"], .memo-item, .note-item, .card-memo, .memo-card');
      if (inNoteArea) return;

      // 框选时不收起
      if (this.lassoActive) return;

      this.hideMainPanel();
    };

    document.addEventListener('mousedown', this._outsideClickHandler, true);
    document.addEventListener('touchstart', this._outsideClickHandler, true);
  }

  /**
   * 隐藏主面板
   */
  static hideMainPanel() {
    const panel = this.components.get('mainPanel');
    panel.classList.remove('visible');
  }

  /**
   * 显示进度
   */
  static showProgress(text, details = '') {
    const indicator = this.components.get('progressIndicator');
    const textEl = indicator.querySelector('#flomo-progress-text');
    const detailsEl = indicator.querySelector('#flomo-progress-details');

    textEl.textContent = text;
    detailsEl.textContent = details;

    indicator.classList.add('visible');
  }

  /**
   * 更新进度
   */
  static updateProgress(_percentage, text, details = '') {
    const indicator = this.components.get('progressIndicator');
    const textEl = indicator.querySelector('#flomo-progress-text');
    const detailsEl = indicator.querySelector('#flomo-progress-details');

    textEl.textContent = text;
    detailsEl.textContent = details;
  }

  /**
   * 隐藏进度
   */
  static hideProgress() {
    const indicator = this.components.get('progressIndicator');
    indicator.classList.remove('visible');
  }

  /**
   * 处理获取推荐
   */
  static async handleGetRecommendations() {
    try {
      this.showProgress('分析笔记内容...', '正在提取选中的笔记');
      // 使用外部按钮下方进度条，不在按钮内显示转圈

      // 获取选中的笔记
      const selectedNotes = DOMManager.getSelectedNotes();

      if (selectedNotes.length === 0) {
        ErrorHandler.showUserError('请先选择要分析的笔记', 'warning');
        this.hideProgress();
        return;
      }

      // 获取现有标签：优先读取“用户标签库”，为空则回退抓取页面标签（并引导保存）
      let existingTags = [];
      let usedUserLib = false;
      try {
        const userLib = await MessageManager.sendMessage('GET_USER_TAGS');
        if (Array.isArray(userLib) && userLib.length) {
          existingTags = userLib;
          usedUserLib = true;
        }
      } catch (e) { /* swallow: user tags not available */ }
      if (!usedUserLib) {
        existingTags = DOMManager.extractAllUserTags();
        if (existingTags && existingTags.length) {
          try {
            const ok = confirm('检测到页面标签，可保存为“标签库”，下次无需重新拉取。现在保存吗？');
            if (ok) {
              await MessageManager.sendMessage('SAVE_USER_TAGS', { tags: existingTags }, { timeoutMs: 30000, retries: 1 });
              ErrorHandler.showToast('已保存为标签库', 'success');
            }
          } catch (e) { /* swallow: optional save prompt */ }
        }
      }

      this.updateProgress(30, '调用AI分析...', `分析 ${selectedNotes.length} 条笔记`);

      // 发送到background script处理
      await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
      const recommendations = await MessageManager.sendMessage('GET_TAG_RECOMMENDATIONS', {
        notes: selectedNotes,
        existingTags,
        options: {
          inLibraryCount: 3,
          outOfLibraryCount: 3,
          confidenceThreshold: this.userConfidenceThreshold || 0.7
        }
      }, { timeoutMs: 120000, retries: 1, retryDelayMs: 1500 });

      this.updateProgress(100, '分析完成', '');
      this.hideProgress();

      // 将推荐置信度接入直方图（方案C）
      try {
        const samples = Array.isArray(recommendations)
          ? recommendations.map(r => (typeof r.confidence === 'number' ? Math.max(0, Math.min(1, r.confidence)) : null)).filter(v => v !== null)
          : [
              ...(Array.isArray(recommendations.inLibrary) ? recommendations.inLibrary : []),
              ...(Array.isArray(recommendations.outOfLibrary) ? recommendations.outOfLibrary : []),
            ].map(r => (typeof r.confidence === 'number' ? Math.max(0, Math.min(1, r.confidence)) : null)).filter(v => v !== null);
        const panel = this.components.get('mainPanel');
        if (panel && samples.length) this.renderConfidenceHistogram(panel, samples);
      } catch (_) { /* ignore */ }

      // 显示推荐结果
      this.displayRecommendations(recommendations);

      // 可选引导：将“新标签”加入用户标签库（批量）
      try {
        const flatOut = (Array.isArray(recommendations?.outOfLibrary) ? recommendations.outOfLibrary : [])
          .map(r => r?.tag).filter(Boolean);
        if (flatOut.length) {
          const add = confirm('是否将本次“新标签”加入你的标签库？可提高后续分析质量。');
          if (add) {
            await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
            const current = await MessageManager.sendMessage('GET_USER_TAGS', {}, { timeoutMs: 20000, retries: 1 }) || [];
            const merged = Array.from(new Set([...(current||[]), ...flatOut])).sort();
            await MessageManager.sendMessage('SAVE_USER_TAGS', { tags: merged }, { timeoutMs: 30000, retries: 1 });
            ErrorHandler.showToast('已将新标签加入标签库', 'success');
          }
        }
      } catch (e) { /* ignore optional join flow */ }

    } catch (error) {
      this.hideProgress();
      ErrorHandler.showUserError('获取推荐失败: ' + error.message, 'error');
    }
  }

  /**
   * 验证和清理推荐数据
   */
  static validateRecommendations(recommendations) {
    if (!Array.isArray(recommendations)) {
      console.warn('推荐数据不是有效数组:', recommendations);
      return [];
    }

    // 兼容两种返回形态：
    // 1) 扁平数组：[{ tag, confidence, reason }, ...]
    // 2) 分组数组：[{ noteId, recommendations: [{ tag, confidence, reason }, ...] }, ...]
    let recArray = recommendations;
    if (
      recommendations.length > 0 &&
      recommendations[0] &&
      typeof recommendations[0] === 'object' &&
      'recommendations' in recommendations[0]
    ) {
      recArray = recommendations.flatMap(item => Array.isArray(item.recommendations) ? item.recommendations : []);
    }

    // 过滤无效项并标准化
    const cleaned = recArray
      .filter(rec => {
        if (!rec || typeof rec !== 'object') {
          console.warn('无效的推荐对象:', rec);
          return false;
        }
        if (!rec.tag || typeof rec.tag !== 'string' || rec.tag.trim().length === 0) {
          console.warn('推荐对象缺少有效的tag字段:', rec);
          return false;
        }
        return true;
      })
      .map(rec => ({
        tag: rec.tag.trim(),
        confidence: (typeof rec.confidence === 'number' && !isNaN(rec.confidence))
          ? Math.max(0, Math.min(1, rec.confidence))
          : 0.5,
        reason: rec.reason || '智能推荐'
      }));

    // 去重：同一标签取最高置信度
    const dedup = new Map();
    for (const rec of cleaned) {
      const exist = dedup.get(rec.tag);
      if (!exist || rec.confidence > exist.confidence) {
        dedup.set(rec.tag, rec);
      }
    }

    return Array.from(dedup.values()).sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * 新版：分析标签（V2）
   * - 展示健康度占位
   * - 拉取用户标签库/页面标签
   * - 调用后端 ANALYZE_TAGS_V2（暂时无，先本地假数据）
   */
  static async handleAnalyzeTagsV2() {
    try {
      console.log('[AnalyzeV2] start');
      this.showProgress('分析标签（新）...', '构建标签集合');

      // 标签来源：优先用户标签库，其次 DOM
      let tags = [];
      try {
        await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
        const lib = await MessageManager.sendMessage('GET_USER_TAGS');
        if (Array.isArray(lib) && lib.length) tags = lib;
      } catch (e) { /* 忽略：用户未配置标签库或消息失败 */ }
      if (!tags.length) tags = DOMManager.extractAllUserTags();
      if (!tags.length) {
        this.hideProgress();
        return ErrorHandler.showUserError('未找到任何标签', 'warning');
      }
      // 如果开启 AI 聚类开关，则优先走后台 AI 聚类（只读）
      let cfg = {};
      try {
        await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
        cfg = await MessageManager.sendMessage('GET_CONFIG', {}, { timeoutMs: 15000, retries: 1, retryDelayMs: 800 });
      } catch (_) { cfg = {}; }

      // 渲染占位骨架
      const container = document.querySelector('#flomo-duplicate-tags-container');
      if (container) {
        container.innerHTML = `
          <div class="analyze-wrap">
            <div class="analyze-kpis">
              <div class="analyze-kpi">
                <div class="kpi-label">重复/相似簇</div>
                <div id="tag-health-clusters" class="kpi-value">--</div>
              </div>
              <div class="analyze-kpi">
                <div class="kpi-label">孤立标签</div>
                <div id="tag-health-isolated" class="kpi-value">--</div>
              </div>
              <div class="analyze-kpi">
                <div class="kpi-label">健康度</div>
                <div id="tag-health-score" class="kpi-value">--</div>
              </div>
            </div>
            <div id="analyze-v2-result" class="analyze-grid"></div>
          </div>
        `;
      }

      this.updateProgress(30, '分析标签…', `标签数: ${tags.length}`);

      // 小屏 1 列，大屏 2 列
      try {
        const grid = document.querySelector('.analyze-grid');
        if (grid) { grid.style.gridTemplateColumns = '1fr'; }
      } catch (e) { /* noop */ }

      let clusters = []; let healthInfo = null;

      // 如果配置开启，优先尝试 AI 聚类（只读）
      if (cfg && cfg.enableAIAssistedClustering) {
        try {
          await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
          const strictness = Math.max(70, Math.min(95, parseInt(cfg.aiClusterStrictness || 82)));
          console.log('[AnalyzeV2][AI] enabled(chat), strictness=', strictness, 'tags=', tags.length);
          const respAI = await MessageManager.sendMessage('ANALYZE_TAGS_AI', { tags, options: { topN: 120, strictness } }, { timeoutMs: 180000, retries: 1, retryDelayMs: 1500 });
          console.log('[AnalyzeV2][AI] resp(chat) clusters=', Array.isArray(respAI?.clusters) ? respAI.clusters.length : 'n/a', 'version=', respAI?.version, 'elapsed=', respAI?.elapsedMs);
          if (respAI && Array.isArray(respAI.clusters) && respAI.clusters.length) {
            clusters = respAI.clusters;
            healthInfo = respAI.health || null;
          }
        } catch (e) {
          console.warn('[AnalyzeV2] ai clustering failed, fallback to local', e?.message);
        }
      }

      // 本地相似度聚类作为回退
      if (!clusters.length) {
        try {
          clusters = this.analyzeTagsLocally(tags, { topN: 120, threshold: 0.72, maxGroups: 12, maxGroupSize: 24 });
          console.log('[AnalyzeV2] local clusters:', clusters.length);
        } catch (e) {
          console.warn('[AnalyzeV2] local analyzer failed:', e?.message);
        }
      }

      // 备选：后台本地算法（旧）
      if (!clusters.length) {
        try {
          await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
          const resp = await MessageManager.sendMessage('ANALYZE_TAGS_V2', { tags, options: { topN: 120, threshold: 0.65 } }, { timeoutMs: 90000, retries: 1, retryDelayMs: 1200 });
          if (resp) {
            if (Array.isArray(resp.clusters)) clusters = resp.clusters;
            if (resp.health) healthInfo = resp.health;
            console.log('[AnalyzeV2] bg clusters:', clusters.length, 'elapsed:', resp.elapsedMs, 'health:', resp.health?.score);
          }
        } catch (e) {
          console.warn('[AnalyzeV2] bg analyze failed, fallback to mock', e?.message);
        }
      }

      // 兜底：演示分组
      if (!clusters.length) {
        const sample = tags.slice(0, Math.min(60, tags.length));
        clusters = this.mockClusterTags(sample);
      }

      // 渲染结果
      const resultEl = document.querySelector('#analyze-v2-result');
      if (resultEl) {
        resultEl.innerHTML = clusters.map((grp, i) => `
          <div class="govern-cluster" data-center="${grp.center}">
            <div class="cluster-head">
              <div class="cluster-title">簇 #${i+1} · ${grp.center} · ${grp.items.length} 项</div>
              <div class="cluster-actions">
                <button class="govern-enqueue-merge flomo-button secondary btn-compact" data-center="${grp.center}" ${ (Array.isArray(grp.items) && grp.items.length>1) ? '' : 'disabled title=\"仅一个标签，无法合并\"' }>建议合并</button>
              </div>
            </div>
            <div class="cluster-tags">
              ${grp.items.map(t=>`<span class="cluster-tag">${t}</span>`).join('')}
            </div>
          </div>
        `).join('');
        // 绑定按钮事件
        resultEl.querySelectorAll('.govern-enqueue-merge').forEach(btn=>{
          btn.addEventListener('click', async (e)=>{
            try {
              const center = e.currentTarget.getAttribute('data-center');
              const items = e.currentTarget.closest('.govern-cluster').querySelectorAll('span');
              const tags = Array.from(items).map(el=>el.textContent).filter(Boolean);
              const others = tags.filter(t=>t!==center);
              if (!others.length) { ErrorHandler.showUserError('该簇没有可合并项', 'warning'); return; }
              const ok = confirm(`确认将 ${others.join('、')} 合并为 “${center}” 吗？`);
              if (!ok) return;
              await MessageManager.sendMessage('MERGE_TAGS', { tagGroups: [{ tags, primaryTag: center }], mergeStrategy: 'keep_most_used' });
              ErrorHandler.showToast('合并完成','success');
            } catch(err) { ErrorHandler.showUserError('合并失败：'+(err?.message||''), 'error'); }
          });
        });
      }

      // 健康度显示（优先后台计算）
      const cEl = document.getElementById('tag-health-clusters');
      // 队列按钮绑定（懒加载）
      const bar = document.getElementById('governance-queue-bar');
      const btnPreview = document.getElementById('governance-queue-preview');
      const btnApply = document.getElementById('governance-queue-apply');
      const btnUndo = document.getElementById('governance-queue-undo');
      const btnClear = document.getElementById('governance-queue-clear');
      const countEl = document.getElementById('governance-queue-count');
      const diffEl = document.getElementById('governance-queue-diff');
      if (bar && btnPreview && btnApply && btnUndo && btnClear && countEl && diffEl) {
        bar.style.display = 'flex';
        const refresh = async () => {
          try {
            const q = await MessageManager.sendMessage('QUEUE_GET');
            countEl.textContent = String(q?.length || 0);
          } catch(err) { console.warn('[Queue] get failed', err); }
        };
        const preview = async () => {
          try {
            const r = await MessageManager.sendMessage('QUEUE_PREVIEW');
            if (r?.summary) diffEl.textContent = `前 ${r.summary.before} → 后 ${r.summary.after}（- ${r.summary.removedCount} + ${r.summary.addedCount}）`;
          } catch(e) { ErrorHandler.showUserError('预览失败：'+(e?.message||''), 'error'); }
        };
        btnPreview.onclick = preview;
        btnApply.onclick = async ()=>{
          try { await MessageManager.sendMessage('QUEUE_APPLY'); ErrorHandler.showToast('已应用操作队列','success'); refresh(); }
          catch(e){ ErrorHandler.showUserError('应用失败：'+(e?.message||''), 'error'); }
        };
        btnUndo.onclick = async ()=>{
          try { await MessageManager.sendMessage('QUEUE_UNDO'); ErrorHandler.showToast('已撤销到操作前快照','success'); refresh(); }
          catch(e){ ErrorHandler.showUserError('撤销失败：'+(e?.message||''), 'error'); }
        };
        btnClear.onclick = async ()=>{
          try { await MessageManager.sendMessage('QUEUE_CLEAR'); diffEl.textContent = '—'; refresh(); }
          catch(e){ ErrorHandler.showUserError('清空失败：'+(e?.message||''), 'error'); }
        };
        refresh();
      }
      const iEl = document.getElementById('tag-health-isolated');
      const sEl = document.getElementById('tag-health-score');

      const isolatedCount = Math.max(0, tags.length - clusters.reduce((s,g)=>s+g.items.length,0));
      const score = (healthInfo && typeof healthInfo.score === 'number') ? healthInfo.score : Math.max(0, 100 - clusters.length * 2);

      // tone mapping: >=80 green, 50-79 orange, <50 red
      const applyTone = (el, val) => {
        if (!el) return;
        el.classList.remove('health-good','health-medium','health-low');
        if (val >= 80) el.classList.add('health-good');
        else if (val >= 50) el.classList.add('health-medium');
        else el.classList.add('health-low');
      };

      if (cEl) cEl.textContent = String(clusters.length);
      if (iEl) iEl.textContent = String(isolatedCount);
      if (sEl) { sEl.textContent = String(score); applyTone(sEl, score); }
      // 更新上方条内健康度关键指标
      try {
        const hScore = document.getElementById('g-health-score');
        const hDup = document.getElementById('g-health-dup');
        const hSym = document.getElementById('g-health-symbol');
        const hAvg = document.getElementById('g-health-avglen');
        const m = healthInfo?.metrics;
        if (hScore) hScore.textContent = String(score);
        if (m) {
          if (hDup) hDup.textContent = `${Math.round((m.exactDupRatio||0)*100)}%`;
          if (hSym) hSym.textContent = `${Math.round((m.symbolRatio||0)*100)}%`;
          if (hAvg) hAvg.textContent = String(m.avgLen ?? '—');
        }
      } catch(err) { console.warn('[HealthBar] update failed', err); }


      this.updateProgress(100, '分析完成', '');
      this.hideProgress();
      console.log('[AnalyzeV2] done', { tags: tags.length, clusters: clusters.length });

    } catch (e) {
      this.hideProgress();
      ErrorHandler.showUserError('分析失败（V2）：' + (e?.message || ''), 'error');
      console.error('[AnalyzeV2] error', e);
    }
  }

  // 演示：简单的“中心+邻居”分组（后续替换）
  static mockClusterTags(tags) {
    const groups = [];
    const seen = new Set();
    const norm = (s)=> (s||'').toLowerCase().replace(/\s+/g,'').replace(/[-_]/g,'');
    for (const t of tags) {
      if (seen.has(t)) continue;


      const center = t;
      const base = norm(t);
      const items = [t];
      seen.add(t);
      for (const u of tags) {
        if (seen.has(u)) continue;
        const nu = norm(u);
        const dist = UIInjector.editDistance(base, nu);
        if (dist <= 2) { items.push(u); seen.add(u); }
      }
      groups.push({ center, items });
    }
    return groups.sort((a,b)=> b.items.length - a.items.length).slice(0, 12);
  }

  // 轻量编辑距离
  static editDistance(a,b){
    const m=a.length,n=b.length; const dp=Array.from({length:m+1},()=>Array(n+1).fill(0));
    for(let i=0;i<=m;i++) dp[i][0]=i; for(let j=0;j<=n;j++) dp[0][j]=j;
    for(let i=1;i<=m;i++) for(let j=1;j<=n;j++) dp[i][j]=Math.min(
      dp[i-1][j]+1, dp[i][j-1]+1, dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1)
    );
    return dp[m][n];
  }


  static escapeHtml(s) {
    if (typeof s !== 'string') return '';
    return s.replace(/[&<>"]/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch] || ch));
  }


  /**
   * 本地相似度+简易聚类（MVP，清爽版）
   * 返回形如：[{ center: '标签', items: ['标签1','标签2',...] }, ...]
   */
  static analyzeTagsLocally(tags, options = {}) {
    const started = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    try {
      const topN = Math.max(10, Math.min(300, parseInt(options.topN || 120)));
      const threshold = (typeof options.threshold === 'number') ? options.threshold : 0.75;
      const maxGroups = Math.max(4, Math.min(24, parseInt(options.maxGroups || 12)));
      const maxGroupSize = Math.max(4, Math.min(40, parseInt(options.maxGroupSize || 20)));

      // 温和归一化：保留词边界，减少过度合并
      const norm = (s) => (s || '')
        .toLowerCase()
        .trim()
        .replace(/[\s\S]/g, (ch) => (ch.charCodeAt(0) <= 31 ? '' : ch)) // 去除控制字符，避免 no-control-regex
        .replace(/[！!·•、，,；;:：。]/g, ' ')         // 标点 -> 空格
        .replace(/[(){}（）]|\[|\]/g, ' ')          // 括号 -> 空格（将方括号拆出避免无用转义告警）
        .replace(/\s+/g, ' ');                       // 压缩空白

      // 先按规范化分桶，选代表项（更短者优先）
      const bucket = new Map(); // norm -> representative original
      for (const t of (Array.isArray(tags) ? tags : [])) {
        const k = norm(t);
        if (!k || k.length < 2) continue; // 过滤空/过短
        const cur = bucket.get(k);
        if (!cur || t.length < cur.length) bucket.set(k, t);
      }
      const sample = Array.from(bucket.values()).slice(0, Math.min(topN, bucket.size));

      // 2-gram 集
      const gramsMap = new Map();
      const getGrams = (s) => {
        const x = norm(s);
        if (!x || x.length < 2) return new Set();
        const g = []; for (let i = 0; i <= x.length - 2; i++) g.push(x.slice(i, i + 2));
        return new Set(g);
      };
      sample.forEach(t => gramsMap.set(t, getGrams(t)));

      const jaccard = (a, b) => {
        const A = gramsMap.get(a) || new Set();
        const B = gramsMap.get(b) || new Set();
        if (!A.size && !B.size) return 0;
        let inter = 0; A.forEach(x => { if (B.has(x)) inter++; });
        const denom = A.size + B.size - inter || 1;
        return inter / denom;
      };

      const groups = [];
      const used = new Set();
      for (let i = 0; i < sample.length; i++) {
        const t = sample[i];
        if (used.has(t)) continue;
        const members = [t]; used.add(t);
        for (let j = i + 1; j < sample.length; j++) {
          const u = sample[j]; if (used.has(u)) continue;
          const jac = jaccard(t, u);
          if (jac >= threshold) { members.push(u); used.add(u); if (members.length >= maxGroupSize) break; }
        }
        groups.push({ center: t, items: members });
        if (groups.length >= maxGroups) break;
      }

      const elapsed = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - started;
      console.log('[AnalyzeV2][local] groups:', groups.length, 'elapsedMs:', Math.round(elapsed));
      return groups;
    } catch (e) {
      console.warn('[AnalyzeV2][local] failed:', e?.message);
      return [];
    }
  }


  /**
   * 显示推荐结果
   */
  static displayRecommendations(recommendations) {
    const container = document.querySelector('#flomo-recommendations-container');

    // 检查容器是否存在
    if (!container) {
      console.error('推荐容器未找到，可能UI还未完全初始化');
      return;
    }

    // 支持分级结果（新结构）或扁平数组（旧结构）
    let inLib = [];
    let outLib = [];

    // 如果是结构化对象（background/main.js 合并后的形态）
    if (recommendations && typeof recommendations === 'object' && !Array.isArray(recommendations) && ('inLibrary' in recommendations || 'outOfLibrary' in recommendations)) {
      inLib = this.validateRecommendations(recommendations.inLibrary || []);
      outLib = this.validateRecommendations(recommendations.outOfLibrary || []);
    } else {
      // 旧形态：数组
      const valid = this.validateRecommendations(recommendations);
      if (!valid || valid.length === 0) {
        container.innerHTML = '<p style="color: #666; text-align: center;">暂无推荐标签</p>';
        return;
      }
      inLib = valid;
    }

    let html = '';
    html += '<div style="margin-bottom: 8px;"><strong>库内推荐：</strong></div>';
    html += '<div class="flomo-rec-grid">';
    (inLib || []).forEach(rec => {
      const safeConfidence = (typeof rec.confidence === 'number' && !isNaN(rec.confidence)) ? Math.max(0, Math.min(1, rec.confidence)) : 0.5;

      const confidencePercent = Math.round(safeConfidence * 100);
      const safeTag = rec.tag || '未知标签';

      html += `
        <div class="flomo-tag-suggestion" data-tag="${UIInjector.escapeHtml(safeTag)}" data-confidence="${safeConfidence}" data-source="in">
          <span class="source-badge">库内</span>
          ${UIInjector.escapeHtml(safeTag)}

          <span class="confidence">${confidencePercent}%</span>
        </div>
      `;
    });
    html += '</div>'; // end grid

    if ((outLib || []).length) {
      html += '<div style="margin: 12px 0 8px;"><strong>新标签建议：</strong></div>';
      html += '<div class="flomo-rec-grid">';
      (outLib || []).forEach(rec => {
        const safeConfidence = (typeof rec.confidence === 'number' && !isNaN(rec.confidence)) ? Math.max(0, Math.min(1, rec.confidence)) : 0.5;
        const confidencePercent = Math.round(safeConfidence * 100);
        const safeTag = rec.tag || '未知标签';
        html += `
          <div class="flomo-tag-suggestion" data-tag="${UIInjector.escapeHtml(safeTag)}" data-confidence="${safeConfidence}" data-source="out">
            <span class="source-badge">新标签</span>
            ${UIInjector.escapeHtml(safeTag)}
            <span class="confidence">${confidencePercent}%</span>
          </div>
        `;
      });
      html += '</div>'; // end grid
    }

    // 推荐区提交按钮
    html += `
      <div class="flomo-rec-actions" style="margin-top:12px; display:flex; gap:8px;">
        <button id="flomo-submit-picked-tags" class="flomo-button" style="width: 100%; padding: 10px 14px;">提交已选标签</button>
      </div>
    `;

    container.innerHTML = html;

    // 标签点击切换选中
    container.querySelectorAll('.flomo-tag-suggestion').forEach(tagEl => {
      tagEl.addEventListener('click', () => {
        this.handleTagSelection(tagEl);
      });
    });

    // 提交按钮：批量添加
    const submitBtn = container.querySelector('#flomo-submit-picked-tags');
    if (submitBtn) {
      submitBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        this.handleBatchAddTags();
      });
    }
  }

  /**
   * 处理标签选择
   */
  static handleTagSelection(tagElement) {
    tagElement.classList.toggle('selected');

    // 这里可以添加立即应用标签的逻辑
    const tag = tagElement.dataset.tag;
    const isSelected = tagElement.classList.contains('selected');

    // 新逻辑：只切换选中态，不立刻应用
    if (isSelected) {
      console.log('选择标签(暂存):', tag);
    }
  }

  /**
   * 应用标签到选中笔记
   */
  static async applyTagToSelectedNotes(tag) {
    const selectedNotes = DOMManager.getSelectedNotes();

    if (selectedNotes.length === 0) {
      ErrorHandler.showUserError('没有选中的笔记', 'warning');
      return;
    }

    this.showProgress('添加标签...', `为 ${selectedNotes.length} 条笔记添加标签: ${tag}`);

    try {
      let successCount = 0;

      for (let i = 0; i < selectedNotes.length; i++) {
        const note = selectedNotes[i];
        await DOMManager.addTagToNote(note.element, tag);
        successCount++;

        this.updateProgress(
          Math.round((i + 1) / selectedNotes.length * 100),
          `添加标签... (${i + 1}/${selectedNotes.length})`,
          `成功: ${successCount}`
        );
      }

      this.hideProgress();
      ErrorHandler.showToast(`成功为 ${successCount} 条笔记添加标签`, 'success');

    } catch (error) {
      this.hideProgress();
      ErrorHandler.showUserError('添加标签失败: ' + error.message, 'error');
    }
  }

  /**
   * 处理标签分析
   */
  static async handleAnalyzeTags() {
    try {
      this.showProgress('分析标签相似性...', '正在检测重复和相似标签');

      // 获取所有标签
      const allTags = DOMManager.extractAllUserTags();

      if (allTags.length === 0) {
        ErrorHandler.showUserError('未找到任何标签', 'warning');
        this.hideProgress();
        return;
      }

      this.updateProgress(30, '调用AI分析...', `分析 ${allTags.length} 个标签`);

      // 发送到background script处理
      await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
      const similarGroups = await MessageManager.sendMessage('ANALYZE_TAG_SIMILARITY', {
        tags: allTags,
        threshold: 0.8,
        algorithm: 'hybrid'
      }, { timeoutMs: 120000, retries: 1, retryDelayMs: 1500 });

      this.updateProgress(100, '分析完成', '');
      this.hideProgress();

      // 显示分析结果
      this.displaySimilarityResults(similarGroups);

    } catch (error) {
      this.hideProgress();
      ErrorHandler.showUserError('标签分析失败: ' + error.message, 'error');
    }

  }  // end of handleAnalyzeTags

  /**
   * 触发 AI 标签体系审计
   */
  static async handleAuditTagSystem() {
    try {
      this.showProgress('AI 审计进行中...', '正在分析标签体系');

      const tags = DOMManager.extractAllUserTags();
      const tagCounts = DOMManager.extractAllUserTagsWithCount();

      if (!tags || tags.length === 0) {
        this.hideProgress();
        return ErrorHandler.showUserError('未找到任何标签', 'warning');
      }

      this.updateProgress(25, '调用后端...', `标签数: ${tags.length}`);

      await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
      const audit = await MessageManager.sendMessage('ANALYZE_TAG_SYSTEM', {
        tags,
        tagStats: tagCounts,
        options: { topN: 100, maxTokens: 3500, temperature: 0.25 }
      }, { timeoutMs: 120000, retries: 1, retryDelayMs: 1500 });

      this.updateProgress(100, '审计完成', '');
      this.hideProgress();

      if (!audit || typeof audit !== 'object') {
        return ErrorHandler.showUserError('AI 审计失败：返回空结果', 'error');
      }
      this.displayAuditResults(audit);
    } catch (error) {
      this.hideProgress();
      ErrorHandler.showUserError('AI 审计失败: ' + error.message, 'error');
    }
  }

  /**
   * 展示 AI 审计结果（最小可用）
   */
  static displayAuditResults(audit) {
    const container = document.querySelector('#flomo-duplicate-tags-container');
    if (!container) return;

    if (!audit || typeof audit !== 'object') {
      container.innerHTML = '<p style="color:#666;">AI 审计结果为空或格式不正确</p>';
      return;
    }

    const safeList = (arr) => Array.isArray(arr) ? arr : [];
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));

    const overview = audit.overview || {};
    const clusters = safeList(audit.clusters);
    const merges = safeList(audit.mergeSuggestions);
    const hier = safeList(audit.hierarchySuggestions);
    const renames = safeList(audit.renameSuggestions);
    const prunes = safeList(audit.pruneSuggestions);

    const source = esc(audit.source || 'live');
    const total = typeof overview.totalTags === 'number' ? overview.totalTags : '-';
    const themes = Array.isArray(overview.themes) ? overview.themes.map(esc) : [];
    const notes  = Array.isArray(overview.notes)  ? overview.notes.map(esc)  : [];

    let html = '';

    html += '<div class="ai-audit-report">';
    html += '  <div class="ai-header">';
    html += '    <div class="ai-title"><span class="ai-chip">标签体系报告</span></div>';
    html += '    <div class="ai-badges">';
    html += `      <span class="ai-badge neutral">来源 ${source}</span>`;
    html += `      <span class="ai-badge neutral">总标签 ${esc(total)}</span>`;
    html += `      <span class="ai-badge positive">聚类 ${clusters.length}</span>`;
    html += `      <span class="ai-badge neutral">合并 ${merges.length}</span>`;
    html += `      <span class="ai-badge neutral">层级 ${hier.length}</span>`;
    html += `      <span class="ai-badge neutral">重命名 ${renames.length}</span>`;
    html += `      <span class="ai-badge neutral">剪枝 ${prunes.length}</span>`;
    html += '    </div>';
    html += '  </div>';

    // 概览
    html += '  <div class="ai-section">';
    html += '    <details open>';
    html += '      <summary>概览</summary>';
    html += '      <ul class="ai-list">';
    if (themes.length) html += `        <li><strong>主题：</strong>${themes.join('、')}</li>`;
    if (notes.length)  html += `        <li><strong>说明：</strong>${notes.join('；')}</li>`;
    html += '      </ul>';
    html += '    </details>';
    html += '  </div>';

    const joinTags = (arr) => (Array.isArray(arr) ? arr : []).map(t => `<span class="ai-tag">${esc(t)}</span>`).join('');

    // 各章节 helper
    const renderSection = (title, items, itemHtmlBuilder) => {
      html += '  <div class="ai-section">';
      html += `    <details ${items.length ? '' : 'open'}>`;
      html += `      <summary>${title}（${items.length}）</summary>`;
      if (!items.length) {
        html += '      <div class="ai-list" style="color:#666; padding:6px 0 0;">暂无内容</div>';
      } else {
        html += '      <ul class="ai-list">';
        for (const it of items) html += `        <li>${itemHtmlBuilder(it)}</li>`;
        html += '      </ul>';
      }
      html += '    </details>';
      html += '  </div>';
    };

    renderSection('聚类', clusters, (c) => {
      const title = esc(c.name || c.theme || '');
      const tags  = joinTags(c.tags || []);
      const why   = c.rationale ? `｜${esc(c.rationale)}` : '';
      return `${title ? `<strong>${title}</strong> — ` : ''}${tags} ${why}`;
    });

    // 合并建议：父标签轻强调 + 子项轻微强度条
    renderSection('合并建议', merges, (m) => {
      const from = joinTags(m.tags || []);
      const to   = `<span class="ai-tag primary">${esc(m.primaryTag)}</span>`;
      const why  = m.reason ? `｜${esc(m.reason)}` : '';
      const confBar = (typeof m.similarity === 'number' && m.similarity >= 0) ?
        `<span class=\"ai-mini-bar\" style=\"width:${Math.max(24, Math.min(100, Math.round(m.similarity*100)))}px\"></span>` : '';
      const confPct = (typeof m.similarity === 'number' && m.similarity >= 0) ?
        `<span class=\"ai-mini-pct\">${Math.round(m.similarity*100)}%</span>` : '';
      return `<div class=\"ai-group\">${from} → ${to}${why}${confBar}${confPct}</div>`;
    });

    // 层级建议：缩进 + 路径碎片化展示（末级加深）
    renderSection('层级建议', hier, (h) => {
      const parent = `<div class=\"parent\"><span class=\"ai-tag\">${esc(h.parent)}</span></div>`;
      const splitPath = (p) => {
        const parts = String(p||'').split('/');
        if (parts.length <= 1) return `<span class=\"ai-tag\">${esc(p)}</span>`;
        const last = parts.pop();
        const prefix = parts.map(seg=>`<span class=\"ai-tag\">${esc(seg)}</span>`).join('<span class=\"frag sep\">/</span>');
        return `${prefix}<span class=\"frag sep\">/</span><span class=\"ai-tag\" style=\"font-weight:600;\">${esc(last)}</span>`;
      };
      const children = (h.children||[]).map(c=>`<div class=\"child\">${splitPath(c)}</div>`).join('');
      const why = h.rationale ? `｜${esc(h.rationale)}` : '';
      return `<div class=\"ai-hier\">${parent}<div class=\"children\">${children}</div>${why}</div>`;
    });

    renderSection('重命名建议', renames, (r) => {
      const from = `<span class="ai-tag">${esc(r.from)}</span>`;
      const to = `<span class="ai-tag">${esc(r.to)}</span>`;
      const why = r.reason ? `｜${esc(r.reason)}` : '';
      return `${from} → ${to}${why}`;
    });

    renderSection('剪枝建议', prunes, (p) => {
      const tag = `<span class="ai-tag">${esc(p.tag)}</span>`;
      const why = p.reason ? `｜${esc(p.reason)}` : '';
      return `${tag}${why}`;
    });

    html += '</div>';

    container.innerHTML = html;
  }



  /**
   * 显示相似性分析结果
   */
  static displaySimilarityResults(similarGroups) {
    const container = document.querySelector('#flomo-duplicate-tags-container');

    // 检查容器是否存在
    if (!container) {
      console.error('相似标签分析容器未找到，可能UI还未完全初始化');
      return;
    }

    if (!similarGroups || similarGroups.length === 0) {
      container.innerHTML = '<p style="color: #666; text-align: center;">未发现相似标签</p>';
      return;
    }

    let html = '<div class="similarity-results">';

    similarGroups.forEach((group, index) => {
      html += `
        <div class="govern-cluster">
          <div class="cluster-head">
            <div class="cluster-title">相似组 ${index + 1} · ${(group.similarity * 100).toFixed(1)}%</div>
            <div class="cluster-actions">
              <button class="flomo-button secondary btn-compact" onclick='UIInjector.mergeSimilarTags(${JSON.stringify({tags:group.tags, primaryTag: group.primaryTag || group.tags?.[0] || '', reason: group.reason || "语义相似"}).replace(/"/g, "&quot;")})'>合并建议</button>
            </div>
          </div>
          <div class="cluster-tags">
            ${group.tags.map(tag => `<span class="cluster-tag">${tag}</span>`).join('')}
          </div>
          <div class="ai-list" style="margin-top:6px;">
            <div style="color:#666; font-size:12px;"><strong>原因:</strong> ${group.reason || '语义相似'}</div>
            <div style="margin-top:6px;"><strong>建议保留:</strong> <span class="cluster-tag" style="background:rgba(48,207,121,.12); border:1px solid rgba(48,207,121,.24); color:#0b6e45;">${group.primaryTag || group.tags?.[0] || ''}</span></div>
          </div>
        </div>
      `;
    });

    html += '</div>';
    container.innerHTML = html;
  }


  static toggleCardSelection(card) {
    if (!card) return;
    const id = card.getAttribute('data-id') || card.id || Math.random().toString(36).slice(2);
    card.dataset.id = id;
    const selected = card.classList.toggle('is-selected');
    const button = card.querySelector('.flomo-note-selector');
    if (button) button.classList.toggle('is-on', selected);
    if (selected) this.selectedNoteIds.add(id); else this.selectedNoteIds.delete(id);
    this.updateSelectionCount();
  }

  static selectAllNotes() {
    const notes = DOMManager.getAllNotes();
    notes.forEach(n=>{
      n.element.classList.add('is-selected');
      const id = n.element.getAttribute('data-id') || n.element.id || Math.random().toString(36).slice(2);
      n.element.dataset.id = id;
      this.selectedNoteIds.add(id);
      const btn = n.element.querySelector('.flomo-note-selector');
      if (btn) btn.classList.add('is-on');
    });
    this.updateSelectionCount();
  }

  static clearNoteSelection() {
    const notes = DOMManager.getAllNotes();
    notes.forEach(n=>{
      n.element.classList.remove('is-selected');
      const btn = n.element.querySelector('.flomo-note-selector');
      if (btn) btn.classList.remove('is-on');
    });
    this.selectedNoteIds.clear();
    this.updateSelectionCount();
  }

  static updateSelectionCount() {
    const n = this.selectedNoteIds.size;
    // 标题徽标计数（更显著）
    const headerBadge = document.getElementById('flomo-selected-count-badge');
    if (headerBadge) headerBadge.textContent = `已选 ${n}`;
    // 批量按钮可用性（批量操作页按钮）
    const batchBtn = document.getElementById('flomo-batch-add-tags');
    if (batchBtn) batchBtn.disabled = n === 0;
    // 切换提示chip（无选择时显示）含淡入淡出
    const chip = document.getElementById('recommend-chip');
    if (chip) {
      if (n === 0) {
        // 显示：先放回文档流，再淡入并做一次轻微回弹
        chip.style.display = 'inline-flex';
        chip.classList.add('animate-in');
        requestAnimationFrame(()=> chip.classList.remove('is-hidden'));
        setTimeout(()=> chip.classList.remove('animate-in'), 260);
      } else {
        // 隐藏：先淡出，再移除占位
        chip.classList.add('is-hidden');
        setTimeout(()=> { chip.style.display = 'none'; }, 200);
      }
    }
  }

  // Lasso selection
  static beginLasso(x, y) {
    const el = document.getElementById('flomo-lasso');
    if (!el) return;
    this.lassoActive = true;
    this.lassoStart = { x, y };
    el.style.display = 'block';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    const move = (evt)=>{
      if (!this.lassoActive) return;
      const minX = Math.min(this.lassoStart.x, evt.clientX);
      const minY = Math.min(this.lassoStart.y, evt.clientY);
      const w = Math.abs(evt.clientX - this.lassoStart.x);
      const h = Math.abs(evt.clientY - this.lassoStart.y);
      el.style.left = minX + 'px';
      el.style.top = minY + 'px';
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      this.applyLasso(minX, minY, w, h);
    };
    const onUp = ()=>{
      this.lassoActive = false;
      el.style.display = 'none';
      el.style.width = el.style.height = '0px';
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', onUp);
  }

  static applyLasso(x, y, w, h) {
    const rect = { left:x, top:y, right:x+w, bottom:y+h };
    const notes = DOMManager.getAllNotes();
    notes.forEach(n=>{
      const r = n.element.getBoundingClientRect();
      const intersect = !(r.right < rect.left || r.left > rect.right || r.bottom < rect.top || r.top > rect.bottom);
      if (intersect) {
        if (!n.element.classList.contains('is-selected')) this.toggleCardSelection(n.element);
      }
    });
  }




  /**
   * 合并相似标签
   */
  static async mergeSimilarTags(group) {
    try {
      if (!confirm(`确定要将 ${group.tags.join(', ')} 合并为 "${group.primaryTag}" 吗？`)) {
        return;
      }

      this.showProgress('合并标签中...', '正在处理标签合并');

      await MessageManager.sendMessage('MERGE_TAGS', {
        tagGroups: [group],
        mergeStrategy: 'keep_most_used'
      });

      this.hideProgress();
      ErrorHandler.showUserError('标签合并成功!', 'success');

      // 刷新标签分析结果
      await this.handleAnalyzeTags();

    } catch (error) {
      this.hideProgress();
      ErrorHandler.showUserError('标签合并失败: ' + error.message, 'error');
    }
  }



  /**
   * 处理页面变化
   */
  static async handlePageChange(newPageType) {
    console.log('处理页面变化:', newPageType);

    // 重新注入页面特定组件
    await this.injectPageSpecificComponents();

    // 更新UI状态
    this.updateSelectionCount();
  }

  /**
   * 注入页面特定组件
   */
  static async injectPageSpecificComponents() {
    // 根据页面类型注入不同的组件
    const pageType = FlomoExtensionState.pageType;

    if (pageType === 'home' || pageType === 'search' || pageType === 'tag') {
      await this.injectNoteSelectionCheckboxes();
    }
  }

  /**
   * 渲染置信度直方图（方案C）
   */
  static renderConfidenceHistogram(panel, samples) {
    const hist = panel.querySelector('#confidence-histogram');
    if (!hist) return;

    const BIN_COUNT = 20;
    // 允许外部传入样本；没有则使用上次或降级默认分布
    let data = Array.isArray(samples) ? samples.slice() : (this._lastConfidenceSamples || []);
    if (!data.length && this._lastBins) {
      // 如果有上次的bin，直接按bin渲染
      this._renderBins(hist, this._lastBins);
      return;
    }
    if (!data.length) {
      // 降级：构造一个轻微偏右的默认分布（高斯近似）
      data = Array.from({ length: 200 }, () => {
        const mean = 0.68, sigma = 0.15;
        const x = Math.max(0, Math.min(1, mean + (Math.random() - 0.5) * 2 * sigma));
        return x;
      });
    }

    // 计算 bins
    const bins = new Array(BIN_COUNT).fill(0);
    for (const v of data) {
      const x = Math.max(0, Math.min(0.9999, typeof v === 'number' ? v : 0));
      const idx = Math.floor(x * BIN_COUNT);
      bins[idx] += 1;
    }
    this._lastBins = bins;
    this._lastConfidenceSamples = data;

    this._renderBins(hist, bins);
  }

  static _renderBins(hist, bins) {
    const maxVal = Math.max(1, ...bins);
    hist.innerHTML = '';
    // 高亮阈值右侧（命中侧）
    const panel = this.components.get('mainPanel');
    const slider = panel ? panel.querySelector('#confidence-slider') : null;
    const curPct = slider ? (parseInt(slider.value) || 0) : 0;
    const thresholdBin = Math.min(bins.length - 1, Math.floor((curPct / 100) * bins.length));

    bins.forEach((count, idx) => {
      const h = Math.max(2, Math.round((count / maxVal) * 52));
      const bar = document.createElement('div');
      bar.className = 'hist-bar' + (idx >= thresholdBin ? ' selected' : '');
      bar.style.height = h + 'px';
      hist.appendChild(bar);
    });
  }

  /**
   * 更新阈值线位置与统计文案
   */
  static updateThresholdUI(panel, pct) {
    const handle = panel.querySelector('#threshold-handle');
    const stats = panel.querySelector('#confidence-stats');
    const p = Math.max(0, Math.min(100, pct));
    if (handle) {
      handle.style.left = p + '%';
      handle.setAttribute('aria-valuenow', String(p));

      handle.setAttribute('data-label', p + '%');
    }

    // 估算通过比例
    const bins = this._lastBins;
    if (stats && Array.isArray(bins) && bins.length) {
      const BIN_COUNT = bins.length;
      const thresholdBin = Math.min(BIN_COUNT - 1, Math.floor((p / 100) * BIN_COUNT));
      let pass = 0, total = 0;
      for (let i = 0; i < BIN_COUNT; i++) { total += bins[i]; if (i >= thresholdBin) pass += bins[i]; }
      const passPct = total ? Math.round((pass / total) * 100) : (100 - p);
      stats.textContent = `预计命中约 ${passPct}% 的推荐（阈值越高，数量越少但更准确）`;
    }
  }

   /**
   * 注入笔记选择复选框
   */
  static async injectNoteSelectionCheckboxes() {
    const notes = DOMManager.getAllNotes();

    notes.forEach(note => {
      // 使用 Apple 风格角标，不再注入原生 checkbox
      if (!note.element.querySelector('.flomo-note-selector')) {
        const btn = document.createElement('button');
        btn.className = 'flomo-note-selector';
        btn.type = 'button';
        btn.addEventListener('click', (e)=>{
          e.stopPropagation();
          this.toggleCardSelection(note.element);
        });

        // 设置相对定位
        if (getComputedStyle(note.element).position === 'static') {
          note.element.style.position = 'relative';
        }

        note.element.appendChild(btn);
      }
    });
  }

  /**
   * 处理笔记变化
   */
  static handleNotesChanged() {
    // 重新注入复选框
    this.injectNoteSelectionCheckboxes();
  }

  /**
   * 清理UI组件
   */
  static cleanup() {
    this.components.forEach((component, _name) => {
      if (component && component.parentNode) {
        component.parentNode.removeChild(component);
      }
    });

    this.components.clear();

    // 移除样式
    const styleEl = document.getElementById('flomo-extension-styles');
    if (styleEl) {
      styleEl.remove();
    }

    this.isInitialized = false;
  }

  /**
   * 更新历史阈值引导线位置
   */
  static updateHistoryGuides(panel) {
    const prev = panel.querySelector('#threshold-prev');
    const avg = panel.querySelector('#threshold-avg');
    if (!prev || !avg) return;
    const last = typeof this._lastThresholdPct === 'number' ? this._lastThresholdPct : null;
    const mean = (()=>{
      if (!Array.isArray(this._thresholdHistory) || !this._thresholdHistory.length) return null;
      const s = this._thresholdHistory.reduce((a,b)=>a+b,0);
      return Math.round(s / this._thresholdHistory.length);
    })();
    if (last != null) prev.style.left = last + '%'; else prev.style.left = '-9999px';
    if (mean != null) avg.style.left = mean + '%'; else avg.style.left = '-9999px';
  }

  /**
   * 显示Toast通知
   */
  static showToast(message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `flomo-toast ${type}`;
    toast.textContent = message;

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, duration);
  }
}

console.log('UIInjector 已加载');