/**
 * Content Script 主入口文件 - 纯本地模式
 * 负责检测flomo页面、注入UI组件和处理用户交互
 * 完全移除MessageManager依赖，使用纯localStorage架构
 */

// 全局状态管理
window.FlomoExtensionState = {
  isInitialized: false,
  pageType: null,
  uiComponents: new Map(),
  isProcessing: false
};

/**
 * 页面检测器 - 识别flomo页面类型和状态
 */
class FlomoPageDetector {
  static PAGE_TYPES = {
    HOME: 'home',
    SEARCH: 'search',
    TAG: 'tag',
    NOTE: 'note',
    UNKNOWN: 'unknown'
  };

  /**
   * 检测当前页面类型
   */
  static detectPageType() {
    const url = window.location.href;
    const pathname = window.location.pathname;

    if (pathname === '/' || pathname === '/home') {
      return this.PAGE_TYPES.HOME;
    } else if (pathname.includes('/search') || url.includes('search=')) {
      return this.PAGE_TYPES.SEARCH;
    } else if (pathname.includes('/tag/') || url.includes('tag=')) {
      return this.PAGE_TYPES.TAG;
    } else if (pathname.includes('/note/')) {
      return this.PAGE_TYPES.NOTE;
    }

    return this.PAGE_TYPES.UNKNOWN;
  }

  /**
   * 检查页面是否为flomo网站
   */
  static isFlomoPage() {
    return window.location.hostname === 'flomoapp.com' ||
           window.location.hostname.endsWith('.flomoapp.com');
  }

  /**
   * 等待页面关键元素加载完成
   */
  static async waitForPageReady() {
    const maxWaitTime = 15000; // 最多等待15秒
    const checkInterval = 500; // 每500ms检查一次
    const startTime = Date.now();

    return new Promise((resolve) => {
      const checkElements = () => {
        // 检查flomo页面的关键元素
        const notesContainer = document.querySelector('.note-list, .notes-container, [data-testid="note-list"]');
        const tagList = document.querySelector('.tag-list, .tags-container, .sidebar-tags');
        const searchBox = document.querySelector('input[placeholder*="搜索"], input[type="search"]');
        const header = document.querySelector('header, .header, .nav-header');

        const keyElements = {
          notesContainer,
          tagList,
          searchBox,
          header
        };

        // 如果找到了至少一个关键元素，或者超时了，就继续
        const hasAnyKey = notesContainer || tagList || searchBox || header;
        const timeoutReached = Date.now() - startTime >= maxWaitTime;

        if (hasAnyKey || timeoutReached) {
          if (timeoutReached) {
            console.warn('页面元素等待超时，继续初始化...');
          }
          resolve(keyElements);
        } else {
          setTimeout(checkElements, checkInterval);
        }
      };

      checkElements();
    });
  }

