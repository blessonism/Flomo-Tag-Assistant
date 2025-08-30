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

      // 初始化选择控制器
      this.initializeSelectionController();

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
   * 初始化选择控制器
   */
  static initializeSelectionController() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.initialize();
      console.log('SelectionController 已初始化');
    } else {
      console.warn('SelectionController 不可用');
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
    // 重新检测页面类型
    this.detectPageType();
  }

  /**
   * 页面变化处理
   */
  static onPageChanged() {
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
   * 处理获取推荐 - 简化版
   * 需求1：从现有标签库匹配3个最符合的标签 
   * 需求2：AI生成3个不在标签库中的新标签
   */
  static async handleGetRecommendations() {
    try {
      // 获取选中的笔记
      const selectedNotes = this.getSelectedNotes();
      if (selectedNotes.length === 0) {
        window.FlomoUI?.Toast?.warning('请先选择要分析的笔记');
        return;
      }

      // 获取现有标签库
      const existingTags = await this.getExistingTags();

      // 显示加载状态
      window.FlomoUI?.Toast?.info('AI正在分析标签...');

      // 调用AI推荐
      const response = await this.sendMessageWithTimeout({
        type: 'GET_TAG_RECOMMENDATIONS',
        data: {
          notes: selectedNotes,
          existingTags,
          options: {
            confidenceThreshold: this.getConfidenceThreshold() || 0.7
          }
        }
      }, 30000);

      if (response?.success) {
        this.displayRecommendations(response.data);
        window.FlomoUI?.Toast?.success('AI推荐完成');
      } else {
        throw new Error(response?.error || 'AI推荐失败');
      }
      
    } catch (error) {
      console.error('[UIController] 获取推荐失败:', error);
      window.FlomoUI?.Toast?.error(`获取推荐失败: ${error.message}`);
    }
  }

  /**
   * 获取选中笔记的统一方法
   */
  static getSelectedNotes() {
    // 方式1：SelectionController
    if (window.FlomoUI?.SelectionController?.selectedNotes?.size > 0) {
      return Array.from(window.FlomoUI.SelectionController.selectedNotes.values());
    }

    // 方式2：DOMManager
    if (window.DOMManager?.getSelectedNotes) {
      return window.DOMManager.getSelectedNotes();
    }

    // 方式3：直接查找DOM
    const selectedElements = document.querySelectorAll('.memo.normal.is-selected, .is-selected');
    const notes = [];
    selectedElements.forEach(element => {
      const noteElement = element.closest('.memo.normal, .memo');
      if (noteElement) {
        const noteData = window.DOMManager?.extractNoteContent(noteElement);
        if (noteData) notes.push(noteData);
      }
    });

    return notes;
  }

  /**
   * 获取现有标签库的统一方法  
   */
  static async getExistingTags() {
    try {
      // 优先从用户标签库获取
      const userTags = await this.sendMessageWithTimeout({ type: 'GET_USER_TAGS' }, 5000);
      if (Array.isArray(userTags) && userTags.length > 0) {
        return userTags;
      }
    } catch (error) {
      console.warn('[UIController] 获取用户标签库失败，回退到页面标签');
    }

    // 回退到页面标签
    return window.DOMManager?.extractAllUserTags() || [];
  }

  /**
   * 处理管理标签库
   */
  static handleManageTagLib() {
    console.log('[UIController] handleManageTagLib called');

    // 检查uiInjector的原始实现
    if (window.FlomoTagLibModal?.openModal) {
      console.log('[UIController] 使用uiInjector原始实现');
      window.FlomoTagLibModal.openModal();
      return;
    }

    // 检查是否有原始的弹窗元素
    const overlay = document.getElementById('flomo-taglib-overlay');
    if (overlay) {
      console.log('[UIController] 找到原始弹窗，直接显示');
      this.openOriginalTagLibModal();
      return;
    }

    // 如果都没有，尝试直接触发按钮的原始事件
    const manageBtn = document.querySelector('#flomo-manage-taglib');
    if (manageBtn) {
      console.log('[UIController] 直接触发按钮的原始事件');
      // 阻止事件冒泡，直接调用原始处理逻辑
      const event = new Event('click', { bubbles: false });
      manageBtn.dispatchEvent(event);
      return;
    }

    console.log('[UIController] 标签库管理功能不可用');
    window.FlomoUI?.Toast?.info('标签库管理功能正在加载...');
  }

  /**
   * 打开原始的标签库弹窗
   */
  static async openOriginalTagLibModal() {
    const overlay = document.getElementById('flomo-taglib-overlay');
    if (!overlay) return;

    console.log('[TagLib] open modal');
    overlay.classList.add('visible');

    try {
      await MessageManager.sendMessage('PING', {}, { timeoutMs: 3000, retries: 0 });
      const tags = await MessageManager.sendMessage('GET_USER_TAGS', {}, { timeoutMs: 20000, retries: 1 });
      console.log('[TagLib] fetched user tags count:', Array.isArray(tags) ? tags.length : 0);
      const ta = document.getElementById('flomo-taglib-textarea');
      if (ta) ta.value = Array.isArray(tags) ? tags.join('\n') : '';
      setTimeout(() => ta && ta.focus(), 50);
    } catch (e) {
      console.warn('[TagLib] failed to fetch user tags', e);
    }
  }



  /**
   * 处理AI审计
   */
  static async handleAuditTags() {
    console.log('[UIController] handleAuditTags 方法被调用');

    try {
      // 显示进度提示
      this.showToast('AI审计进行中...', 'info');
      console.log('[UIController] 开始AI审计流程');

      // 获取所有标签 - 使用多种方式确保获取成功
      let tags = [];
      let tagCounts = [];

      // 方式1：使用DOMManager（推荐）
      try {
        tags = window.DOMManager?.extractAllUserTags() || [];
        tagCounts = window.DOMManager?.extractAllUserTagsWithCount() || [];
        console.log('[UIController] DOMManager获取标签:', tags.length, '个');
        if (tags.length > 0) {
          console.log('[UIController] DOMManager获取的标签:', tags.slice(0, 5));
        }
      } catch (error) {
        console.warn('[UIController] DOMManager获取标签失败:', error);
      }

      // 方式2：如果DOMManager失败，直接使用TagExtractor
      if (!tags || tags.length === 0) {
        try {
          tags = window.FlomoDOM?.TagExtractor?.extractAllUserTags() || [];
          tagCounts = window.FlomoDOM?.TagExtractor?.extractAllUserTagsWithCount() || [];
          console.log('[UIController] TagExtractor获取标签:', tags.length, '个');
          if (tags.length > 0) {
            console.log('[UIController] TagExtractor获取的标签:', tags.slice(0, 5));
          }
        } catch (error) {
          console.warn('[UIController] TagExtractor获取标签失败:', error);
        }
      }

      // 方式3：如果都失败，尝试从标签库获取
      if (!tags || tags.length === 0) {
        try {
          if (window.tagLibManager?.library?.tags) {
            tags = window.tagLibManager.library.tags.map(tag => tag.name);
            tagCounts = window.tagLibManager.library.tags.map(tag => ({
              name: tag.name,
              count: tag.usage_count || 0
            }));
            console.log('[UIController] 从标签库获取标签:', tags.length, '个');
            if (tags.length > 0) {
              console.log('[UIController] 标签库中的标签:', tags.slice(0, 5));
            }
          }
        } catch (error) {
          console.warn('[UIController] 从标签库获取标签失败:', error);
        }
      }

      // 方式4：最后尝试从页面DOM直接提取
      if (!tags || tags.length === 0) {
        try {
          console.log('[UIController] 尝试从页面DOM直接提取标签...');
          const tagElements = document.querySelectorAll('.tag, [class*="tag"], [data-tag]');
          const extractedTags = new Set();

          tagElements.forEach(el => {
            const text = el.textContent?.trim();
            if (text && text.length > 0 && text.length < 50) {
              extractedTags.add(text);
            }
          });

          if (extractedTags.size > 0) {
            tags = Array.from(extractedTags);
            tagCounts = tags.map(tag => ({ name: tag, count: 1 }));
            console.log('[UIController] 从DOM直接提取标签:', tags.length, '个');
          }
        } catch (error) {
          console.warn('[UIController] 从DOM直接提取标签失败:', error);
        }
      }

      if (!tags || tags.length === 0) {
        console.error('[UIController] 所有标签获取方式都失败了');
        this.showToast('未找到任何标签，请确保页面已加载完成', 'warning');
        return;
      }

      console.log('[UIController] AI审计将使用', tags.length, '个标签:', tags.slice(0, 10));

      // 调用后端AI审计服务 - 使用超时保护
      const response = await this.sendMessageWithTimeout({
        type: 'ANALYZE_TAG_SYSTEM',
        data: {
          tags,
          tagStats: tagCounts,
          options: {
            topN: 100,
            maxTokens: 3500,
            temperature: 0.25
          }
        }
      }, 60000); // AI审计可能需要更长时间，设置60秒超时

      if (response && !response.error) {
        this.displayAuditResults(response);
        window.FlomoUI?.Toast?.success('AI审计完成');
      } else {
        throw new Error(response?.error || 'AI审计失败');
      }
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
      // 使用多种方式获取标签
      let tags = window.FlomoDOM?.TagExtractor?.extractAllUserTags() || [];

      // 如果第一种方式失败，尝试其他方式
      if (tags.length === 0) {
        tags = window.DOMManager?.extractAllUserTags() || [];
      }

      if (tags.length === 0 && window.tagLibManager?.library?.tags) {
        tags = window.tagLibManager.library.tags.map(tag => tag.name);
      }

      if (tags.length === 0) {
        window.FlomoUI?.Toast?.warning('未找到任何标签');
        return;
      }

      console.log('分析标签数量:', tags.length);

      const response = await this.sendMessageWithTimeout({
        type: 'ANALYZE_TAGS',
        data: { tags }
      }, 30000);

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
      // 使用多种方式获取标签
      let tags = window.FlomoDOM?.TagExtractor?.extractAllUserTags() || [];

      // 如果第一种方式失败，尝试其他方式
      if (tags.length === 0) {
        tags = window.DOMManager?.extractAllUserTags() || [];
      }

      if (tags.length === 0 && window.tagLibManager?.library?.tags) {
        tags = window.tagLibManager.library.tags.map(tag => tag.name);
      }

      if (tags.length === 0) {
        window.FlomoUI?.Toast?.warning('未找到任何标签');
        return;
      }

      console.log('分析标签V2数量:', tags.length);

      // 使用超时保护的消息发送，避免Service Worker死掉时无限等待
      const response = await this.sendMessageWithTimeout({
        type: 'ANALYZE_TAGS_V2',
        data: { tags, options: { topN: 120, threshold: 0.65 } }
      }, 30000); // 30秒超时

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
      this.showToast('分析标签失败: ' + error.message, 'error');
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
   * 显示推荐结果 - 单一标签流设计
   * @param {Object} data - 推荐数据
   */
  static displayRecommendations(data) {
    const container = this.components.panel?.querySelector('#flomo-recommendations-container');
    if (!container) return;

    // 合并所有推荐，按相关性重新排序
    const inLibrary = (data.inLibrary || []).map(item => ({ ...item, source: 'library' }));
    const outOfLibrary = (data.outOfLibrary || []).map(item => ({ ...item, source: 'generated' }));
    const allSuggestions = [...inLibrary, ...outOfLibrary];

    if (allSuggestions.length === 0) {
      container.innerHTML = '<div class="empty-recommendations">没有找到相关标签</div>';
      return;
    }

    // 按置信度排序，同时计算视觉权重
    allSuggestions.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
    
    // 计算每个标签的视觉层级（0-2，2是最重要的）
    const getVisualWeight = (confidence, index) => {
      if (confidence >= 0.8) return 2; // 高相关
      if (confidence >= 0.6) return 1; // 中等相关
      return 0; // 低相关
    };

    container.innerHTML = `
      <div class="rec-header">
        <div class="rec-title">智能推荐</div>
        <div class="rec-actions">
          <button class="rec-btn rec-btn-ghost" id="select-top-btn">选择前3个</button>
          <button class="rec-btn rec-btn-primary" id="add-selected-btn">添加选中</button>
        </div>
      </div>
      <div class="rec-flow">
        ${allSuggestions.map((item, index) => {
          const weight = getVisualWeight(item.confidence, index);
          const isFromLibrary = item.source === 'library';
          
          return `
            <div class="rec-tag" 
                 data-tag="${item.tag}" 
                 data-confidence="${item.confidence}"
                 data-source="${item.source}"
                 data-weight="${weight}">
              <div class="rec-tag-content">
                <span class="rec-tag-name">${item.tag}</span>
                ${isFromLibrary ? '<div class="rec-tag-indicator">✓</div>' : ''}
              </div>
              <div class="rec-tag-relevance" data-confidence="${Math.round((item.confidence || 0) * 100)}"></div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="rec-hint">点击标签选择，✓ 表示来自你的标签库</div>
    `;

    // 绑定交互事件
    this.bindRecommendationEvents(container);
  }

  /**
   * 绑定推荐标签交互事件
   * @param {HTMLElement} container - 推荐容器
   */
  static bindRecommendationEvents(container) {
    // 标签点击选择
    container.querySelectorAll('.rec-tag').forEach(tag => {
      tag.addEventListener('click', () => {
        tag.classList.toggle('selected');
        this.updateRecommendationButtons(container);
      });
    });

    // 选择前3个按钮
    const selectTopBtn = container.querySelector('#select-top-btn');
    if (selectTopBtn) {
      selectTopBtn.addEventListener('click', () => {
        // 清除现有选择
        container.querySelectorAll('.rec-tag.selected').forEach(tag => {
          tag.classList.remove('selected');
        });
        
        // 选择前3个
        const topTags = container.querySelectorAll('.rec-tag');
        for (let i = 0; i < Math.min(3, topTags.length); i++) {
          topTags[i].classList.add('selected');
        }
        
        this.updateRecommendationButtons(container);
      });
    }

    // 添加选中标签按钮
    const addSelectedBtn = container.querySelector('#add-selected-btn');
    if (addSelectedBtn) {
      addSelectedBtn.addEventListener('click', () => {
        const selectedTags = Array.from(container.querySelectorAll('.rec-tag.selected'))
          .map(el => el.dataset.tag);
        if (selectedTags.length > 0) {
          this.handleBatchAddTags(selectedTags);
        } else {
          window.FlomoUI?.Toast?.warning('请先选择要添加的标签');
        }
      });
    }
  }

  /**
   * 更新推荐页面按钮状态
   * @param {HTMLElement} container - 推荐容器
   */
  static updateRecommendationButtons(container) {
    const selectedCount = container.querySelectorAll('.rec-tag.selected').length;
    const addSelectedBtn = container.querySelector('#add-selected-btn');
    
    if (addSelectedBtn) {
      if (selectedCount > 0) {
        addSelectedBtn.textContent = `添加选中 (${selectedCount})`;
        addSelectedBtn.classList.remove('disabled');
      } else {
        addSelectedBtn.textContent = '添加选中';
        addSelectedBtn.classList.add('disabled');
      }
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

  /**
   * 显示AI审计结果
   * @param {Object} audit - 审计结果数据
   */
  static displayAuditResults(audit) {
    const container = document.querySelector('#flomo-duplicate-tags-container');
    if (!container) {
      console.warn('Audit results container not found');
      return;
    }

    if (!audit || typeof audit !== 'object') {
      container.innerHTML = '<p style="color:#666;">AI审计结果为空或格式不正确</p>';
      return;
    }

    // 构建审计结果HTML
    let html = '<div class="flomo-audit-results">';

    // 总体评分
    if (audit.overallScore !== undefined) {
      const scoreColor = audit.overallScore >= 80 ? '#28a745' :
                        audit.overallScore >= 60 ? '#ffc107' : '#dc3545';
      html += `
        <div class="audit-score" style="text-align: center; margin: 20px 0;">
          <h3 style="margin: 0; color: ${scoreColor};">标签体系健康度: ${audit.overallScore}/100</h3>
        </div>
      `;
    }

    // 主要建议
    if (audit.recommendations && Array.isArray(audit.recommendations)) {
      html += '<div class="audit-recommendations"><h4>🎯 主要建议</h4><ul>';
      audit.recommendations.slice(0, 5).forEach(rec => {
        html += `<li style="margin: 8px 0; line-height: 1.4;">${rec}</li>`;
      });
      html += '</ul></div>';
    }

    // 问题标签
    if (audit.problematicTags && Array.isArray(audit.problematicTags)) {
      html += '<div class="audit-problems"><h4>⚠️ 需要关注的标签</h4>';
      audit.problematicTags.slice(0, 10).forEach(tag => {
        html += `<span class="flomo-tag-chip" style="margin: 2px; padding: 2px 6px; background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 12px; font-size: 11px;">${tag}</span>`;
      });
      html += '</div>';
    }

    // 统计信息
    if (audit.stats) {
      html += '<div class="audit-stats" style="margin-top: 15px; font-size: 12px; color: #666;">';
      html += `<p>📊 分析了 ${audit.stats.totalTags || 0} 个标签</p>`;
      if (audit.stats.duplicates) html += `<p>🔄 发现 ${audit.stats.duplicates} 个重复标签</p>`;
      if (audit.stats.lowUsage) html += `<p>📉 ${audit.stats.lowUsage} 个标签使用频率较低</p>`;
      html += '</div>';
    }

    html += '</div>';
    container.innerHTML = html;
  }

  /**
   * 调试选择状态
   */
  static debugSelectionState() {
    console.log('=== 选择状态调试信息 ===');

    // 检查页面类型
    console.log('当前页面类型:', window.FlomoExtensionState?.pageType);
    console.log('UIInjector初始化状态:', window.UIInjector?.isInitialized);

    // 检查页面上的笔记元素
    const allNotes = document.querySelectorAll('.memo.normal, .memo');
    console.log('页面上的笔记总数:', allNotes.length);

    // 检查选择按钮
    const selectors = document.querySelectorAll('.flomo-note-selector');
    console.log('选择按钮数量:', selectors.length);

    // 检查选中状态的元素
    const selectedElements = document.querySelectorAll('.is-selected');
    console.log('带有.is-selected类的元素数量:', selectedElements.length);
    selectedElements.forEach((el, i) => {
      console.log(`选中元素${i+1}:`, el.className, el);
    });

    // 检查SelectionController状态
    if (window.FlomoUI?.SelectionController) {
      console.log('SelectionController已初始化:', window.FlomoUI.SelectionController.isInitialized);
      console.log('SelectionController选中数量:', window.FlomoUI.SelectionController.selectedNotes.size);
      console.log('SelectionController数据:', Array.from(window.FlomoUI.SelectionController.selectedNotes.values()));
    } else {
      console.log('SelectionController不可用');
    }

    // 检查uiInjector状态
    if (window.FlomoScript?.selectedNoteIds) {
      console.log('uiInjector选中数量:', window.FlomoScript.selectedNoteIds.size);
      console.log('uiInjector选中IDs:', Array.from(window.FlomoScript.selectedNoteIds));
    } else {
      console.log('uiInjector选择状态不可用');
    }

    console.log('=== 调试信息结束 ===');
  }

  /**
   * 确保选择按钮存在
   */
  static async ensureSelectionButtons() {
    try {
      // 直接调用UIInjector的方法
      if (window.UIInjector?.injectNoteSelectionCheckboxes) {
        await window.UIInjector.injectNoteSelectionCheckboxes();
        console.log('已手动注入选择按钮');
      } else {
        console.warn('UIInjector不可用，无法注入选择按钮');
      }
    } catch (error) {
      console.error('注入选择按钮失败:', error);
    }
  }

  /**
   * 诊断Chrome扩展环境
   */
  static diagnoseChromeExtensionEnvironment() {
    console.log('=== Chrome扩展环境诊断 ===');
    console.log('typeof chrome:', typeof chrome);
    console.log('chrome对象存在:', typeof chrome !== 'undefined');
    console.log('chrome.runtime存在:', typeof chrome !== 'undefined' && !!chrome.runtime);
    console.log('chrome.runtime.sendMessage存在:', typeof chrome !== 'undefined' && !!chrome.runtime?.sendMessage);
    console.log('扩展ID:', typeof chrome !== 'undefined' ? chrome.runtime?.id : 'N/A');
    console.log('页面URL:', window.location.href);
    console.log('页面域名:', window.location.hostname);
    console.log('文档状态:', document.readyState);
    console.log('=== 诊断完成 ===');
  }

  /**
   * 带超时和Service Worker唤醒的消息发送
   * 避免Service Worker死掉时的无限等待问题
   */
  static async sendMessageWithTimeout(message, timeoutMs = 30000) {
    try {
      // 检查chrome对象和runtime是否可用
      if (typeof chrome === 'undefined' || !chrome.runtime) {
        throw new Error('Chrome扩展API不可用，可能是扩展未正确加载或权限不足');
      }

      // 先尝试唤醒Service Worker
      await this.wakeUpServiceWorker();

      // 使用Promise.race来实现超时
      const response = await Promise.race([
        chrome.runtime.sendMessage(message),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('消息发送超时')), timeoutMs)
        )
      ]);

      return response;

    } catch (error) {
      // 如果是超时错误，提供友好的错误信息
      if (error.message.includes('超时')) {
        throw new Error(`AI分析服务超时，请检查网络连接或稍后重试`);
      }
      
      // 如果是Service Worker相关错误
      if (error.message.includes('Extension context invalidated') || 
          error.message.includes('Receiving end does not exist')) {
        throw new Error('扩展服务未响应，请刷新页面后重试');
      }
      
      throw error;
    }
  }

  /**
   * 唤醒Service Worker
   */
  static async wakeUpServiceWorker() {
    try {
      // 发送一个简单的ping消息来唤醒Service Worker
      await Promise.race([
        chrome.runtime.sendMessage({ type: 'PING' }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Service Worker唤醒超时')), 3000)
        )
      ]);
    } catch (error) {
      // 唤醒失败不应该阻止后续操作，只是警告
    }
  }

  /**
   * 统一的Toast显示方法（带多重回退）
   */
  static showToast(message, type = 'info', duration = 3000) {
    console.log(`[UIController] 显示Toast: ${message} (${type})`);

    try {
      // 方式1：使用 window.FlomoUI.Toast
      if (window.FlomoUI?.Toast?.show) {
        window.FlomoUI.Toast.show(message, type, duration);
        return;
      }

      // 方式2：使用 window.FlomoUI.Toast 的其他方法
      if (window.FlomoUI?.Toast) {
        const toastMethod = window.FlomoUI.Toast[type];
        if (typeof toastMethod === 'function') {
          toastMethod(message);
          return;
        }
      }

      // 方式3：使用 ErrorHandler.showToast
      if (typeof ErrorHandler !== 'undefined' && ErrorHandler.showToast) {
        ErrorHandler.showToast(message, type, duration);
        return;
      }

      // 方式4：使用 UIInjector.showToast
      if (window.UIInjector?.showToast) {
        window.UIInjector.showToast(message, type, duration);
        return;
      }

      // 方式5：简单的alert作为最后回退
      console.warn('[UIController] 所有Toast方法都不可用，使用alert');
      alert(`${type.toUpperCase()}: ${message}`);

    } catch (error) {
      console.error('[UIController] Toast显示失败:', error);
      // 最后的回退
      console.log(`[Toast回退] ${type}: ${message}`);
    }
  }
};
