/**
 * 智能推荐Tab视图
 * 负责智能标签推荐功能的UI和逻辑
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.RecommendTabView = class RecommendTabView {
  static isInitialized = false;

  /**
   * 初始化推荐Tab
   * @param {HTMLElement} container - Tab容器元素
   */
  static initialize(container) {
    if (this.isInitialized) return;

    container.innerHTML = this.getTemplate();
    this.setupEventListeners(container);
    this.isInitialized = true;
    
    console.log('智能推荐Tab已初始化');
  }

  /**
   * 获取模板
   * @returns {string} HTML模板
   */
  static getTemplate() {
    return `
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

      <!-- 推荐结果显示区域 -->
      <div id="flomo-recommendations-results" style="margin-top: 16px; display: none;">
        <h4>推荐标签</h4>
        <div id="flomo-suggestions-grid" class="flomo-suggestions-grid">
          <!-- 推荐标签将动态填充 -->
        </div>
      </div>
    `;
  }

  /**
   * 设置事件监听器
   * @param {HTMLElement} container - 容器元素
   */
  static setupEventListeners(container) {
    // 获取推荐按钮
    const getRecommendationsBtn = container.querySelector('#flomo-get-recommendations');
    getRecommendationsBtn?.addEventListener('click', () => {
      this.handleGetRecommendations();
    });

    // 置信度滑块和填充条同步
    const slider = container.querySelector('#confidence-slider');
    const fill = container.querySelector('#confidence-fill');
    const valueDisplay = container.querySelector('#confidence-value');

    const syncFill = () => {
      const val = parseInt(slider.value);
      if (!isNaN(val)) {
        slider.style.setProperty('--slider-pct', `${val}%`);
        if (fill) fill.style.width = `${val}%`;
        if (valueDisplay) valueDisplay.textContent = `${val}%`;
      }
    };

    if (slider) {
      syncFill();
      slider.addEventListener('input', syncFill);
    }

    // 初始化渲染直方图与阈值线
    this.renderConfidenceHistogram(container);
    this.updateThresholdUI(container, parseInt(slider?.value) || 70);

    // 历史辅助线初始化
    this._thresholdHistory = this._thresholdHistory || [];
    this._lastThresholdPct = parseInt(slider?.value) || 70;
    this.updateHistoryGuides(container);

    // 绑定阈值线拖拽与键盘
    const handle = container.querySelector('#threshold-handle');
    if (handle) {
      const onMove = (clientX) => {
        const rect = container.querySelector('.confidence-histogram')?.getBoundingClientRect();
        if (!rect) return;
        let pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));

        // 峰值吸附（±3%），按住 Alt 禁用
        if (!this._altMode && Array.isArray(this._lastBins) && this._lastBins.length) {
          const bins = this._lastBins;
          const n = bins.length;
          let maxI = 0;
          for (let i = 1; i < n; i++) if (bins[i] > bins[maxI]) maxI = i;
          const peakPct = ((maxI + 0.5) / n) * 100;
          if (Math.abs(pct - peakPct) <= 3) pct = peakPct;
        }

        const next = Math.round(pct);
        if (slider) {
          slider.value = String(next);
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        }
        this.updateThresholdUI(container, next);
      };

      const onMouseMove = (e) => onMove(e.clientX);
      let dragging = false;
      this._altMode = false;

      handle.addEventListener('mousedown', (e) => {
        dragging = true;
        this._altMode = e.altKey;
        e.preventDefault();
      });

      window.addEventListener('keydown', (e) => {
        if (dragging && e.key === 'Alt') this._altMode = true;
      });

      window.addEventListener('keyup', (e) => {
        if (e.key === 'Alt') this._altMode = false;
      });

      window.addEventListener('mousemove', (e) => {
        if (dragging) onMouseMove(e);
      });

      window.addEventListener('mouseup', () => {
        dragging = false;
      });

      handle.addEventListener('keydown', (e) => {
        const cur = parseInt(slider?.value) || 0;
        let next = cur;
        if (e.key === 'ArrowLeft') next = cur - (e.shiftKey ? 5 : 1);
        if (e.key === 'ArrowRight') next = cur + (e.shiftKey ? 5 : 1);
        if (next !== cur) {
          next = Math.max(0, Math.min(100, next));
          if (slider) {
            slider.value = String(next);
            slider.dispatchEvent(new Event('input', { bubbles: true }));
          }
          this.updateThresholdUI(container, next);
          e.preventDefault();
        }
      });
    }

    // 简化模式与"重置为建议值"
    const simpleToggle = container.querySelector('#confidence-simple-toggle');
    const resetBtn = container.querySelector('#confidence-reset');

    if (simpleToggle) {
      simpleToggle.addEventListener('change', (e) => {
        const analytics = container.querySelector('.confidence-analytics');
        if (analytics) analytics.setAttribute('aria-hidden', e.target.checked ? 'true' : 'false');
      });

      // 初始化控件状态同步
      const analytics = container.querySelector('.confidence-analytics');
      if (analytics) analytics.setAttribute('aria-hidden', 'false');
      simpleToggle.checked = false;
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const bins = this._lastBins || [];
        let suggested = 70;
        if (bins.length) {
          let maxI = 0;
          for (let i = 1; i < bins.length; i++) if (bins[i] > bins[maxI]) maxI = i;
          suggested = Math.round(((maxI + 0.5) / bins.length) * 100);
        }
        if (slider) {
          slider.value = String(suggested);
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        }
        this.updateThresholdUI(container, suggested);
      });
    }

    // 管理标签库按钮
    const manageTaglibBtn = container.querySelector('#flomo-manage-taglib');
    manageTaglibBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.showTagLibModal();
    });

    // 监听笔记选择变化
    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('flomo-note-checkbox')) {
        this.updateSelectionState();
      }
    });
  }

  /**
   * 更新笔记列表
   */
  static updateNotesList() {
    // 笔记列表现在由SelectionController管理
    // 这里只需要更新选择状态
    this.updateSelectionState();
  }

  /**
   * 截断文本
   * @param {string} text - 原文本
   * @param {number} maxLength - 最大长度
   * @returns {string} 截断后的文本
   */
  static truncateText(text, maxLength) {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  }

  /**
   * 全选笔记
   */
  static selectAllNotes() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.selectAllNotes();
    }
  }

  /**
   * 清空笔记选择
   */
  static clearNoteSelection() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.clearSelection();
    }
  }

  /**
   * 更新选择状态
   */
  static updateSelectionState() {
    const selectedCheckboxes = document.querySelectorAll('.flomo-note-checkbox:checked');
    const count = selectedCheckboxes.length;

    // 更新推荐按钮状态
    const getRecommendationsBtn = document.querySelector('#flomo-get-recommendations');
    if (getRecommendationsBtn) {
      getRecommendationsBtn.disabled = count === 0;
      getRecommendationsBtn.textContent = count > 0 ? `获取推荐 (${count})` : '获取推荐';
    }

    // 更新面板中的选中计数
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.updateSelectedCount(count);
    }

    // 触发选择变化事件
    document.dispatchEvent(new CustomEvent('notes:selection-changed', {
      detail: { count, selectedNotes: this.getSelectedNotes() }
    }));
  }

  /**
   * 获取选中的笔记
   * @returns {object[]} 选中的笔记数组
   */
  static getSelectedNotes() {
    const selectedCheckboxes = document.querySelectorAll('.flomo-note-checkbox:checked');
    const allNotes = window.FlomoDOM?.NotesCollector?.getAllNotes() || [];
    
    return Array.from(selectedCheckboxes).map(checkbox => {
      const index = parseInt(checkbox.dataset.index);
      return allNotes[index];
    }).filter(Boolean);
  }

  /**
   * 处理获取推荐
   */
  static async handleGetRecommendations() {
    const selectedNotes = this.getSelectedNotes();
    if (selectedNotes.length === 0) {
      window.FlomoUI?.Toast?.warning('请先选择笔记');
      return;
    }

    const container = document.querySelector('#flomo-recommendations-container');
    if (!container) return;

    // 显示加载状态
    container.innerHTML = '<div class="flomo-loading">正在获取推荐...</div>';

    try {
      // 准备请求数据
      const noteContents = selectedNotes.map(note => note.content);
      const existingTags = [...new Set(selectedNotes.flatMap(note => note.tags))];

      // 发送推荐请求
      const response = await chrome.runtime.sendMessage({
        type: 'GET_TAG_RECOMMENDATIONS',
        data: {
          noteContent: noteContents.join('\n\n'),
          existingTags,
          options: {
            maxRecommendations: 20,
            confidenceThreshold: this.getConfidenceThreshold()
          }
        }
      });

      if (response.success) {
        this.displayRecommendations(response.data);
        this.showConfidenceSection();
      } else {
        throw new Error(response.error || '获取推荐失败');
      }
    } catch (error) {
      console.error('获取推荐失败:', error);
      container.innerHTML = `
        <div class="flomo-error-state">
          <p>获取推荐失败: ${error.message}</p>
          <button class="flomo-button secondary" onclick="window.FlomoUI.RecommendTabView.handleGetRecommendations()">
            重试
          </button>
        </div>
      `;
      window.FlomoUI?.Toast?.error('获取推荐失败');
    }
  }

  /**
   * 显示推荐结果
   * @param {object} recommendations - 推荐数据
   */
  static displayRecommendations(recommendations) {
    const container = document.querySelector('#flomo-recommendations-container');
    if (!container) return;

    const { suggestions = [], confidenceData = {} } = recommendations;

    if (suggestions.length === 0) {
      container.innerHTML = '<div class="flomo-empty-state"><p>暂无推荐标签</p></div>';
      return;
    }

    const suggestionsHtml = suggestions.map(suggestion => `
      <div class="flomo-tag-suggestion" data-tag="${suggestion.tag}" data-confidence="${suggestion.confidence}">
        <span class="flomo-tag-text">${suggestion.tag}</span>
        <span class="flomo-tag-confidence">${Math.round(suggestion.confidence * 100)}%</span>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="flomo-recommendations-header">
        <span>推荐标签 (${suggestions.length})</span>
        <div class="flomo-recommendations-actions">
          <button class="flomo-button secondary" id="flomo-select-all-suggestions">全选</button>
          <button class="flomo-button" id="flomo-add-selected-tags">添加选中</button>
        </div>
      </div>
      <div class="flomo-suggestions-grid">
        ${suggestionsHtml}
      </div>
    `;

    this.setupRecommendationEvents(container);
    this.updateConfidenceHistogram(confidenceData);
  }

  /**
   * 设置推荐相关事件
   * @param {HTMLElement} container - 容器元素
   */
  static setupRecommendationEvents(container) {
    // 标签点击选择
    container.querySelectorAll('.flomo-tag-suggestion').forEach(tag => {
      tag.addEventListener('click', () => {
        tag.classList.toggle('selected');
        this.updateSelectedTagsCount();
      });
    });

    // 全选推荐
    const selectAllBtn = container.querySelector('#flomo-select-all-suggestions');
    selectAllBtn?.addEventListener('click', () => {
      const suggestions = container.querySelectorAll('.flomo-tag-suggestion');
      const allSelected = Array.from(suggestions).every(s => s.classList.contains('selected'));
      
      suggestions.forEach(suggestion => {
        suggestion.classList.toggle('selected', !allSelected);
      });
      this.updateSelectedTagsCount();
    });

    // 添加选中标签
    const addSelectedBtn = container.querySelector('#flomo-add-selected-tags');
    addSelectedBtn?.addEventListener('click', () => {
      this.handleAddSelectedTags();
    });
  }

  /**
   * 更新选中标签计数
   */
  static updateSelectedTagsCount() {
    const selectedTags = document.querySelectorAll('.flomo-tag-suggestion.selected');
    const addBtn = document.querySelector('#flomo-add-selected-tags');
    
    if (addBtn) {
      addBtn.textContent = selectedTags.length > 0 ? `添加选中 (${selectedTags.length})` : '添加选中';
      addBtn.disabled = selectedTags.length === 0;
    }
  }

  /**
   * 处理添加选中标签
   */
  static async handleAddSelectedTags() {
    const selectedTags = Array.from(document.querySelectorAll('.flomo-tag-suggestion.selected'))
      .map(el => el.dataset.tag)
      .filter(Boolean);

    if (selectedTags.length === 0) {
      window.FlomoUI?.Toast?.warning('请先选择要添加的标签');
      return;
    }

    const selectedNotes = this.getSelectedNotes();
    if (selectedNotes.length === 0) {
      window.FlomoUI?.Toast?.warning('请先选择笔记');
      return;
    }

    // 显示进度
    window.FlomoUI?.ProgressIndicator?.show(
      '正在添加标签...',
      `标签: ${selectedTags.join('、')}；笔记: ${selectedNotes.length} 条`
    );

    try {
      const noteElements = selectedNotes.map(note => note.element);
      let completed = 0;

      const onProgress = ({ completed: c, total, successCount }) => {
        completed = c;
        const percentage = Math.round((completed / total) * 100);
        window.FlomoUI?.ProgressIndicator?.update(
          percentage,
          `添加中... (${completed}/${total})`,
          `成功: ${successCount}`
        );
      };

      const result = await window.FlomoDOM?.BatchProcessor?.batchAddTags(
        noteElements, 
        selectedTags, 
        { progressCallback: onProgress }
      );

      window.FlomoUI?.ProgressIndicator?.showSuccess(
        `完成：成功 ${result.success.length}，失败 ${result.failed.length}`,
        2000
      );

      // 清除选中状态
      document.querySelectorAll('.flomo-tag-suggestion.selected').forEach(tag => {
        tag.classList.remove('selected');
      });
      this.updateSelectedTagsCount();

    } catch (error) {
      console.error('添加标签失败:', error);
      window.FlomoUI?.ProgressIndicator?.showError(
        '添加标签失败',
        error.message,
        3000
      );
    }
  }

  /**
   * 获取置信度阈值
   * @returns {number} 置信度阈值 (0-1)
   */
  static getConfidenceThreshold() {
    const slider = document.querySelector('#confidence-slider');
    return slider ? parseInt(slider.value) / 100 : 0.7;
  }

  /**
   * 显示置信度设置区域
   */
  static showConfidenceSection() {
    const section = document.querySelector('#flomo-confidence-section');
    if (section) {
      section.style.display = 'block';
    }
  }

  /**
   * 重置置信度为建议值
   */
  static resetConfidenceToSuggested() {
    const slider = document.querySelector('#confidence-slider');
    if (slider) {
      slider.value = '70'; // 默认建议值
      slider.dispatchEvent(new Event('input'));
    }
  }

  /**
   * 渲染置信度直方图（方案C）
   * @param {HTMLElement} container - 容器元素
   * @param {Array} samples - 置信度样本数据
   */
  static renderConfidenceHistogram(container, samples) {
    const hist = container.querySelector('#confidence-histogram');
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

  /**
   * 渲染直方图条形
   * @param {HTMLElement} hist - 直方图容器
   * @param {Array} bins - 分箱数据
   */
  static _renderBins(hist, bins) {
    const maxVal = Math.max(1, ...bins);
    hist.innerHTML = '';
    // 高亮阈值右侧（命中侧）
    const container = document.querySelector('#flomo-tab-recommend');
    const slider = container ? container.querySelector('#confidence-slider') : null;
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
   * 更新阈值UI
   * @param {HTMLElement} container - 容器元素
   * @param {number} pct - 阈值百分比
   */
  static updateThresholdUI(container, pct) {
    const handle = container.querySelector('#threshold-handle');
    const stats = container.querySelector('#confidence-stats');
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
      for (let i = 0; i < BIN_COUNT; i++) {
        total += bins[i];
        if (i >= thresholdBin) pass += bins[i];
      }
      const passPct = total ? Math.round((pass / total) * 100) : (100 - p);
      stats.textContent = `预计命中约 ${passPct}% 的推荐（阈值越高，数量越少但更准确）`;
    }

    // 重新渲染直方图以更新高亮
    this._renderBins(container.querySelector('#confidence-histogram'), bins || []);
  }

  /**
   * 更新历史辅助线
   * @param {HTMLElement} container - 容器元素
   */
  static updateHistoryGuides(container) {
    const prev = container.querySelector('#threshold-prev');
    const avg = container.querySelector('#threshold-avg');
    if (!prev || !avg) return;

    const last = typeof this._lastThresholdPct === 'number' ? this._lastThresholdPct : null;
    const mean = (() => {
      if (!Array.isArray(this._thresholdHistory) || !this._thresholdHistory.length) return null;
      const s = this._thresholdHistory.reduce((a, b) => a + b, 0);
      return Math.round(s / this._thresholdHistory.length);
    })();

    if (last != null) prev.style.left = last + '%';
    else prev.style.left = '-9999px';

    if (mean != null) avg.style.left = mean + '%';
    else avg.style.left = '-9999px';
  }

  /**
   * 显示标签库管理弹窗
   */
  static showTagLibModal() {
    if (window.FlomoUI?.TagLibModal) {
      window.FlomoUI.TagLibModal.show();
    } else {
      window.FlomoUI?.Toast?.info('标签库管理功能正在加载...');
    }
  }

  /**
   * 更新置信度直方图
   * @param {object} confidenceData - 置信度数据
   */
  static updateConfidenceHistogram(confidenceData) {
    if (confidenceData && confidenceData.bins) {
      this._lastBins = confidenceData.bins;
      // 重新渲染直方图
      const container = document.querySelector('#flomo-tab-recommend');
      if (container) {
        this.renderConfidenceHistogram(container);
      }
    }
  }
};
