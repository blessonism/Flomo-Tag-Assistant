/**
 * 主面板视图
 * 负责创建和管理主控制面板的UI结构
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.PanelView = class PanelView {
  static panel = null;
  static isVisible = false;

  /**
   * 创建主面板
   * @returns {HTMLElement} 面板元素
   */
  static create() {
    if (this.panel) {
      return this.panel;
    }

    const panel = document.createElement('div');
    panel.id = 'flomo-extension-main-panel';
    panel.className = 'flomo-extension-panel';

    panel.innerHTML = this.getTemplate();
    document.body.appendChild(panel);

    this.panel = panel;
    this.setupEventListeners();
    
    console.log('主面板已创建');
    return panel;
  }

  /**
   * 获取面板模板
   * @returns {string} HTML模板
   */
  static getTemplate() {
    return `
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
              <label class="toggle-switch hover-only" title="切换简化模式" style="margin-left: 12px;">
                <span class="toggle-text" style="font-size: 12px; color: #666;">简化模式</span>
                <input type="checkbox" id="confidence-simple-toggle" aria-label="简化模式" />
              </label>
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
              <div class="hint-text">调整阈值将影响预计推荐标签数量</div>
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
          <!-- AI审计专用容器 -->
          <div id="flomo-audit-results-container" style="display: none;">
            <!-- AI审计结果将显示在这里 -->
          </div>
          
          <!-- 标签分析专用容器 -->
          <div id="flomo-duplicate-tags-container">
            <p style="color: #666; text-align: center; margin: 40px 0;">
              点击"AI 审计"获取整体整理建议，或用"分析标签"找出重复和相似标签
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
          <!-- 笔记选择区域 -->
          <div class="flomo-section">
            <div class="flomo-section-header">
              <h4>📝 选择笔记</h4>
              <div class="flomo-selection-stats">
                已选择 <span id="flomo-selected-count" class="count-badge">0</span> 条笔记
              </div>
            </div>
            <div class="flomo-selection-controls">
              <button id="flomo-select-all" class="flomo-button secondary">全选</button>
              <button id="flomo-clear-selection" class="flomo-button secondary">清空</button>
              <button id="flomo-select-visible" class="flomo-button secondary">选择可见</button>
              <button id="flomo-invert-selection" class="flomo-button secondary">反选</button>
            </div>
          </div>

          <!-- 标签输入区域 -->
          <div class="flomo-section">
            <div class="flomo-section-header">
              <h4>🏷️ 添加标签</h4>
              <div class="flomo-section-actions">
                <button id="flomo-batch-manage-taglib" class="flomo-link-btn">管理标签库</button>
              </div>
            </div>
            <div class="flomo-input-group">
              <label for="flomo-batch-tags-input">输入标签（空格分隔）:</label>
              <div class="flomo-input-with-actions">
                <input type="text" id="flomo-batch-tags-input" class="flomo-input"
                       placeholder="例如: 工作 学习 思考" autocomplete="off">
                <button class="flomo-button secondary" id="flomo-clear-input">清空</button>
              </div>
              <div class="flomo-input-hint">
                提示：可以从下方快速标签中选择，或直接输入新标签
              </div>
            </div>
          </div>

          <!-- 快速标签区域 -->
          <div class="flomo-section" id="flomo-quick-tags-section">
            <div class="flomo-section-header">
              <h4>⚡ 快速标签</h4>
              <div class="flomo-section-actions">
                <button class="flomo-button secondary" id="flomo-refresh-quick-tags">刷新</button>
              </div>
            </div>
            <div id="flomo-quick-tags-container" class="flomo-quick-tags-container">
              <!-- 快速标签将动态填充 -->
            </div>
          </div>

          <!-- 批量操作按钮 -->
          <div class="flomo-batch-actions">
            <button id="flomo-batch-add-tags" class="flomo-button" style="width: 100%;" disabled>
              批量添加标签
            </button>
          </div>

          <!-- 操作历史区域 -->
          <div class="flomo-section" id="flomo-batch-history-section" style="display: none;">
            <div class="flomo-section-header">
              <h4>📋 操作历史</h4>
              <div class="flomo-section-actions">
                <button class="flomo-button secondary" id="flomo-clear-history">清空历史</button>
              </div>
            </div>
            <div id="flomo-batch-history-container" class="flomo-batch-history-container">
              <!-- 操作历史将动态填充 -->
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 设置事件监听器
   */
  static setupEventListeners() {
    if (!this.panel) return;

    // 关闭按钮
    const closeBtn = this.panel.querySelector('.flomo-panel-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.hide();
      });
    }

    // Tab 切换
    const tabs = this.panel.querySelectorAll('.flomo-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        this.switchTab(tab.dataset.tab);
      });
    });

    // 设置置信度控制事件监听器
    this.setupConfidenceControls();

    // 设置各Tab的事件监听器
    this.setupTabEventListeners();

    // 点击面板外部关闭
    this.enableClickOutsideToClose();

    // ESC 键关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isVisible) {
        this.hide();
      }
    });
  }

  /**
   * 显示面板
   */
  static show() {
    if (!this.panel) {
      this.create();
    }

    this.panel.classList.add('visible');
    this.isVisible = true;

    // 触发显示事件
    this.panel.dispatchEvent(new CustomEvent('panel:show'));

    // 确保TagLibraryManager初始化并刷新快速标签
    this.ensureTagLibraryAndRefreshQuickTags();

    console.log('主面板已显示');
  }

  /**
   * 确保TagLibraryManager初始化并刷新快速标签
   */
  static async ensureTagLibraryAndRefreshQuickTags() {
    try {
      // 确保TagLibraryManager存在并初始化
      if (!window.tagLibManager) {
        console.warn('TagLibraryManager全局实例不存在，创建新实例');
        window.tagLibManager = new window.FlomoUI.TagLibraryManager();
      }

      if (!window.tagLibManager.isInitialized) {
        console.log('TagLibraryManager未初始化，开始初始化...');
        await window.tagLibManager.initialize();
        console.log('TagLibraryManager初始化完成，刷新快速标签');
      }

      // 刷新快速标签
      this.loadQuickTags();

    } catch (error) {
      console.warn('TagLibraryManager初始化失败，使用页面标签:', error);
      // 即使初始化失败，也尝试加载快速标签（会使用页面提取的标签）
      this.loadQuickTags();
    }
  }

  /**
   * 隐藏面板
   */
  static hide() {
    if (!this.panel) return;

    this.panel.classList.remove('visible');
    this.isVisible = false;
    
    // 触发隐藏事件
    this.panel.dispatchEvent(new CustomEvent('panel:hide'));
  }

  /**
   * 切换面板显示状态
   */
  static toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * 切换Tab
   * @param {string} tabName - Tab名称
   */
  static switchTab(tabName) {
    if (!this.panel) return;

    // 更新Tab状态
    const tabs = this.panel.querySelectorAll('.flomo-tab');
    tabs.forEach(tab => {
      if (tab.dataset.tab === tabName) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });

    // 更新内容显示
    const contents = this.panel.querySelectorAll('.flomo-tab-content');
    contents.forEach(content => {
      if (content.id === `flomo-tab-${tabName}`) {
        content.style.display = 'block';
      } else {
        content.style.display = 'none';
      }
    });

    // 触发Tab切换事件
    this.panel.dispatchEvent(new CustomEvent('panel:tab-switch', {
      detail: { tabName }
    }));
  }

  /**
   * 获取当前活跃的Tab
   * @returns {string} Tab名称
   */
  static getActiveTab() {
    if (!this.panel) return null;

    const activeTab = this.panel.querySelector('.flomo-tab.active');
    return activeTab ? activeTab.dataset.tab : null;
  }

  /**
   * 更新选中计数显示
   * @param {number} count - 选中数量
   */
  static updateSelectedCount(count) {
    if (!this.panel) return;

    const badge = this.panel.querySelector('#flomo-selected-count-badge');
    if (badge) {
      badge.textContent = `已选 ${count}`;
    }

    // 更新批量操作Tab中的计数
    const batchCount = this.panel.querySelector('#flomo-selected-count');
    if (batchCount) {
      batchCount.textContent = count;
    }
  }

  /**
   * 获取Tab内容容器
   * @param {string} tabName - Tab名称
   * @returns {HTMLElement} 容器元素
   */
  static getTabContent(tabName) {
    if (!this.panel) return null;
    return this.panel.querySelector(`#flomo-tab-${tabName}`);
  }

  /**
   * 设置Tab内容
   * @param {string} tabName - Tab名称
   * @param {string} content - HTML内容
   */
  static setTabContent(tabName, content) {
    const container = this.getTabContent(tabName);
    if (container) {
      container.innerHTML = content;
    }
  }

  /**
   * 添加Tab内容
   * @param {string} tabName - Tab名称
   * @param {string} content - HTML内容
   */
  static appendTabContent(tabName, content) {
    const container = this.getTabContent(tabName);
    if (container) {
      container.insertAdjacentHTML('beforeend', content);
    }
  }

  /**
   * 清空Tab内容
   * @param {string} tabName - Tab名称
   */
  static clearTabContent(tabName) {
    const container = this.getTabContent(tabName);
    if (container) {
      container.innerHTML = '';
    }
  }

  /**
   * 销毁面板
   */
  static destroy() {
    if (this.panel && this.panel.parentNode) {
      this.panel.parentNode.removeChild(this.panel);
    }
    this.panel = null;
    this.isVisible = false;
  }

  /**
   * 获取面板元素
   * @returns {HTMLElement} 面板元素
   */
  static getElement() {
    return this.panel;
  }

  /**
   * 检查面板是否可见
   * @returns {boolean} 是否可见
   */
  static isShown() {
    return this.isVisible;
  }

  /**
   * 设置置信度控制事件监听器
   */
  static setupConfidenceControls() {
    // 初始化置信度控制系统
    this.initializeConfidenceSystem();

    // 设置滑块同步
    this.setupSliderSync();

    // 设置直方图和阈值线
    this.setupHistogramAndThreshold();

    // 设置简化模式和重置功能
    this.setupConfidenceToggles();
  }

  /**
   * 初始化置信度控制系统
   */
  static initializeConfidenceSystem() {
    // 初始化置信度相关的状态变量
    this._confidenceState = {
      currentThreshold: 70,
      lastBins: null,
      lastConfidenceSamples: null,
      thresholdHistory: JSON.parse(localStorage.getItem('flomo-threshold-history') || '[]'),
      lastThresholdPct: parseInt(localStorage.getItem('flomo-last-threshold') || '70'),
      altMode: false,
      dragging: false
    };

    // 渲染初始直方图
    this.renderConfidenceHistogram();

    // 更新阈值UI
    this.updateThresholdUI(this._confidenceState.currentThreshold);

    // 更新历史辅助线
    this.updateHistoryGuides();
  }

  /**
   * 设置滑块同步
   */
  static setupSliderSync() {
    const slider = this.panel.querySelector('#confidence-slider');
    const fill = this.panel.querySelector('#confidence-fill');
    const valueDisplay = this.panel.querySelector('#confidence-value');

    // 立即更新函数 - 无延迟的视觉反馈
    const immediateUpdate = (val) => {
      if (fill) fill.style.width = `${val}%`;
      if (valueDisplay) valueDisplay.textContent = `${val}%`;
      slider.style.setProperty('--slider-pct', `${val}%`);
    };

    // 延迟更新函数 - 用于性能敏感的操作
    let updateTimeout;
    const deferredUpdate = (val) => {
      clearTimeout(updateTimeout);
      updateTimeout = setTimeout(() => {
        this.updateThresholdUI(val);
        this.updateConfidenceStats(val);
      }, 16); // 约60fps的更新频率
    };

    const syncFill = () => {
      const val = parseInt(slider.value);
      if (!isNaN(val)) {
        this._confidenceState.currentThreshold = val;

        // 立即更新视觉反馈
        immediateUpdate(val);

        // 延迟更新复杂操作
        deferredUpdate(val);
      }
    };

    if (slider) {
      syncFill();
      slider.addEventListener('input', syncFill);
    }
  }

  /**
   * 设置直方图和阈值线交互
   */
  static setupHistogramAndThreshold() {
    const handle = this.panel.querySelector('#threshold-handle');
    const histogram = this.panel.querySelector('#confidence-histogram');

    if (!handle || !histogram) return;

    // 阈值线拖拽功能
    const onMove = (clientX) => {
      const rect = histogram.getBoundingClientRect();
      if (!rect) return;

      let pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));

      // 峰值吸附（±3%），按住 Alt 禁用
      if (!this._confidenceState.altMode && this._confidenceState.lastBins) {
        const bins = this._confidenceState.lastBins;
        const n = bins.length;
        let maxI = 0;
        for (let i = 1; i < n; i++) {
          if (bins[i] > bins[maxI]) maxI = i;
        }
        const peakPct = ((maxI + 0.5) / n) * 100;
        if (Math.abs(pct - peakPct) <= 3) {
          pct = peakPct;
        }
      }

      const next = Math.round(pct);
      const slider = this.panel.querySelector('#confidence-slider');
      if (slider) {
        slider.value = String(next);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    // 鼠标拖拽事件
    const onMouseMove = (e) => onMove(e.clientX);

    handle.addEventListener('mousedown', (e) => {
      this._confidenceState.dragging = true;
      this._confidenceState.altMode = e.altKey;
      e.preventDefault();
    });

    // 全局事件监听
    window.addEventListener('keydown', (e) => {
      if (this._confidenceState.dragging && e.key === 'Alt') {
        this._confidenceState.altMode = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Alt') {
        this._confidenceState.altMode = false;
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this._confidenceState.dragging) {
        onMouseMove(e);
      }
    });

    window.addEventListener('mouseup', () => {
      if (this._confidenceState.dragging) {
        this._confidenceState.dragging = false;
        // 保存到历史
        this.saveThresholdToHistory(this._confidenceState.currentThreshold);
      }
    });

    // 键盘控制
    handle.addEventListener('keydown', (e) => {
      const slider = this.panel.querySelector('#confidence-slider');
      const cur = parseInt(slider?.value) || 0;
      let next = cur;

      if (e.key === 'ArrowLeft') {
        next = cur - (e.shiftKey ? 5 : 1);
      } else if (e.key === 'ArrowRight') {
        next = cur + (e.shiftKey ? 5 : 1);
      }

      if (next !== cur) {
        next = Math.max(0, Math.min(100, next));
        if (slider) {
          slider.value = String(next);
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        }
        e.preventDefault();
      }
    });
  }

  /**
   * 设置简化模式和重置功能
   */
  static setupConfidenceToggles() {
    // 简化模式切换
    const simpleToggle = this.panel.querySelector('#confidence-simple-toggle');
    if (simpleToggle) {
      simpleToggle.addEventListener('change', (e) => {
        const analytics = this.panel.querySelector('.confidence-analytics');
        if (analytics) {
          analytics.style.display = e.target.checked ? 'none' : 'block';
        }
      });
    }

    // 重置按钮
    const resetBtn = this.panel.querySelector('#confidence-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const suggestedValue = this.calculateSuggestedThreshold();
        const slider = this.panel.querySelector('#confidence-slider');
        if (slider) {
          slider.value = String(suggestedValue);
          slider.dispatchEvent(new Event('input'));
        }
      });
    }
  }

  /**
   * 设置Tab事件监听器
   */
  static setupTabEventListeners() {
    // 获取推荐按钮
    const getRecommendationsBtn = this.panel.querySelector('#flomo-get-recommendations');
    if (getRecommendationsBtn) {
      getRecommendationsBtn.addEventListener('click', async () => {
        // 禁用按钮，启动按钮下方的渐变进度条
        getRecommendationsBtn.disabled = true;
        const progressBar = this.panel.querySelector('#flomo-progressbar');
        if (progressBar) {
          progressBar.classList.add('active');
          progressBar.setAttribute('aria-hidden', 'false');
        }

        try {
          // 触发推荐获取事件
          this.panel.dispatchEvent(new CustomEvent('recommend:get-recommendations'));
        } finally {
          // 复位按钮与进度条
          getRecommendationsBtn.disabled = false;
          if (progressBar) {
            progressBar.classList.remove('active');
            progressBar.setAttribute('aria-hidden', 'true');
          }
        }
      });
    }

    // 标签库管理按钮 - 使用新的标签库管理器
    const manageTaglibBtn = this.panel.querySelector('#flomo-manage-taglib');
    if (manageTaglibBtn) {
      manageTaglibBtn.addEventListener('click', async () => {
        // 添加调试信息
        console.log('点击标签库管理按钮');

        // 直接尝试打开标签库管理器，内部会处理通信问题

        PanelView.showTagLibraryManager();
      });
    }

    // AI审计按钮
    const auditBtn = this.panel.querySelector('#flomo-audit-tags');
    if (auditBtn) {
      auditBtn.addEventListener('click', () => {
        this.panel.dispatchEvent(new CustomEvent('dedupe:audit'));
      });
    }

    // 分析标签按钮（旧）
    const analyzeBtn = this.panel.querySelector('#flomo-analyze-tags');
    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', () => {
        this.panel.dispatchEvent(new CustomEvent('dedupe:analyze'));
      });
    }

    // 分析标签按钮（新）
    const analyzeV2Btn = this.panel.querySelector('#flomo-analyze-tags-v2');
    if (analyzeV2Btn) {
      analyzeV2Btn.addEventListener('click', () => {
        this.panel.dispatchEvent(new CustomEvent('dedupe:analyze-v2'));
      });
    }

    // 设置批量操作相关事件
    this.setupBatchOperationEvents();
  }

  /**
   * 启用点击外部关闭功能
   */
  static enableClickOutsideToClose() {
    // 避免重复绑定
    if (this._outsideClickHandler) {
      document.removeEventListener('mousedown', this._outsideClickHandler, true);
      document.removeEventListener('touchstart', this._outsideClickHandler, true);
    }

    this._outsideClickHandler = (evt) => {
      if (!this.isVisible) return;

      const target = evt.target;
      if (this.panel.contains(target)) return; // 点击在面板内部

      // 排除工具栏按钮（避免立刻关闭又打开冲突）
      const toolbarBtn = document.querySelector('.flomo-toolbar-button');
      if (toolbarBtn && (target === toolbarBtn || toolbarBtn.contains(target))) return;

      // 在笔记卡片/笔记区域点击不收起面板
      const inNoteArea = target.closest('.memo.normal, .memo, [data-slug], [data-testid="memo-item"], .memo-item, .note-item, .card-memo, .memo-card');
      if (inNoteArea) return;

      this.hide();
    };

    document.addEventListener('mousedown', this._outsideClickHandler, true);
    document.addEventListener('touchstart', this._outsideClickHandler, true);
  }

  /**
   * 渲染置信度直方图
   * @param {Array} samples - 置信度样本数据
   */
  static renderConfidenceHistogram(samples) {
    const hist = this.panel?.querySelector('#confidence-histogram');
    if (!hist) return;

    const BIN_COUNT = 20;
    let data = Array.isArray(samples) ? samples.slice() : (this._confidenceState?.lastConfidenceSamples || []);

    if (!data.length && this._confidenceState?.lastBins) {
      this._renderBins(hist, this._confidenceState.lastBins);
      return;
    }

    if (!data.length) {
      // 生成模拟高斯分布数据
      data = Array.from({ length: 200 }, () => {
        const mean = 0.68, sigma = 0.15;
        const x = Math.max(0, Math.min(1, mean + (Math.random() - 0.5) * 2 * sigma));
        return x;
      });
    }

    // 计算分箱
    const bins = new Array(BIN_COUNT).fill(0);
    for (const v of data) {
      const x = Math.max(0, Math.min(0.9999, typeof v === 'number' ? v : 0));
      const idx = Math.floor(x * BIN_COUNT);
      bins[idx] += 1;
    }

    if (this._confidenceState) {
      this._confidenceState.lastBins = bins;
      this._confidenceState.lastConfidenceSamples = data;
    }

    this._renderBins(hist, bins);
  }

  /**
   * 渲染直方图条形
   * @param {HTMLElement} hist - 直方图容器
   * @param {Array} bins - 分箱数据
   */
  static _renderBins(hist, bins) {
    const maxVal = Math.max(1, ...bins);
    hist.innerHTML = '';

    const curPct = this._confidenceState?.currentThreshold || 70;
    const thresholdBin = Math.min(bins.length - 1, Math.floor((curPct / 100) * bins.length));

    bins.forEach((count, idx) => {
      // 调整最大高度：容器56px - 边框2px - padding(8px+4px) = 42px可用高度
      const h = Math.max(2, Math.round((count / maxVal) * 42));
      const bar = document.createElement('div');
      bar.className = 'hist-bar' + (idx >= thresholdBin ? ' selected' : '');
      bar.style.height = h + 'px';
      bar.title = `区间 ${Math.round((idx / bins.length) * 100)}-${Math.round(((idx + 1) / bins.length) * 100)}%: ${count} 项`;
      hist.appendChild(bar);
    });
  }

  /**
   * 更新阈值UI
   * @param {number} pct - 阈值百分比
   */
  static updateThresholdUI(pct) {
    const handle = this.panel?.querySelector('#threshold-handle');
    const p = Math.max(0, Math.min(100, pct));

    if (handle) {
      handle.style.left = p + '%';
      handle.setAttribute('aria-valuenow', String(p));
      handle.setAttribute('data-label', p + '%');
    }

    // 优化：只更新直方图的选中状态，而不重新渲染整个直方图
    this._updateHistogramSelection(p);
  }

  /**
   * 更新直方图选中状态（性能优化版本）
   * @param {number} pct - 阈值百分比
   */
  static _updateHistogramSelection(pct) {
    const histogram = this.panel?.querySelector('#confidence-histogram');
    if (!histogram || !this._confidenceState?.lastBins) return;

    const bins = this._confidenceState.lastBins;
    const thresholdBin = Math.min(bins.length - 1, Math.floor((pct / 100) * bins.length));

    // 只更新CSS类，避免重新创建DOM元素
    const bars = histogram.querySelectorAll('.hist-bar');
    bars.forEach((bar, idx) => {
      if (idx >= thresholdBin) {
        bar.classList.add('selected');
      } else {
        bar.classList.remove('selected');
      }
    });
  }

  /**
   * 更新置信度统计信息
   * @param {number} pct - 阈值百分比
   */
  static updateConfidenceStats(pct) {
    const stats = this.panel?.querySelector('#confidence-stats');
    const bins = this._confidenceState?.lastBins;

    if (stats && Array.isArray(bins) && bins.length) {
      const BIN_COUNT = bins.length;
      const thresholdBin = Math.min(BIN_COUNT - 1, Math.floor((pct / 100) * BIN_COUNT));
      let pass = 0, total = 0;

      for (let i = 0; i < BIN_COUNT; i++) {
        total += bins[i];
        if (i >= thresholdBin) pass += bins[i];
      }

      const passPct = total ? Math.round((pass / total) * 100) : (100 - pct);
      stats.textContent = `预计命中约 ${passPct}% 的推荐（阈值越高，数量越少但更准确）`;
    }
  }

  /**
   * 更新历史辅助线
   */
  static updateHistoryGuides() {
    const prev = this.panel?.querySelector('#threshold-prev');
    const avg = this.panel?.querySelector('#threshold-avg');
    if (!prev || !avg || !this._confidenceState) return;

    const last = this._confidenceState.lastThresholdPct;
    const history = this._confidenceState.thresholdHistory;

    const mean = history.length > 0
      ? Math.round(history.reduce((a, b) => a + b, 0) / history.length)
      : null;

    if (last != null) {
      prev.style.left = last + '%';
      prev.style.display = 'block';
    } else {
      prev.style.display = 'none';
    }

    if (mean != null) {
      avg.style.left = mean + '%';
      avg.style.display = 'block';
    } else {
      avg.style.display = 'none';
    }
  }

  /**
   * 计算建议阈值
   * @returns {number} 建议阈值
   */
  static calculateSuggestedThreshold() {
    const bins = this._confidenceState?.lastBins;
    if (!bins || !bins.length) return 70;

    // 找到峰值
    let maxI = 0;
    for (let i = 1; i < bins.length; i++) {
      if (bins[i] > bins[maxI]) maxI = i;
    }

    return Math.round(((maxI + 0.5) / bins.length) * 100);
  }

  /**
   * 保存阈值到历史
   * @param {number} threshold - 阈值
   */
  static saveThresholdToHistory(threshold) {
    if (!this._confidenceState) return;

    this._confidenceState.lastThresholdPct = threshold;
    this._confidenceState.thresholdHistory.push(threshold);

    // 只保留最近20个
    if (this._confidenceState.thresholdHistory.length > 20) {
      this._confidenceState.thresholdHistory = this._confidenceState.thresholdHistory.slice(-20);
    }

    // 保存到localStorage
    localStorage.setItem('flomo-threshold-history', JSON.stringify(this._confidenceState.thresholdHistory));
    localStorage.setItem('flomo-last-threshold', String(threshold));

    // 更新辅助线
    this.updateHistoryGuides();
  }

  /**
   * 设置批量操作事件监听器
   */
  static setupBatchOperationEvents() {
    // 选择控制按钮
    const selectAllBtn = this.panel.querySelector('#flomo-select-all');
    const clearSelectionBtn = this.panel.querySelector('#flomo-clear-selection');
    const selectVisibleBtn = this.panel.querySelector('#flomo-select-visible');
    const invertSelectionBtn = this.panel.querySelector('#flomo-invert-selection');

    selectAllBtn?.addEventListener('click', () => {
      this.panel.dispatchEvent(new CustomEvent('batch:select-all'));
    });

    clearSelectionBtn?.addEventListener('click', () => {
      this.panel.dispatchEvent(new CustomEvent('batch:clear-selection'));
    });

    selectVisibleBtn?.addEventListener('click', () => {
      this.panel.dispatchEvent(new CustomEvent('batch:select-visible'));
    });

    invertSelectionBtn?.addEventListener('click', () => {
      this.panel.dispatchEvent(new CustomEvent('batch:invert-selection'));
    });

    // 标签输入和操作
    const batchTagsInput = this.panel.querySelector('#flomo-batch-tags-input');
    const clearInputBtn = this.panel.querySelector('#flomo-clear-input');
    const batchAddBtn = this.panel.querySelector('#flomo-batch-add-tags');

    if (batchTagsInput) {
      batchTagsInput.addEventListener('input', () => {
        this.updateBatchButtonState();
      });

      batchTagsInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !batchAddBtn?.disabled) {
          batchAddBtn.click();
        }
      });
    }

    clearInputBtn?.addEventListener('click', () => {
      if (batchTagsInput) {
        batchTagsInput.value = '';
        this.updateBatchButtonState();
      }
    });

    batchAddBtn?.addEventListener('click', () => {
      const tags = batchTagsInput?.value?.trim();
      if (tags) {
        this.panel.dispatchEvent(new CustomEvent('batch:add-tags', {
          detail: { tags: tags.split(/\s+/).filter(Boolean) }
        }));
      }
    });

    // 快速标签相关
    const refreshQuickTagsBtn = this.panel.querySelector('#flomo-refresh-quick-tags');
    refreshQuickTagsBtn?.addEventListener('click', () => {
      this.loadQuickTags();
    });

    // 标签库管理
    const manageTaglibBtn = this.panel.querySelector('#flomo-batch-manage-taglib');
    manageTaglibBtn?.addEventListener('click', () => {
      this.panel.dispatchEvent(new CustomEvent('taglib:manage'));
    });

    // 历史记录
    const clearHistoryBtn = this.panel.querySelector('#flomo-clear-history');
    clearHistoryBtn?.addEventListener('click', () => {
      this.clearBatchHistory();
    });

    // 初始化快速标签和历史记录（延迟加载以确保TagLibraryManager已初始化）
    setTimeout(() => {
      this.loadQuickTags();
    }, 500);
    this.loadBatchHistory();
  }

  /**
   * 更新批量添加按钮状态
   */
  static updateBatchButtonState() {
    const batchTagsInput = this.panel.querySelector('#flomo-batch-tags-input');
    const batchAddBtn = this.panel.querySelector('#flomo-batch-add-tags');
    const selectedCountEl = this.panel.querySelector('#flomo-selected-count');

    if (!batchAddBtn) return;

    const hasText = batchTagsInput?.value?.trim().length > 0;
    const selectedCount = parseInt(selectedCountEl?.textContent || '0');

    batchAddBtn.disabled = !hasText || selectedCount === 0;
    batchAddBtn.textContent = selectedCount > 0
      ? `批量添加标签 (${selectedCount})`
      : '批量添加标签';
  }

  /**
   * 加载快速标签
   */
  static async loadQuickTags() {
    const container = this.panel?.querySelector('#flomo-quick-tags-container');
    if (!container) {
      console.log('快速标签容器不存在，跳过加载');
      return;
    }

    console.log('开始加载快速标签...');

    try {
      // 获取用户标签库
      let tags = [];

      // 首先尝试从本地标签库获取
      try {
        if (window.tagLibManager?.library?.tags && window.tagLibManager.library.tags.length > 0) {
          tags = window.tagLibManager.library.tags
            .sort((a, b) => (b.usage_count || 0) - (a.usage_count || 0))
            .slice(0, 20)
            .map(tag => tag.name);
          console.log('从本地标签库获取快速标签:', tags.length, '个');
        }
      } catch (e) {
        console.warn('从本地标签库获取失败:', e);
      }

      // 如果本地标签库没有数据，尝试从页面提取标签并自动填充到本地库
      if (!tags.length) {
        console.log('本地标签库为空，尝试从页面提取标签...');
        try {
          const allTags = window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount() || [];
          console.log('页面提取到标签:', allTags.length, '个');

          if (allTags.length > 0) {
            // 使用页面提取的标签作为快速标签
            tags = allTags.slice(0, 20).map(item => item.name);
            console.log('使用页面提取的标签作为快速标签:', tags.length, '个');

            // 异步填充到本地标签库（不阻塞UI）
            this.populateLocalTagLibraryFromExtracted(allTags);
          }
        } catch (e) {
          console.warn('从页面提取标签失败:', e);
        }
      }

      // 最后尝试从扩展存储获取（作为最后的备用方案）
      if (!tags.length) {
        try {
          console.log('尝试从扩展存储获取标签...');
          const response = await MessageManager.sendMessage('GET_USER_TAGS', {}, { timeoutMs: 1500, retries: 0 });
          if (Array.isArray(response) && response.length > 0) {
            tags = response.slice(0, 20);
            console.log('从扩展存储获取快速标签:', tags.length, '个');
          }
        } catch (e) {
          console.log('扩展存储不可用，使用纯本地模式');
        }
      }

      if (!tags.length) {
        container.innerHTML = '<div class="flomo-empty-state"><p>暂无快速标签</p></div>';
        return;
      }

      const tagsHtml = tags.map(tag => `
        <button class="flomo-quick-tag" data-tag="${tag}">
          ${tag}
        </button>
      `).join('');

      container.innerHTML = tagsHtml;

      // 绑定点击事件
      container.querySelectorAll('.flomo-quick-tag').forEach(btn => {
        btn.addEventListener('click', () => {
          this.addQuickTag(btn.dataset.tag);
        });
      });

    } catch (error) {
      console.error('加载快速标签失败:', error);
      container.innerHTML = '<div class="flomo-error-state"><p>加载失败</p></div>';
    }
  }

  /**
   * 添加快速标签到输入框
   * @param {string} tag - 标签名
   */
  static addQuickTag(tag) {
    const batchTagsInput = this.panel.querySelector('#flomo-batch-tags-input');
    if (!batchTagsInput) return;

    const currentTags = batchTagsInput.value.trim().split(/\s+/).filter(Boolean);
    if (!currentTags.includes(tag)) {
      currentTags.push(tag);
      batchTagsInput.value = currentTags.join(' ');
      this.updateBatchButtonState();
    }
  }

  /**
   * 加载批量操作历史
   */
  static loadBatchHistory() {
    const history = this.getBatchHistory();
    if (history.length > 0) {
      this.showHistorySection();
      this.updateHistoryDisplay();
    }
  }

  /**
   * 获取批量操作历史
   * @returns {Array} 历史记录数组
   */
  static getBatchHistory() {
    try {
      const stored = localStorage.getItem('flomo-batch-history');
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.warn('读取历史记录失败:', error);
      return [];
    }
  }

  /**
   * 添加到操作历史
   * @param {Object} record - 历史记录
   */
  static addToHistory(record) {
    try {
      const history = this.getBatchHistory();
      history.unshift(record);

      // 只保留最近20条记录
      const trimmed = history.slice(0, 20);
      localStorage.setItem('flomo-batch-history', JSON.stringify(trimmed));

      this.showHistorySection();
      this.updateHistoryDisplay();

    } catch (error) {
      console.warn('保存历史记录失败:', error);
    }
  }

  /**
   * 更新历史显示
   */
  static updateHistoryDisplay() {
    const container = this.panel.querySelector('#flomo-batch-history-container');
    if (!container) return;

    const history = this.getBatchHistory();

    if (!history.length) {
      container.innerHTML = '<div class="flomo-empty-state"><p>暂无操作历史</p></div>';
      return;
    }

    const historyHtml = history.map((record, index) => `
      <div class="flomo-history-item">
        <div class="flomo-history-header">
          <span class="flomo-history-time">${new Date(record.timestamp).toLocaleString()}</span>
          <span class="flomo-history-result ${record.failedCount > 0 ? 'partial' : 'success'}">
            ${record.successCount}/${record.noteCount}
          </span>
        </div>
        <div class="flomo-history-tags">
          ${record.tags.map(tag => `<span class="flomo-history-tag">${tag}</span>`).join('')}
        </div>
      </div>
    `).join('');

    container.innerHTML = historyHtml;
  }

  /**
   * 显示历史区域
   */
  static showHistorySection() {
    const section = this.panel.querySelector('#flomo-batch-history-section');
    if (section) {
      section.style.display = 'block';
    }
  }

  /**
   * 清空批量操作历史
   */
  static clearBatchHistory() {
    try {
      const confirmed = confirm('确认清空操作历史吗？');
      if (!confirmed) return;

      localStorage.removeItem('flomo-batch-history');
      this.updateHistoryDisplay();
      window.FlomoUI?.Toast?.success('历史记录已清空');

    } catch (error) {
      console.error('清空历史失败:', error);
      window.FlomoUI?.Toast?.error('清空历史失败');
    }
  }

  /**
   * 显示标签库管理器
   */
  static async showTagLibraryManager() {
    let modal = null; // Declare modal variable in the correct scope

    try {
      // 确保样式已加载
      this.loadTagLibraryStyles();

      // 显示加载提示
      window.FlomoUI?.Toast?.info('正在加载标签库管理器...');

      // 确保标签库管理器实例存在
      if (!window.tagLibManager) {
        console.warn('TagLibraryManager全局实例不存在，创建新实例');
        window.tagLibManager = new window.FlomoUI.TagLibraryManager();
        console.log('TagLibraryManager实例已创建:', !!window.tagLibManager);
      }

      // 验证实例是否正确创建
      if (!window.tagLibManager) {
        throw new Error('TagLibraryManager实例创建失败');
      }

      // 先初始化TagLibraryManager
      try {
        console.log('开始初始化TagLibraryManager...');
        await window.tagLibManager.initialize();
        console.log('TagLibraryManager初始化完成');

        // 检查library状态
        console.log('Library状态:', {
          exists: !!window.tagLibManager.library,
          tagCount: window.tagLibManager.library?.tags?.length || 0,
          isInitialized: window.tagLibManager.isInitialized
        });

        // 再次验证实例存在
        console.log('渲染前验证实例:', {
          tagLibManager: !!window.tagLibManager,
          methods: window.tagLibManager ? Object.getOwnPropertyNames(Object.getPrototypeOf(window.tagLibManager)) : 'N/A'
        });

        // 测试render方法
        console.log('测试render方法...');
        const renderResult = window.tagLibManager.render();
        console.log('Render结果长度:', renderResult.length);
        console.log('Render结果预览:', renderResult.substring(0, 200) + '...');

        // 创建模态框（显示完整内容）
        modal = document.createElement('div');
        modal.id = 'tag-library-modal';
        modal.className = 'flomo-modal-overlay visible';
        modal.innerHTML = `
          <div class="flomo-modal-dialog" style="max-width: 1200px; width: 95vw; height: 80vh;">
            <div class="modal-header">
              <h3>🏷️ 标签库管理</h3>
              <button class="modal-close" onclick="this.closest('.flomo-modal-overlay').remove()">×</button>
            </div>
            <div class="modal-body" style="padding: 0; overflow: hidden;">
              ${renderResult}
            </div>
          </div>
        `;

        console.log('模态框HTML长度:', modal.innerHTML.length);

        // 在添加到DOM前，再次确保全局实例可用
        if (!window.tagLibManager) {
          console.error('严重错误：模态框渲染后window.tagLibManager仍然未定义！');
          console.log('尝试紧急创建实例...');
          window.tagLibManager = new window.FlomoUI.TagLibraryManager();
          await window.tagLibManager.initialize();
          console.log('紧急实例创建完成');
        }

        document.body.appendChild(modal);
        console.log('模态框已添加到DOM，ID:', modal.id);

        // 最终验证
        console.log('最终验证 - window.tagLibManager存在:', !!window.tagLibManager);
        if (window.tagLibManager) {
          console.log('可用方法:', Object.getOwnPropertyNames(Object.getPrototypeOf(window.tagLibManager)).filter(name => typeof window.tagLibManager[name] === 'function'));
        }

      } catch (error) {
        console.error('标签库初始化失败:', error);

        // 显示错误模态框
        modal = document.createElement('div');
        modal.id = 'tag-library-modal';
        modal.className = 'flomo-modal-overlay visible';
        modal.innerHTML = `
          <div class="flomo-modal-dialog" style="max-width: 600px; width: 90vw;">
            <div class="modal-header">
              <h3>❌ 标签库加载失败</h3>
              <button class="modal-close" onclick="this.closest('.flomo-modal-overlay').remove()">×</button>
            </div>
            <div class="modal-body" style="padding: 24px; text-align: center;">
              <div class="error-text" style="margin-bottom: 16px;">标签库管理器初始化失败</div>
              <div class="error-detail" style="color: #666; font-size: 14px; margin-bottom: 20px;">${error.message}</div>
              <button class="flomo-btn primary" onclick="location.reload()">刷新页面重试</button>
            </div>
          </div>
        `;

        document.body.appendChild(modal);
      }

      // 绑定事件监听器（只有在modal存在时）
      if (modal) {
        // 绑定ESC键关闭
        const handleEscape = (e) => {
          if (e.key === 'Escape') {
            modal.remove();
            document.removeEventListener('keydown', handleEscape);
          }
        };
        document.addEventListener('keydown', handleEscape);

        // 点击背景关闭
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            modal.remove();
            document.removeEventListener('keydown', handleEscape);
          }
        });
      }

    } catch (error) {
      console.error('显示标签库管理器失败:', error);
      window.FlomoUI?.Toast?.error('标签库管理器加载失败');
    }
  }

  /**
   * 加载标签库样式
   */
  static loadTagLibraryStyles() {
    if (document.getElementById('tag-library-styles')) {
      return; // 已加载
    }

    const link = document.createElement('link');
    link.id = 'tag-library-styles';
    link.rel = 'stylesheet';
    link.href = chrome.runtime.getURL('content/ui/styles/TagLibraryStyles.css');
    document.head.appendChild(link);
  }

  /**
   * 强制刷新快速标签（全局方法）
   */
  static forceRefreshQuickTags() {
    console.log('强制刷新快速标签');
    if (this.panel && this.isVisible) {
      this.loadQuickTags();
    } else {
      console.log('面板未显示，跳过快速标签刷新');
    }
  }

  /**
   * 从页面提取的标签填充到本地标签库
   */
  static async populateLocalTagLibraryFromExtracted(extractedTags) {
    try {
      console.log('开始填充本地标签库，提取到', extractedTags.length, '个标签');

      // 确保TagLibraryManager已初始化
      if (!window.tagLibManager) {
        console.warn('TagLibraryManager全局实例不存在，创建新实例');
        window.tagLibManager = new TagLibraryManager();
        await window.tagLibManager.initialize();
      }

      // 如果TagLibraryManager存在但未初始化
      if (window.tagLibManager && !window.tagLibManager.isInitialized) {
        console.log('TagLibraryManager存在但未初始化，开始初始化...');
        await window.tagLibManager.initialize();
      }

      // 如果本地库已有标签，不覆盖
      if (window.tagLibManager.library?.tags?.length > 0) {
        console.log('本地标签库已有数据，跳过填充');
        return;
      }

      // 转换提取的标签为标签库格式
      const convertedTags = extractedTags.map(item => {
        return window.FlomoData.TagLibrarySchema.createTag({
          name: item.name,
          description: `从页面自动提取的标签`,
          category: 'default',
          usage_count: item.count || 1,
          keywords: [item.name],
          aliases: []
        });
      });

      // 确保library对象存在
      if (!window.tagLibManager.library) {
        console.error('TagLibraryManager初始化失败，library仍为null');
        return;
      }

      // 添加到本地标签库
      window.tagLibManager.library.tags = convertedTags;
      window.tagLibManager.updateStatistics();

      // 保存到localStorage
      await window.tagLibManager.saveLibrary();

      console.log('本地标签库填充完成，共', convertedTags.length, '个标签');

      // 通知用户
      window.FlomoUI?.Toast?.success(`已自动导入 ${convertedTags.length} 个页面标签到标签库`);

    } catch (error) {
      console.warn('填充本地标签库失败:', error);
    }
  }
};
