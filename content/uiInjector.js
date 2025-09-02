/**
 * UI注入器 - Facade
 * 保持向后兼容的统一接口，内部调用重构后的模块
 * 
 * 注意：此文件中的大部分方法已标记为 @deprecated
 * 建议直接使用 window.FlomoUI.* 命名空间下的新模块
 */

class UIInjector { // eslint-disable-line no-unused-vars
  static components = new Map();
  static isInitialized = false;
  static componentId = 0;

  // Selection mode state (保持兼容性)
  static selectionMode = false;
  static selectedNoteIds = new Set();
  static lassoActive = false;
  static lassoStart = null;
  static lastFocusedCard = null;

  /**
   * 初始化UI注入器
   * @deprecated 使用 window.FlomoUI.UIController.initialize() 替代
   */
  static async initialize() {
    try {
      console.log('UIInjector Facade 开始初始化...');

      // 使用新的UIController
      if (window.FlomoUI?.UIController) {
        await window.FlomoUI.UIController.initialize();
      }

      // 初始化选择控制器
      if (window.FlomoUI?.SelectionController) {
        window.FlomoUI.SelectionController.initialize();
      }

      this.isInitialized = true;
      console.log('UIInjector Facade 初始化完成');
    } catch (error) {
      console.error('UIInjector Facade 初始化失败:', error);
      throw error;
    }
  }

  /**
   * 注入全局样式
   * @deprecated 使用 window.FlomoUI.Styles.inject() 替代
   */
  static injectGlobalStyles() {
    if (window.FlomoUI?.Styles) {
      window.FlomoUI.Styles.inject();
    }
  }

  /**
   * 创建主控制面板
   * @deprecated 使用 window.FlomoUI.PanelView.create() 替代
   */
  static async createMainPanel() {
    if (window.FlomoUI?.PanelView) {
      return window.FlomoUI.PanelView.create();
    }
    return null;
  }

  /**
   * 创建工具栏按钮
   * @deprecated 使用 window.FlomoUI.ToolbarButton.create() 替代
   */
  static async createToolbarButton() {
    if (window.FlomoUI?.ToolbarButton) {
      return window.FlomoUI.ToolbarButton.create();
    }
    return null;
  }

  /**
   * 创建进度指示器
   * @deprecated 使用 window.FlomoUI.ProgressIndicator.create() 替代
   */
  static async createProgressIndicator() {
    if (window.FlomoUI?.ProgressIndicator) {
      return window.FlomoUI.ProgressIndicator.create();
    }
    return null;
  }

