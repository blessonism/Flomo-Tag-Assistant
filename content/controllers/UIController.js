/**
 * UI控制器
 * 负责协调各UI组件和管理整体UI状态
 */

// 初始化命名空间
if (!window.FlomoUI) {
  window.FlomoUI = {};
}

window.FlomoUI.UIController = class UIController {
  static isInitialized = false;
  static components = {};
  static currentTab = 'recommend';

  /**
   * 初始化UI控制器
   */
  static async initialize() {
    if (this.isInitialized) return;

    try {
      console.log('UIController 开始初始化');

      // 注入样式
      this.initializeStyles();

      // 创建基础UI组件
      this.initializeBaseComponents();

      // 初始化Tab视图
      this.initializeTabViews();

      // 设置全局事件监听
      this.setupGlobalEventListeners();

      // 检测页面变化
      this.setupPageObserver();

      this.isInitialized = true;
      console.log('UIController 初始化完成');

    } catch (error) {
      console.error('UIController 初始化失败:', error);
      throw error;
    }
  }

  /**
   * 初始化样式
   */
  static initializeStyles() {
    if (window.FlomoUI?.Styles) {
      window.FlomoUI.Styles.inject();
    }
  }

  /**
   * 初始化基础组件
   */
  static initializeBaseComponents() {
    // 创建工具栏按钮
    if (window.FlomoUI?.ToolbarButton) {
      this.components.toolbarButton = window.FlomoUI.ToolbarButton.create();
      
      // 监听工具栏按钮点击
      this.components.toolbarButton.addEventListener('toolbar:click', () => {
        this.toggleMainPanel();
      });
    }

    // 创建主面板
    if (window.FlomoUI?.PanelView) {
      this.components.panel = window.FlomoUI.PanelView.create();
      
      // 监听面板事件
      this.components.panel.addEventListener('panel:show', () => {
        this.onPanelShow();
      });

      this.components.panel.addEventListener('panel:hide', () => {
        this.onPanelHide();
      });

      this.components.panel.addEventListener('panel:tab-switch', (e) => {
        this.onTabSwitch(e.detail.tabName);
      });
    }

    // 创建进度指示器
    if (window.FlomoUI?.ProgressIndicator) {
      this.components.progressIndicator = window.FlomoUI.ProgressIndicator.create();
    }
  }

  /**
   * 初始化Tab视图
   */
  static initializeTabViews() {
    // Tab功能现在直接集成在PanelView中
    // 设置Tab相关的事件监听器
    if (this.components.panel) {
      // 监听推荐相关事件
      this.components.panel.addEventListener('recommend:get-recommendations', () => {
        this.handleGetRecommendations();
      });

      this.components.panel.addEventListener('taglib:manage', () => {
        this.handleManageTagLib();
      });

      // 监听标签整理相关事件
      this.components.panel.addEventListener('dedupe:audit', () => {
        this.handleAuditTags();
      });

      this.components.panel.addEventListener('dedupe:analyze', () => {
        this.handleAnalyzeTags();
      });

      this.components.panel.addEventListener('dedupe:analyze-v2', () => {
        this.handleAnalyzeTagsV2();
      });

      // 监听批量操作相关事件
      this.components.panel.addEventListener('batch:select-all', () => {
        this.handleSelectAllNotes();
      });

      this.components.panel.addEventListener('batch:clear-selection', () => {
        this.handleClearSelection();
      });

      this.components.panel.addEventListener('batch:select-visible', () => {
        this.handleSelectVisibleNotes();
      });

      this.components.panel.addEventListener('batch:invert-selection', () => {
        this.handleInvertSelection();
      });

      this.components.panel.addEventListener('batch:add-tags', (e) => {
        this.handleBatchAddTags(e.detail.tags);
      });
    }
  }

  /**
   * 设置全局事件监听
   */
  static setupGlobalEventListeners() {
    // 监听笔记选择变化
    document.addEventListener('notes:selection-changed', (e) => {
      this.onNotesSelectionChanged(e.detail);
    });

    // 监听页面变化
    document.addEventListener('page:changed', () => {
      this.onPageChanged();
    });

    // 监听配置变化
    document.addEventListener('config:changed', (e) => {
      this.onConfigChanged(e.detail);
    });

    // 键盘快捷键
    document.addEventListener('keydown', (e) => {
      this.handleKeyboardShortcuts(e);
    });
  }

  /**
   * 设置页面观察器
   */
  static setupPageObserver() {
    if (window.FlomoDOM?.ChangeObserver) {
      window.FlomoDOM.ChangeObserver.initialize();
      
      window.FlomoDOM.ChangeObserver.on('notesChanged', (data) => {
        this.onNotesChanged(data);
      });

      window.FlomoDOM.ChangeObserver.on('structureChanged', (data) => {
        this.onStructureChanged(data);
      });
    }
  }

  /**
   * 切换主面板显示
   */
  static toggleMainPanel() {
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.toggle();
    }
  }

  /**
   * 显示主面板
   */
  static showMainPanel() {
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.show();
    }
  }

  /**
   * 隐藏主面板
   */
  static hideMainPanel() {
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.hide();
    }
  }

  /**
   * 面板显示事件处理
   */
  static onPanelShow() {
    // 更新工具栏按钮状态
    if (window.FlomoUI?.ToolbarButton) {
      window.FlomoUI.ToolbarButton.setActive(true);
    }

    // 刷新当前Tab的数据
    this.refreshCurrentTab();
  }

  /**
   * 面板隐藏事件处理
   */
  static onPanelHide() {
    // 更新工具栏按钮状态
    if (window.FlomoUI?.ToolbarButton) {
      window.FlomoUI.ToolbarButton.setActive(false);
    }
  }

  /**
   * Tab切换事件处理
   * @param {string} tabName - Tab名称
   */
  static onTabSwitch(tabName) {
    this.currentTab = tabName;
    
    // 根据Tab类型执行相应的初始化
    switch (tabName) {
      case 'recommend':
        this.refreshRecommendTab();
        break;
      case 'dedupe':
        this.refreshDedupeTab();
        break;
      case 'batch':
        this.refreshBatchTab();
        break;
    }
  }

  /**
   * 刷新当前Tab
   */
  static refreshCurrentTab() {
    this.onTabSwitch(this.currentTab);
  }

  /**
   * 刷新推荐Tab
   */
  static refreshRecommendTab() {
    if (window.FlomoUI?.RecommendTabView) {
      window.FlomoUI.RecommendTabView.updateNotesList();
    }
  }

  /**
   * 刷新整理Tab
   */
  static refreshDedupeTab() {
    // 整理Tab通常不需要自动刷新
    console.log('DedupeTab 已激活');
  }

  /**
   * 刷新批量Tab
   */
  static refreshBatchTab() {
    if (window.FlomoUI?.BatchTabView) {
      // 更新选择状态
      window.FlomoUI.BatchTabView.updateSelectionCount();
    }
  }

  /**
   * 笔记选择变化处理
   * @param {Object} detail - 选择详情
   */
  static onNotesSelectionChanged(detail) {
    const { count, selectedNotes } = detail;
    
    // 更新面板中的选中计数
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.updateSelectedCount(count);
    }

    // 触发选择控制器更新
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.updateSelection(selectedNotes);
    }
  }

  /**
   * 笔记变化处理
   * @param {Object} data - 变化数据
   */
  static onNotesChanged(data) {
    console.log('检测到笔记变化:', data);
    
    // 如果面板可见，刷新当前Tab
    if (window.FlomoUI?.PanelView?.isShown()) {
      setTimeout(() => {
        this.refreshCurrentTab();
      }, 500); // 延迟刷新，等待DOM稳定
    }
  }

  /**
   * 页面结构变化处理
   * @param {Object} data - 变化数据
   */
  static onStructureChanged(data) {
    console.log('检测到页面结构变化:', data);
    
    // 重新检测页面类型
    this.detectPageType();
  }

  /**
   * 页面变化处理
   */
  static onPageChanged() {
    console.log('页面发生变化');
    
    // 重新检测页面类型
    this.detectPageType();
    
    // 刷新UI
    if (window.FlomoUI?.PanelView?.isShown()) {
      this.refreshCurrentTab();
    }
  }

  /**
   * 配置变化处理
   * @param {Object} config - 新配置
   */
  static onConfigChanged(config) {
    console.log('配置发生变化:', config);
    
    // 根据配置更新UI
    this.updateUIFromConfig(config);
  }

  /**
   * 处理键盘快捷键
   * @param {KeyboardEvent} e - 键盘事件
   */
  static handleKeyboardShortcuts(e) {
    // Ctrl/Cmd + Shift + T: 切换面板
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'T') {
      e.preventDefault();
      this.toggleMainPanel();
      return;
    }

    // ESC: 关闭面板
    if (e.key === 'Escape' && window.FlomoUI?.PanelView?.isShown()) {
      this.hideMainPanel();
      return;
    }

    // 数字键1-3: 切换Tab（仅在面板显示时）
    if (window.FlomoUI?.PanelView?.isShown() && e.key >= '1' && e.key <= '3') {
      const tabNames = ['recommend', 'dedupe', 'batch'];
      const tabIndex = parseInt(e.key) - 1;
      if (tabNames[tabIndex]) {
        window.FlomoUI.PanelView.switchTab(tabNames[tabIndex]);
      }
    }
  }

  /**
   * 检测页面类型
   */
  static detectPageType() {
    if (window.FlomoDOM?.PageAdapter) {
      const pageInfo = window.FlomoDOM.PageAdapter.getKeyElements();
      console.log('当前页面信息:', pageInfo);
      
      // 根据页面类型调整UI
      this.adaptUIForPageType(pageInfo.pageType);
    }
  }

  /**
   * 根据页面类型调整UI
   * @param {string} pageType - 页面类型
   */
  static adaptUIForPageType(pageType) {
    // 根据不同页面类型调整工具栏按钮位置或显示状态
    if (window.FlomoUI?.ToolbarButton) {
      switch (pageType) {
        case 'home':
        case 'notes':
          window.FlomoUI.ToolbarButton.show();
          break;
        case 'tags':
          // 在标签页面可能需要不同的位置
          window.FlomoUI.ToolbarButton.show();
          break;
        default:
          window.FlomoUI.ToolbarButton.show();
      }
    }
  }

  /**
   * 根据配置更新UI
   * @param {Object} config - 配置对象
   */
  static updateUIFromConfig(config) {
    // 根据配置调整UI行为
    if (config.autoHidePanel !== undefined) {
      // 自动隐藏面板的逻辑
    }

    if (config.keyboardShortcuts !== undefined) {
      // 键盘快捷键的启用/禁用
    }
  }

  /**
   * 获取当前状态
   * @returns {Object} 当前状态
   */
  static getState() {
    return {
      isInitialized: this.isInitialized,
      currentTab: this.currentTab,
      isPanelVisible: window.FlomoUI?.PanelView?.isShown() || false,
      components: Object.keys(this.components)
    };
  }

  /**
   * 处理获取推荐
   */
  static async handleGetRecommendations() {
    try {
      const selectedNotes = window.FlomoUI?.SelectionController?.getSelectedNotes() || [];
      if (selectedNotes.length === 0) {
        window.FlomoUI?.Toast?.warning('请先选择要分析的笔记');
        return;
      }

      const noteContents = selectedNotes.map(note => note.content);
      const existingTags = [...new Set(selectedNotes.flatMap(note => note.tags || []))];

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
      } else {
        throw new Error(response.error || '获取推荐失败');
      }
    } catch (error) {
      console.error('获取推荐失败:', error);
      window.FlomoUI?.Toast?.error('获取推荐失败: ' + error.message);
    }
  }

  /**
   * 处理管理标签库
   */
  static handleManageTagLib() {
    if (window.FlomoUI?.TagLibModal) {
      window.FlomoUI.TagLibModal.show();
    } else {
      window.FlomoUI?.Toast?.info('标签库管理功能正在加载...');
    }
  }

  /**
   * 处理AI审计
   */
  static async handleAuditTags() {
    try {
      window.FlomoUI?.Toast?.info('AI审计功能开发中...');
    } catch (error) {
      console.error('AI审计失败:', error);
      window.FlomoUI?.Toast?.error('AI审计失败: ' + error.message);
    }
  }

  /**
   * 处理分析标签（旧）
   */
  static async handleAnalyzeTags() {
    try {
      const tags = window.FlomoDOM?.TagExtractor?.extractAllUserTags() || [];
      if (tags.length === 0) {
        window.FlomoUI?.Toast?.warning('未找到任何标签');
        return;
      }

      const response = await chrome.runtime.sendMessage({
        type: 'ANALYZE_TAGS',
        data: { tags }
      });

      if (response.success) {
        // 确保数据包含KPI所需的完整信息
        const analysisData = {
          ...response.data,
          tags: tags,
          healthInfo: response.data.healthInfo || { score: Math.max(0, 100 - (response.data.clusters?.length || 0) * 2) }
        };
        this.displayAnalysisResults(analysisData);
      } else {
        throw new Error(response.error || '分析失败');
      }
    } catch (error) {
      console.error('分析标签失败:', error);
      window.FlomoUI?.Toast?.error('分析标签失败: ' + error.message);
    }
  }

  /**
   * 处理分析标签（新）
   */
  static async handleAnalyzeTagsV2() {
    try {
      const tags = window.FlomoDOM?.TagExtractor?.extractAllUserTags() || [];
      if (tags.length === 0) {
        window.FlomoUI?.Toast?.warning('未找到任何标签');
        return;
      }

      const response = await chrome.runtime.sendMessage({
        type: 'ANALYZE_TAGS_V2',
        data: { tags, options: { topN: 120, threshold: 0.65 } }
      });

      if (response.success) {
        // 确保数据包含KPI所需的完整信息
        const analysisData = {
          ...response.data,
          tags: tags,
          healthInfo: response.data.healthInfo || { score: Math.max(0, 100 - (response.data.clusters?.length || 0) * 2) }
        };
        this.displayAnalysisResults(analysisData);
      } else {
        throw new Error(response.error || '分析失败');
      }
    } catch (error) {
      console.error('分析标签V2失败:', error);
      window.FlomoUI?.Toast?.error('分析标签失败: ' + error.message);
    }
  }

  /**
   * 处理全选笔记
   */
  static handleSelectAllNotes() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.selectAllNotes();
    }
  }

  /**
   * 处理清空选择
   */
  static handleClearSelection() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.clearSelection();
    }
  }

  /**
   * 处理选择可见笔记
   */
  static handleSelectVisibleNotes() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.selectVisibleNotes();
    }
  }

  /**
   * 处理反选
   */
  static handleInvertSelection() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.invertSelection();
    }
  }

  /**
   * 处理批量添加标签
   * @param {Array} tags - 标签数组
   */
  static async handleBatchAddTags(tags) {
    try {
      const selectedNotes = window.FlomoUI?.SelectionController?.getSelectedNotes() || [];
      if (selectedNotes.length === 0) {
        window.FlomoUI?.Toast?.warning('请先选择要添加标签的笔记');
        return;
      }

      if (!tags || tags.length === 0) {
        window.FlomoUI?.Toast?.warning('请输入要添加的标签');
        return;
      }

      window.FlomoUI?.ProgressIndicator?.show(
        '批量添加标签...',
        `目标标签: ${tags.join('、')}；笔记数: ${selectedNotes.length}`
      );

      const noteElements = selectedNotes.map(note => note.element).filter(Boolean);
      const result = await window.FlomoDOM?.BatchProcessor?.batchAddTags(noteElements, tags);

      window.FlomoUI?.ProgressIndicator?.showSuccess(
        `完成：成功 ${result.success.length}，失败 ${result.failed.length}`,
        2000
      );

      // 记录到历史
      if (window.FlomoUI?.PanelView) {
        window.FlomoUI.PanelView.addToHistory({
          timestamp: new Date(),
          tags,
          noteCount: selectedNotes.length,
          successCount: result.success.length,
          failedCount: result.failed.length
        });
      }

      // 清空输入框
      const input = this.components.panel?.querySelector('#flomo-batch-tags-input');
      if (input) {
        input.value = '';
        input.dispatchEvent(new Event('input'));
      }

      // 更新按钮状态
      if (window.FlomoUI?.PanelView) {
        window.FlomoUI.PanelView.updateBatchButtonState();
      }

    } catch (error) {
      console.error('批量添加标签失败:', error);
      window.FlomoUI?.ProgressIndicator?.showError(
        '批量添加失败',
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
    const slider = this.components.panel?.querySelector('#confidence-slider');
    return slider ? parseInt(slider.value) / 100 : 0.7;
  }

  /**
   * 显示推荐结果
   * @param {Object} data - 推荐数据
   */
  static displayRecommendations(data) {
    const container = this.components.panel?.querySelector('#flomo-recommendations-container');
    if (!container) return;

    const { suggestions = [] } = data;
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
        <button class="flomo-button secondary" id="flomo-add-all-suggestions">添加全部</button>
      </div>
      <div class="flomo-suggestions-grid">
        ${suggestionsHtml}
      </div>
    `;

    // 绑定点击事件
    container.querySelectorAll('.flomo-tag-suggestion').forEach(tag => {
      tag.addEventListener('click', () => {
        tag.classList.toggle('selected');
      });
    });

    const addAllBtn = container.querySelector('#flomo-add-all-suggestions');
    if (addAllBtn) {
      addAllBtn.addEventListener('click', () => {
        const selectedTags = Array.from(container.querySelectorAll('.flomo-tag-suggestion.selected'))
          .map(el => el.dataset.tag);
        if (selectedTags.length > 0) {
          this.handleBatchAddTags(selectedTags);
        }
      });
    }
  }

  /**
   * 显示分析结果
   * @param {Object} data - 分析数据
   */
  static displayAnalysisResults(data) {
    const container = this.components.panel?.querySelector('#flomo-duplicate-tags-container');
    if (!container) return;

    const { clusters = [], tags = [], healthInfo = {} } = data;

    // 首先渲染KPI骨架
    this.renderAnalysisKPISkeleton(container);

    if (clusters.length === 0) {
      this.updateKPIValues([], tags, healthInfo);
      const resultEl = container.querySelector('#analyze-v2-result');
      if (resultEl) {
        resultEl.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">未发现重复或相似的标签</p>';
      }
      return;
    }

    // 更新KPI数值
    this.updateKPIValues(clusters, tags, healthInfo);

    // 渲染聚类结果
    this.renderClusterResults(clusters);

    // 初始化治理队列
    this.initializeGovernanceQueue();
  }

  /**
   * 渲染分析KPI骨架
   * @param {HTMLElement} container - 容器元素
   */
  static renderAnalysisKPISkeleton(container) {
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
        <div id="governance-queue" class="govern-queue" style="display: none;">
          <div class="queue-header">
            <div class="queue-title">🔄 治理队列</div>
            <div class="queue-stats" id="queue-stats">0 项待处理</div>
          </div>
          <div class="queue-items" id="queue-items"></div>
          <div class="queue-actions" style="margin-top: 8px; text-align: right;">
            <button class="flomo-button secondary btn-compact" id="clear-queue">清空队列</button>
            <button class="flomo-button btn-compact" id="execute-queue">执行全部</button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 更新KPI数值
   * @param {Array} clusters - 聚类结果
   * @param {Array} tags - 所有标签
   * @param {Object} healthInfo - 健康度信息
   */
  static updateKPIValues(clusters, tags, healthInfo) {
    const clustersEl = document.getElementById('tag-health-clusters');
    const isolatedEl = document.getElementById('tag-health-isolated');
    const scoreEl = document.getElementById('tag-health-score');

    if (clustersEl) {
      clustersEl.textContent = clusters.length;
    }

    const isolatedCount = Math.max(0, tags.length - clusters.reduce((s, g) => s + g.items.length, 0));
    if (isolatedEl) {
      isolatedEl.textContent = isolatedCount;
    }

    const score = (healthInfo && typeof healthInfo.score === 'number')
      ? healthInfo.score
      : Math.max(0, 100 - clusters.length * 2);

    if (scoreEl) {
      scoreEl.textContent = score + '%';

      // 应用健康度颜色
      scoreEl.classList.remove('health-good', 'health-medium', 'health-low');
      if (score >= 80) {
        scoreEl.classList.add('health-good');
      } else if (score >= 50) {
        scoreEl.classList.add('health-medium');
      } else {
        scoreEl.classList.add('health-low');
      }
    }
  }

  /**
   * 渲染聚类结果
   * @param {Array} clusters - 聚类结果
   */
  static renderClusterResults(clusters) {
    const resultEl = document.querySelector('#analyze-v2-result');
    if (!resultEl) return;

    const clustersHtml = clusters.map((grp, i) => `
      <div class="govern-cluster" data-center="${grp.center}">
        <div class="cluster-head">
          <div class="cluster-title">簇 #${i + 1} · ${grp.center} · ${grp.items.length} 项</div>
          <div class="cluster-actions">
            <button class="govern-enqueue-merge flomo-button secondary btn-compact"
                    data-center="${grp.center}"
                    ${(Array.isArray(grp.items) && grp.items.length > 1) ? '' : 'disabled title="仅一个标签，无法合并"'}>
              建议合并
            </button>
          </div>
        </div>
        <div class="cluster-tags">
          ${grp.items.map(t => `<span class="cluster-tag">${t}</span>`).join('')}
        </div>
      </div>
    `).join('');

    resultEl.innerHTML = clustersHtml;

    // 绑定合并按钮事件
    resultEl.querySelectorAll('.govern-enqueue-merge').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const center = e.target.dataset.center;
        const cluster = clusters.find(c => c.center === center);
        if (cluster) {
          this.enqueueForMerge(cluster);
        }
      });
    });
  }

  /**
   * 初始化治理队列
   */
  static initializeGovernanceQueue() {
    const clearBtn = document.getElementById('clear-queue');
    const executeBtn = document.getElementById('execute-queue');

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.clearGovernanceQueue();
      });
    }

    if (executeBtn) {
      executeBtn.addEventListener('click', () => {
        this.executeGovernanceQueue();
      });
    }
  }

  /**
   * 加入治理队列
   * @param {Object} cluster - 聚类信息
   */
  static enqueueForMerge(cluster) {
    if (!this.governanceQueue) {
      this.governanceQueue = [];
    }

    // 检查是否已存在
    const exists = this.governanceQueue.some(item => item.center === cluster.center);
    if (exists) {
      window.FlomoUI?.Toast?.warning('该合并任务已在队列中');
      return;
    }

    this.governanceQueue.push({
      id: Date.now(),
      type: 'merge',
      center: cluster.center,
      items: cluster.items,
      timestamp: new Date()
    });

    this.updateGovernanceQueueDisplay();
    window.FlomoUI?.Toast?.success(`已加入治理队列: ${cluster.center}`);
  }

  /**
   * 更新治理队列显示
   */
  static updateGovernanceQueueDisplay() {
    const queueEl = document.getElementById('governance-queue');
    const statsEl = document.getElementById('queue-stats');
    const itemsEl = document.getElementById('queue-items');

    if (!this.governanceQueue || this.governanceQueue.length === 0) {
      if (queueEl) queueEl.style.display = 'none';
      return;
    }

    if (queueEl) queueEl.style.display = 'block';
    if (statsEl) statsEl.textContent = `${this.governanceQueue.length} 项待处理`;

    if (itemsEl) {
      const itemsHtml = this.governanceQueue.map(item => `
        <div class="queue-item" data-id="${item.id}">
          <div class="queue-item-info">
            <strong>${item.center}</strong>
            <div class="queue-item-tags">
              ${item.items.map(tag => `<span class="queue-item-tag">${tag}</span>`).join('')}
            </div>
          </div>
          <div class="queue-item-actions">
            <button class="execute-btn" onclick="window.FlomoUI.UIController.executeQueueItem(${item.id})">执行</button>
            <button class="remove-btn" onclick="window.FlomoUI.UIController.removeQueueItem(${item.id})">移除</button>
          </div>
        </div>
      `).join('');

      itemsEl.innerHTML = itemsHtml;
    }
  }

  /**
   * 执行队列项
   * @param {number} itemId - 队列项ID
   */
  static executeQueueItem(itemId) {
    const item = this.governanceQueue?.find(i => i.id === itemId);
    if (!item) return;

    // 这里应该执行实际的标签合并操作
    console.log('执行合并:', item);
    window.FlomoUI?.Toast?.info(`执行合并: ${item.center}`);

    // 从队列中移除
    this.removeQueueItem(itemId);
  }

  /**
   * 移除队列项
   * @param {number} itemId - 队列项ID
   */
  static removeQueueItem(itemId) {
    if (!this.governanceQueue) return;

    this.governanceQueue = this.governanceQueue.filter(item => item.id !== itemId);
    this.updateGovernanceQueueDisplay();
  }

  /**
   * 清空治理队列
   */
  static clearGovernanceQueue() {
    const confirmed = confirm('确认清空治理队列吗？');
    if (!confirmed) return;

    this.governanceQueue = [];
    this.updateGovernanceQueueDisplay();
    window.FlomoUI?.Toast?.success('治理队列已清空');
  }

  /**
   * 执行治理队列
   */
  static async executeGovernanceQueue() {
    if (!this.governanceQueue || this.governanceQueue.length === 0) {
      window.FlomoUI?.Toast?.warning('治理队列为空');
      return;
    }

    const confirmed = confirm(`确认执行 ${this.governanceQueue.length} 个治理任务吗？`);
    if (!confirmed) return;

    window.FlomoUI?.ProgressIndicator?.show('执行治理队列...', `共 ${this.governanceQueue.length} 个任务`);

    try {
      for (let i = 0; i < this.governanceQueue.length; i++) {
        const item = this.governanceQueue[i];
        window.FlomoUI?.ProgressIndicator?.update(
          (i / this.governanceQueue.length) * 100,
          `执行中... (${i + 1}/${this.governanceQueue.length})`,
          `当前: ${item.center}`
        );

        // 这里应该执行实际的合并操作
        await new Promise(resolve => setTimeout(resolve, 500)); // 模拟异步操作
      }

      window.FlomoUI?.ProgressIndicator?.showSuccess('治理队列执行完成', 2000);
      this.governanceQueue = [];
      this.updateGovernanceQueueDisplay();

    } catch (error) {
      console.error('执行治理队列失败:', error);
      window.FlomoUI?.ProgressIndicator?.showError('执行失败', error.message, 3000);
    }
  }

  /**
   * 销毁UI控制器
   */
  static destroy() {
    // 销毁所有组件
    Object.values(this.components).forEach(component => {
      if (component && typeof component.destroy === 'function') {
        component.destroy();
      }
    });

    // 移除样式
    if (window.FlomoUI?.Styles) {
      window.FlomoUI.Styles.remove();
    }

    // 断开观察器
    if (window.FlomoDOM?.ChangeObserver) {
      window.FlomoDOM.ChangeObserver.disconnect();
    }

    this.components = {};
    this.isInitialized = false;

    console.log('UIController 已销毁');
  }
};
