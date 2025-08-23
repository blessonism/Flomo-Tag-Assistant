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
    // 智能推荐Tab
    if (window.FlomoUI?.RecommendTabView) {
      const recommendContainer = window.FlomoUI.PanelView.getTabContent('recommend');
      if (recommendContainer) {
        window.FlomoUI.RecommendTabView.initialize(recommendContainer);
      }
    }

    // 标签整理Tab
    if (window.FlomoUI?.DedupeTabView) {
      const dedupeContainer = window.FlomoUI.PanelView.getTabContent('dedupe');
      if (dedupeContainer) {
        window.FlomoUI.DedupeTabView.initialize(dedupeContainer);
      }
    }

    // 批量操作Tab
    if (window.FlomoUI?.BatchTabView) {
      const batchContainer = window.FlomoUI.PanelView.getTabContent('batch');
      if (batchContainer) {
        window.FlomoUI.BatchTabView.initialize(batchContainer);
      }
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