  /**
   * 显示主面板
   * @deprecated 使用 window.FlomoUI.PanelView.show() 替代
   */
  static showMainPanel() {
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.show();
    }
  }

  /**
   * 隐藏主面板
   * @deprecated 使用 window.FlomoUI.PanelView.hide() 替代
   */
  static hideMainPanel() {
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.hide();
    }
  }

  /**
   * 切换主面板显示
   * @deprecated 使用 window.FlomoUI.PanelView.toggle() 替代
   */
  static toggleMainPanel() {
    if (window.FlomoUI?.PanelView) {
      window.FlomoUI.PanelView.toggle();
    }
  }

  /**
   * 显示Toast通知
   * @deprecated 使用 window.FlomoUI.Toast.show() 替代
   */
  static showToast(message, type = 'info', duration = 3000) {
    if (window.FlomoUI?.Toast) {
      return window.FlomoUI.Toast.show(message, type, duration);
    }
  }

  /**
   * 显示进度指示器
   * @deprecated 使用 window.FlomoUI.ProgressIndicator.show() 替代
   */
  static showProgress(text, details) {
    if (window.FlomoUI?.ProgressIndicator) {
      window.FlomoUI.ProgressIndicator.show(text, details);
    }
  }

  /**
   * 隐藏进度指示器
   * @deprecated 使用 window.FlomoUI.ProgressIndicator.hide() 替代
   */
  static hideProgress() {
    if (window.FlomoUI?.ProgressIndicator) {
      window.FlomoUI.ProgressIndicator.hide();
    }
  }

  /**
   * 更新进度
   * @deprecated 使用 window.FlomoUI.ProgressIndicator.update() 替代
   */
  static updateProgress(percentage, text, details) {
    if (window.FlomoUI?.ProgressIndicator) {
      window.FlomoUI.ProgressIndicator.update(percentage, text, details);
    }
  }

  /**
   * 处理笔记变化
   */
  static handleNotesChanged() {
    // 触发页面变化事件，让新的控制器处理
    document.dispatchEvent(new CustomEvent('page:changed'));
  }

  /**
   * 处理页面变化
   */
  static async handlePageChange(newPageType) {
    try {
      console.log('[UIInjector] 处理页面变化:', newPageType);

      // 委托给UIController处理
      if (window.FlomoUI?.UIController?.handlePageChange) {
        await window.FlomoUI.UIController.handlePageChange(newPageType);
      } else {
        console.warn('[UIInjector] UIController.handlePageChange 不可用');
      }
    } catch (error) {
      console.error('[UIInjector] 处理页面变化失败:', error);
    }
  }

  /**
   * 注入页面特定组件
   */
  static async injectPageSpecificComponents() {
    // 页面特定的组件注入逻辑已移至各个Tab视图中
    console.log('页面特定组件注入已委托给各Tab视图');
  }

  /**
   * 获取选中的笔记
   * @deprecated 使用 window.FlomoUI.SelectionController.getSelectedNotes() 替代
   */
  static getSelectedNotes() {
    if (window.FlomoUI?.SelectionController) {
      return window.FlomoUI.SelectionController.getSelectedNotes();
    }
    return [];
  }

  /**
   * 全选笔记
   * @deprecated 使用 window.FlomoUI.SelectionController.selectAllNotes() 替代
   */
  static selectAllNotes() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.selectAllNotes();
    }
  }

  /**
   * 清空选择
   * @deprecated 使用 window.FlomoUI.SelectionController.clearSelection() 替代
   */
  static clearSelection() {
    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.clearSelection();
    }
  }

  /**
   * 切换选择模式
   */
  static toggleSelectionMode() {
    this.selectionMode = !this.selectionMode;
    
    if (this.selectionMode) {
      // 进入选择模式的逻辑已移至SelectionController
      if (window.FlomoUI?.SelectionController) {
        // SelectionController会自动处理选择UI
      }
    } else {
      this.clearSelection();
    }
  }

  /**
   * 批量添加标签
   * @deprecated 使用 window.FlomoDOM.BatchProcessor.batchAddTags() 替代
   */
  static async batchAddTags(noteElements, tags, progressCallback) {
    if (window.FlomoDOM?.BatchProcessor) {
      return await window.FlomoDOM.BatchProcessor.batchAddTags(noteElements, tags, {
        progressCallback
      });
    }
    return { success: [], failed: [], total: 0 };
  }

  /**
   * 获取推荐标签
   */
  static async getRecommendations(noteContent, existingTags, options = {}) {
    try {
      const response = await Promise.race([
        chrome.runtime.sendMessage({
          type: 'GET_TAG_RECOMMENDATIONS',
          data: {
            noteContent,
            existingTags,
            options
          }
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('获取推荐超时')), 60000) // AI推荐可能需要更长时间
        )
      ]);
      return response;
    } catch (error) {
      console.error('获取推荐失败:', error);
      throw error;
    }
  }

  /**
   * 分析标签
   */
  static async analyzeTags(tags, options = {}) {
    try {
      const response = await Promise.race([
        chrome.runtime.sendMessage({
          type: 'ANALYZE_TAGS_V2',
          data: { tags, options }
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('分析标签超时')), 30000)
        )
      ]);
      return response;
    } catch (error) {
      console.error('分析标签失败:', error);
      throw error;
    }
  }

  /**
   * 销毁UI注入器
   */
  static destroy() {
    // 销毁新的控制器
    if (window.FlomoUI?.UIController) {
      window.FlomoUI.UIController.destroy();
    }

    if (window.FlomoUI?.SelectionController) {
      window.FlomoUI.SelectionController.destroy();
    }

    // 清理状态
    this.components.clear();
    this.selectedNoteIds.clear();
    this.isInitialized = false;
    this.selectionMode = false;
    this.lassoActive = false;
    this.lassoStart = null;
    this.lastFocusedCard = null;

    console.log('UIInjector Facade 已销毁');
  }

  /**
   * 检查是否已初始化
   * @returns {boolean} 是否已初始化
   */
  static isReady() {
    return this.isInitialized;
  }

  /**
   * 获取组件状态
   * @returns {Object} 组件状态
   */
  static getState() {
    return {
      isInitialized: this.isInitialized,
      selectionMode: this.selectionMode,
      selectedCount: this.selectedNoteIds.size,
      componentsCount: this.components.size,
      uiControllerState: window.FlomoUI?.UIController?.getState() || null
    };
  }
}

// 挂载到全局命名空间供其他模块访问
window.UIInjector = UIInjector;

console.log('UIInjector Facade 已加载');
