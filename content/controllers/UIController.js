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

      // 初始化极简标签库
      await this.initializeMinimalTagLibrary();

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
   * 初始化极简标签库
   */
  static async initializeMinimalTagLibrary() {
    try {
      console.log('[UIController] 初始化极简标签库');

      if (window.minimalTagManager) {
        await window.minimalTagManager.initialize();
        console.log('[UIController] 极简标签库初始化完成');
      } else {
        console.warn('[UIController] 极简标签库管理器未找到');
      }
    } catch (error) {
      console.error('[UIController] 极简标签库初始化失败:', error);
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

      this.components.panel.addEventListener('dedupe:analyze-v2', (e) => {
        const mode = e.detail?.mode || 'fast';
        console.log('[UIController] 接收到分析事件，detail:', e.detail, '解析的模式:', mode);
        this.handleAnalyzeTagsV2(mode);
      });

      // 监听批量操作相关事件
      this.components.panel.addEventListener('batch:select-all', () => {
        this.handleSelectAllNotes();
      });

      this.components.panel.addEventListener('batch:clear-selection', () => {
        this.handleClearSelection();
      });

      this.components.panel.addEventListener('batch:select-untagged', () => {
        this.handleSelectUntaggedNotes();
      });

      this.components.panel.addEventListener('batch:invert-selection', () => {
        this.handleInvertSelection();
      });

      this.components.panel.addEventListener('batch:add-tags', (e) => {
        this.handleBatchAddTags(e.detail.tags);
      });
    }

    // 监听标签插入完成事件
    document.addEventListener('flomo:tag-insertion-complete', () => {
      this.handleTagInsertionComplete();
    });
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

    // 移除循环调用 - SelectionController 不需要被通知自己的变化
    // 这里只处理UI更新，不再调用 SelectionController.updateSelection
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
   * 处理获取推荐 - 极致健壮版本
   * 需求1：从现有标签库匹配3个最符合的标签
   * 需求2：AI生成3个不在标签库中的新标签
   */
  static async handleGetRecommendations(forceRefresh = false) {
    let selectedNotes = [];

    try {
      // 获取选中的笔记
      selectedNotes = this.getSelectedNotes();
      if (selectedNotes.length === 0) {
        window.FlomoUI?.Toast?.warning('请先选择要分析的笔记');
        return;
      }

      // 显示智能加载状态
      this.showIntelligentLoadingState(selectedNotes.length);

      // 获取现有标签库
      const existingTags = await this.getExistingTagsRobust();

      // 🚀 使用极致健壮的通信系统 - AI操作需要更长超时
      console.log('[UIController] 开始AI推荐分析...');
      const response = await this.sendMessageWithTimeout({
        type: 'GET_TAG_RECOMMENDATIONS',
        data: {
          notes: selectedNotes,
          existingTags,
          options: this.normalizeRecommendationOptions({
            confidenceThreshold: this.getConfidenceThreshold() || 0.7,
            focusRange: this.getFocusRange() || 70,
            forceRefresh,
            maxSuggestions: 6
          })
        }
      }, 45000); // 更长的超时时间

      if (response?.success) {
        this.displayRecommendations(response.data);

        // 智能反馈消息
        const message = response.data.fallback
          ? '💡 已启用本地推荐模式'
          : '✨ AI分析标签推荐成功';
        window.FlomoUI?.Toast?.success(message);
      } else {
        throw new Error(response?.error || 'AI推荐失败');
      }

    } catch (error) {
      console.error('[UIController] 获取推荐失败:', error);

      // 🎯 智能错误处理和用户引导
      this.handleRecommendationError(error, selectedNotes.length);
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
   * 🔄 优化的标签库获取 - 直接从标签库获取，避免DOM扫描
   */
  static async getExistingTagsRobust() {
    const fallbackTags = ['工作', '学习', '思考', '生活', '想法'];

    try {
      // 优先方案：直接从标签库获取（性能最优）
      try {
        const response = await this.sendMessageWithTimeout({
          type: 'GET_TAG_LIBRARY'
        }, 8000);

        // 兼容标准响应封装 { success, data }
        const library = response && typeof response === 'object' && 'data' in response ? response.data : response;
        if (library?.tags && Array.isArray(library.tags) && library.tags.length > 0) {
          const tagNames = library.tags.map(tag => tag.name || tag).filter(Boolean);
          console.log('[UIController] 从标签库获取标签:', tagNames.length, '个');
          return tagNames;
        }
      } catch (error) {
        console.warn('[UIController] 标签库获取失败，尝试备用方案:', error.message);
      }

      // 备用方案1：尝试GET_USER_TAGS接口
      try {
        const response2 = await this.sendMessageWithTimeout({ type: 'GET_USER_TAGS' }, 6000);
        // 兼容标准响应封装 { success, data }
        const userTags = response2 && typeof response2 === 'object' && 'data' in response2 ? response2.data : response2;
        if (Array.isArray(userTags) && userTags.length > 0) {
          console.log('[UIController] 从用户标签接口获取:', userTags.length, '个标签');
          return userTags;
        }
      } catch (error) {
        console.warn('[UIController] 用户标签接口失败:', error.message);
      }

      // 备用方案2：仅在必要时使用DOM扫描（避免性能损耗）
      console.warn('[UIController] 标签库和接口都失败，使用DOM扫描作为最后手段');
      const domTags = window.FlomoDOM?.TagExtractor?.extractAllUserTags();
      if (Array.isArray(domTags) && domTags.length > 0) {
        console.log('[UIController] DOM扫描获取标签:', domTags.length, '个');
        return domTags;
      }

      console.warn('[UIController] 所有方式都失败，使用预设标签');
      return fallbackTags;

    } catch (error) {
      console.error('[UIController] 标签库获取彻底失败:', error);
      return fallbackTags;
    }
  }

  /**
   * 🎨 智能加载状态展示 - 优化版
   */
  static showIntelligentLoadingState(noteCount) {
    const messages = [
      `🤖 AI正在分析 ${noteCount} 条笔记...`,
      '🧠 理解内容语义中...',
      '🔍 搜索最佳标签匹配...',
      '✨ 生成智能推荐...'
    ];

    // 存储toast引用，用于主动清理
    let activeToasts = [];

    const showMessage = (index) => {
      if (index >= messages.length) return;

      // 显示当前消息，使用更长的持续时间以实现重叠效果
      const toast = window.FlomoUI?.Toast?.info(messages[index], 2800);
      if (toast) {
        activeToasts.push(toast);
      }

      // 计划下一条消息
      if (index + 1 < messages.length) {
        setTimeout(() => showMessage(index + 1), 1000);
      }
    };

    showMessage(0);

    // 返回清理函数，供外部在需要时调用
    return () => {
      activeToasts.forEach(toast => {
        if (toast && typeof toast.remove === 'function') {
          toast.remove();
        } else if (toast && toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      });
      activeToasts = [];
    };
  }

  /**
   * 🎨 显示AI审计智能加载状态
   */
  static showAuditIntelligentLoadingState() {
    const messages = [
      '🔍 AI正在扫描你的标签体系...',
      '🧠 深度分析标签语义关系...',
      '📊 评估标签使用模式...',
      '🎯 识别优化机会...',
      '✨ 生成专业审计报告...'
    ];

    // 存储toast引用，用于主动清理
    let activeAuditToasts = [];

    const showMessage = (index) => {
      if (index >= messages.length) return;

      // 只有最后一条消息（生成专业审计报告）持久显示，其他消息正常消失
      const isLastMessage = index === messages.length - 1;
      const duration = isLastMessage ? 0 : 3000; // 最后一条持久显示，其他3秒消失

      const toast = window.FlomoUI?.Toast?.info(messages[index], duration);
      if (toast && isLastMessage) {
        // 只有最后一条消息需要手动清理，所以只存储最后一条
        activeAuditToasts.push(toast);
      }

      // 计划下一条消息
      if (index + 1 < messages.length) {
        setTimeout(() => showMessage(index + 1), 1200);
      }
    };

    // 开始显示消息序列
    showMessage(0);

    // 返回清理函数，供外部在需要时调用
    return () => {
      activeAuditToasts.forEach(toast => {
        if (toast && typeof toast.remove === 'function') {
          toast.remove();
        } else if (toast && toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      });
      activeAuditToasts = [];
    };
  }

  /**
   * 🛠️ 智能错误处理和用户引导
   */
  static handleRecommendationError(error, noteCount) {
    console.error('[UIController] 推荐错误详情:', {
      error: error.message,
      noteCount,
      timestamp: new Date().toISOString()
    });

    // 根据错误类型提供不同的用户指导
    if (error.message.includes('本地推荐模式')) {
      window.FlomoUI?.Toast?.success('💡 已启用本地推荐模式，基于您的历史标签');
    } else if (error.message.includes('不可用') || error.message.includes('超时')) {
      window.FlomoUI?.Toast?.warning('🔄 AI服务繁忙，正在为您启用备用方案...');

      // 3秒后尝试本地推荐
      setTimeout(async () => {
        try {
          const localResponse = this.generateLocalRecommendations();
          this.displayRecommendations(localResponse.data);
          window.FlomoUI?.Toast?.success('💡 已启用本地智能推荐');
        } catch (localError) {
          window.FlomoUI?.Toast?.error('推荐功能暂时不可用，请稍后重试');
        }
      }, 3000);
    } else {
      window.FlomoUI?.Toast?.error(`推荐失败: ${error.message}`);
    }
  }

  /**
   * 处理管理标签库
   */
  static handleManageTagLib() {
    console.log('[UIController] handleManageTagLib called');

    // 优先使用新的极简标签库
    if (window.minimalTagManager) {
      console.log('[UIController] 使用极简标签库');
      window.minimalTagManager.show();
      return;
    }

    // 如果极简标签库不可用，尝试使用原始实现
    if (window.FlomoTagLibModal?.openModal) {
      console.log('[UIController] 使用uiInjector原始实现');
      window.FlomoTagLibModal.openModal();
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
   * 处理AI审计（重构版）
   */
  static async handleAuditTags() {
    console.log('[UIController] handleAuditTags 方法被调用（重构版）');

    try {
      // 🎨 显示智能加载状态
      const clearAuditToasts = this.showAuditIntelligentLoadingState();
      console.log('[UIController] 开始AI标签健康度分析流程');

      // 🔧 优先使用标签库数据（最准确的数据源）
      let tags = [];
      let tagCounts = [];

      // 方式1：使用标签库数据（推荐）
      try {
        if (window.tagLibManager?.library?.tags) {
          const libraryTags = window.tagLibManager.library.tags;
          tags = libraryTags.map(tag => tag.name);
          tagCounts = libraryTags.map(tag => ({
            name: tag.name,
            count: tag.count || 0
          }));
          console.log('[UIController] 标签库获取标签:', tags.length, '个');
          if (tags.length > 0) {
            console.log('[UIController] 标签库获取的标签:', tags.slice(0, 5));
          }
        }
      } catch (error) {
        console.warn('[UIController] 标签库获取标签失败:', error);
      }

      // 方式2：备用DOMManager
      if (tags.length === 0) {
        try {
          tags = window.DOMManager?.extractAllUserTags() || [];
          tagCounts = window.DOMManager?.extractAllUserTagsWithCount() || [];
          console.log('[UIController] DOMManager备用获取标签:', tags.length, '个');
        } catch (error) {
          console.warn('[UIController] DOMManager获取标签失败:', error);
        }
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

      // 🔧 智能标签数量控制
      let analysisOptions = {
        topN: Math.min(tags.length, 80), // 🔧 减少分析数量，提高成功率
        maxTokens: 4000, // 🔧 增加token数量
        temperature: 0.2, // 🔧 降低温度，提高一致性
        maxTagsPerBatch: 100 // 🔧 控制批处理大小
      };

      // 🔧 根据标签数量调整策略
      if (tags.length > 200) {
        analysisOptions.topN = 60;
        analysisOptions.maxTagsPerBatch = 80;
        window.FlomoUI?.Toast?.info('📊 标签数量较多，将采用分批分析策略', 3000);
      } else if (tags.length > 100) {
        analysisOptions.topN = 70;
        analysisOptions.maxTagsPerBatch = 90;
      }

      // 调用后端AI审计服务 - 使用更长的超时保护
      const response = await this.sendMessageWithTimeout({
        type: 'ANALYZE_TAG_SYSTEM',
        data: {
          tags,
          tagStats: tagCounts,
          options: analysisOptions
        }
      }, 120000); // 🔧 增加到120秒超时，给AI更多处理时间

      if (response && response.success !== false) {
        // 提取实际的审计数据 - 支持新旧格式
        const auditData = response.data || response;
        console.log('[UIController] 即将调用 displayAuditResults，数据:', auditData);
        this.displayAuditResults(auditData);

        // 🧹 清理智能加载状态Toast（只清理最后一条持久显示的Toast）
        if (typeof clearAuditToasts === 'function') {
          clearAuditToasts();
        }

        // 备用方案：手动移除"生成专业审计报告"的持久Toast
        document.querySelectorAll('.flomo-toast').forEach(toast => {
          if (toast.textContent?.includes('生成专业审计报告')) {
            toast.remove();
          }
        });

        // 稍微延迟显示成功提示，确保进度Toast已被清理
        setTimeout(() => {
          window.FlomoUI?.Toast?.success('AI审计完成 ✨', 3000);
        }, 300);
      } else {
        // 处理API频率限制等业务错误
        const errorMsg = response?.error || 'AI审计失败';

        // 🔧 增强错误处理和用户提示
        if (errorMsg.includes('超时') || errorMsg.includes('timeout')) {
          window.FlomoUI?.Toast?.warning('⏰ AI分析超时，建议减少标签数量或稍后重试', 6000);
        } else if (errorMsg.includes('频繁') || errorMsg.includes('rate limit')) {
          window.FlomoUI?.Toast?.warning('🚦 AI服务繁忙，请稍后再试', 4000);
        } else if (errorMsg.includes('网络') || errorMsg.includes('network')) {
          window.FlomoUI?.Toast?.warning('🌐 网络连接问题，请检查网络设置', 5000);
        } else {
          window.FlomoUI?.Toast?.error(`❌ AI审计失败: ${errorMsg}`, 5000);
        }

        throw new Error(errorMsg);
      }
    } catch (error) {
      // 🧹 清理智能加载状态Toast（只清理最后一条持久显示的Toast）
      if (typeof clearAuditToasts === 'function') {
        clearAuditToasts();
      }

      // 备用方案：手动移除"生成专业审计报告"的持久Toast
      document.querySelectorAll('.flomo-toast').forEach(toast => {
        if (toast.textContent?.includes('生成专业审计报告')) {
          toast.remove();
        }
      });

      console.error('AI审计失败:', error);

      // 延迟显示错误提示，确保进度toast已被清理
      setTimeout(() => {
        window.FlomoUI?.Toast?.error('AI审计失败: ' + error.message, 5000);
      }, 200);
    }
  }

  /**
   * 处理分析标签（旧）
   */
  static async handleAnalyzeTags() {
    try {
      // 🎯 开始分析提示
      window.FlomoUI?.Toast?.info('🔍 开始分析标签...', 4000);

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
        window.FlomoUI?.Toast?.warning('⚠️ 未找到任何标签，请确保页面已加载完成', 6000);
        return;
      }

      // 渐进式延迟
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 🎯 AI分析阶段提示（延长显示时间）
      window.FlomoUI?.Toast?.info(`🤖 AI正在分析${tags.length}个标签...`, 8000);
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

        // 🎯 成功完成提示（延长显示时间）
        const clusterCount = response.data.clusters?.length || 0;
        setTimeout(() => {
          if (clusterCount > 0) {
            window.FlomoUI?.Toast?.success(`🎉 分析完成，发现${clusterCount}个相似标签组`, 6000);
          } else {
            window.FlomoUI?.Toast?.success('✅ 分析完成，标签体系良好', 5000);
          }
        }, 200);
      } else {
        throw new Error(response.error || '分析失败');
      }
    } catch (error) {

      console.error('分析标签失败:', error);

      // 🎯 错误分类处理（延长显示时间）
      let errorMsg = '';
      const errorMessage = error.message || '';

      if (errorMessage.includes('网络') || errorMessage.includes('timeout') || errorMessage.includes('fetch')) {
        errorMsg = '🌐 网络连接失败，请检查网络设置';
      } else if (errorMessage.includes('API') || errorMessage.includes('密钥') || errorMessage.includes('key')) {
        errorMsg = '🔑 请检查OpenAI API配置';
      } else {
        errorMsg = `❌ 分析标签失败: ${errorMessage}`;
      }

      window.FlomoUI?.Toast?.error(errorMsg, 8000);
    }
  }

  /**
   * 重复标签检测（重构版）
   */
  static async handleDetectDuplicateTags(options = {}) {
    try {
      console.log('[UIController] 开始重复标签检测');

      // 显示加载状态
      window.FlomoUI?.Toast?.info('🔍 正在检测重复标签...');

      // 获取标签数据
      let tags = [];
      if (window.tagLibManager?.library?.tags) {
        tags = window.tagLibManager.library.tags.map(tag => tag.name);
        console.log(`[UIController] 使用标签库数据: ${tags.length} 个标签`);
      } else if (window.DOMManager?.extractAllUserTags) {
        tags = window.DOMManager.extractAllUserTags() || [];
        console.log(`[UIController] 使用DOM提取数据: ${tags.length} 个标签`);
      }

      if (tags.length === 0) {
        window.FlomoUI?.Toast?.warning('未找到任何标签');
        return;
      }

      if (tags.length < 2) {
        window.FlomoUI?.Toast?.info('标签数量太少，无需检测重复');
        return;
      }

      // 调用后端重复检测API
      const response = await this.sendMessageWithTimeout({
        type: 'DETECT_DUPLICATE_TAGS',
        data: {
          tags,
          options: {
            threshold: options.threshold || 0.8,
            topN: Math.min(tags.length, 100)
          }
        }
      }, 60000);

      if (response?.success && response?.data) {
        const result = response.data;
        console.log('[UIController] 重复标签检测完成:', result);

        // 显示结果
        this.displayDuplicateDetectionResults(result);

        window.FlomoUI?.Toast?.success(`✅ 检测完成！发现 ${result.duplicateGroups?.length || 0} 组重复标签`);
      } else {
        throw new Error(response?.error || '重复标签检测失败');
      }

    } catch (error) {
      console.error('[UIController] 重复标签检测失败:', error);
      window.FlomoUI?.Toast?.error(`❌ 检测失败: ${error.message}`);
    }
  }

  /**
   * 显示重复标签检测结果
   */
  static displayDuplicateDetectionResults(result) {
    try {
      const { duplicateGroups, healthScore, summary } = result;

      // 构建结果HTML
      let html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6;">
          <div style="margin-bottom: 20px; text-align: center;">
            <h3 style="margin: 0 0 10px 0; color: #333;">标签健康度评分</h3>
            <div style="font-size: 36px; font-weight: bold; color: ${this.getHealthScoreColor(healthScore)};">
              ${healthScore}/100
            </div>
            <div style="font-size: 14px; color: #666; margin-top: 5px;">
              ${this.getHealthScoreText(healthScore)}
            </div>
          </div>

          <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
            <h4 style="margin: 0 0 10px 0; color: #333;">检测摘要</h4>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; font-size: 14px;">
              <div>总标签数: <strong>${summary.totalTags}</strong></div>
              <div>重复组数: <strong>${summary.duplicateGroups || 0}</strong></div>
              <div>重复标签: <strong>${summary.duplicateTags || 0}</strong></div>
              <div>清洁标签: <strong>${summary.cleanTags || summary.totalTags}</strong></div>
            </div>
          </div>
      `;

      if (duplicateGroups && duplicateGroups.length > 0) {
        html += `
          <div>
            <h4 style="margin: 0 0 15px 0; color: #333;">重复标签组 (${duplicateGroups.length}组)</h4>
        `;

        duplicateGroups.forEach((group, index) => {
          const confidencePercent = Math.round((group.confidence || 0) * 100);
          html += `
            <div style="
              border: 1px solid #e1e5e9;
              border-radius: 8px;
              padding: 15px;
              margin-bottom: 12px;
              background: white;
            ">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <span style="font-weight: bold; color: #333;">#${index + 1}</span>
                <div style="display: flex; gap: 10px; font-size: 12px;">
                  <span style="
                    background: ${this.getConfidenceColor(group.confidence)};
                    color: white;
                    padding: 2px 8px;
                    border-radius: 12px;
                  ">置信度: ${confidencePercent}%</span>
                  <span style="
                    background: #6c757d;
                    color: white;
                    padding: 2px 8px;
                    border-radius: 12px;
                  ">${this.getDuplicateTypeText(group.type)}</span>
                </div>
              </div>

              <div style="margin-bottom: 8px;">
                <strong style="color: #30CF79;">建议保留:</strong>
                <span style="
                  background: #f0fdf4;
                  color: #166534;
                  padding: 2px 8px;
                  border-radius: 4px;
                  font-family: monospace;
                  border: 1px solid #30CF79;
                ">${group.primaryTag}</span>
              </div>

              <div style="margin-bottom: 8px;">
                <strong style="color: #dc3545;">重复标签:</strong>
                ${(group.duplicates || []).map(tag => `
                  <span style="
                    background: #f8d7da;
                    color: #721c24;
                    padding: 2px 8px;
                    border-radius: 4px;
                    font-family: monospace;
                    margin-right: 5px;
                  ">${tag}</span>
                `).join('')}
              </div>

              <div style="font-size: 14px; color: #666; margin-bottom: 8px;">
                <strong>原因:</strong> ${group.reason || '未知'}
              </div>

              <div style="
                background: ${this.getActionColor(group.action)};
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
                display: inline-block;
              ">
                ${group.action || '人工审核'}
              </div>
            </div>
          `;
        });

        html += `</div>`;
      } else {
        html += `
          <div style="
            text-align: center;
            padding: 40px;
            background: #d4edda;
            border-radius: 8px;
            color: #155724;
          ">
            <div style="font-size: 48px; margin-bottom: 10px;">🎉</div>
            <h4 style="margin: 0;">未发现重复标签</h4>
            <p style="margin: 5px 0 0 0;">您的标签体系很健康！</p>
          </div>
        `;
      }

      html += `</div>`;

      // 显示结果
      if (window.FlomoUI?.Modal) {
        window.FlomoUI.Modal.show({
          title: '重复标签检测结果',
          content: html,
          size: 'large'
        });
      } else {
        console.log('[UIController] 重复标签检测结果HTML:', html);
        // 如果没有Modal，可以考虑其他显示方式
        alert('重复标签检测完成，请查看控制台输出');
      }

    } catch (error) {
      console.error('[UIController] 显示检测结果失败:', error);
    }
  }

  /**
   * 获取健康度评分颜色
   */
  static getHealthScoreColor(score) {
    if (score >= 90) return '#30CF79';  // 指定的绿色
    if (score >= 80) return '#A3E3C4';  // 稍浅的绿色
    if (score >= 70) return '#ffc107';  // 黄色
    if (score >= 60) return '#fd7e14';  // 橙色
    return '#dc3545';                   // 红色
  }

  /**
   * 获取健康度评分文本
   */
  static getHealthScoreText(score) {
    if (score >= 90) return '优秀 - 标签体系非常健康';
    if (score >= 80) return '良好 - 有少量优化空间';
    if (score >= 70) return '一般 - 存在一些问题';
    if (score >= 60) return '较差 - 需要整理';
    return '混乱 - 急需重构';
  }

  /**
   * 获取置信度颜色
   */
  static getConfidenceColor(confidence) {
    const conf = confidence || 0;
    if (conf >= 0.9) return '#30CF79';  // 指定的绿色
    if (conf >= 0.8) return '#A3E3C4';  // 稍浅的绿色
    if (conf >= 0.7) return '#ffc107';  // 黄色
    return '#dc3545';                   // 红色
  }

  /**
   * 获取操作颜色
   */
  static getActionColor(action) {
    if (action === '立即合并') return '#dc3545';
    if (action === '建议合并') return '#ffc107';
    return '#6c757d';
  }

  /**
   * 获取重复类型文本
   */
  static getDuplicateTypeText(type) {
    const typeMap = {
      'exact': '完全重复',
      'semantic': '语义重复',
      'variant': '拼写变体'
    };
    return typeMap[type] || '未知类型';
  }

  /**
   * 🔧 处理分析标签（增强版）
   * @param {string} mode - 分析模式 ('fast' | 'precise')
   */
  static async handleAnalyzeTagsV2(mode = 'fast') {
    try {
      // 🎯 阶段1：开始分析
      const modeText = mode === 'fast' ? '快速' : '精确';
      window.FlomoUI?.Toast?.info(`🚀 开始分析标签...`, 4000);

      // 渐进式延迟，让用户看到开始提示
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 🎯 阶段2：数据提取
      window.FlomoUI?.Toast?.info(`📊 正在提取标签数据...`, 5000);

      let tags = [];
      let extractionMethod = '';

      // 优先使用标签库数据
      if (window.tagLibManager?.library?.tags) {
        tags = window.tagLibManager.library.tags.map(tag => tag.name);
        extractionMethod = 'tagLibManager (标签库)';
        console.log(`[UIController] 使用标签库数据: ${tags.length} 个标签`);
      }

      // 如果标签库没有数据，才使用DOM提取
      if (tags.length === 0 && window.FlomoDOM?.TagExtractor?.extractAllUserTags) {
        tags = window.FlomoDOM.TagExtractor.extractAllUserTags() || [];
        extractionMethod = 'FlomoDOM.TagExtractor (备用)';
        console.log(`[UIController] 标签库无数据，使用DOM提取: ${tags.length} 个标签`);
      }

      // 最后备用方案
      if (tags.length === 0 && window.DOMManager?.extractAllUserTags) {
        tags = window.DOMManager.extractAllUserTags() || [];
        extractionMethod = 'DOMManager (最后备用)';
        console.log(`[UIController] 使用DOMManager备用方案: ${tags.length} 个标签`);
      }

      if (tags.length === 0) {
        window.FlomoUI?.Toast?.warning('⚠️ 未找到任何标签，请确保页面已加载完成', 6000);
        return;
      }

      // 渐进式延迟
      await new Promise(resolve => setTimeout(resolve, 1200));

      // 🎯 阶段3：数据预处理
      window.FlomoUI?.Toast?.info(`🔧 预处理${tags.length}个标签...`, 6000);

      console.log(`[UIController] 最终使用 ${extractionMethod} 提取的 ${tags.length} 个标签进行分析`);

      // 🔧 显示前几个标签作为验证
      console.log(`[UIController] 标签样本:`, tags.slice(0, 5));

      // 🔧 检查是否有重复标签
      const uniqueTags = [...new Set(tags)];
      if (uniqueTags.length !== tags.length) {
        console.warn(`[UIController] 发现重复标签: 原始${tags.length}个，去重后${uniqueTags.length}个`);
        window.FlomoUI?.Toast?.info(`🔄 去除${tags.length - uniqueTags.length}个重复标签`, 4000);
        tags = uniqueTags;
        // 渐进式延迟
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      // 🔧 显示所有标签用于调试（如果数量不多）
      if (tags.length <= 100) {
        console.log(`[UIController] 所有标签列表:`, tags.sort());
      }

      console.log(`[UIController] 分析标签V2 - 模式: ${mode}, 数量: ${tags.length}`);

      // 渐进式延迟
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 🎯 阶段4：AI分析开始（最长显示时间，因为AI分析耗时最长）
      window.FlomoUI?.Toast?.info(`🤖 AI正在分析标签关联性...`, 8000);

      // 🔧 使用增强的配置参数
      const options = {
        topN: 120,
        threshold: mode === 'fast' ? 0.85 : 0.6, // 精确模式使用更低阈值，让更多标签对进入AI验证
        mode: mode
      };

      // 使用超时保护的消息发送
      const timeoutMs = mode === 'precise' ? 60000 : 30000; // 精确模式需要更长时间
      const response = await this.sendMessageWithTimeout({
        type: 'ANALYZE_TAGS_V2',
        data: { tags, options }
      }, timeoutMs);

      if (response.success) {

        // 🎯 阶段5：生成聚类结果
        window.FlomoUI?.Toast?.info(`📋 生成相似标签聚类...`, 3000);

        // 渐进式延迟，让用户看到生成提示
        await new Promise(resolve => setTimeout(resolve, 1500));

        // 确保数据包含KPI所需的完整信息
        const analysisData = {
          ...response.data,
          tags: tags,
          mode: mode,
          healthInfo: response.data.healthInfo || response.data.health || { score: Math.max(0, 100 - (response.data.clusters?.length || 0) * 2) }
        };
        this.displayAnalysisResults(analysisData);

        // 🎯 阶段6：显示完成提示（延长显示时间，让用户充分看到结果）
        const clusterCount = response.data.clusters?.length || 0;
        const duplicateCount = response.data.duplicateGroups?.length || 0;

        setTimeout(() => {
          if (clusterCount > 0 || duplicateCount > 0) {
            const parts = [];
            if (clusterCount > 0) parts.push(`${clusterCount}个相似标签组`);
            if (duplicateCount > 0) parts.push(`${duplicateCount}个重复标签`);
            const successMsg = `🎉 分析完成，发现${parts.join('和')}`;
            window.FlomoUI?.Toast?.success(successMsg, 6000);
          } else {
            window.FlomoUI?.Toast?.success(`✅ ${modeText}分析完成，标签体系良好`, 5000);
          }
        }, 200);
      } else {
        throw new Error(response.error || '分析失败');
      }
    } catch (error) {

      console.error(`[UIController] 分析标签V2失败 (${mode}):`, error);

      // 🎯 错误分类处理（延长显示时间，让用户有足够时间阅读错误信息）
      let errorMsg = '';
      const errorMessage = error.message || '';

      if (errorMessage.includes('网络') || errorMessage.includes('timeout') || errorMessage.includes('fetch')) {
        errorMsg = '🌐 网络连接失败，请检查网络设置';
      } else if (errorMessage.includes('API') || errorMessage.includes('密钥') || errorMessage.includes('key')) {
        errorMsg = '🔑 请检查OpenAI API配置';
      } else if (errorMessage.includes('quota') || errorMessage.includes('limit')) {
        errorMsg = '💳 API配额不足，请检查账户余额';
      } else if (errorMessage.includes('model') || errorMessage.includes('模型')) {
        errorMsg = '🤖 AI模型访问失败，请稍后重试';
      } else {
        errorMsg = `❌ ${modeText}分析失败: ${errorMessage}`;
      }

      window.FlomoUI?.Toast?.error(errorMsg, 8000);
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
   * 处理选择无标签笔记
   */
  static handleSelectUntaggedNotes() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.selectUntaggedNotes();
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

      // 🔧 只有5个以上笔记才显示进度条
      const shouldShowProgress = selectedNotes.length >= 5;

      if (shouldShowProgress) {
        window.FlomoUI?.ProgressIndicator?.show(
          '批量添加标签...',
          `目标标签: ${tags.join('、')}；笔记数: ${selectedNotes.length}`
        );
      }

      const noteElements = selectedNotes.map(note => note.element).filter(Boolean);
      const result = await window.FlomoDOM?.BatchProcessor?.batchAddTags(noteElements, tags);

      // 根据是否显示进度条来决定反馈方式
      if (shouldShowProgress) {
        // 有进度条的情况：使用进度指示器显示结果
        if (result.success.length > 0) {
          window.FlomoUI?.ProgressIndicator?.showSuccess(
            `完成：成功 ${result.success.length}，失败 ${result.failed.length}`,
            2000
          );
        } else {
          window.FlomoUI?.ProgressIndicator?.showError(
            `失败：所有 ${result.failed.length} 个笔记都未能添加标签`,
            3000
          );
        }
      } else {
        // 无进度条的情况：使用Toast显示结果
        if (result.success.length > 0) {
          // 🔧 根据调用来源显示不同的消息
          const isFromAI = this._isFromAIRecommendation;
          if (isFromAI) {
            window.FlomoUI?.Toast?.success('✨ 标签添加成功');
          } else {
            window.FlomoUI?.Toast?.success(
              `批量添加完成：成功 ${result.success.length}，失败 ${result.failed.length}`
            );
          }
        } else {
          window.FlomoUI?.Toast?.error(
            `批量添加失败：所有 ${result.failed.length} 个笔记都未能添加标签`
          );
        }
      }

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

      // 完成后清除选择状态（正常的交互逻辑）
      if (window.FlomoUI?.SelectionController) {
        window.FlomoUI.SelectionController.clearSelection();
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
   * 获取置信度阈值（保持向后兼容）
   * @returns {number} 置信度阈值 (0-1)
   */
  static getConfidenceThreshold() {
    const slider = this.components.panel?.querySelector('#confidence-slider');
    return slider ? parseInt(slider.value) / 100 : 0.7;
  }

  /**
   * 获取焦点范围值
   * @returns {number} 焦点范围值 (0-100)
   */
  static getFocusRange() {
    // 查找实际的焦点范围控件
    const possibleSelectors = [
      '#focus-range-slider',
      '#focusRange',
      '.focus-range-slider',
      'input[type="range"][name="focusRange"]',
      '#confidence-slider' // 向后兼容
    ];

    for (const selector of possibleSelectors) {
      const element = this.components.panel?.querySelector(selector);
      if (element && element.value !== undefined) {
        const value = parseInt(element.value);
        console.log(`[UIController] 找到焦点范围控件: ${selector}, 值: ${value}`);
        return value;
      }
    }

    console.warn('[UIController] 未找到焦点范围控件，使用默认值70');
    return 70;
  }

  /**
   * 获取当前焦点模式
   * @returns {string} 焦点模式: 'focus' | 'balanced' | 'detail'
   */
  static getFocusMode() {
    const range = this.getFocusRange();
    if (typeof window.FocusRangeEngine !== 'undefined') {
      return window.FocusRangeEngine.getFocusMode(range);
    }
    // 降级处理
    if (range <= 30) return 'focus';
    if (range <= 70) return 'balanced';
    return 'detail';
  }

  /**
   * 基于笔记内容智能推荐焦点范围
   * @param {string} noteContent - 笔记内容
   * @returns {object} 推荐结果 { range: number, reason: string }
   */
  static getSmartRecommendedRange(noteContent) {
    if (typeof window.FocusRangeEngine !== 'undefined') {
      return window.FocusRangeEngine.getRecommendedRange(noteContent.length);
    }

    // 降级处理：基本的长度分析
    const length = noteContent.length;
    if (length > 200) {
      return { range: 30, reason: '长文本建议使用聚焦模式' };
    } else if (length >= 50) {
      return { range: 50, reason: '中等长度文本建议使用平衡模式' };
    } else {
      return { range: 80, reason: '短文本建议使用细节模式' };
    }
  }

  /**
   * 更新焦点范围UI显示
   * @param {number} rangeValue - 焦点范围值 (0-100)
   */
  static updateFocusRangeUI(rangeValue) {
    // 保持现有的直方图更新逻辑
    if (window.FlomoUI?.PanelView?.updateThresholdUI) {
      window.FlomoUI.PanelView.updateThresholdUI(rangeValue);
    }

    // 更新焦点模式显示
    this.updateFocusModeDisplay(rangeValue);
  }

  /**
   * 更新焦点模式显示
   * @param {number} rangeValue - 焦点范围值 (0-100)
   */
  static updateFocusModeDisplay(rangeValue) {
    const modeIndicator = this.components.panel?.querySelector('#focus-mode-indicator');
    if (modeIndicator) {
      const mode = this.getFocusMode();
      const modeText = this.getFocusModeDescription(rangeValue);

      modeIndicator.textContent = modeText;
      modeIndicator.className = `focus-mode-indicator ${mode}`;
    }
  }

  /**
   * 获取焦点模式描述
   * @param {number} rangeValue - 焦点范围值 (0-100)
   * @returns {string} 模式描述
   */
  static getFocusModeDescription(rangeValue) {
    if (typeof window.FocusRangeEngine !== 'undefined') {
      return window.FocusRangeEngine.getModeDescription(rangeValue);
    }

    // 降级处理
    const mode = this.getFocusMode();
    const descriptions = {
      focus: '聚焦模式 - 专注核心主题',
      balanced: '平衡模式 - 兼顾主题与细节',
      detail: '细节模式 - 深度挖掘信息'
    };
    return descriptions[mode] || descriptions.balanced;
  }

  /**
   * 分析笔记内容特征
   * @param {string} content - 笔记内容
   * @returns {object} 内容特征分析结果
   */
  static analyzeContentFeatures(content) {
    if (!content || typeof content !== 'string') {
      return {
        length: 0,
        hasComplexStructure: false,
        hasDetailedDescription: false,
        hasListStructure: false,
        hasQuestions: false,
        complexity: 'simple'
      };
    }

    const length = content.length;
    const hasComplexStructure = /[。！？].*[。！？]/.test(content); // 多句子
    const hasDetailedDescription = /[，、；：]/.test(content); // 详细描述
    const hasListStructure = /[1-9]\.|[一二三四五六七八九十]、|[-*•]/.test(content); // 列表结构
    const hasQuestions = /[？?]/.test(content); // 包含问题

    // 计算复杂度
    let complexity = 'simple';
    if (length > 200 || hasComplexStructure) {
      complexity = 'complex';
    } else if (length > 50 || hasDetailedDescription || hasListStructure) {
      complexity = 'medium';
    }

    return {
      length,
      hasComplexStructure,
      hasDetailedDescription,
      hasListStructure,
      hasQuestions,
      complexity
    };
  }

  /**
   * 基于内容特征获取智能推荐
   * @param {string} content - 笔记内容
   * @returns {object} 推荐结果 { range: number, reason: string, confidence: number }
   */
  static getContentBasedRecommendation(content) {
    if (typeof window.FocusRangeEngine !== 'undefined') {
      return window.FocusRangeEngine.getAdvancedRecommendation(content);
    }

    // 降级处理：基于内容特征的基本推荐
    const features = this.analyzeContentFeatures(content);
    let range = 70;
    let reason = '使用默认平衡模式';
    let confidence = 0.7;

    if (features.complexity === 'complex') {
      range = 30;
      reason = '复杂内容建议使用聚焦模式，专注核心要点';
      confidence = 0.8;
    } else if (features.complexity === 'simple' && features.length < 50) {
      range = 80;
      reason = '简短内容建议使用细节模式，深度挖掘信息';
      confidence = 0.8;
    } else {
      range = 50;
      reason = '中等复杂度内容建议使用平衡模式';
      confidence = 0.9;
    }

    // 根据特殊特征调整
    if (features.hasListStructure) {
      range = Math.min(90, range + 15);
      reason += '，检测到列表结构，建议提取更多细节';
      confidence = Math.min(0.95, confidence + 0.1);
    }

    if (features.hasQuestions && features.length < 100) {
      range = Math.min(90, range + 10);
      reason += '，检测到问题内容，建议深度分析';
      confidence = Math.min(0.95, confidence + 0.05);
    }

    return {
      range: Math.round(range),
      reason,
      confidence: Math.round(confidence * 100) / 100
    };
  }

  /**
   * 批量分析多个笔记的推荐焦点范围
   * @param {Array} notes - 笔记数组
   * @returns {object} 综合推荐结果
   */
  static getBatchContentRecommendation(notes) {
    if (!notes || notes.length === 0) {
      return {
        range: 70,
        reason: '未选择笔记，使用默认平衡模式',
        confidence: 0.5
      };
    }

    // 分析所有笔记的特征
    const allFeatures = notes.map(note => {
      const content = note.content || note.textContent || '';
      return this.analyzeContentFeatures(content);
    });

    // 计算平均长度和特征统计
    const avgLength = allFeatures.reduce((sum, f) => sum + f.length, 0) / allFeatures.length;
    const complexCount = allFeatures.filter(f => f.complexity === 'complex').length;
    const simpleCount = allFeatures.filter(f => f.complexity === 'simple').length;
    const hasListCount = allFeatures.filter(f => f.hasListStructure).length;
    const hasQuestionCount = allFeatures.filter(f => f.hasQuestions).length;

    let range = 70;
    let reason = '批量分析建议使用平衡模式';
    let confidence = 0.7;

    // 基于批量特征决定推荐
    if (complexCount > notes.length * 0.6) {
      range = 35;
      reason = '多数为复杂内容，建议使用聚焦模式';
      confidence = 0.85;
    } else if (simpleCount > notes.length * 0.6 && avgLength < 80) {
      range = 75;
      reason = '多数为简短内容，建议使用细节模式';
      confidence = 0.85;
    } else if (hasListCount > notes.length * 0.4) {
      range = 65;
      reason = '检测到较多列表结构，建议偏向细节模式';
      confidence = 0.8;
    }

    return {
      range: Math.round(range),
      reason: `${reason}（分析了${notes.length}个笔记）`,
      confidence
    };
  }

  /**
   * 向后兼容的参数处理
   * 将旧的 confidenceThreshold 参数转换为新的 focusRange 参数
   * @param {object} options - 原始选项对象
   * @returns {object} 标准化后的选项对象
   */
  static normalizeRecommendationOptions(options = {}) {
    const normalized = { ...options };

    // 如果同时提供了 focusRange 和 confidenceThreshold，优先使用 focusRange
    if (normalized.focusRange !== undefined) {
      // 确保 focusRange 在有效范围内
      normalized.focusRange = Math.max(0, Math.min(100, normalized.focusRange));

      // 为了向后兼容，同时计算对应的 confidenceThreshold
      if (normalized.confidenceThreshold === undefined) {
        normalized.confidenceThreshold = this.focusRangeToConfidenceThreshold(normalized.focusRange);
      }
    } else if (normalized.confidenceThreshold !== undefined) {
      // 如果只提供了 confidenceThreshold，转换为 focusRange
      normalized.confidenceThreshold = Math.max(0, Math.min(1, normalized.confidenceThreshold));
      normalized.focusRange = this.confidenceThresholdToFocusRange(normalized.confidenceThreshold);
    } else {
      // 如果都没有提供，使用当前UI状态
      normalized.focusRange = this.getFocusRange() || 70;
      normalized.confidenceThreshold = this.getConfidenceThreshold() || 0.7;
    }

    return normalized;
  }

  /**
   * 将焦点范围转换为置信度阈值
   * @param {number} focusRange - 焦点范围 (0-100)
   * @returns {number} 置信度阈值 (0-1)
   */
  static focusRangeToConfidenceThreshold(focusRange) {
    // 简单的线性映射：focusRange / 100
    return Math.max(0, Math.min(1, focusRange / 100));
  }

  /**
   * 将置信度阈值转换为焦点范围
   * @param {number} confidenceThreshold - 置信度阈值 (0-1)
   * @returns {number} 焦点范围 (0-100)
   */
  static confidenceThresholdToFocusRange(confidenceThreshold) {
    // 简单的线性映射：confidenceThreshold * 100
    return Math.max(0, Math.min(100, Math.round(confidenceThreshold * 100)));
  }

  /**
   * 检测参数格式并提供兼容性警告
   * @param {object} options - 选项对象
   * @returns {object} 检测结果
   */
  static detectParameterFormat(options = {}) {
    const hasOldFormat = options.confidenceThreshold !== undefined && options.focusRange === undefined;
    const hasNewFormat = options.focusRange !== undefined;
    const hasBothFormats = options.confidenceThreshold !== undefined && options.focusRange !== undefined;

    return {
      isOldFormat: hasOldFormat,
      isNewFormat: hasNewFormat,
      hasBothFormats: hasBothFormats,
      needsConversion: hasOldFormat,
      isCompatible: true // 所有格式都兼容
    };
  }

  /**
   * 显示推荐结果 - 极简AI魔法设计
   * @param {Object} data - 推荐数据
   */
  static displayRecommendations(data) {
    const container = this.components.panel?.querySelector('#flomo-recommendations-container');
    if (!container) return;

    // 合并并智能筛选top3推荐
    const inLibrary = (data.inLibrary || []).map(item => ({ ...item, source: 'library' }));
    const outOfLibrary = (data.outOfLibrary || []).map(item => ({ ...item, source: 'generated' }));
    const allSuggestions = [...inLibrary, ...outOfLibrary];

    if (allSuggestions.length === 0) {
      container.innerHTML = `
        <div class="ai-empty-state">
          <div class="ai-empty-icon">🤔</div>
          <div class="ai-empty-text">AI暂时想不出合适的标签</div>
          <div class="ai-empty-hint">试试选择更多笔记或调整内容</div>
        </div>
      `;
      return;
    }

    // 根据焦点范围计算预期展示数量
    const range = this.getFocusRange() || 70;
    const expectedTotal = window.FlomoUI?.PanelView?.calculateExpectedTagCount
      ? window.FlomoUI.PanelView.calculateExpectedTagCount(range)
      : 3;

    // 智能选择最佳N个推荐
    const smartTopN = this.getSmartTopNRecommendations
      ? this.getSmartTopNRecommendations(allSuggestions, expectedTotal)
      : this.getSmartTop3Recommendations(allSuggestions).slice(0, expectedTotal);

    // 计算整体匹配度
    const overallMatchScore = Math.round(smartTopN.reduce((sum, item) => sum + (item.confidence || 0), 0) / smartTopN.length * 100);

    // 直方图改为静态装饰：不再根据返回数据动态更新
    // 此处不做任何渲染调用，保持静态展示

    // 新增：记录焦点范围使用情况
    if (data.focusRange) {
      console.log('[UIController] 使用的焦点范围:', data.focusRange);
    }

    container.innerHTML = `
      <div class="ai-magic-container">
        <div class="ai-header">
          <div class="ai-title">
            <span class="ai-sparkle">✨</span>
            <span>AI智能推荐</span>
            <div class="ai-match-score" data-score="${overallMatchScore}">${overallMatchScore}% 匹配</div>
          </div>
        </div>

        <div class="ai-recommendations" id="ai-rec-list">
          ${smartTopN.map((item, index) => {
            const confidence = Math.round((item.confidence || 0) * 100);
            const isTop = index === 0;
            const isFromLibrary = item.source === 'library';

            return `
              <div class="ai-rec-item ${isTop ? 'ai-rec-primary' : ''}"
                   data-tag="${item.tag}"
                   data-confidence="${item.confidence}"
                   data-source="${item.source}"
                   data-index="${index}">
                <div class="ai-rec-content">
                  <div class="ai-rec-main">
                    <span class="ai-rec-tag">${item.tag}</span>
                    <span class="ai-rec-confidence">${confidence}% 匹配</span>
                  </div>
                  ${item.reason ? `<div class="ai-rec-reason">${item.reason}</div>` : ''}
                </div>
                <div class="ai-rec-source ${isFromLibrary ? 'from-library' : 'ai-generated'}">
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="ai-actions">
          <button class="ai-btn ai-btn-secondary" id="ai-refresh-btn">
            <span class="ai-btn-icon">🎲</span>
            <span class="ai-btn-text">换一批</span>
          </button>
          <button class="ai-btn ai-btn-primary" id="ai-smart-add-btn">
            <span class="ai-btn-icon">✨</span>
            <span class="ai-btn-text">添加到笔记</span>
          </button>
        </div>

        <div class="ai-footer">
          <div class="ai-learning-hint">AI会根据您的选择不断学习和改进</div>
        </div>
      </div>
    `;

    // 应用动画效果
    this.animateRecommendationsIn(container);

    // 绑定新的交互事件
    this.bindMagicRecommendationEvents(container);
  }

  /**
   * @deprecated 请使用 getSmartTopNRecommendations(allSuggestions, total)
   * 该方法仅作为后备与向后兼容保留，不再作为主渲染路径。
   * 智能选择最佳3个推荐
   * @param {Array} allSuggestions - 所有推荐
   * @returns {Array} 智能筛选的top3
   */
  static getSmartTop3Recommendations(allSuggestions) {
    // 按置信度排序
    allSuggestions.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));

    // 智能选择算法：平衡库内标签和AI生成标签
    const libraryTags = allSuggestions.filter(item => item.source === 'library');
    const generatedTags = allSuggestions.filter(item => item.source === 'generated');

    const result = [];

    // 优先选择高置信度的库内标签
    const highConfLibrary = libraryTags.filter(item => (item.confidence || 0) >= 0.8);
    result.push(...highConfLibrary.slice(0, 2));

    // 如果库内标签不足，补充最佳的AI生成标签
    if (result.length < 3) {
      const remaining = 3 - result.length;
      const bestGenerated = generatedTags.slice(0, remaining);
      result.push(...bestGenerated);
    }

    // 根据当前焦点范围动态补充数量（仅在本地组合时使用）
    const focusRange = this.getFocusRange() || 70;

    // 使用前端可用的预期数量估算，避免依赖 window.OpenAIService
    let expectedTotal = 3;
    try {
      if (window.FlomoUI?.PanelView?.calculateExpectedTagCount) {
        expectedTotal = window.FlomoUI.PanelView.calculateExpectedTagCount(focusRange);
      }
    } catch (e) { /* 忽略 */ }

    if (result.length < expectedTotal) {
      const remaining = expectedTotal - result.length;
      // 先尝试从未使用的库内标签补充，不足再用生成标签补齐
      const remainingLibrary = libraryTags.filter(item => !result.includes(item));
      const remainingGenerated = generatedTags.filter(item => !result.includes(item));
      const remainingAll = [...remainingLibrary, ...remainingGenerated];
      result.push(...remainingAll.slice(0, remaining));
    }

    return result;
  }

  /**
   * 智能选择最佳N个推荐（从原top3演进）
   */
  static getSmartTopNRecommendations(allSuggestions, total) {
    try {
      const suggestions = Array.isArray(allSuggestions) ? [...allSuggestions] : [];
      total = Math.max(1, Math.min(10, parseInt(total) || 3));
      // 按置信度排序
      suggestions.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
      const libraryTags = suggestions.filter(item => item.source === 'library');
      const generatedTags = suggestions.filter(item => item.source === 'generated');

      const result = [];
      // 优先选择高置信度库内标签，最多先占2个（可调）
      const highConfLibrary = libraryTags.filter(item => (item.confidence || 0) >= 0.8);
      result.push(...highConfLibrary.slice(0, Math.min(2, total)));

      if (result.length < total) {
        const remaining = total - result.length;
        const bestGenerated = generatedTags.slice(0, remaining);
        result.push(...bestGenerated);
      }

      if (result.length < total) {
        const remaining = total - result.length;
        const remainingAll = suggestions.filter(item => !result.includes(item));
        result.push(...remainingAll.slice(0, remaining));
      }

      // 附上推荐理由（保持原行为）
      result.forEach((item, index) => {
        if (index === 0 && (item.confidence || 0) >= 0.9) {
          item.reason = '高度匹配您的写作风格';
        } else if (item.source === 'library' && (item.confidence || 0) >= 0.8) {
          item.reason = '基于您的标签库';
        } else if (item.source === 'generated') {
          item.reason = 'AI分析内容推荐';
        }
      });

      return result;
    } catch (e) {
      // 异常时退回前三
      return (allSuggestions || []).slice(0, Math.max(1, total || 3));
    }
  }




  /**
   * 绑定魔法推荐交互事件
   * @param {HTMLElement} container - 推荐容器
   */
  static bindMagicRecommendationEvents(container) {
    // 推荐项点击选择
    container.querySelectorAll('.ai-rec-item').forEach(item => {
      item.addEventListener('click', () => {
        item.classList.toggle('selected');
        this.updateMagicButtons(container);

        // 微交互反馈
        item.style.transform = 'scale(0.98)';
        setTimeout(() => {
          item.style.transform = '';
        }, 100);
      });
    });

    // 换一批按钮
    const refreshBtn = container.querySelector('#ai-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;

        try {
          // 重新获取推荐，带随机因子
          await this.handleGetRecommendations(true);
        } finally {
          refreshBtn.classList.remove('loading');
          refreshBtn.disabled = false;
        }
      });
    }

    // 智能添加按钮
    const smartAddBtn = container.querySelector('#ai-smart-add-btn');
    if (smartAddBtn) {
      smartAddBtn.addEventListener('click', () => {
        const selectedItems = container.querySelectorAll('.ai-rec-item.selected');

        if (selectedItems.length === 0) {
          // 如果没有手动选择，智能选择最佳推荐
          const topRecommendation = container.querySelector('.ai-rec-item.ai-rec-primary');
          if (topRecommendation) {
            const tagName = topRecommendation.dataset.tag;
            this.handleSmartAddTags([tagName], 'AI智能选择');
          }
        } else {
          // 添加手动选择的标签
          const selectedTags = Array.from(selectedItems).map(el => el.dataset.tag);
          this.handleSmartAddTags(selectedTags, '您的选择');
        }
      });
    }
  }

  /**
   * 更新魔法按钮状态
   * @param {HTMLElement} container - 推荐容器
   */
  static updateMagicButtons(container) {
    const selectedCount = container.querySelectorAll('.ai-rec-item.selected').length;
    const smartAddBtn = container.querySelector('#ai-smart-add-btn');

    if (smartAddBtn) {
      const btnText = smartAddBtn.querySelector('.ai-btn-text');
      if (selectedCount > 0) {
        btnText.textContent = `添加选中 (${selectedCount})`;
        smartAddBtn.classList.add('has-selection');
      } else {
        btnText.textContent = '添加到笔记';
        smartAddBtn.classList.remove('has-selection');
      }
    }
  }

  /**
   * 智能添加标签处理 - 增强版本
   * @param {Array} tags - 要添加的标签
   * @param {string} source - 添加来源描述
   */
  static async handleSmartAddTags(tags, source) {
    try {
      const selectedNotes = this.getSelectedNotes();
      if (selectedNotes.length === 0) {
        window.FlomoUI?.Toast?.warning('没有选中的笔记');
        return;
      }

      console.log(`[UIController] 开始智能添加标签: ${tags.join(', ')} (来源: ${source})`);

      // 🔧 标记为AI推荐来源
      this._isFromAIRecommendation = true;

      try {
        // 执行批量添加
        await this.handleBatchAddTags(tags);
      } finally {
        // 清除标记
        this._isFromAIRecommendation = false;
      }

      // 学习用户偏好（为未来的推荐改进）
      this.recordUserPreference(tags, selectedNotes);

      // 清理推荐界面和重置状态
      this.clearRecommendationsAndResetState();

    } catch (error) {
      console.error('[UIController] 智能添加标签失败:', error);
      window.FlomoUI?.Toast?.error('添加失败: ' + error.message);
    }
  }

  /**
   * 清理推荐界面和重置状态
   */
  static clearRecommendationsAndResetState() {
    try {
      console.log('[UIController] 清理推荐界面和重置状态');

      // 1. 清理推荐容器
      const container = this.components.panel?.querySelector('#flomo-recommendations-container');
      if (container) {
        container.innerHTML = `
          <div class="ai-empty-state">
            <div class="ai-empty-icon">✨</div>
            <div class="ai-empty-text">标签添加完成</div>
            <div class="ai-empty-hint">选择笔记后点击"获取推荐"开始新的推荐</div>
          </div>
        `;
        console.log('[UIController] 推荐容器已清理');
      }

      // 2. 重置选择状态（延迟执行，避免影响当前操作）
      setTimeout(() => {
        if (window.FlomoUI?.SelectionController) {
          window.FlomoUI.SelectionController.clearSelection();
          console.log('[UIController] 选择状态已清除');
        }
      }, 1000);

      // 3. 重置推荐按钮状态
      const recommendBtn = this.components.panel?.querySelector('[data-action="recommend:get-recommendations"]');
      if (recommendBtn) {
        recommendBtn.disabled = false;
        recommendBtn.classList.remove('loading');
        console.log('[UIController] 推荐按钮状态已重置');
      }

    } catch (error) {
      console.warn('[UIController] 清理推荐界面失败:', error);
    }
  }

  /**
   * 处理标签插入完成事件
   */
  static handleTagInsertionComplete() {
    console.log('[UIController] 处理标签插入完成事件');

    try {
      // 延迟清理，确保插入操作完全完成
      setTimeout(() => {
        this.clearRecommendationsAndResetState();
      }, 500);

    } catch (error) {
      console.warn('[UIController] 处理标签插入完成失败:', error);
    }
  }

  /**
   * 开发者工具：清理所有标签缓存
   */
  static async clearAllTagCaches() {
    try {
      console.log('[UIController] 开始清理所有标签缓存...');

      // 调用NoteExtractor的清理方法
      if (window.FlomoDOM?.NoteExtractor?.clearAllTagCaches) {
        await window.FlomoDOM.NoteExtractor.clearAllTagCaches();
      }

      // 显示成功提示
      if (window.FlomoUI?.Toast?.success) {
        window.FlomoUI.Toast.success('所有标签缓存已清理，请刷新页面查看效果');
      }

      console.log('[UIController] 标签缓存清理完成');
      return true;

    } catch (error) {
      console.error('[UIController] 清理标签缓存失败:', error);

      if (window.FlomoUI?.Toast?.error) {
        window.FlomoUI.Toast.error('清理缓存失败: ' + error.message);
      }

      return false;
    }
  }

  /**
   * 记录用户偏好用于学习
   * @param {Array} tags - 用户选择的标签
   * @param {Array} notes - 对应的笔记
   */
  static recordUserPreference(tags, notes) {
    // 这里可以实现用户偏好学习逻辑
    console.log('记录用户偏好:', { tags, noteCount: notes.length });
  }

  /**
   * 动画显示推荐结果
   * @param {HTMLElement} container - 容器
   */
  static animateRecommendationsIn(container) {
    const items = container.querySelectorAll('.ai-rec-item');
    items.forEach((item, index) => {
      item.style.opacity = '0';
      item.style.transform = 'translateY(20px)';

      setTimeout(() => {
        item.style.transition = 'all 0.3s ease-out';
        item.style.opacity = '1';
        item.style.transform = 'translateY(0)';
      }, index * 100);
    });
  }

  /**
   * 显示分析结果
   * @param {Object} data - 分析数据
   */
  static displayAnalysisResults(data) {
    // 先隐藏AI审计容器，显示标签分析容器
    const auditContainer = document.querySelector('#flomo-audit-results-container');
    const analysisContainer = this.components.panel?.querySelector('#flomo-duplicate-tags-container');

    if (!analysisContainer) return;

    if (auditContainer) {
      auditContainer.style.display = 'none';
    }
    analysisContainer.style.display = 'block';

    const { clusters = [], tags = [], healthInfo = {} } = data;

    // 首先渲染KPI骨架
    this.renderAnalysisKPISkeleton(analysisContainer);

    if (clusters.length === 0) {
      this.updateKPIValues([], tags, healthInfo);
      const resultEl = analysisContainer.querySelector('#analyze-v2-result');
      if (resultEl) {
        resultEl.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">未发现重复或相似的标签</p>';
      }
      return;
    }

    // 更新KPI数值
    this.updateKPIValues(clusters, tags, healthInfo);

    // 渲染聚类结果
    this.renderClusterResults(clusters);

    // 治理队列功能已删除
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
        <!-- 治理队列HTML已删除 -->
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
   * 🔧 渲染增强的聚类结果
   * @param {Array} clusters - 聚类结果
   */
  static renderClusterResults(clusters) {
    const resultEl = document.querySelector('#analyze-v2-result');
    if (!resultEl) return;

    const clustersHtml = clusters.map((grp, i) => {
      // 🔧 计算相似度得分和置信度
      const similarity = Math.round((grp.similarity || 0) * 100);
      const confidence = grp.confidence || 0;
      const confidenceLevel = confidence >= 0.8 ? 'high' : confidence >= 0.6 ? 'medium' : 'low';
      const confidenceText = confidence >= 0.8 ? '高' : confidence >= 0.6 ? '中' : '低';

      // 🔧 生成相似性原因
      const reason = this.generateClusterReason(grp);

      return `
        <div class="govern-cluster enhanced" data-center="${grp.center}" data-cluster-id="${i}">
          <div class="cluster-head">
            <div class="cluster-title">簇 #${i + 1} · ${grp.center} · ${grp.items.length} 项</div>
            <div class="cluster-scores">
              <span class="similarity-score" title="相似度得分">${similarity}%</span>
              <span class="confidence-badge ${confidenceLevel}" title="置信度">${confidenceText}</span>
            </div>
          </div>

          <div class="cluster-tags">
            ${grp.items.map((t, idx) => `
              <span class="cluster-tag ${idx === 0 ? 'primary' : ''}" title="${idx === 0 ? '中心标签' : ''}">${t}</span>
            `).join('')}
          </div>

          <div class="cluster-reason" title="相似性分析">
            <span class="reason-icon">💡</span>
            <span class="reason-text">${reason}</span>
          </div>

          <div class="cluster-actions">
            <button class="cluster-confirm-btn flomo-button btn-compact"
                    data-cluster-id="${i}"
                    title="确认这些标签确实相似">
              ✓ 确认相似
            </button>
            <button class="cluster-reject-btn flomo-button secondary btn-compact"
                    data-cluster-id="${i}"
                    title="标记这些标签不相似">
              ✗ 标记不同
            </button>
          </div>
        </div>
      `;
    }).join('');

    resultEl.innerHTML = clustersHtml;

    // 🔧 绑定增强的事件处理
    this.bindEnhancedClusterEvents(resultEl, clusters);
  }

  /**
   * 🔧 生成簇的相似性原因说明
   */
  static generateClusterReason(cluster) {
    const items = cluster.items || [];
    if (items.length < 2) return '单个标签';

    const reasons = [];

    // 检查长度相似性
    const lengths = items.map(tag => tag.length);
    const avgLength = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const lengthVariance = lengths.reduce((sum, len) => sum + Math.pow(len - avgLength, 2), 0) / lengths.length;

    if (lengthVariance < 1) {
      reasons.push('长度相近');
    }

    // 检查包含关系
    const hasContainment = items.some(tag1 =>
      items.some(tag2 => tag1 !== tag2 && (tag1.includes(tag2) || tag2.includes(tag1)))
    );
    if (hasContainment) {
      reasons.push('存在包含关系');
    }

    // 检查语义相似性
    const similarity = cluster.similarity || 0;
    if (similarity >= 0.9) {
      reasons.push('语义高度相似');
    } else if (similarity >= 0.7) {
      reasons.push('语义较为相似');
    }

    // 检查中文/英文一致性
    const allChinese = items.every(tag => /[\u4e00-\u9fff]/.test(tag));
    const allEnglish = items.every(tag => !/[\u4e00-\u9fff]/.test(tag));
    if (allChinese) {
      reasons.push('同为中文标签');
    } else if (allEnglish) {
      reasons.push('同为英文标签');
    }

    return reasons.length > 0 ? reasons.join('，') : '相似度较高';
  }

  /**
   * 🔧 绑定增强的簇事件处理
   */
  static bindEnhancedClusterEvents(resultEl, clusters) {
    // 确认相似按钮
    resultEl.querySelectorAll('.cluster-confirm-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const clusterId = parseInt(e.target.dataset.clusterId);
        this.handleClusterConfirm(clusterId, clusters[clusterId]);
      });
    });

    // 标记不同按钮
    resultEl.querySelectorAll('.cluster-reject-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const clusterId = parseInt(e.target.dataset.clusterId);
        this.handleClusterReject(clusterId, clusters[clusterId]);
      });
    });

    // 详细分析按钮已删除
  }

  /**
   * 🔧 处理簇确认操作
   */
  static handleClusterConfirm(clusterId, cluster) {
    const clusterEl = document.querySelector(`[data-cluster-id="${clusterId}"]`);
    if (!clusterEl) return;

    // 视觉反馈
    clusterEl.classList.add('confirmed');
    clusterEl.style.backgroundColor = '#f0f9ff';
    clusterEl.style.borderColor = '#10b981';

    // 更新按钮状态
    const confirmBtn = clusterEl.querySelector('.cluster-confirm-btn');
    const rejectBtn = clusterEl.querySelector('.cluster-reject-btn');

    if (confirmBtn) {
      confirmBtn.textContent = '✓ 已确认';
      confirmBtn.disabled = true;
      confirmBtn.classList.add('confirmed');
    }

    if (rejectBtn) {
      rejectBtn.style.display = 'none';
    }

    // 记录用户决策（简化版，不需要复杂的学习机制）
    this.recordUserDecision(cluster, 'confirmed');

    window.FlomoUI?.Toast?.success(`已确认簇 #${clusterId + 1} 为相似标签`);
  }

  /**
   * 🔧 处理簇拒绝操作
   */
  static handleClusterReject(clusterId, cluster) {
    const clusterEl = document.querySelector(`[data-cluster-id="${clusterId}"]`);
    if (!clusterEl) return;

    // 视觉反馈
    clusterEl.classList.add('rejected');
    clusterEl.style.backgroundColor = '#fef2f2';
    clusterEl.style.borderColor = '#ef4444';
    clusterEl.style.opacity = '0.7';

    // 更新按钮状态
    const confirmBtn = clusterEl.querySelector('.cluster-confirm-btn');
    const rejectBtn = clusterEl.querySelector('.cluster-reject-btn');
    const mergeBtn = clusterEl.querySelector('.govern-enqueue-merge');

    if (rejectBtn) {
      rejectBtn.textContent = '✗ 已标记';
      rejectBtn.disabled = true;
      rejectBtn.classList.add('rejected');
    }

    if (confirmBtn) {
      confirmBtn.style.display = 'none';
    }

    if (mergeBtn) {
      mergeBtn.disabled = true;
      mergeBtn.title = '已标记为不相似，无法合并';
    }

    // 记录用户决策
    this.recordUserDecision(cluster, 'rejected');

    window.FlomoUI?.Toast?.info(`已标记簇 #${clusterId + 1} 为不相似`);
  }

  // 详细分析相关方法已删除

  /**
   * 🔧 记录用户决策（简化版）
   */
  static recordUserDecision(cluster, decision) {
    try {
      const decisions = JSON.parse(localStorage.getItem('flomo_cluster_decisions') || '{}');
      const clusterKey = cluster.items.sort().join('|');
      decisions[clusterKey] = {
        decision,
        timestamp: Date.now(),
        center: cluster.center
      };
      localStorage.setItem('flomo_cluster_decisions', JSON.stringify(decisions));
      console.log(`[UIController] 记录用户决策: ${decision} for cluster:`, cluster.center);
    } catch (error) {
      console.warn('[UIController] 记录用户决策失败:', error);
    }
  }

  // 治理队列初始化方法已删除

  // 治理队列功能已删除

  // 治理队列显示方法已删除

  // 治理队列相关方法已删除

  /**
   * 处理页面变化
   */
  static async handlePageChange(newPageType) {
    try {
      console.log('[UIController] 处理页面变化:', newPageType);

      // 重新检测关键元素
      if (window.FlomoDOM?.PageAdapter) {
        const keyElements = window.FlomoDOM.PageAdapter.getKeyElements();
        console.log('[UIController] 页面变化后的关键元素:', keyElements);
      }

      // 确保UI组件仍然可见和可用
      if (this.components.toolbarButton) {
        // 工具栏按钮应该保持可见
        console.log('[UIController] 工具栏按钮状态正常');
      }

      if (this.components.panel) {
        // 面板保持当前状态
        console.log('[UIController] 面板状态正常');
      }

    } catch (error) {
      console.error('[UIController] 处理页面变化失败:', error);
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
   * 显示AI审计结果 - 新的简洁格式
   * @param {Object} audit - 审计结果数据
   */
  static displayAuditResults(audit) {
    console.log('[UIController] displayAuditResults 被调用，数据:', audit);

    // 🔧 详细调试所有模块数据
    console.log('[UIController] AI审计完整数据:', audit);
    console.log('[UIController] AI审计模块统计:', {
      healthScore: audit.healthScore,
      duplicateGroups: audit.duplicateGroups?.length || 0,
      mergeSuggestions: audit.mergeSuggestions?.length || 0,
      renameSuggestions: audit.renameSuggestions?.length || 0,
      pruningSuggestions: audit.pruningSuggestions?.length || 0,
      hierarchySuggestions: audit.hierarchySuggestions?.length || 0,
      clusters: audit.clusters?.length || 0,
      qualityIssues: audit.qualityIssues?.length || 0
    });

    // 🔧 检查每个模块的具体内容
    if (audit.mergeSuggestions) console.log('[UIController] 合并建议数据:', audit.mergeSuggestions);
    if (audit.renameSuggestions) console.log('[UIController] 重命名建议数据:', audit.renameSuggestions);
    if (audit.pruningSuggestions) console.log('[UIController] 剪枝建议数据:', audit.pruningSuggestions);
    if (audit.hierarchySuggestions) console.log('[UIController] 层次建议数据:', audit.hierarchySuggestions);

    // 先隐藏标签分析容器，显示AI审计专用容器
    const analysisContainer = document.querySelector('#flomo-duplicate-tags-container');
    const auditContainer = document.querySelector('#flomo-audit-results-container');

    if (!auditContainer) {
      console.warn('AI audit results container not found');
      return;
    }

    if (analysisContainer) {
      analysisContainer.style.display = 'none';
    }
    auditContainer.style.display = 'block';

    if (!audit || typeof audit !== 'object') {
      auditContainer.innerHTML = '<p style="color:#666; text-align:center; margin:20px 0;">AI审计结果为空或格式不正确</p>';
      return;
    }

    // 构建简洁实用的AI审计结果HTML
    let html = '<div class="flomo-audit-results">';

    // 概览卡片 - 恢复原来的简洁格式
    if (audit.overview) {
      html += `
        <div class="audit-overview-card" style="
          background: linear-gradient(135deg, #f0fdfa 0%, #ecfdf5 100%);
          border: 1px solid #10b981;
          border-radius: 12px;
          padding: 24px;
          text-align: center;
          margin: 0 0 20px 0;
          box-shadow: 0 1px 3px rgba(0,0,0,0.05);
        ">
          <div style="font-size: 32px; font-weight: 700; color: #059669; margin-bottom: 8px;">
            ${audit.overview.totalTags || 0}<span style="font-size: 16px; font-weight: 400;">个标签</span>
          </div>
          <div style="font-size: 16px; font-weight: 600; color: #374151; margin-bottom: 4px;">标签体系分析完成</div>
          <div style="font-size: 13px; color: #6b7280;">
            发现 ${audit.clusters?.length || 0} 个聚类，${audit.hierarchySuggestions?.length || 0} 个层级建议，${audit.mergeSuggestions?.length || 0} 个合并建议
          </div>
        </div>
      `;

      // 添加详细的主题和说明信息
      const themes = audit.overview.themes || [];
      const notes = audit.overview.notes || [];

      if (themes.length > 0 || notes.length > 0) {
        html += `
          <div class="audit-details" style="
            background: white;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            padding: 20px;
            margin: 0 0 20px 0;
          ">
            <h3 style="margin: 0 0 16px 0; color: #1f2937; font-size: 16px; font-weight: 600;">概览详情</h3>

            ${themes.length > 0 ? `
              <div style="margin-bottom: 16px;">
                <div style="font-weight: 600; color: #374151; margin-bottom: 8px;">主题：</div>
                <div style="color: #6b7280; line-height: 1.5;">${themes.join('、')}</div>
              </div>
            ` : ''}

            ${notes.length > 0 ? `
              <div>
                <div style="font-weight: 600; color: #374151; margin-bottom: 8px;">说明：</div>
                <div style="color: #6b7280; line-height: 1.5;">
                  ${notes.map(note => `${note}。`).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        `;
      }
    }

    // 标签聚类展示 - 只有当聚类有数据且包含标签时才显示
    if (audit.clusters && Array.isArray(audit.clusters) && audit.clusters.length > 0 &&
        audit.clusters.some(cluster => cluster.tags && cluster.tags.length > 0)) {
      html += `
        <div class="audit-clusters" style="
          background: linear-gradient(135deg, #fefbff 0%, #f8fafc 100%);
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 16px;
        ">
          <h4 style="margin: 0 0 16px 0; color: #1f2937; font-size: 16px; font-weight: 600; display: flex; align-items: center;">
            <span style="margin-right: 8px;">🎯</span> 标签聚类分析
          </h4>
      `;

      // 🔧 只显示有标签的聚类
      const validClusters = audit.clusters.filter(cluster => cluster.tags && cluster.tags.length > 0);

      validClusters.slice(0, 5).forEach((cluster, index) => {
        html += `
          <div style="
            margin: 0 0 16px 0;
            padding: 16px;
            background: white;
            border: 1px solid #f1f5f9;
            border-radius: 8px;
            box-shadow: 0 1px 2px rgba(0,0,0,0.05);
          ">
            <div style="font-weight: 600; color: #374151; margin-bottom: 8px; display: flex; align-items: center;">
              <span style="
                display: inline-block;
                width: 20px;
                height: 20px;
                background: #3b82f6;
                color: white;
                border-radius: 50%;
                text-align: center;
                line-height: 20px;
                font-size: 11px;
                margin-right: 8px;
              ">${index + 1}</span>
              ${cluster.name || cluster.theme || cluster.center || '相似标签组'}
            </div>
            <div style="font-size: 12px; color: #6b7280; margin-bottom: 8px;">
              ${cluster.rationale || cluster.reason || '这些标签在语义上相关'}
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 4px;">
              ${cluster.tags.slice(0, 10).map(tag => `
                <span style="
                  padding: 2px 8px;
                  background: #eff6ff;
                  border: 1px solid #bfdbfe;
                  border-radius: 12px;
                  font-size: 11px;
                  color: #1e40af;
                ">${tag}</span>
              `).join('')}
              ${cluster.tags?.length > 10 ? `<span style="font-size: 11px; color: #6b7280;">等${cluster.tags.length}个</span>` : ''}
            </div>
          </div>
        `;
      });

      html += '</div>';
    }

    // 层级建议
    if (audit.hierarchySuggestions && Array.isArray(audit.hierarchySuggestions) && audit.hierarchySuggestions.length > 0) {
      html += `
        <div class="audit-hierarchy" style="
          background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
          border: 1px solid #fbbf24;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 16px;
        ">
          <h4 style="margin: 0 0 16px 0; color: #92400e; font-size: 16px; font-weight: 600; display: flex; align-items: center;">
            <span style="margin-right: 8px;">🏗️</span> 层级结构建议
          </h4>
      `;

      audit.hierarchySuggestions.slice(0, 3).forEach(suggestion => {
        html += `
          <div style="margin-bottom: 12px; padding: 12px; background: white; border-radius: 8px;">
            <div style="font-weight: 600; color: #92400e; margin-bottom: 4px;">
              ${suggestion.parent} → ${(suggestion.children || []).length} 个子标签
            </div>
            <div style="font-size: 12px; color: #6b7280; margin-bottom: 6px;">
              ${suggestion.rationale || ''}
            </div>
            <div style="font-size: 11px; color: #374151;">
              ${(suggestion.children || []).slice(0, 5).join(' • ')}
              ${suggestion.children?.length > 5 ? '...' : ''}
            </div>
          </div>
        `;
      });

      html += '</div>';
    }

    // 合并建议 - 绿色主题重构版
    if (audit.mergeSuggestions && Array.isArray(audit.mergeSuggestions) && audit.mergeSuggestions.length > 0) {
      html += `
        <div class="audit-merge-section" style="
          background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
          border: 1px solid #bbf7d0;
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 20px;
          position: relative;
          overflow: hidden;
        ">
          <!-- 装饰性背景元素 -->
          <div style="
            position: absolute;
            top: -20px;
            right: -20px;
            width: 80px;
            height: 80px;
            background: linear-gradient(135deg, #22c55e, #16a34a);
            border-radius: 50%;
            opacity: 0.06;
          "></div>

          <div style="
            display: flex;
            align-items: center;
            margin-bottom: 20px;
            position: relative;
            z-index: 1;
          ">
            <div style="
              width: 32px;
              height: 32px;
              background: linear-gradient(135deg, #22c55e, #16a34a);
              border-radius: 8px;
              display: flex;
              align-items: center;
              justify-content: center;
              margin-right: 12px;
              box-shadow: 0 2px 8px rgba(34, 197, 94, 0.25);
            ">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            </div>
            <div>
              <h4 style="margin: 0; color: #166534; font-size: 15px; font-weight: 600; letter-spacing: -0.025em;">
                合并建议
              </h4>
              <p style="margin: 2px 0 0 0; color: #15803d; font-size: 12px; opacity: 0.8;">
                ${audit.mergeSuggestions.length} 组标签可以合并优化
              </p>
            </div>
          </div>

          <div style="display: grid; gap: 12px;">
      `;

      audit.mergeSuggestions.forEach((merge, index) => {
        const tags = merge.tags || [];
        const primaryTag = merge.primaryTag || tags[0];

        html += `
          <div style="
            background: white;
            border: 1px solid #f3e8d0;
            border-radius: 12px;
            padding: 16px;
            transition: all 0.2s ease;
            cursor: pointer;
            position: relative;
          " onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.08)'"
             onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='none'">

            <div style="
              display: flex;
              align-items: center;
              justify-content: space-between;
              margin-bottom: 12px;
            ">
              <div style="
                display: flex;
                align-items: center;
                gap: 8px;
                flex-wrap: wrap;
              ">
                ${tags.map(tag => `
                  <span style="
                    background: ${tag === primaryTag ? 'linear-gradient(135deg, #22c55e, #16a34a)' : '#f8fafc'};
                    color: ${tag === primaryTag ? 'white' : '#64748b'};
                    padding: 4px 8px;
                    border-radius: 6px;
                    font-size: 11px;
                    font-weight: ${tag === primaryTag ? '600' : '500'};
                    border: 1px solid ${tag === primaryTag ? 'transparent' : '#e2e8f0'};
                    white-space: nowrap;
                    ${tag === primaryTag ? 'box-shadow: 0 2px 4px rgba(34, 197, 94, 0.25);' : ''}
                  ">#${tag}</span>
                `).join('<span style="color: #cbd5e1; margin: 0 6px; font-weight: 500; font-size: 11px;">→</span>')}
              </div>

              <div style="
                background: #f0fdf4;
                color: #166534;
                padding: 3px 6px;
                border-radius: 4px;
                font-size: 10px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.025em;
                white-space: nowrap;
              ">合并</div>
            </div>

            <div style="
              color: #78716c;
              font-size: 13px;
              line-height: 1.5;
              padding-left: 4px;
            ">
              ${merge.reason || '发现重复或语义相似的标签，建议合并以提升标签体系的整洁性'}
            </div>
          </div>
        `;
      });

      html += `
          </div>
        </div>
      `;
    }

    // 重命名建议 - 绿色主题重构版
    if (audit.renameSuggestions && Array.isArray(audit.renameSuggestions) && audit.renameSuggestions.length > 0) {
      html += `
        <div class="audit-rename-section" style="
          background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
          border: 1px solid #bbf7d0;
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 20px;
          position: relative;
          overflow: hidden;
        ">
          <!-- 装饰性背景元素 -->
          <div style="
            position: absolute;
            top: -20px;
            right: -20px;
            width: 80px;
            height: 80px;
            background: linear-gradient(135deg, #22c55e, #16a34a);
            border-radius: 50%;
            opacity: 0.06;
          "></div>

          <div style="
            display: flex;
            align-items: center;
            margin-bottom: 20px;
            position: relative;
            z-index: 1;
          ">
            <div style="
              width: 32px;
              height: 32px;
              background: linear-gradient(135deg, #22c55e, #16a34a);
              border-radius: 8px;
              display: flex;
              align-items: center;
              justify-content: center;
              margin-right: 12px;
              box-shadow: 0 2px 8px rgba(34, 197, 94, 0.25);
            ">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </div>
            <div>
              <h4 style="margin: 0; color: #166534; font-size: 15px; font-weight: 600; letter-spacing: -0.025em;">
                重命名建议
              </h4>
              <p style="margin: 2px 0 0 0; color: #15803d; font-size: 12px; opacity: 0.8;">
                ${audit.renameSuggestions.length} 个标签需要规范化命名
              </p>
            </div>
          </div>

          <div style="display: grid; gap: 12px;">
      `;

      audit.renameSuggestions.forEach((rename, index) => {
        html += `
          <div style="
            background: white;
            border: 1px solid #bae6fd;
            border-radius: 12px;
            padding: 16px;
            transition: all 0.2s ease;
            cursor: pointer;
            position: relative;
          " onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.08)'"
             onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='none'">

            <div style="
              display: flex;
              align-items: center;
              justify-content: space-between;
              margin-bottom: 12px;
            ">
              <div style="
                display: flex;
                align-items: center;
                gap: 12px;
              ">
                <div style="
                  display: flex;
                  align-items: center;
                  gap: 6px;
                  padding: 4px 8px;
                  background: #fef2f2;
                  border: 1px solid #fecaca;
                  border-radius: 6px;
                ">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    <line x1="1" y1="23" x2="23" y2="1" stroke="#dc2626" stroke-width="1.5"/>
                  </svg>
                  <span style="
                    color: #dc2626;
                    font-size: 11px;
                    font-weight: 600;
                    white-space: nowrap;
                  ">#${rename.originalTag}</span>
                </div>

                <div style="
                  display: flex;
                  align-items: center;
                  color: #22c55e;
                  font-size: 12px;
                ">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="9,18 15,12 9,6"/>
                  </svg>
                </div>

                <span style="
                  background: linear-gradient(135deg, #22c55e, #16a34a);
                  color: white;
                  padding: 4px 8px;
                  border-radius: 6px;
                  font-size: 11px;
                  font-weight: 600;
                  white-space: nowrap;
                  box-shadow: 0 2px 4px rgba(34, 197, 94, 0.25);
                ">#${rename.suggestedTag}</span>
              </div>

              <div style="
                background: #ecfdf5;
                color: #166534;
                padding: 3px 6px;
                border-radius: 4px;
                font-size: 10px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.025em;
                white-space: nowrap;
              ">规范</div>
            </div>

            <div style="
              color: #64748b;
              font-size: 13px;
              line-height: 1.5;
              padding-left: 4px;
            ">
              ${rename.reason || '统一命名规范，提升标签体系的一致性和可读性'}
            </div>
          </div>
        `;
      });

      html += `
          </div>
        </div>
      `;
    }

    // 剪枝建议 - 绿色主题重构版
    if (audit.pruningSuggestions && Array.isArray(audit.pruningSuggestions) && audit.pruningSuggestions.length > 0) {
      html += `
        <div class="audit-prune-section" style="
          background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
          border: 1px solid #bbf7d0;
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 20px;
          position: relative;
          overflow: hidden;
        ">
          <!-- 装饰性背景元素 -->
          <div style="
            position: absolute;
            top: -20px;
            right: -20px;
            width: 80px;
            height: 80px;
            background: linear-gradient(135deg, #22c55e, #16a34a);
            border-radius: 50%;
            opacity: 0.06;
          "></div>

          <div style="
            display: flex;
            align-items: center;
            margin-bottom: 20px;
            position: relative;
            z-index: 1;
          ">
            <div style="
              width: 32px;
              height: 32px;
              background: linear-gradient(135deg, #22c55e, #16a34a);
              border-radius: 8px;
              display: flex;
              align-items: center;
              justify-content: center;
              margin-right: 12px;
              box-shadow: 0 2px 8px rgba(34, 197, 94, 0.25);
            ">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3,6 5,6 21,6"/>
                <path d="M19,6v14a2,2 0 0,1 -2,2H7a2,2 0 0,1 -2,-2V6m3,0V4a2,2 0 0,1 2,-2h4a2,2 0 0,1 2,2v2"/>
                <line x1="10" y1="11" x2="10" y2="17"/>
                <line x1="14" y1="11" x2="14" y2="17"/>
              </svg>
            </div>
            <div>
              <h4 style="margin: 0; color: #166534; font-size: 15px; font-weight: 600; letter-spacing: -0.025em;">
                剪枝建议
              </h4>
              <p style="margin: 2px 0 0 0; color: #15803d; font-size: 12px; opacity: 0.8;">
                ${audit.pruningSuggestions.length} 个低价值标签建议清理
              </p>
            </div>
          </div>

          <div style="display: grid; gap: 12px;">
      `;

      audit.pruningSuggestions.forEach((prune) => {
        html += `
          <div style="
            background: white;
            border: 1px solid #bbf7d0;
            border-radius: 12px;
            padding: 16px;
            transition: all 0.2s ease;
            cursor: pointer;
            position: relative;
          " onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.08)'"
             onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='none'">

            <div style="
              display: flex;
              align-items: center;
              justify-content: space-between;
              margin-bottom: 12px;
            ">
              <div style="
                display: flex;
                align-items: center;
                gap: 12px;
              ">
                <div style="
                  display: flex;
                  align-items: center;
                  gap: 6px;
                  padding: 4px 8px;
                  background: #fef2f2;
                  border: 1px solid #fecaca;
                  border-radius: 6px;
                ">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3,6 5,6 21,6"/>
                    <path d="M19,6v14a2,2 0 0,1 -2,2H7a2,2 0 0,1 -2,-2V6m3,0V4a2,2 0 0,1 2,-2h4a2,2 0 0,1 2,2v2"/>
                  </svg>
                  <span style="
                    color: #dc2626;
                    font-size: 11px;
                    font-weight: 600;
                    white-space: nowrap;
                  ">#${prune.tag}</span>
                </div>

                <div style="
                  background: #fef3c7;
                  color: #d97706;
                  padding: 3px 6px;
                  border-radius: 4px;
                  font-size: 10px;
                  font-weight: 600;
                  display: flex;
                  align-items: center;
                  gap: 3px;
                  white-space: nowrap;
                ">
                  <span style="
                    width: 4px;
                    height: 4px;
                    background: #d97706;
                    border-radius: 50%;
                  "></span>
                  低频
                </div>
              </div>

              <div style="
                background: #dcfce7;
                color: #166534;
                padding: 3px 6px;
                border-radius: 4px;
                font-size: 10px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.025em;
                white-space: nowrap;
              ">清理</div>
            </div>

            <div style="
              color: #64748b;
              font-size: 13px;
              line-height: 1.5;
              padding-left: 4px;
            ">
              ${prune.reason || '使用频率极低且无明确主题意义，删除后可简化标签体系'}
            </div>
          </div>
        `;
      });

      html += `
          </div>
        </div>
      `;
    }

    // 数据来源标识
    const sourceText = audit.source === 'cache' ? '📋 缓存数据' : '🔄 实时分析';
    const sourceColor = audit.source === 'cache' ? '#6b7280' : '#059669';

    html += `
      <div style="text-align: center; margin-top: 16px; font-size: 12px; color: ${sourceColor};">
        ${sourceText} · ${new Date().toLocaleTimeString()}
      </div>
    `;

    html += '</div>';
    console.log('[UIController] 生成的HTML长度:', html.length);
    auditContainer.innerHTML = html;
    console.log('[UIController] 审计结果已渲染到容器');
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
   * 🚀 极致健壮的消息通信系统
   * 设计师级别的错误处理和重试机制
   */
  static async sendMessageWithTimeout(message, timeoutMs = 30000) {
    const maxRetries = 3;
    const retryDelay = 1000;

    let response = null; // 确保在catch块中可访问

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[UIController] 尝试发送消息 (${attempt}/${maxRetries}):`, message.type);

        // 🔧 Step 1: 检查Chrome环境
        if (!this.validateChromeEnvironment()) {
          if (attempt < maxRetries) {
            console.warn(`[UIController] Chrome环境检查失败，${retryDelay}ms后重试...`);
            await this.delay(retryDelay);
            continue;
          }
          return this.fallbackToMockResponse(message.type);
        }

        // 🔧 Step 2: 智能Service Worker唤醒
        if (attempt === 1) {
          try {
            await this.smartWakeUpServiceWorker();
          } catch (wakeUpError) {
            console.warn('[UIController] Service Worker唤醒失败，继续尝试发送消息');
          }
        }

        // 🔧 Step 3: 发送消息，带动态超时
        const dynamicTimeout = Math.min(timeoutMs + (attempt - 1) * 5000, 60000);

        try {
          response = await Promise.race([
            chrome.runtime.sendMessage(message),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('消息发送超时')), dynamicTimeout)
            )
          ]);
        } catch (sendError) {
          throw sendError;
        }

        // 🔧 Step 4: 响应验证
        console.log('[UIController] 收到响应:', response); // 添加详细日志
        if (this.isValidResponse(response)) {
          console.log(`[UIController] 消息发送成功 (尝试 ${attempt})`);
          return response;
        } else {
          console.error('[UIController] 响应验证失败，响应详情:', JSON.stringify(response));
          throw new Error('响应格式无效');
        }

      } catch (error) {
        console.warn(`[UIController] 第${attempt}次尝试失败:`, error.message);

        // 🔧 智能错误处理：对于包含频率限制信息的响应，直接返回
        if (response && response.error && (response.error.includes('频繁') || response.error.includes('rate limit'))) {
          console.log('[UIController] 检测到API频率限制，停止重试');
          return response; // 返回原始response，让上层处理
        }

        // 🔧 智能错误处理：对于API频率限制立即停止重试
        if (error.message && (error.message.includes('频繁') || error.message.includes('rate limit'))) {
          console.log('[UIController] 检测到API频率限制，停止重试');
          return { success: false, error: error.message }; // 返回标准错误格式
        }

        // 最后一次尝试失败时的处理
        if (attempt === maxRetries) {
          console.error('[UIController] 所有重试尝试失败，启用降级模式');
          return this.handleFinalFailure(message, error);
        }

        // 智能退避策略
        const backoffDelay = retryDelay * Math.pow(2, attempt - 1);
        console.log(`[UIController] ${backoffDelay}ms后进行第${attempt + 1}次重试...`);
        await this.delay(backoffDelay);
      }
    }
  }

  /**
   * 🧠 智能Chrome环境验证
   */
  static validateChromeEnvironment() {
    try {
      if (typeof chrome === 'undefined') {
        console.error('[UIController] chrome对象未定义');
        return false;
      }

      if (!chrome.runtime) {
        console.error('[UIController] chrome.runtime不可用');
        return false;
      }

      if (!chrome.runtime.sendMessage) {
        console.error('[UIController] chrome.runtime.sendMessage不可用');
        return false;
      }

      return true;
    } catch (error) {
      console.error('[UIController] Chrome环境验证异常:', error);
      return false;
    }
  }

  /**
   * 🚀 智能Service Worker唤醒
   */
  static async smartWakeUpServiceWorker() {
    try {
      const wakeUpMessage = {
        type: 'WAKE_UP',
        data: {
          timestamp: Date.now(),
          attempt: 1,
          source: 'UIController'
        }
      };

      const response = await Promise.race([
        chrome.runtime.sendMessage(wakeUpMessage),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Service Worker唤醒超时')), 5000)
        )
      ]);

      console.log('[UIController] Service Worker唤醒成功:', response);
      return response;
    } catch (error) {
      console.warn('[UIController] Service Worker唤醒失败，可能已经是活跃状态:', error.message);
      // 不抛出错误，因为可能Service Worker本来就是活跃的
      return null;
    }
  }

  /**
   * 🔍 响应有效性验证
   */
  static isValidResponse(response) {
    if (response === null || response === undefined) {
      return false;
    }

    // 后端统一返回格式 { success: true/false, data: ..., error: ... }
    if (typeof response === 'object') {
      // 只要后端返回了标准格式的响应，就认为是有效的
      // 成功和失败都是有效响应，让上层逻辑处理业务错误
      if (response.hasOwnProperty('success')) {
        return true; // 信任后端的标准响应格式
      }

      // 兼容旧格式 - 支持AI审计的有效数据结构
      if (response.overallScore !== undefined ||
          response.recommendations !== undefined ||
          response.source !== undefined) {
        return true;
      }
    }

    return true;
  }

  /**
   * ⏱️ 延迟工具函数
   */
  static delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 🎭 模拟响应降级方案
   */
  static fallbackToMockResponse(messageType) {
    console.log('[UIController] 启用模拟响应模式:', messageType);

    switch (messageType) {
      case 'GET_TAG_RECOMMENDATIONS':
        return {
          success: true,
          data: {
            inLibrary: [
              { tag: '工作思考', confidence: 0.92, reason: '基于内容分析' },
              { tag: '产品设计', confidence: 0.87, reason: '关键词匹配' }
            ],
            outOfLibrary: [
              { tag: 'AI体验设计', confidence: 0.83, reason: 'AI智能推荐' }
            ]
          }
        };

      case 'GET_USER_TAGS':
        return ['工作', '学习', '思考', '设计', '产品'];

      case 'PING':
      case 'WAKE_UP':
        return 'pong (模拟响应)';

      default:
        return {
          success: false,
          error: '扩展服务暂时不可用，请刷新页面重试',
          fallback: true
        };
    }
  }

  /**
   * 🛠️ 最终失败处理
   */
  static handleFinalFailure(message, lastError) {
    console.error('[UIController] 通信彻底失败，启用用户友好的错误处理');

    // 记录详细错误信息供调试
    const errorInfo = {
      messageType: message.type,
      error: lastError.message,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent
    };

    console.error('[UIController] 错误详情:', errorInfo);

    // 根据消息类型决定降级策略
    if (message.type === 'GET_TAG_RECOMMENDATIONS') {
      // 对于推荐功能，使用基于页面标签的本地推荐
      return this.generateLocalRecommendations();
    }

    // 其他情况返回错误，但用户友好
    throw new Error('AI服务暂时不可用，已为您启用基础功能模式');
  }

  /**
   * 🤖 本地智能推荐降级方案
   */
  static generateLocalRecommendations() {
    try {
      // 获取页面现有标签
      const existingTags = window.DOMManager?.extractAllUserTags() || [];

      // 简单的本地推荐逻辑：返回最常用的标签
      const topTagsRaw = existingTags.slice(0, 12);
      const range = this.getFocusRange() || 70;
      // 使用前端 PanelView 计算预期数量，避免依赖 OpenAIService
      let expectedTotal = 3;
      try {
        if (window.FlomoUI?.PanelView?.calculateExpectedTagCount) {
          expectedTotal = window.FlomoUI.PanelView.calculateExpectedTagCount(range);
        }
      } catch(e) {}
      const dynamicCounts = {
        total: expectedTotal,
        inLibrary: Math.max(1, Math.floor(expectedTotal * 0.6)),
        outLibrary: Math.max(0, expectedTotal - Math.max(1, Math.floor(expectedTotal * 0.6)))
      };

      const topTags = topTagsRaw
        .slice(0, dynamicCounts.total)
        .map((tag, idx) => ({
          tag,
          confidence: 0.8 - (idx * 0.1),
          reason: '基于您的历史标签'
        }));

      console.log('[UIController] 使用本地推荐模式，推荐标签:', topTags.length);

      return {
        success: true,
        data: {
          inLibrary: topTags.slice(0, dynamicCounts.inLibrary),
          outOfLibrary: topTags.slice(dynamicCounts.inLibrary, dynamicCounts.inLibrary + dynamicCounts.outLibrary),
          fallback: true,
          message: '当前使用本地推荐模式'
        }
      };
    } catch (error) {
      console.error('[UIController] 本地推荐生成失败:', error);
      throw new Error('推荐功能暂时不可用，请稍后重试');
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
