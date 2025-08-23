/**
 * 样式注入器
 * 负责注入扩展的全局样式
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.Styles = class Styles {
  static styleId = 'flomo-extension-styles';
  static isInjected = false;

  /**
   * 注入全局样式
   */
  static inject() {
    // 避免重复注入
    if (this.isInjected || document.getElementById(this.styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = this.styleId;
    style.textContent = this.getStyleContent();
    
    document.head.appendChild(style);
    this.isInjected = true;
    console.log('FlomoUI 样式已注入');
  }

  /**
   * 移除样式
   */
  static remove() {
    const existingStyle = document.getElementById(this.styleId);
    if (existingStyle) {
      existingStyle.remove();
      this.isInjected = false;
      console.log('FlomoUI 样式已移除');
    }
  }

  /**
   * 获取样式内容
   * @returns {string} CSS样式字符串
   */
  static getStyleContent() {
    return `
      /* Flomo扩展全局样式 */
      :root { 
        --accent: #30CF79; 
        --accent-ink: #fff; 
        --accent-tint: rgba(48,207,121,.16); 
      }
      @media (prefers-color-scheme: dark) {
        :root { --accent-tint: rgba(48,207,121,.22); }
      }

      /* 主面板样式 */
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

      /* 面板头部 */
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

      .flomo-panel-title {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .flomo-chip {
        background: var(--accent);
        color: var(--accent-ink);
        padding: 4px 10px;
        border-radius: 999px;
        font-weight: 700;
        font-size: 12px;
        box-shadow: 0 2px 8px rgba(48,207,121,.35);
      }

      .flomo-panel-close {
        appearance: none;
        background: rgba(60,60,67,.1);
        border: none;
        font-size: 14px;
        cursor: pointer;
        color: #111;
        padding: 6px;
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 8px;
        transition: background .15s ease, transform .15s ease;
      }
      .flomo-panel-close:hover {
        background: rgba(60,60,67,.16);
      }
      .flomo-panel-close:active {
        transform: translateY(1px);
      }

      /* 面板主体 */
      .flomo-panel-body {
        padding: 12px 16px 16px;
        max-height: 560px;
        overflow-y: auto;
      }

      /* 工具栏按钮 */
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

      /* 进度指示器 */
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

      @keyframes flomo-progress-move {
        0% { background-position: 0% 0%; }
        100% { background-position: -200% 0%; }
      }

      /* 按钮样式 */
      .flomo-button {
        appearance: none;
        border: none;
        border-radius: 10px;
        padding: 10px 14px;
        font-weight: 600;
        cursor: pointer;
        font-size: 14px;
        background: var(--accent);
        color: var(--accent-ink);
        box-shadow: 0 4px 14px rgba(48,207,121,.35);
        transition: transform .15s, box-shadow .15s, background .2s ease;
      }

      .flomo-button:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 18px rgba(48,207,121,.38);
      }
      .flomo-button:active {
        transform: translateY(0);
        box-shadow: 0 3px 10px rgba(48,207,121,.32);
      }
      .flomo-button:disabled {
        opacity: .75;
        cursor: not-allowed;
        transform: none;
        box-shadow: 0 4px 14px rgba(48,207,121,.25);
      }

      .flomo-button.secondary {
        background: rgba(60,60,67,.1);
        color: #111;
        box-shadow: none;
      }
      .flomo-button.secondary:hover {
        background: rgba(60,60,67,.16);
      }

      .flomo-button.danger {
        background: #dc3545;
        color: white;
      }
      .flomo-button.danger:hover {
        background: #c82333;
      }

      /* 输入框样式 */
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

      /* Tab 样式 */
      .flomo-tab-container {
        display: flex;
        gap: 6px;
        border-bottom: 1px solid rgba(0,0,0,.08);
        margin: 0 0 12px;
      }

      .flomo-tab {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 12px;
        cursor: pointer;
        border-radius: 10px 10px 0 0;
        color: #222;
        font-size: 13px;
        background: transparent;
        border: 1px solid transparent;
        border-bottom: none;
        transition: background .15s ease, color .15s ease;
      }

      .flomo-tab:hover {
        background: rgba(60,60,67,.08);
      }

      .flomo-tab.active {
        background: rgba(255,255,255,.7);
        border-color: rgba(0,0,0,.08);
        color: #111;
      }

      /* 置信度控制样式 */
      .flomo-control-group {
        margin: 16px 0;
        padding: 16px;
        border: 1px solid #e9ecef;
        border-radius: 8px;
        background: rgba(248,249,250,.5);
      }

      .confidence-analytics {
        position: relative;
        margin: 12px 0;
        padding: 12px;
        background: white;
        border-radius: 6px;
        border: 1px solid #e9ecef;
      }

      .confidence-analytics[aria-hidden="true"] {
        display: none;
      }

      .confidence-histogram {
        position: relative;
        height: 56px;
        background: #fff;
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 8px;
        padding: 6px 6px 0;
        display: grid;
        grid-template-columns: repeat(20, 1fr);
        align-items: end;
        gap: 2px;
      }

      .confidence-histogram .hist-bar {
        background: linear-gradient(180deg, rgba(0,0,0,.12), rgba(0,0,0,.18));
        border-radius: 3px 3px 0 0;
        min-height: 2px;
        pointer-events: none;
      }

      .confidence-histogram .hist-bar.selected {
        background: linear-gradient(180deg, rgba(48,207,121,.75), rgba(48,207,121,1));
      }

      .threshold-handle {
        position: absolute;
        top: -2px;
        left: 70%;
        transform: translateX(-50%);
        width: 2px;
        height: 64px;
        background: #30CF79;
        box-shadow: 0 0 0 2px rgba(48,207,121,.16);
        border-radius: 2px;
        cursor: ew-resize;
        z-index: 2;
      }

      .threshold-handle::after {
        content: attr(data-label);
        position: absolute;
        top: -18px;
        left: 50%;
        transform: translateX(-50%);
        font-size: 11px;
        color: #111;
        background: rgba(255,255,255,.85);
        padding: 2px 6px;
        border-radius: 999px;
        border: 1px solid rgba(0,0,0,.08);
        white-space: nowrap;
      }

      .threshold-guide {
        position: absolute;
        top: -2px;
        width: 1px;
        height: 64px;
        background: rgba(0,0,0,.18);
        border-radius: 1px;
        pointer-events: none;
        z-index: 1;
      }

      .threshold-guide.avg {
        background: rgba(0,0,0,.12);
        box-shadow: 0 0 0 1px rgba(0,0,0,.06) inset;
      }

      .confidence-stats {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: #666;
        margin-top: 8px;
      }

      .flomo-slider-container {
        position: relative;
        margin: 12px 0;
      }

      .flomo-progress-slider {
        width: 100%;
        height: 6px;
        border-radius: 3px;
        background: #e9ecef;
        outline: none;
        appearance: none;
        cursor: pointer;
      }

      .flomo-progress-slider::-webkit-slider-thumb {
        appearance: none;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--accent);
        cursor: pointer;
        box-shadow: 0 2px 4px rgba(0,0,0,.2);
      }

      .flomo-progress-slider::-moz-range-thumb {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--accent);
        cursor: pointer;
        border: none;
        box-shadow: 0 2px 4px rgba(0,0,0,.2);
      }

      .flomo-slider-track {
        position: absolute;
        top: 50%;
        left: 0;
        right: 0;
        height: 6px;
        background: #e9ecef;
        border-radius: 3px;
        transform: translateY(-50%);
        pointer-events: none;
      }

      .flomo-slider-fill {
        position: absolute;
        top: 50%;
        left: 0;
        height: 6px;
        background: linear-gradient(90deg, rgba(48,207,121,.6), var(--accent));
        border-radius: 3px;
        transform: translateY(-50%);
        pointer-events: none;
        width: 70%;
        transition: width 0.2s ease;
      }

      .toggle-switch {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        font-size: 12px;
      }

      .toggle-switch input[type="checkbox"] {
        width: 32px;
        height: 18px;
        appearance: none;
        background: #ccc;
        border-radius: 9px;
        position: relative;
        cursor: pointer;
        transition: background 0.2s ease;
      }

      .toggle-switch input[type="checkbox"]:checked {
        background: var(--accent);
      }

      .toggle-switch input[type="checkbox"]::before {
        content: '';
        position: absolute;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: white;
        top: 2px;
        left: 2px;
        transition: transform 0.2s ease;
        box-shadow: 0 1px 3px rgba(0,0,0,.2);
      }

      .toggle-switch input[type="checkbox"]:checked::before {
        transform: translateX(14px);
      }

      .reset-btn {
        background: none;
        border: 1px solid #ced4da;
        border-radius: 4px;
        padding: 4px 8px;
        font-size: 12px;
        color: #666;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .reset-btn:hover {
        background: #f8f9fa;
        border-color: #adb5bd;
      }

      .flomo-link-btn {
        background: none;
        border: none;
        color: var(--accent);
        cursor: pointer;
        text-decoration: underline;
        font-size: 12px;
        padding: 0;
      }

      .flomo-link-btn:hover {
        color: #28a745;
      }

      .flomo-hint-chip {
        background: rgba(48,207,121,.1);
        border: 1px solid rgba(48,207,121,.2);
        border-radius: 6px;
        padding: 8px 12px;
        font-size: 13px;
        color: #0b6e45;
        text-align: center;
      }

      .flomo-button-wrap {
        position: relative;
      }

      .btn-loader {
        display: none;
        width: 16px;
        height: 16px;
        border: 2px solid transparent;
        border-top: 2px solid currentColor;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      .flomo-button.loading .btn-label {
        opacity: 0.7;
      }

      .flomo-button.loading .btn-loader {
        display: inline-block;
      }

      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }

      .flomo-progressbar {
        width: 100%;
        height: 4px;
        background: #e9ecef;
        border-radius: 2px;
        overflow: hidden;
        margin-top: 8px;
      }

      .flomo-progressbar[aria-hidden="true"] {
        display: none;
      }

      .flomo-progressbar::before {
        content: '';
        display: block;
        height: 100%;
        background: linear-gradient(90deg, var(--accent), rgba(48,207,121,.6));
        width: 0%;
        transition: width 0.3s ease;
      }
    `;
  }

  /**
   * 检查样式是否已注入
   * @returns {boolean} 是否已注入
   */
  static isStyleInjected() {
    return this.isInjected && !!document.getElementById(this.styleId);
  }
};