  /**
   * 设置页面变化监听器
   */
  static setupPageChangeListener(callback) {
    let currentUrl = window.location.href;
    let currentPageType = this.detectPageType();

    // 监听URL变化（用于SPA应用）
    const observer = new MutationObserver(() => {
      if (window.location.href !== currentUrl) {
        currentUrl = window.location.href;
        const newPageType = this.detectPageType();
        
        if (newPageType !== currentPageType) {
          currentPageType = newPageType;
          callback(newPageType);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false
    });

    // 监听浏览器前进后退
    window.addEventListener('popstate', () => {
      const newPageType = this.detectPageType();
      if (newPageType !== currentPageType) {
        currentPageType = newPageType;
        callback(newPageType);
      }
    });
  }
}

/**
 * 扩展初始化管理器 - 纯本地模式
 */
class ExtensionInitializer {
  /**
   * 主初始化方法
   */
  static async initialize() {
    try {
      console.log('开始初始化Flomo标签管理器扩展 - 纯本地模式...');

      // 1. 检查是否为flomo页面
      if (!FlomoPageDetector.isFlomoPage()) {
        console.log('非flomo页面，跳过初始化');
        return false;
      }

      // 2. 检测页面类型
      window.FlomoExtensionState.pageType = FlomoPageDetector.detectPageType();

      // 3. 等待页面加载完成
      const keyElements = await FlomoPageDetector.waitForPageReady();

      if (!keyElements.notesContainer && !keyElements.tagList) {
        console.warn('未找到笔记容器或标签列表，可能页面结构已改变');
      } else {
        console.log('找到的关键元素:', {
          notesContainer: !!keyElements.notesContainer,
          tagList: !!keyElements.tagList,
          searchBox: !!keyElements.searchBox
        });
      }

      // 4. 初始化DOM管理器
      DOMManager.initialize(keyElements);

      // 5. 注入UI组件
      await UIInjector.initialize();

      // 6. 设置页面变化监听
      FlomoPageDetector.setupPageChangeListener((newPageType) => {
        this.handlePageChange(newPageType);
      });

      // 7. 标记初始化完成
      window.FlomoExtensionState.isInitialized = true;
      console.log('Flomo标签管理器扩展初始化完成 - 纯本地模式');

      return true;
    } catch (error) {
      console.error('扩展初始化失败:', error);
      return false;
    }
  }

  /**
   * 处理页面变化
   */
  static async handlePageChange(newPageType) {
    window.FlomoExtensionState.pageType = newPageType;

    // 重新初始化UI组件
    await UIInjector.handlePageChange(newPageType);
  }

  /**
   * 清理扩展
   */
  static cleanup() {
    console.log('清理扩展资源...');

    // 移除UI组件
    UIInjector.cleanup();

    // 清理状态
    window.FlomoExtensionState.isInitialized = false;
    window.FlomoExtensionState.uiComponents.clear();

    console.log('扩展资源清理完成');
  }
}

/**
 * 错误处理器 - 纯本地模式
 */
class ErrorHandler {
  /**
   * 处理错误
   */
  static handleError(error, context = '') {
    console.error(`[Flomo扩展错误] ${context}:`, error);
    
    // 纯本地模式 - 仅记录错误，不再向Service Worker报告
    console.log('错误已记录到本地控制台 - 纯本地模式');
  }

  /**
   * 显示用户友好的错误信息
   */
  static showUserError(message, type = 'error') {
    // 这里可以显示一个用户友好的错误提示
    console.error('用户错误:', message);

    // 可以集成一个toast通知系统
    this.showToast(message, type);
  }

  /**
   * 显示Toast通知
   */
  static showToast(message, type = 'info') {
    // 简单的toast实现，可以后续扩展
    console.log(`[Toast] ${type.toUpperCase()}: ${message}`);
    
    // 如果有UI注入器的Toast，使用它
    if (window.UIInjector && typeof window.UIInjector.showToast === 'function') {
      window.UIInjector.showToast(message, type);
    }
  }
}

// 自动初始化
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM内容已加载，开始扩展初始化...');
  ExtensionInitializer.initialize();
});

// 如果DOM已经加载完成，立即初始化
if (document.readyState === 'loading') {
  // DOM还没加载完成，等待DOMContentLoaded事件
  console.log('等待DOM加载完成...');
} else {
  // DOM已经加载完成，立即初始化
  console.log('DOM已加载，立即开始扩展初始化...');
  ExtensionInitializer.initialize();
}

// 全局暴露调试接口
window.FlomoDebug = {
  getSelectedNotes: () => window.FlomoUI?.SelectionController?.getSelectedNotes() || [],
  clearSelection: () => window.FlomoUI?.SelectionController?.clearSelection(),
  showPanel: () => window.FlomoUI?.ToolbarButton?.showPanel(),
  hidePanel: () => window.FlomoUI?.ToolbarButton?.hidePanel(),
  getAllNotes: () => window.FlomoDOM?.NotesCollector?.getAllNotes() || [],
  extractNote: (element) => window.FlomoDOM?.NoteExtractor?.extract(element),
  getPageType: () => window.FlomoDOM?.PageDetector?.getCurrentPageType(),
  reloadComponents: () => window.location.reload(),
  // 🔧 新增：清理标签缓存
  clearTagCaches: async () => {
    console.log('🧹 开始清理所有标签缓存...');
    try {
      const result = await window.FlomoUI?.UIController?.clearAllTagCaches();
      if (result) {
        console.log('✅ 标签缓存清理成功！请刷新页面查看效果。');
        console.log('💡 提示：在控制台运行 location.reload() 刷新页面');
      }
      return result;
    } catch (error) {
      console.error('❌ 标签缓存清理失败:', error);
      return false;
    }
  }
};