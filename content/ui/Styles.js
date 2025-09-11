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
   * 注入全局样式（幂等且可更新）
   * 如果样式已存在，则更新其内容，确保最新规则（例如 tooltip 修复）生效
   */
  static inject() {
    const existing = document.getElementById(this.styleId);
    const cssText = this.getStyleContent();

    if (existing) {
      // 更新已有样式内容，避免旧版规则残留（如 pointer-events: none）
      if (existing.textContent !== cssText) {
        existing.textContent = cssText;
        console.log('FlomoUI 样式已更新');
      }
      this.isInjected = true;
      return;
    }

    const style = document.createElement('style');
    style.id = this.styleId;
    style.textContent = cssText;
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

      /* 工具栏按钮 - 亮绿色主题 */
      .flomo-toolbar-button {
        position: fixed;
        width: 48px;
        height: 48px;
        background: rgba(48,207,121,.85);
        color: white;
        border: none;
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(48,207,121,.25);
        font-size: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2147480000;
        transition: all 0.3s ease;
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        user-select: none;
        touch-action: none;
      }

      .flomo-toolbar-button:hover:not(.dragging) {
        background: rgba(48,207,121,1);
        transform: scale(1.1);
        box-shadow: 0 6px 16px rgba(48,207,121,.35);
      }

      .flomo-toolbar-button.dragging {
        cursor: grabbing;
        transform: scale(1.05);
        box-shadow: 0 8px 20px rgba(48,207,121,.4);
        transition: none;
      }

      .flomo-toolbar-button.active {
        background: rgba(48,207,121,1);
        box-shadow: 0 4px 12px rgba(48,207,121,.4);
      }

      .flomo-toolbar-button:focus {
        outline: 2px solid rgba(48,207,121,.7);
        outline-offset: 2px;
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

      /* 按钮样式 - 恢复原来的主题绿色 */

      /* 左侧双击选择热点区域 */
      .flomo-note-left-hotspot {
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        width: var(--flomo-left-gutter-px, 200px);
        pointer-events: none; /* 允许从左侧开始文本选择，不拦截事件 */
        background: transparent;
        z-index: 1;
      }
      /* 按住Shift时显示热点区域提示（仅视觉，不拦截） */
      body.show-area-hints .flomo-note-left-hotspot {
        background: rgba(48,207,121,.06);
      }
      .flomo-button {
        appearance: none;
        border: none;
        border-radius: 8px;
        padding: 8px 12px;
        font-weight: 500;
        cursor: pointer;
        font-size: 13px;
        background: var(--accent);
        color: var(--accent-ink);
        box-shadow: 0 2px 8px rgba(48,207,121,.25);
        transition: transform .15s, box-shadow .15s, background .2s ease;
        line-height: 1.4;
      }

      .flomo-button:hover {
        transform: translateY(-0.5px);
        box-shadow: 0 4px 12px rgba(48,207,121,.3);
      }
      .flomo-button:active {
        transform: translateY(0);
        box-shadow: 0 2px 6px rgba(48,207,121,.2);
      }
      .flomo-button:disabled {
        opacity: .6;  /* 稍微降低禁用透明度 */
        cursor: not-allowed;
        transform: none;
        box-shadow: 0 1px 4px rgba(48,207,121,.15);  /* 减轻禁用阴影 */
      }

      .flomo-button.secondary {
        background: rgba(60,60,67,.08);  /* 更淡的背景 */
        color: #555;  /* 稍微淡化文字颜色 */
        box-shadow: none;
        border: 1px solid rgba(60,60,67,.12);  /* 添加淡边框增强层次 */
      }
      .flomo-button.secondary:hover {
        background: rgba(60,60,67,.14);
        border-color: rgba(60,60,67,.2);
        transform: translateY(-0.5px);  /* 保持一致的悬浮效果 */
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

      /* Tab内容通用样式 - 与原始实现保持一致 */
      .flomo-tab-content {
        /* 原始实现中Tab内容没有额外的padding，内容直接贴边 */
        /* 只有特定元素有自己的margin */
        padding-top: 0;
      }

      /* 置信度控制样式 - 优化悬浮交互 */
      .flomo-control-group {
        margin: 16px 0;
        padding: 16px;
        border: 1px solid #e9ecef;
        border-radius: 8px;
        background: rgba(248,249,250,.5);
        transition: all 0.3s ease;
        position: relative;
      }

      .flomo-control-group:hover {
        background: rgba(248,249,250,.8);
        border-color: rgba(0,0,0,.12);
        box-shadow: 0 2px 8px rgba(0,0,0,.06);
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

      /* 置信度柱状图 - 完美垂直居中 */
      .confidence-histogram {
        position: relative;
        height: 56px;
        background: #fff;
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 8px;
        padding: 8px 6px 4px;  /* 统一padding设置，实现完美垂直居中 */
        display: grid;
        grid-template-columns: repeat(20, 1fr);
        align-items: end;
        gap: 2px;
        box-sizing: border-box;
      }

      .confidence-histogram .hist-bar {
        background: linear-gradient(180deg, rgba(0,0,0,.12), rgba(0,0,0,.18));
        border-radius: 3px 3px 0 0;
        min-height: 2px;
        pointer-events: auto; /* 允许鼠标悬浮触发原生title提示 */
        transition: all 0.2s ease;
      }

      .confidence-histogram .hist-bar.selected {
        background: linear-gradient(180deg, rgba(48,207,121,.75), rgba(48,207,121,1));
      }

      .confidence-histogram .hist-bar:hover {
        opacity: 0.8;
        transform: scaleY(1.05);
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

      /* 阈值辅助线 - 隐藏不需要的黑线 */
      .threshold-guide {
        position: absolute;
        top: -2px;
        width: 1px;
        height: 64px;
        background: transparent;  /* 隐藏黑线 */
        border-radius: 1px;
        pointer-events: none;
        z-index: 1;
        opacity: 0;  /* 完全隐藏 */
        visibility: hidden;
      }

      .threshold-guide.avg {
        background: transparent;  /* 隐藏平均线 */
        box-shadow: none;  /* 移除阴影 */
        opacity: 0;
        visibility: hidden;
      }

      /* 如果需要在调试时显示辅助线，可以添加hover效果 */
      .confidence-analytics:hover .threshold-guide {
        /* 保持隐藏，如果需要可以取消注释下面的行 */
        /* opacity: 0.3; */
        /* visibility: visible; */
      }

      .confidence-stats {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: #666;
        margin-top: 8px;
      }

      /* 焦点模式指示器样式 */
      .focus-mode-indicator {
        margin-top: 8px;
        padding: 6px 12px;
        background: rgba(0,0,0,0.05);
        border-radius: 6px;
        font-size: 12px;
        color: #666;
        text-align: center;
        transition: all 0.2s ease;
      }

      .focus-mode-indicator.focus {
        background: rgba(255, 193, 7, 0.1);
        color: #856404;
      }

      .focus-mode-indicator.balanced {
        background: rgba(0, 123, 255, 0.1);
        color: #004085;
      }

      .focus-mode-indicator.detail {
        background: rgba(40, 167, 69, 0.1);
        color: #155724;
      }

      /* 三段式焦点范围提示样式 */
      .focus-range-guide {
        display: flex;
        gap: 4px;
        margin: 8px 0 16px;
        font-size: 11px;
      }

      .range-segment {
        flex: 1;
        text-align: center;
        padding: 4px 6px;
        border-radius: 4px;
        transition: all 0.2s ease;
        cursor: pointer;
      }

      .range-segment:hover {
        opacity: 0.8;
        transform: translateY(-1px);
      }

      .range-segment.focus {
        background: rgba(255, 193, 7, 0.1);
        color: #856404;
      }

      .range-segment.balanced {
        background: rgba(0, 123, 255, 0.1);
        color: #004085;
      }

      .range-segment.detail {
        background: rgba(40, 167, 69, 0.1);
        color: #155724;
      }

      .range-segment.active {
        background-color: var(--accent);
        color: white;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .range-label {
        font-weight: 600;
        margin-bottom: 2px;
      }

      .range-desc {
        opacity: 0.8;
        font-size: 10px;
      }

      /* 置信度滑块容器 - 与原始实现完全一致 */
      .flomo-slider-container {
        position: relative;
        width: 100%;
        height: 20px;
        display: flex;
        align-items: center;
        margin: 12px 0;
      }

      /* 滑块轨道 - 白色背景，圆角边框 */
      .flomo-slider-track {
        position: absolute;
        left: 0;
        right: 0;
        height: 6px;
        background: #fff;
        border: 1px solid rgba(0,0,0,.12);
        border-radius: 999px;
        pointer-events: none;
        z-index: 0;
      }

      /* 滑块填充 - 绿色渐变，左圆角 */
      .flomo-slider-fill {
        position: absolute;
        left: 0;
        height: 6px;
        background: linear-gradient(90deg, #B8F2D0 0%, #30CF79 100%);
        border: none;
        border-radius: 999px 0 0 999px;
        width: 0%;
        pointer-events: none;
        z-index: 1;
        /* 移除transition以实现实时响应 */
      }

      /* 置信度滑块主体 - 透明背景，20px高度 */
      .flomo-progress-slider {
        position: relative;
        width: 100%;
        -webkit-appearance: none;
        appearance: none;
        height: 6px;
        outline: none;
        border-radius: 999px;
        border: none;
        background: transparent;
        z-index: 2;
        cursor: pointer;
      }

      /* 置信度滑块专用样式 */
      #confidence-slider {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 20px;
        background: transparent;
      }

      #confidence-slider::-webkit-slider-runnable-track {
        height: 6px;
        background: transparent;
        border: none;
        border-radius: 999px;
      }

      #confidence-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 16px;
        height: 16px;
        background: #fff;
        border: 2px solid #30CF79;
        border-radius: 50%;
        margin-top: -5px;
        box-shadow: 0 2px 6px rgba(0,0,0,.15);
        cursor: pointer;
      }

      #confidence-slider::-moz-range-track {
        height: 6px;
        background: transparent;
        border: none;
        border-radius: 999px;
      }

      #confidence-slider::-moz-range-thumb {
        width: 16px;
        height: 16px;
        background: #fff;
        border: 2px solid #30CF79;
        border-radius: 50%;
        box-shadow: 0 2px 6px rgba(0,0,0,.15);
        cursor: pointer;
      }

      /* 通用滑块thumb样式（用于其他滑块） */
      .flomo-progress-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        border: 2px solid #30CF79;
        box-shadow: 0 2px 6px rgba(0,0,0,.15);
        cursor: pointer;
        margin-top: -5px;
      }

      .flomo-progress-slider::-moz-range-thumb {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        border: 2px solid #30CF79;
        box-shadow: 0 2px 6px rgba(0,0,0,.15);
        cursor: pointer;
      }

      .flomo-progress-slider::-webkit-slider-runnable-track {
        height: 6px;
        background: transparent;
      }

      /* 简化模式切换开关 - 悬浮显示 */
      .toggle-switch {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        font-size: 12px;
        opacity: 0.01;  /* 使用极低透明度而非完全透明，保持鼠标事件 */
        transition: opacity 0.4s ease 0.15s;  /* 延迟0.15s后开始0.4s的淡出动画 */
        pointer-events: auto;  /* 保持鼠标事件以触发hover */
      }

      /* 悬浮时显示简化模式开关 - 自然的延迟显示效果 */
      .toggle-switch.hover-only:hover,
      .toggle-switch.hover-only:focus-within {
        opacity: 1;
        transition: opacity 0.25s ease 0.2s;  /* 延迟0.2s后开始0.25s的淡入动画 */
        pointer-events: auto;
      }

      .toggle-switch input[type="checkbox"] {
        width: 32px;
        height: 18px;
        appearance: none;
        background: rgba(204, 204, 204, 0.8);
        border-radius: 9px;
        position: relative;
        cursor: pointer;
        transition: background 0.2s ease;
        backdrop-filter: blur(4px);
      }

      .toggle-switch input[type="checkbox"]:checked {
        background: rgba(48, 207, 121, 0.9);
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

      /* 简化模式文本样式优化 */
      .toggle-text {
        color: rgba(102, 102, 102, 0.8);
        font-weight: 500;
        transition: color 0.2s ease;
      }

      .toggle-switch:hover .toggle-text {
        color: #666;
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

      /* Hint chip - 恢复重构前的精美样式 */
      .flomo-hint-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 999px;
        color: #333;
        font-size: 12px;
        opacity: 1;
        transform: translateY(0);
        transition: opacity .18s ease, transform .18s ease, background .2s ease;
        background: radial-gradient(120% 120% at 20% 20%, rgba(48,207,121,.10) 0%, rgba(48,207,121,.04) 60%, rgba(48,207,121,0) 100%);
      }

      .flomo-hint-chip.is-hidden {
        opacity: 0;
        transform: translateY(-4px);
      }

      .flomo-hint-chip.animate-in {
        animation: chip-bounce-in .24s ease-out;
      }

      @keyframes chip-bounce-in {
        0% { transform: translateY(-4px) scale(.98); opacity: 0; }
        60% { transform: translateY(0) scale(1.04); opacity: 1; }
        100% { transform: translateY(0) scale(1); }
      }

      @media (prefers-color-scheme: dark) {
        .flomo-hint-chip {
          background: radial-gradient(120% 120% at 20% 20%, rgba(48,207,121,.16) 0%, rgba(48,207,121,.06) 60%, rgba(48,207,121,0) 100%);
          color: #e6e6e6;
        }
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

      .flomo-progressbar.active::before {
        width: 100%;
        animation: progress-indeterminate 2s ease-in-out infinite;
      }

      @keyframes progress-indeterminate {
        0% { width: 0%; margin-left: 0%; }
        50% { width: 60%; margin-left: 20%; }
        100% { width: 0%; margin-left: 100%; }
      }

      /* Apple风格推荐标签界面 */
      .recommendations-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin: 0 0 16px 0;
        padding: 0;
      }

      .header-title {
        font-size: 17px;
        font-weight: 600;
        color: #1d1d1f;
        margin: 0;
        letter-spacing: -0.022em;
      }

      .header-actions {
        display: flex;
        gap: 8px;
        align-items: center;
      }

      .recommendations-body {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      /* 标签组样式 */
      .tag-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .tag-group-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
      }

      .group-indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
      }

      .library-indicator {
        background: #34c759;
        box-shadow: 0 0 0 2px rgba(52, 199, 89, 0.2);
      }

      .ai-indicator {
        background: #007aff;
        box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.2);
      }

      .group-title {
        font-size: 13px;
        font-weight: 600;
        color: #1d1d1f;
        letter-spacing: -0.016em;
      }

      /* 标签网格 */
      .tag-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      /* 标签项 - Apple风格 */
      .tag-item {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 12px;
        background: rgba(255, 255, 255, 0.8);
        border: 1px solid rgba(0, 0, 0, 0.06);
        border-radius: 12px;
        font-size: 14px;
        font-weight: 400;
        color: #1d1d1f;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        backdrop-filter: saturate(180%) blur(20px);
        -webkit-backdrop-filter: saturate(180%) blur(20px);
        min-height: 36px;
        box-sizing: border-box;
      }

      .tag-item:hover {
        background: rgba(255, 255, 255, 0.95);
        border-color: rgba(0, 0, 0, 0.1);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }

      .tag-item.selected {
        background: var(--accent);
        border-color: var(--accent);
        color: white;
        transform: translateY(-1px);
        box-shadow: 0 4px 16px rgba(48, 207, 121, 0.4);
      }

      .tag-item.selected .tag-score {
        background: rgba(255, 255, 255, 0.25);
        color: white;
      }

      /* 标签库匹配标签样式 */
      .library-tag {
        border-left: 3px solid #34c759;
        background: rgba(52, 199, 89, 0.04);
      }

      .library-tag:hover {
        background: rgba(52, 199, 89, 0.08);
        border-left-color: #30d158;
      }

      /* AI生成标签样式 */
      .ai-tag {
        border-left: 3px solid #007aff;
        background: rgba(0, 122, 255, 0.04);
      }

      .ai-tag:hover {
        background: rgba(0, 122, 255, 0.08);
        border-left-color: #0984ff;
      }

      /* 标签名称和分数 */
      .tag-name {
        font-weight: 500;
        letter-spacing: -0.012em;
        flex: 1;
      }

      .tag-score {
        font-size: 12px;
        font-weight: 600;
        color: #8e8e93;
        background: rgba(142, 142, 147, 0.1);
        padding: 2px 6px;
        border-radius: 6px;
        min-width: 24px;
        text-align: center;
        letter-spacing: -0.008em;
      }

      /* 按钮样式 - Apple风格 */
      .btn-primary {
        background: var(--accent);
        color: white;
        border: none;
        border-radius: 8px;
        padding: 8px 16px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        letter-spacing: -0.012em;
      }

      .btn-primary:hover {
        background: #2cb96a;
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(48, 207, 121, 0.3);
      }

      .btn-primary:active {
        transform: translateY(0);
        box-shadow: 0 2px 6px rgba(48, 207, 121, 0.2);
      }

      .btn-secondary {
        background: rgba(0, 0, 0, 0.03);
        color: #1d1d1f;
        border: 1px solid rgba(0, 0, 0, 0.06);
        border-radius: 8px;
        padding: 8px 16px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        letter-spacing: -0.012em;
      }

      .btn-secondary:hover {
        background: rgba(0, 0, 0, 0.06);
        border-color: rgba(0, 0, 0, 0.1);
        transform: translateY(-1px);
      }

      .btn-secondary:active {
        transform: translateY(0);
      }

      .btn-secondary.disabled {
        opacity: 0.4;
        cursor: not-allowed;
        transform: none;
      }

      .btn-secondary.disabled:hover {
        background: rgba(0, 0, 0, 0.03);
        border-color: rgba(0, 0, 0, 0.06);
        transform: none;
      }

      /* 暗色模式适配 */
      @media (prefers-color-scheme: dark) {
        .header-title,
        .group-title,
        .tag-name {
          color: #f2f2f7;
        }

        .tag-item {
          background: rgba(28, 28, 30, 0.8);
          border-color: rgba(255, 255, 255, 0.06);
          color: #f2f2f7;
        }

        .tag-item:hover {
          background: rgba(28, 28, 30, 0.95);
          border-color: rgba(255, 255, 255, 0.1);
        }

        .library-tag {
          background: rgba(52, 199, 89, 0.08);
        }

        .library-tag:hover {
          background: rgba(52, 199, 89, 0.12);
        }

        .ai-tag {
          background: rgba(0, 122, 255, 0.08);
        }

        .ai-tag:hover {
          background: rgba(0, 122, 255, 0.12);
        }

        .tag-score {
          color: #98989d;
          background: rgba(152, 152, 157, 0.1);
        }

        .btn-secondary {
          background: rgba(255, 255, 255, 0.03);
          color: #f2f2f7;
          border-color: rgba(255, 255, 255, 0.06);
        }

        .btn-secondary:hover {
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.1);
        }
      }

      .flomo-empty-state {
        text-align: center;
        color: #666;
        padding: 40px 20px;
        font-style: italic;
      }

      /* 圈选功能样式 */
      .flomo-lasso {
        position: fixed;
        border: 2px dashed var(--accent);
        background: rgba(48,207,121,.1);
        pointer-events: none;
        z-index: 9999;
        display: none;
      }

      .flomo-lasso[aria-hidden="false"] {
        display: block;
      }

      /* 笔记选中状态样式 - 光晕 + 右下角胶囊 */
      .memo.normal.is-selected,
      .memo.is-selected,
      .memo-item.is-selected,
      .note-item.is-selected,
      [data-slug].is-selected,
      [data-testid="memo-item"].is-selected,
      .card-memo.is-selected,
      .memo-card.is-selected {
        box-shadow: 0 0 15px rgba(48, 207, 121, 0.2) !important;
        border: none !important;
        transition: all 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
        outline: none !important;
        outline-offset: 0 !important;
        position: relative !important;
        z-index: 10 !important;
      }

      /* 右下角选中胶囊 - 精致小巧版 */
      .memo.normal.is-selected::after,
      .memo.is-selected::after,
      .memo-item.is-selected::after,
      .note-item.is-selected::after,
      [data-slug].is-selected::after,
      [data-testid="memo-item"].is-selected::after,
      .card-memo.is-selected::after,
      .memo-card.is-selected::after {
        content: '已选中';
        position: absolute;
        bottom: 12px;
        right: 12px;
        background: var(--accent);
        color: white;
        font-size: 10px;
        font-weight: 500;
        padding: 2px 6px;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(48, 207, 121, 0.25);
        animation: pillSlideIn 0.3s ease-out;
        z-index: 100;
        pointer-events: none; /* 不拦截点击，避免挡住保存按钮 */
      }

      /* 编辑态隐藏右下角胶囊（通过运行时 class 控制） */
      .memo.normal.is-selected.flomo-editing-active::after,
      .memo.is-selected.flomo-editing-active::after,
      .memo-item.is-selected.flomo-editing-active::after,
      .note-item.is-selected.flomo-editing-active::after,
      [data-slug].is-selected.flomo-editing-active::after,
      [data-testid="memo-item"].is-selected.flomo-editing-active::after,
      .card-memo.is-selected.flomo-editing-active::after,
      .memo-card.is-selected.flomo-editing-active::after {
        display: none !important;
      }

      @keyframes pillSlideIn {
        from {
          transform: translateY(10px) scale(0.8);
          opacity: 0;
        }
        to {
          transform: translateY(0) scale(1);
          opacity: 1;
        }
      }

      /* 确保未选中状态有基础阴影 - 添加可点击提示 */
      .memo.normal,
      .memo,
      .memo-item,
      .note-item,
      [data-slug],
      [data-testid="memo-item"],
      .card-memo,
      .memo-card {
        transition: all 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94) !important;
        box-shadow: 0 2px 8px rgba(0,0,0,0.04) !important;
        cursor: pointer !important;
        user-select: text !important; /* 恢复文本选择功能 */
      }

      /* 选中状态下的标签样式优化 */
      .memo.normal.is-selected .tag-label,
      .memo.normal.is-selected [data-testid="tag"],
      .memo.is-selected .tag-label,
      .memo.is-selected [data-testid="tag"],
      .memo-item.is-selected .tag-label,
      .memo-item.is-selected [data-testid="tag"],
      .note-item.is-selected .tag-label,
      .note-item.is-selected [data-testid="tag"],
      [data-slug].is-selected .tag-label,
      [data-slug].is-selected [data-testid="tag"],
      [data-testid="memo-item"].is-selected .tag-label,
      [data-testid="memo-item"].is-selected [data-testid="tag"] {
        background: #e0e7ff !important;
        color: #3730a3 !important;
      }

      /* 移除所有选择按钮相关样式 - 采用极简设计 */

      /* 笔记卡片悬停效果 */
      .memo.normal:hover,
      .memo:hover,
      .memo-item:hover,
      .note-item:hover,
      [data-slug]:hover,
      [data-testid="memo-item"]:hover {
        box-shadow: 0 4px 12px rgba(0,0,0,0.08) !important;
        transform: translateY(-1px) !important;
      }

      /* 确保选中状态的悬停效果更强 - 光晕 + 胶囊增强 */
      .memo.normal.is-selected:hover,
      .memo.is-selected:hover,
      .memo-item.is-selected:hover,
      .note-item.is-selected:hover,
      [data-slug].is-selected:hover,
      [data-testid="memo-item"].is-selected:hover {
        box-shadow: 0 0 20px rgba(48, 207, 121, 0.25) !important;
        border: none !important;
      }

      /* 悬停时胶囊效果增强 */
      .memo.normal.is-selected:hover::after,
      .memo.is-selected:hover::after,
      .memo-item.is-selected:hover::after,
      .note-item.is-selected:hover::after,
      [data-slug].is-selected:hover::after,
      [data-testid="memo-item"].is-selected:hover::after,
      .card-memo.is-selected:hover::after,
      .memo-card.is-selected:hover::after {
        transform: scale(1.05);
        box-shadow: 0 3px 8px rgba(48, 207, 121, 0.4);
      }

      /* 批量操作增强样式 - 现代卡片风格 */
      .flomo-section {
        margin: 16px 0;
        padding: 20px;
        border: 1px solid #e5e7eb;
        border-radius: 12px;
        background: linear-gradient(135deg, #fafbff 0%, #f8faff 100%);
        box-shadow: 0 2px 8px rgba(0,0,0,0.04);
        transition: all 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
      }

      .flomo-section:hover {
        box-shadow: 0 4px 12px rgba(0,0,0,0.08);
        transform: translateY(-1px);
      }

      .flomo-section-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;  /* 减小底部间距 */
      }

      .flomo-section-header h4 {
        margin: 0;
        font-size: 13px;  /* 稍微减小标题字体 */
        font-weight: 600;
        color: #333;
        letter-spacing: 0.3px;  /* 增加字母间距提升可读性 */
      }

      .flomo-section-actions {
        display: flex;
        gap: 6px;  /* 减小按钮间距 */
        align-items: center;
      }

      .flomo-selection-stats {
        font-size: 12px;  /* 稍微减小字体 */
        color: #666;
      }

      .count-badge {
        display: inline-block;
        background: var(--accent);
        color: white;
        padding: 2px 6px;
        border-radius: 10px;  /* 稍微减小圆角 */
        font-size: 10px;  /* 减小字体 */
        font-weight: 600;
        min-width: 16px;
        text-align: center;
      }

      .flomo-selection-controls {
        display: flex;
        gap: 6px;  /* 减小按钮间距 */
        flex-wrap: wrap;
      }

      .flomo-input-group {
        margin: 12px 0;
        margin-bottom: 0;
      }

      .flomo-input-group label {
        display: block;
        margin-bottom: 4px;
        font-weight: 500;
        font-size: 13px;
        color: #333;
      }

      .flomo-input-with-actions {
        display: flex;
        gap: 8px;
        align-items: center;
      }

      .flomo-input-with-actions .flomo-input {
        flex: 1;
      }

      .flomo-input-hint {
        font-size: 12px;
        color: #666;
        margin-top: 4px;
        font-style: italic;
      }

      .flomo-quick-tags-container {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;  /* 稍微减小间距 */
        margin: 6px 0;  /* 减小外边距 */
        min-height: 28px;  /* 减小最小高度 */
      }

      .flomo-quick-tag {
        display: inline-flex;
        align-items: center;
        padding: 3px 7px;  /* 减小内边距 */
        background: #f8f9fa;
        border: 1px solid #e9ecef;
        border-radius: 14px;  /* 稍微减小圆角 */
        font-size: 11px;  /* 减小字体 */
        cursor: pointer;
        transition: all 0.2s ease;
        color: #495057;
        line-height: 1.3;  /* 改善行高 */
      }

      .flomo-quick-tag:hover {
        background: var(--accent);
        border-color: var(--accent);
        color: white;
        transform: translateY(-0.5px);  /* 减小悬浮位移 */
      }

      .flomo-batch-actions {
        margin: 12px 0;  /* 减小外边距 */
      }

      /* 批量操作主按钮特殊样式 */
      .flomo-batch-actions .flomo-button {
        padding: 10px 16px;  /* 主操作按钮稍大一些 */
        font-size: 14px;     /* 主操作按钮字体稍大 */
        font-weight: 600;    /* 主操作按钮字体加粗 */
        border-radius: 8px;
      }

      /* 批量操作页面整体优化 */
      #flomo-tab-batch {
        padding: 8px;  /* 减小整体内边距 */
        padding-top: 0;  /* 顶部不留空隙 */
      }

      /* 输入框组合样式优化 */
      .flomo-input-with-actions {
        display: flex;
        gap: 6px;  /* 减小输入框和按钮间距 */
        align-items: center;
      }

      .flomo-input-with-actions .flomo-input {
        flex: 1;
        margin: 0;  /* 移除默认边距 */
      }

      .flomo-input-with-actions .flomo-button {
        flex-shrink: 0;  /* 防止按钮被压缩 */
        padding: 7px 10px;  /* 与输入框高度匹配 */
      }

      /* 提示文字样式优化 */
      .flomo-input-hint {
        font-size: 11px;
        color: #888;
        margin-top: 4px;
        line-height: 1.3;
      }

      /* 重要功能按钮恢复原始样式 */
      #flomo-audit-tags,
      #flomo-analyze-tags,
      #flomo-analyze-tags-v2,
      #flomo-get-recommendations,
      #flomo-submit-picked-tags,
      .flomo-button.primary-action {
        padding: 10px 14px !important;
        font-size: 14px !important;
        font-weight: 600 !important;
        border-radius: 10px !important;
        box-shadow: 0 4px 14px rgba(48,207,121,.35) !important;
      }

      #flomo-audit-tags:hover,
      #flomo-analyze-tags:hover,
      #flomo-analyze-tags-v2:hover,
      #flomo-get-recommendations:hover,
      #flomo-submit-picked-tags:hover,
      .flomo-button.primary-action:hover {
        transform: translateY(-1px) !important;
        box-shadow: 0 6px 18px rgba(48,207,121,.38) !important;
      }

      /* 刷新按钮进一步缩小 */
      #flomo-refresh-quick-tags {
        padding: 6px 8px !important;
        font-size: 12px !important;
      }

      .flomo-batch-history-container {
        max-height: 200px;
        overflow-y: auto;
      }

      .flomo-history-item {
        padding: 8px 12px;
        border: 1px solid #e9ecef;
        border-radius: 6px;
        margin-bottom: 8px;
        background: white;
      }

      .flomo-history-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 4px;
      }

      .flomo-history-time {
        font-size: 11px;
        color: #666;
      }

      .flomo-history-result {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 4px;
      }

      .flomo-history-result.success {
        background: rgba(40,167,69,.1);
        color: #28a745;
      }

      .flomo-history-result.partial {
        background: rgba(255,193,7,.1);
        color: #ffc107;
      }

      .flomo-history-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .flomo-history-tag {
        display: inline-block;
        background: #f8f9fa;
        color: #495057;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 11px;
      }

      .flomo-error-state {
        text-align: center;
        color: #dc3545;
        padding: 20px;
        font-style: italic;
      }

      /* 直方图增强样式 */
      .hist-bar {
        transition: all 0.2s ease;
        cursor: pointer;
      }

      .hist-bar:hover {
        opacity: 0.8;
        transform: scaleY(1.05);
      }

      .hist-bar.selected {
        background: linear-gradient(180deg, rgba(48,207,121,.9), rgba(48,207,121,1)) !important;
        box-shadow: 0 0 0 1px rgba(48,207,121,.3);
      }

      /* 阈值线增强样式 */
      .threshold-handle {
        transition: all 0.2s ease;
      }

      .threshold-handle:hover {
        background: #28a745;
        box-shadow: 0 0 0 3px rgba(48,207,121,.2);
        width: 3px;
      }

      .threshold-handle:focus {
        outline: none;
        box-shadow: 0 0 0 3px rgba(48,207,121,.3);
      }

      .threshold-handle::after {
        transition: all 0.2s ease;
      }

      .threshold-handle:hover::after {
        background: rgba(255,255,255,.95);
        box-shadow: 0 2px 8px rgba(0,0,0,.15);
      }

      /* 标签整理Tab专用样式 - 与原始实现保持一致的边距 */
      #flomo-tab-dedupe {
        /* 移除额外的padding，使用与其他Tab一致的边距 */
      }

      #flomo-tab-dedupe p {
        color: #666;
        text-align: center;
        margin: 40px 0;
        font-size: 14px;
        line-height: 1.5;
      }

      #flomo-tab-dedupe .flomo-button {
        width: 100%;
        margin-top: 12px;
      }

      #flomo-tab-dedupe div[style*="display:flex"] {
        margin-top: 8px;
      }

      /* Apple风格KPI分析样式 - 与原始实现保持一致的边距 */
      .analyze-wrap {
        display: block;
        /* 移除额外的margin-top，让内容自然流动 */
      }

      .analyze-kpis {
        display: flex;
        gap: 10px;
        margin: 8px 0 12px;
      }

      .analyze-kpi {
        flex: 1;
        background: rgba(255,255,255,.75);
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 12px;
        padding: 12px;
        box-shadow: 0 6px 18px rgba(0,0,0,.12);
        backdrop-filter: saturate(180%) blur(12px);
        min-height: 64px;
        transition: all 0.3s ease;
      }

      .analyze-kpi:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 24px rgba(0,0,0,.16);
      }

      .kpi-label {
        font-size: 12px;
        color: #666;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .kpi-value {
        font-size: 20px;
        font-weight: 700;
        color: #111;
        margin-top: 2px;
        transition: color 0.3s ease;
      }

      /* 健康度颜色状态 */
      .kpi-value.health-good {
        color: #28a745;
      }

      .kpi-value.health-medium {
        color: #ffc107;
      }

      .kpi-value.health-low {
        color: #dc3545;
      }

      .analyze-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 12px;
        margin-top: 16px;
      }

      .govern-cluster {
        background: rgba(255,255,255,.85);
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 12px;
        padding: 12px;
        box-shadow: 0 8px 22px rgba(0,0,0,.14);
        backdrop-filter: saturate(180%) blur(12px);
        transition: all 0.3s ease;
      }

      .govern-cluster:hover {
        transform: translateY(-1px);
        box-shadow: 0 12px 28px rgba(0,0,0,.18);
      }

      .cluster-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }

      .cluster-title {
        font-weight: 600;
        color: #333;
        font-size: 14px;
      }

      .cluster-actions {
        display: flex;
        gap: 6px;
      }

      .cluster-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 8px;
      }

      .cluster-tag {
        display: inline-block;
        background: rgba(48,207,121,.1);
        color: #0b6e45;
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 500;
        border: 1px solid rgba(48,207,121,.2);
      }

      .btn-compact {
        padding: 4px 8px !important;
        font-size: 12px !important;
        min-height: auto !important;
      }

      /* 治理队列样式已删除 */
        border-radius: 4px;
        border: none;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .queue-item-actions .execute-btn {
        background: var(--accent);
        color: white;
      }

      .queue-item-actions .remove-btn {
        background: #dc3545;
        color: white;
      }

      .queue-item-actions button:hover {
        opacity: 0.8;
        transform: scale(0.95);
      }

      /* AI审计报告样式 */
      .ai-audit-report {
        background: rgba(255,255,255,.75);
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 14px;
        box-shadow: 0 8px 30px rgba(0,0,0,.12);
        padding: 12px;
        margin-top: 10px;
        backdrop-filter: saturate(180%) blur(20px);
        font-size: 13px;
      }

      @media (prefers-color-scheme: dark) {
        .ai-audit-report {
          background: rgba(28,28,30,.72);
          border-color: rgba(255,255,255,.08);
          box-shadow: 0 12px 36px rgba(0,0,0,.45);
        }
      }

      .ai-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 8px;
      }

      .ai-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 700;
        font-size: 14px;
        color: #111;
      }

      .ai-group {
        padding-left: 10px;
        border-radius: 4px;
      }

      .ai-tag.primary {
        color: var(--accent);
        border: 1px solid rgba(48,207,121,.35);
        background: rgba(48,207,121,.08);
      }

      .ai-mini-bar {
        display: inline-block;
        vertical-align: middle;
        width: 86px;
        height: 4px;
        border-radius: 999px;
        background: linear-gradient(90deg, #B8F2D0 0%, #30CF79 100%);
        opacity: .9;
        margin-left: 6px;
      }

      .ai-mini-pct {
        color: #0b6e45;
        font-size: 12px;
        margin-left: 4px;
        opacity: .9;
      }

      .ai-chip {
        background: var(--accent);
        color: var(--accent-ink);
        padding: 4px 10px;
        border-radius: 8px;
        font-weight: 700;
        font-size: 12px;
        box-shadow: 0 2px 8px rgba(48,207,121,.35);
      }

      .ai-badges {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }

      .ai-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 8px;
        border-radius: 999px;
        font-size: 12px;
        background: rgba(60,60,67,.08);
        color: #111;
        border: 1px solid rgba(0,0,0,.06);
      }

      .ai-badge.positive {
        background: rgba(48,207,121,.12);
        color: #0b6e45;
        border-color: rgba(48,207,121,.24);
      }

      .ai-badge.neutral {
        background: rgba(60,60,67,.08);
      }

      .ai-section {
        border-top: 1px solid rgba(0,0,0,.08);
        padding-top: 8px;
        margin-top: 8px;
      }

      .ai-section details {
        border: 1px solid rgba(0,0,0,.06);
        border-radius: 10px;
        background: rgba(255,255,255,.6);
        padding: 8px 10px;
      }

      .ai-section summary {
        cursor: pointer;
        list-style: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-weight: 600;
      }

      .ai-section summary::-webkit-details-marker {
        display: none;
      }

      .ai-list {
        margin: 6px 0 0;
        padding-left: 16px;
      }

      .ai-list li {
        margin: 6px 0;
        color: #333;
      }

      .ai-tag {
        display: inline-block;
        padding: 2px 6px;
        border-radius: 8px;
        background: #f0f2f4;
        margin-right: 4px;
      }

      /* 分析结果V2样式 */
      .analyze-wrap {
        display: block;
      }

      .analyze-kpis {
        display: flex;
        gap: 10px;
        margin: 8px 0 12px;
      }

      .analyze-kpi {
        flex: 1;
        background: rgba(255,255,255,.75);
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 12px;
        padding: 12px;
        box-shadow: 0 6px 18px rgba(0,0,0,.12);
        backdrop-filter: saturate(180%) blur(12px);
        min-height: 64px;
      }

      .kpi-label {
        font-size: 12px;
        color: #666;
      }

      .kpi-value {
        font-size: 20px;
        font-weight: 700;
        color: #111;
        margin-top: 2px;
      }

      .analyze-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 12px;
      }

      .govern-cluster {
        background: rgba(255,255,255,.85);
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 12px;
        padding: 12px;
        box-shadow: 0 8px 22px rgba(0,0,0,.14);
      }

      .cluster-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }

      .cluster-title {
        font-weight: 700;
        color: #111;
        font-size: 13px;
      }

      .cluster-actions {
        display: flex;
        gap: 6px;
      }

      .cluster-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .cluster-tag {
        background: #f1f3f5;
        padding: 5px 10px;
        border-radius: 999px;
        font-size: 12px;
      }

      .queue-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin: 12px 0;
        padding: 10px;
        border: 1px solid rgba(0,0,0,.08);
        border-radius: 10px;
        background: rgba(255,255,255,.75);
        box-shadow: 0 6px 16px rgba(0,0,0,.10);
      }

      .queue-stats {
        font-size: 12px;
        color: #555;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: center;
      }

      .queue-stats .sep {
        opacity: .6;
      }

      .queue-actions {
        display: flex;
        gap: 6px;
      }

      .flomo-button.btn-compact {
        padding: 6px 10px;
        font-size: 12px;
        box-shadow: 0 1px 4px rgba(0,0,0,.12);
      }

      .flomo-button.secondary.btn-compact {
        background: rgba(60,60,67,.08);
        color: #111;
        box-shadow: 0 1px 4px rgba(0,0,0,.10);
      }

      /* 健康度颜色映射 */
      .health-good {
        color: #2aa567;
      }

      .health-medium {
        color: #f5a623;
      }

      .health-low {
        color: #e85d75;
      }

      /* 暗色模式支持 */
      @media (prefers-color-scheme: dark) {
        .ai-title {
          color: #eaeaea;
        }

        .ai-badge {
          color: #eaeaea;
          background: rgba(255,255,255,.06);
          border-color: rgba(255,255,255,.12);
        }

        .ai-section {
          border-top-color: rgba(255,255,255,.08);
        }

        .ai-section details {
          background: rgba(255,255,255,.06);
          border-color: rgba(255,255,255,.12);
        }

        .ai-list li {
          color: #e6e6e6;
        }

        .ai-tag {
          background: rgba(255,255,255,.08);
        }

        .analyze-kpi,
        .govern-cluster,
        .queue-bar {
          background: rgba(28,28,30,.72);
          border-color: rgba(255,255,255,.08);
          box-shadow: 0 8px 22px rgba(0,0,0,.45);
        }

        .kpi-label {
          color: #aaa;
        }

        .kpi-value,
        .cluster-title {
          color: #eaeaea;
        }

        .cluster-tag {
          background: rgba(255,255,255,.08);
          color: #eaeaea;
        }

        .queue-stats {
          color: #cfcfcf;
        }
      }

      /* 🎯 AI魔法推荐系统 - 极简设计语言 */
      .ai-magic-container {
        margin-top: 16px;
        padding: 20px;
        background: rgba(255, 255, 255, 0.6);
        backdrop-filter: saturate(180%) blur(20px);
        border: 1px solid rgba(0, 0, 0, 0.04);
        border-radius: 16px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      }

      .ai-header {
        margin-bottom: 20px;
      }

      .ai-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 18px;
        font-weight: 650;
        color: #1d1d1f;
        letter-spacing: -0.025em;
        line-height: 1.1;
      }

      .ai-sparkle {
        font-size: 20px;
        /* 移除动画 - 保持静态但优雅 */
      }

      .ai-match-score {
        margin-left: auto;
        padding: 4px 10px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 600;
        background: linear-gradient(135deg, #30CF79, #28a745);
        color: white;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
      }

      .ai-match-score[data-score="100"],
      .ai-match-score[data-score^="9"] {
        background: linear-gradient(135deg, #30CF79, #20c965);
      }

      .ai-match-score[data-score^="8"],
      .ai-match-score[data-score^="7"] {
        background: linear-gradient(135deg, #ffc107, #ff9500);
        color: #1d1d1f;
        text-shadow: none;
      }

      .ai-match-score[data-score^="6"],
      .ai-match-score[data-score^="5"],
      .ai-match-score[data-score^="4"] {
        background: linear-gradient(135deg, #ff6b6b, #ee5a52);
      }

      /* AI推荐列表 */
      .ai-recommendations {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-bottom: 20px;
      }

      .ai-rec-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px;
        background: rgba(255, 255, 255, 0.4);
        border: 1px solid transparent;
        border-radius: 12px;
        cursor: pointer;
        transition: all 0.25s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        position: relative;
        overflow: hidden;
      }

      .ai-rec-item.ai-rec-primary {
        background: linear-gradient(135deg, rgba(48, 207, 121, 0.08), rgba(48, 207, 121, 0.04));
        border-color: rgba(48, 207, 121, 0.12);
        transform: scale(1.02);
      }

      .ai-rec-item:hover {
        background: rgba(255, 255, 255, 0.8);
        border-color: rgba(48, 207, 121, 0.2);
        transform: translateY(-2px);
        box-shadow: 0 8px 25px rgba(0, 0, 0, 0.12);
      }

      .ai-rec-item.selected {
        background: linear-gradient(135deg, rgba(48, 207, 121, 0.12), rgba(48, 207, 121, 0.06));
        border-color: var(--accent);
        transform: translateY(-1px);
      }

      .ai-rec-content {
        flex: 1;
        min-width: 0;
      }

      .ai-rec-main {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 4px;
      }

      .ai-rec-tag {
        font-size: 15px;
        font-weight: 580;
        color: #1d1d1f;
        letter-spacing: -0.02em;
      }

      .ai-rec-confidence {
        font-size: 12px;
        font-weight: 500;
        color: var(--accent);
        padding: 2px 6px;
        background: rgba(48, 207, 121, 0.1);
        border-radius: 6px;
      }

      .ai-rec-reason {
        font-size: 12px;
        color: #8e8e93;
        font-weight: 400;
        line-height: 1.3;
        margin-top: 2px;
      }

      .ai-rec-source {
        font-size: 18px;
        margin-left: 12px;
        opacity: 0.6;
        transition: opacity 0.2s ease;
      }

      .ai-rec-item:hover .ai-rec-source {
        opacity: 1;
      }

      .ai-rec-source.from-library {
        filter: sepia(1) hue-rotate(200deg) saturate(1.5);
      }

      /* AI操作按钮 */
      .ai-actions {
        display: flex;
        gap: 12px;
        margin-bottom: 16px;
      }

      .ai-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 12px 16px;
        border: none;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 590;
        cursor: pointer;
        transition: all 0.25s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        letter-spacing: -0.01em;
        position: relative;
        overflow: hidden;
      }

      .ai-btn::before {
        content: '';
        position: absolute;
        top: 50%;
        left: 50%;
        width: 0;
        height: 0;
        background: radial-gradient(circle, rgba(255,255,255,0.3) 0%, transparent 70%);
        transition: all 0.5s ease;
        border-radius: 50%;
        transform: translate(-50%, -50%);
      }

      .ai-btn:active::before {
        width: 300px;
        height: 300px;
      }

      .ai-btn-secondary {
        background: rgba(142, 142, 147, 0.08);
        color: #1d1d1f;
        flex: 1;
      }

      .ai-btn-secondary:hover {
        background: rgba(142, 142, 147, 0.12);
        transform: translateY(-1px);
      }

      .ai-btn-primary {
        background: rgba(48, 207, 121, 0.08);
        color: #30CF79;
        border: 1px solid rgba(48, 207, 121, 0.2);
        flex: 2;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        font-weight: 500;
      }

      .ai-btn-primary:hover {
        background: rgba(48, 207, 121, 0.12);
        border-color: rgba(48, 207, 121, 0.3);
        transform: translateY(-1px);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
      }

      .ai-btn-primary.has-selection {
        background: rgba(48, 207, 121, 0.15);
        border-color: rgba(48, 207, 121, 0.4);
        box-shadow: 0 2px 8px rgba(48, 207, 121, 0.15);
      }

      .ai-btn:disabled,
      .ai-btn.loading {
        opacity: 0.6;
        cursor: not-allowed;
        transform: none;
      }

      .ai-btn-icon {
        font-size: 16px;
      }

      /* AI页脚 */
      .ai-footer {
        padding-top: 16px;
        border-top: 1px solid rgba(0, 0, 0, 0.04);
      }

      .ai-learning-hint {
        text-align: center;
        font-size: 11px;
        color: #8e8e93;
        font-weight: 400;
      }

      /* 空状态设计 */
      .ai-empty-state {
        text-align: center;
        padding: 40px 20px;
        color: #8e8e93;
      }

      .ai-empty-icon {
        font-size: 32px;
        margin-bottom: 12px;
      }

      .ai-empty-text {
        font-size: 16px;
        font-weight: 510;
        margin-bottom: 6px;
        color: #1d1d1f;
      }

      .ai-empty-hint {
        font-size: 13px;
        opacity: 0.8;
      }

      /* 暗色模式适配 */
      @media (prefers-color-scheme: dark) {
        .ai-magic-container {
          background: rgba(28, 28, 30, 0.8);
          border-color: rgba(255, 255, 255, 0.06);
        }

        .ai-title {
          color: #f2f2f7;
        }

        .ai-rec-item {
          background: rgba(44, 44, 46, 0.6);
          color: #f2f2f7;
        }

        .ai-rec-item.ai-rec-primary {
          background: linear-gradient(135deg, rgba(48, 207, 121, 0.15), rgba(48, 207, 121, 0.08));
        }

        .ai-rec-item:hover {
          background: rgba(44, 44, 46, 0.8);
        }

        .ai-rec-tag {
          color: #f2f2f7;
        }

        .ai-btn-secondary {
          background: rgba(99, 99, 102, 0.15);
          color: #f2f2f7;
        }

        .ai-empty-text {
          color: #f2f2f7;
        }
      }

      /* 废弃的旧样式保持兼容 */
      .rec-header {
        display: none; /* 隐藏旧设计 */
      }

      .rec-btn-primary {
        color: white;
        background: #30CF79;
        border: 1px solid #30CF79;
        box-shadow: 0 1px 3px rgba(48, 207, 121, 0.25);
      }

      .rec-btn-primary:hover {
        background: #28a745;
        border-color: #28a745;
        transform: translateY(-0.5px);
        box-shadow: 0 2px 6px rgba(48, 207, 121, 0.3);
      }

      .rec-btn-primary:active {
        transform: translateY(0);
        box-shadow: 0 1px 2px rgba(48, 207, 121, 0.2);
      }

      .rec-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
        transform: none;
        box-shadow: none;
      }

      /* 推荐标签流布局 */
      .rec-flow {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: stretch;
        margin: 0;
        padding: 0;
      }

      /* 推荐标签项 - 渐进式视觉权重 + 左侧色彩边线系统 */
      .rec-tag {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 14px;
        background: rgba(255, 255, 255, 0.8);
        border: 1px solid rgba(0, 0, 0, 0.06);
        border-radius: 12px;
        border-left: 4px solid transparent; /* 为左侧边线预留空间 */
        cursor: pointer;
        transition: all 0.25s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        backdrop-filter: saturate(180%) blur(20px);
        -webkit-backdrop-filter: saturate(180%) blur(20px);
        position: relative;
        min-height: 40px;
        box-sizing: border-box;
      }

      /* 标签库标签 - 深灰色左边线，表示已验证/已存在 */
      .rec-tag[data-source="library"] {
        border-left-color: #8E8E93;
        background: rgba(142, 142, 147, 0.04);
      }

      /* AI生成标签 - 中灰色左边线，表示新建议/待验证 */
      .rec-tag[data-source="generated"] {
        border-left-color: #C7C7CC;
        background: rgba(199, 199, 204, 0.03);
      }

      /* 视觉权重层级 - 基于置信度的渐进式设计 */
      .rec-tag[data-weight="2"] {
        /* 高相关性 - 最显眼 */
        background: rgba(255, 255, 255, 0.95);
        border-color: rgba(0, 0, 0, 0.08);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
        font-weight: 590;
        font-size: 15px;
        padding: 12px 16px;
        min-height: 44px;
      }

      .rec-tag[data-weight="1"] {
        /* 中等相关性 - 标准样式 */
        background: rgba(255, 255, 255, 0.85);
        border-color: rgba(0, 0, 0, 0.06);
        font-weight: 510;
        font-size: 14px;
      }

      .rec-tag[data-weight="0"] {
        /* 低相关性 - 弱化显示 */
        background: rgba(255, 255, 255, 0.65);
        border-color: rgba(0, 0, 0, 0.04);
        font-weight: 400;
        font-size: 13px;
        opacity: 0.8;
        padding: 8px 12px;
        min-height: 36px;
      }

      /* 悬浮状态 */
      .rec-tag:hover {
        background: rgba(255, 255, 255, 0.98);
        border-color: rgba(0, 0, 0, 0.12);
        transform: translateY(-1px);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
      }

      .rec-tag[data-weight="2"]:hover {
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
        transform: translateY(-1.5px);
      }

      .rec-tag[data-weight="0"]:hover {
        opacity: 1;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      }

      /* 选中状态 - 使用现代蓝色主题，更加精致 */
      .rec-tag.selected {
        background: #007AFF;
        border-color: #007AFF;
        border-left-color: #007AFF;
        color: white;
        transform: translateY(-1px);
        box-shadow: 0 4px 16px rgba(0, 122, 255, 0.3);
      }

      .rec-tag.selected .rec-tag-indicator {
        background: rgba(255, 255, 255, 0.25);
        color: white;
        border-color: rgba(255, 255, 255, 0.3);
      }

      /* 标签内容布局 */
      .rec-tag-content {
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 1;
      }

      .rec-tag-name {
        font-weight: inherit;
        color: inherit;
        letter-spacing: -0.01em;
        line-height: 1.3;
      }

      /* 标签库指示器 - 现代灰色系统 */
      .rec-tag-indicator {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        background: rgba(142, 142, 147, 0.1);
        color: #8E8E93;
        border-radius: 50%;
        font-size: 10px;
        font-weight: 700;
        border: 1px solid rgba(142, 142, 147, 0.15);
        flex-shrink: 0;
      }

      /* 置信度指示器 - 隐式设计 */
      .rec-tag-relevance {
        position: absolute;
        top: -1px;
        right: -1px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: transparent;
        opacity: 0;
        transition: opacity 0.2s ease;
        pointer-events: none;
      }

      /* 仅在调试时显示置信度（可通过开发者工具查看） */
      .rec-tag:hover .rec-tag-relevance {
        opacity: 0; /* 保持隐藏，Apple不会显示这种技术指标 */
      }

      /* 底部提示文字 */
      .rec-hint {
        font-size: 12px;
        color: #8e8e93;
        text-align: center;
        margin-top: 12px;
        line-height: 1.4;
        letter-spacing: -0.005em;
      }

      /* 空状态 */
      .empty-recommendations {
        text-align: center;
        color: #8e8e93;
        padding: 32px 16px;
        font-size: 15px;
        line-height: 1.4;
        letter-spacing: -0.01em;
      }

      /* 暗色模式适配 */
      @media (prefers-color-scheme: dark) {
        .rec-title {
          color: #f2f2f7;
        }

        .rec-header {
          border-bottom-color: rgba(255, 255, 255, 0.08);
        }

        .rec-btn-ghost {
          color: #0a84ff;
          background: rgba(10, 132, 255, 0.08);
          border-color: rgba(10, 132, 255, 0.15);
        }

        .rec-btn-ghost:hover {
          background: rgba(10, 132, 255, 0.12);
          border-color: rgba(10, 132, 255, 0.25);
        }

        .rec-btn-primary {
          background: #0a84ff;
          border-color: #0a84ff;
        }

        .rec-btn-primary:hover {
          background: #0056cc;
          border-color: #0056cc;
        }

        .rec-tag {
          background: rgba(28, 28, 30, 0.8);
          border-color: rgba(255, 255, 255, 0.06);
          color: #f2f2f7;
        }

        .rec-tag[data-weight="2"] {
          background: rgba(28, 28, 30, 0.95);
          border-color: rgba(255, 255, 255, 0.08);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        }

        .rec-tag[data-weight="1"] {
          background: rgba(28, 28, 30, 0.85);
          border-color: rgba(255, 255, 255, 0.06);
        }

        .rec-tag[data-weight="0"] {
          background: rgba(28, 28, 30, 0.65);
          border-color: rgba(255, 255, 255, 0.04);
        }

        .rec-tag:hover {
          background: rgba(28, 28, 30, 0.98);
          border-color: rgba(255, 255, 255, 0.12);
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
        }

        .rec-tag[data-weight="2"]:hover {
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
        }

        .rec-tag-indicator {
          background: rgba(52, 199, 89, 0.15);
          border-color: rgba(52, 199, 89, 0.3);
        }

        .rec-hint,
        .empty-recommendations {
          color: #98989d;
        }
      }

      /* 减少动画偏好 */
      @media (prefers-reduced-motion: reduce) {
        .rec-tag,
        .rec-btn {
          transition: none;
        }

        .rec-tag:hover,
        .rec-btn:hover {
          transform: none;
        }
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
